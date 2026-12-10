<script lang="ts">
	import { toast } from 'svelte-sonner';
	import AdminDataTable, { type TableColumn } from '#lib/components/admin/AdminDataTable.svelte';
	import AreaTrendChart from '#lib/components/admin/AreaTrendChart.svelte';
	import ConfirmActionDialog from '#lib/components/admin/ConfirmActionDialog.svelte';
	import CopyButton from '#lib/components/admin/CopyButton.svelte';
	import KpiCard from '#lib/components/admin/KpiCard.svelte';
	import PageHeader from '#lib/components/admin/PageHeader.svelte';
	import StatusBadge from '#lib/components/admin/StatusBadge.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { formatDateTime, formatNaira } from '#lib/format.js';
	import {
		getOrderDetail,
		getOrdersOverview,
		orderTransitionAction
	} from '#lib/remote/commerce.remote.js';

	let keyword = $state('');
	let page = $state(1);
	let busy = $state(false);

	const overview = $derived(
		getOrdersOverview({ keyword: keyword || undefined, page, pageSize: 25 })
	);

	const orders = $derived(overview.current?.orders ?? []);
	const trend7d = $derived(overview.current?.trend7d ?? []);

	let selectedOrderId = $state('');
	const detailQuery = $derived(
		selectedOrderId ? getOrderDetail({ orderId: selectedOrderId }) : null
	);

	let reasonDialogOpen = $state(false);
	let reasonTargetId = $state('');
	let reasonAction = $state<'cancel' | 'reject'>('reject');

	function field(obj: Record<string, unknown>, ...keys: string[]): string {
		for (const k of keys) {
			const v = obj[k] ?? obj[k[0].toLowerCase() + k.slice(1)];
			if (v !== undefined && v !== null && v !== '') return String(v);
		}
		return '';
	}

	const columns: TableColumn<Record<string, unknown>>[] = [
		{ key: 'ref', label: 'Order Ref' },
		{ key: 'customer', label: 'Customer' },
		{ key: 'amount', label: 'Amount', align: 'right' },
		{ key: 'status', label: 'Status' },
		{ key: 'date', label: 'Created' }
	];

	async function runAction(
		id: string,
		action: 'approve' | 'deliver' | 'pickup' | 'cancel' | 'reject',
		reason?: string
	) {
		busy = true;
		try {
			await orderTransitionAction({ id, action, reason });
			toast.success(`Order ${action} completed.`);
			reasonDialogOpen = false;
			await Promise.all([overview.refresh(), detailQuery?.refresh()]);
		} catch (err) {
			toast.error(err instanceof Error ? err.message : 'Order transition failed');
		} finally {
			busy = false;
		}
	}
</script>

<div class="motion-enter space-y-6">
	<PageHeader
		group="Marketplace"
		title="Orders"
		description="Monitor 7-day order velocity, inspect order line items, and process approve, reject, cancel, pickup, or delivery states."
		refreshing={overview.loading}
		onRefresh={() => overview.refresh()}
	/>

	<section class="grid gap-4 sm:grid-cols-3">
		<KpiCard
			title="Pending Orders"
			value={overview.current?.pendingCount ?? 0}
			tone={(overview.current?.pendingCount ?? 0) > 0 ? 'warning' : 'success'}
		/>
		<KpiCard title="Latest (48h)" value={overview.current?.latest48h ?? 0} tone="info" />
		<KpiCard title="Completed (48h)" value={overview.current?.completed48h ?? 0} tone="success" />
	</section>

	<AreaTrendChart
		title="Order Volume (Last 7 Days)"
		subtitle="Daily count from /api/Order/GetOrderCountForThePast7Days"
		data={trend7d}
		primaryLabel="Orders"
	/>

	<AdminDataTable
		rows={orders}
		{columns}
		loading={overview.loading}
		bind:search={keyword}
		bind:page
		searchPlaceholder="Search order number, customer or phone..."
		onSearchSubmit={() => (page = 1)}
	>
		{#snippet cell({ row, column })}
			{#if column.key === 'ref'}
				{@const id = field(row, 'Id', 'OrderId', 'id')}
				<div class="flex items-center gap-1 font-mono">
					<button
						type="button"
						class="hover:text-secondary hover:underline"
						onclick={() => (selectedOrderId = id)}
					>
						{field(row, 'OrderNumber', 'Reference', 'Id') || '—'}
					</button>
					{#if id}
						<CopyButton value={id} />
					{/if}
				</div>
			{:else if column.key === 'customer'}
				{field(row, 'CustomerName', 'Firstname', 'Email') || '—'}
			{:else if column.key === 'amount'}
				<span class="font-semibold">
					{formatNaira(Number(field(row, 'TotalAmount', 'Amount') || 0))}
				</span>
			{:else if column.key === 'status'}
				{@const st = field(row, 'OrderStatusName', 'StatusName', 'Status') || 'Pending'}
				<StatusBadge
					label={st}
					tone={st.toLowerCase().includes('deliv') ||
					st.toLowerCase().includes('comp') ||
					st.toLowerCase().includes('approv')
						? 'success'
						: st.toLowerCase().includes('cancel') || st.toLowerCase().includes('reject')
							? 'danger'
							: 'warning'}
				/>
			{:else if column.key === 'date'}
				{formatDateTime(field(row, 'CreatedDate', 'OrderDate'))}
			{/if}
		{/snippet}

		{#snippet rowActions({ row })}
			{@const id = field(row, 'Id', 'OrderId', 'id')}
			<Button
				size="sm"
				variant="outline"
				class="btn-press h-7 text-xs"
				onclick={() => (selectedOrderId = id)}
			>
				Details
			</Button>
			<Button
				size="sm"
				class="btn-press h-7 text-xs"
				disabled={busy}
				onclick={() => runAction(id, 'approve')}
			>
				Approve
			</Button>
		{/snippet}
	</AdminDataTable>
</div>

<Dialog.Root open={Boolean(selectedOrderId)} onOpenChange={(o) => !o && (selectedOrderId = '')}>
	<Dialog.Content class="max-h-[85vh] overflow-y-auto sm:max-w-xl">
		<Dialog.Header>
			<Dialog.Title>Order Management</Dialog.Title>
			<Dialog.Description class="font-mono text-xs">{selectedOrderId}</Dialog.Description>
		</Dialog.Header>
		{#if detailQuery?.loading}
			<p class="text-muted-foreground py-6 text-xs">Loading order details...</p>
		{:else if detailQuery?.current}
			<div class="space-y-4">
				<pre
					class="bg-muted/50 max-h-64 overflow-auto rounded-lg p-3 font-mono text-[11px]">{JSON.stringify(
						detailQuery.current,
						null,
						2
					)}</pre>
				<div class="flex flex-wrap gap-2">
					<Button
						size="sm"
						class="btn-press h-8 text-xs"
						disabled={busy}
						onclick={() => runAction(selectedOrderId, 'approve')}
					>
						Approve
					</Button>
					<Button
						size="sm"
						variant="outline"
						class="btn-press h-8 text-xs"
						disabled={busy}
						onclick={() => runAction(selectedOrderId, 'pickup')}
					>
						Mark Picked Up
					</Button>
					<Button
						size="sm"
						variant="outline"
						class="btn-press h-8 text-xs"
						disabled={busy}
						onclick={() => runAction(selectedOrderId, 'deliver')}
					>
						Mark Delivered
					</Button>
					<Button
						size="sm"
						variant="destructive"
						class="btn-press h-8 text-xs"
						disabled={busy}
						onclick={() => {
							reasonTargetId = selectedOrderId;
							reasonAction = 'reject';
							reasonDialogOpen = true;
						}}
					>
						Reject
					</Button>
					<Button
						size="sm"
						variant="destructive"
						class="btn-press h-8 text-xs"
						disabled={busy}
						onclick={() => {
							reasonTargetId = selectedOrderId;
							reasonAction = 'cancel';
							reasonDialogOpen = true;
						}}
					>
						Cancel Order
					</Button>
				</div>
			</div>
		{/if}
	</Dialog.Content>
</Dialog.Root>

<ConfirmActionDialog
	bind:open={reasonDialogOpen}
	title={reasonAction === 'reject' ? 'Reject Order' : 'Cancel Order'}
	description="Provide a reason recorded on the order audit trail."
	confirmLabel={reasonAction === 'reject' ? 'Reject Order' : 'Cancel Order'}
	destructive={true}
	requireReason={true}
	{busy}
	onConfirm={(r) => runAction(reasonTargetId, reasonAction, r)}
/>
