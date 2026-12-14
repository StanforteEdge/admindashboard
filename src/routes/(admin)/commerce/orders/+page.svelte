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
	import { formatDateTime, formatNaira, formatNumber } from '#lib/format.js';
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

	let selectedOrderRow = $state<Record<string, unknown> | null>(null);
	const selectedActionId = $derived(
		selectedOrderRow ? field(selectedOrderRow, 'Id', 'OrderId', 'id') : ''
	);
	const selectedLookupId = $derived(
		selectedOrderRow ? field(selectedOrderRow, 'OrderId', 'OrderNumber', 'Id', 'id') : ''
	);
	const detailQuery = $derived(
		selectedLookupId
			? getOrderDetail({
					orderId: selectedLookupId,
					fallbackId: selectedActionId || undefined
				})
			: null
	);
	const detail = $derived.by(() => {
		if (!selectedOrderRow) return null;
		const fetched = detailQuery?.current;
		if (!fetched || typeof fetched !== 'object') return selectedOrderRow;
		const fetchedId = field(fetched, 'Id', 'id');
		const fetchedCode = field(fetched, 'OrderId', 'orderId');
		const fetchedTotal = numField(fetched, 'TotalAmount', 'Amount');
		if (
			(!fetchedId || fetchedId === '00000000-0000-0000-0000-000000000000') &&
			!fetchedCode &&
			fetchedTotal === 0
		) {
			return selectedOrderRow;
		}
		const merged: Record<string, unknown> = { ...selectedOrderRow };
		for (const [k, v] of Object.entries(fetched)) {
			if (v !== null && v !== undefined && v !== '') {
				merged[k] = v;
			}
		}
		return merged;
	});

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

	function numField(obj: Record<string, unknown>, ...keys: string[]): number {
		const raw = field(obj, ...keys);
		const n = Number(raw);
		return Number.isFinite(n) ? n : 0;
	}

	function boolField(obj: Record<string, unknown>, ...keys: string[]): boolean | null {
		for (const k of keys) {
			const v = obj[k] ?? obj[k[0].toLowerCase() + k.slice(1)];
			if (typeof v === 'boolean') return v;
		}
		return null;
	}

	function statusTone(status: string): 'success' | 'danger' | 'warning' | 'neutral' {
		const st = status.toLowerCase();
		if (
			st.includes('deliv') ||
			st.includes('comp') ||
			st.includes('approv') ||
			st.includes('paid') ||
			st.includes('succ')
		) {
			return 'success';
		}
		if (st.includes('cancel') || st.includes('reject') || st.includes('fail')) {
			return 'danger';
		}
		if (st.includes('pend') || st.includes('await') || st.includes('process')) {
			return 'warning';
		}
		return 'neutral';
	}

	const detailItems = $derived.by(() => {
		if (!detail) return [] as Record<string, unknown>[];
		const raw = detail.OrderItems ?? detail.orderItems;
		return Array.isArray(raw) ? (raw as Record<string, unknown>[]) : [];
	});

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
		description="Monitor 7-day order velocity, inspect order line items, and process approve, reject, cancel, pickup, or delivery states"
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
		subtitle="Daily marketplace order counts"
		data={trend7d}
		primaryLabel="Orders"
	/>

	<AdminDataTable
		rows={orders}
		{columns}
		loading={overview.loading}
		bind:search={keyword}
		bind:page
		searchPlaceholder="Search order number, customer or phone"
		onSearchSubmit={() => (page = 1)}
	>
		{#snippet cell({ row, column })}
			{#if column.key === 'ref'}
				{@const id = field(row, 'Id', 'OrderId', 'id')}
				<div class="flex items-center gap-1 font-mono">
					<button
						type="button"
						class="hover:text-secondary hover:underline"
						onclick={() => (selectedOrderRow = row)}
					>
						{field(row, 'OrderId', 'OrderNumber', 'Reference', 'Id') || '—'}
					</button>
					{#if id}
						<CopyButton value={id} />
					{/if}
				</div>
			{:else if column.key === 'customer'}
				{@const fullName = `${field(row, 'Firstname')} ${field(row, 'Surname')}`.trim()}
				{@const email = field(row, 'Email', 'CustomerName')}
				<div class="min-w-0">
					<p class="truncate font-medium">{fullName || email || '—'}</p>
					{#if fullName && email}
						<p class="text-muted-foreground truncate text-[11px]">{email}</p>
					{/if}
				</div>
			{:else if column.key === 'amount'}
				<span class="font-mono font-medium tabular-nums">
					{formatNaira(numField(row, 'TotalAmount', 'Amount'))}
				</span>
			{:else if column.key === 'status'}
				{@const st =
					field(row, 'OrderStatusValue', 'OrderStatusName', 'StatusName', 'Status') || 'Pending'}
				<StatusBadge label={st} tone={statusTone(st)} />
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
				onclick={() => (selectedOrderRow = row)}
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

<Dialog.Root open={Boolean(selectedOrderRow)} onOpenChange={(o) => !o && (selectedOrderRow = null)}>
	<Dialog.Content class="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
		<Dialog.Header>
			<Dialog.Title>
				Order {detail ? field(detail, 'OrderId', 'OrderNumber', 'Id') || selectedLookupId : ''}
			</Dialog.Title>
			<Dialog.Description>
				{detail
					? `Placed on ${formatDateTime(field(detail, 'CreatedDate', 'OrderDate'))}`
					: 'Loading order summary'}
			</Dialog.Description>
		</Dialog.Header>

		{#if !detail && detailQuery?.loading}
			<p class="text-muted-foreground py-8 text-center text-xs">Loading order details...</p>
		{:else if detail}
			{@const orderStatus =
				field(detail, 'OrderStatusValue', 'OrderStatusName', 'StatusName') || 'Pending'}
			{@const shippingStatus =
				field(detail, 'ShippingStatusName', 'ShippingStatusValue') || 'Not shipped'}
			{@const hasPaid = boolField(detail, 'HasPaid')}
			{@const paymentStatus = field(detail, 'PaymentStatus') || (hasPaid ? 'Paid' : 'Unpaid')}
			{@const customerName =
				`${field(detail, 'Firstname')} ${field(detail, 'Surname')}`.trim() ||
				field(detail, 'CustomerName') ||
				'—'}
			{@const totalAmount = numField(detail, 'TotalAmount', 'Amount')}
			{@const shippingFee = numField(detail, 'ShippingFee')}
			{@const vat = numField(detail, 'Vat')}

			<div class="space-y-5">
				<!-- Status Badges -->
				<div class="flex flex-wrap items-center gap-2">
					<StatusBadge label={`Order: ${orderStatus}`} tone={statusTone(orderStatus)} />
					<StatusBadge
						label={`Payment: ${paymentStatus}`}
						tone={hasPaid ? 'success' : statusTone(paymentStatus)}
					/>
					<StatusBadge label={`Delivery: ${shippingStatus}`} tone={statusTone(shippingStatus)} />
				</div>

				<!-- Financial Summary -->
				<div class="border-border/70 bg-muted/25 grid gap-3 rounded-xl border p-4 sm:grid-cols-3">
					<div>
						<p class="text-muted-foreground text-xs">Total Amount</p>
						<p class="text-foreground mt-0.5 font-mono text-lg font-medium tabular-nums">
							{formatNaira(totalAmount)}
						</p>
					</div>
					<div>
						<p class="text-muted-foreground text-xs">Shipping Fee</p>
						<p class="text-foreground mt-0.5 font-mono text-sm font-medium tabular-nums">
							{formatNaira(shippingFee)}
						</p>
					</div>
					<div>
						<p class="text-muted-foreground text-xs">VAT</p>
						<p class="text-foreground mt-0.5 font-mono text-sm font-medium tabular-nums">
							{formatNaira(vat)}
						</p>
					</div>
					{#if field(detail, 'AmountInWords')}
						<p class="text-muted-foreground text-xs sm:col-span-3">
							{field(detail, 'AmountInWords')}
						</p>
					{/if}
				</div>

				<!-- Customer & Delivery Details -->
				<div class="border-border/70 rounded-xl border p-4">
					<h4 class="text-foreground mb-3 text-xs font-medium">Customer & Delivery</h4>
					<dl class="grid gap-x-4 gap-y-2.5 text-xs sm:grid-cols-2">
						<div>
							<dt class="text-muted-foreground text-[11px]">Customer</dt>
							<dd class="text-foreground mt-0.5 font-medium">{customerName}</dd>
						</div>
						<div>
							<dt class="text-muted-foreground text-[11px]">Email</dt>
							<dd class="text-foreground mt-0.5 break-all">{field(detail, 'Email') || '—'}</dd>
						</div>
						<div>
							<dt class="text-muted-foreground text-[11px]">Phone Number</dt>
							<dd class="text-foreground mt-0.5 font-mono">
								{field(detail, 'PhoneNumber', 'Phone') || '—'}
							</dd>
						</div>
						<div>
							<dt class="text-muted-foreground text-[11px]">Order Type</dt>
							<dd class="text-foreground mt-0.5">
								{field(detail, 'OrderTypeValue') ||
									(boolField(detail, 'IsWalletOrder') ? 'Wallet Order' : 'Standard Order')}
							</dd>
						</div>
						<div class="sm:col-span-2">
							<dt class="text-muted-foreground text-[11px]">Delivery Address</dt>
							<dd class="text-foreground mt-0.5">{field(detail, 'Address') || '—'}</dd>
						</div>
						{#if field(detail, 'DueDate')}
							<div>
								<dt class="text-muted-foreground text-[11px]">Due Date</dt>
								<dd class="text-foreground mt-0.5">{formatDateTime(field(detail, 'DueDate'))}</dd>
							</div>
						{/if}
					</dl>
				</div>

				<!-- Line Items -->
				<div class="border-border/70 rounded-xl border p-4">
					<h4 class="text-foreground mb-3 text-xs font-medium">
						Items Ordered {detailItems.length > 0 ? `(${detailItems.length})` : ''}
					</h4>
					{#if detailItems.length > 0}
						<div class="divide-border/70 divide-y text-xs">
							{#each detailItems as item, idx (field(item, 'Id', 'ProductId') || idx)}
								{@const qty = numField(item, 'Quantity', 'Qty') || 1}
								{@const unitPrice = numField(item, 'UnitPrice', 'Price', 'Amount')}
								{@const lineTotal = numField(item, 'TotalPrice', 'TotalAmount') || unitPrice * qty}
								<div class="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
									<div class="min-w-0">
										<p class="text-foreground truncate font-medium">
											{field(item, 'ProductName', 'Name', 'Title') || `Item ${idx + 1}`}
										</p>
										<p class="text-muted-foreground text-[11px]">
											Qty: {formatNumber(qty)}
											{#if unitPrice > 0}
												· {formatNaira(unitPrice)} each
											{/if}
										</p>
									</div>
									<span class="text-foreground shrink-0 font-mono font-medium tabular-nums">
										{formatNaira(lineTotal)}
									</span>
								</div>
							{/each}
						</div>
					{:else if field(detail, 'ItemNames')}
						<p class="text-foreground text-xs">{field(detail, 'ItemNames')}</p>
					{:else}
						<p class="text-muted-foreground text-xs">No line items recorded.</p>
					{/if}
				</div>

				<!-- Actions -->
				<div class="border-border/70 flex flex-wrap gap-2 border-t pt-4">
					<Button
						size="sm"
						class="btn-press h-8 text-xs"
						disabled={busy}
						onclick={() => runAction(selectedActionId, 'approve')}
					>
						Approve
					</Button>
					<Button
						size="sm"
						variant="outline"
						class="btn-press h-8 text-xs"
						disabled={busy}
						onclick={() => runAction(selectedActionId, 'pickup')}
					>
						Mark Picked Up
					</Button>
					<Button
						size="sm"
						variant="outline"
						class="btn-press h-8 text-xs"
						disabled={busy}
						onclick={() => runAction(selectedActionId, 'deliver')}
					>
						Mark Delivered
					</Button>
					<Button
						size="sm"
						variant="destructive"
						class="btn-press h-8 text-xs"
						disabled={busy}
						onclick={() => {
							reasonTargetId = selectedActionId;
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
							reasonTargetId = selectedActionId;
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
