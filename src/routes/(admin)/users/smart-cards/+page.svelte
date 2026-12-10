<script lang="ts">
	import { toast } from 'svelte-sonner';
	import AdminDataTable, { type TableColumn } from '#lib/components/admin/AdminDataTable.svelte';
	import KpiCard from '#lib/components/admin/KpiCard.svelte';
	import PageHeader from '#lib/components/admin/PageHeader.svelte';
	import StatusBadge from '#lib/components/admin/StatusBadge.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import { formatDate } from '#lib/format.js';
	import { getSmartCardRequests, processSmartCardAction } from '#lib/remote/users.remote.js';

	let keyword = $state('');
	let page = $state(1);
	let busyId = $state<number | null>(null);

	const queryRes = $derived(
		getSmartCardRequests({ keyword: keyword || undefined, page, pageSize: 25 })
	);

	const cards = $derived(queryRes.current?.cards ?? []);
	const pendingCount = $derived(queryRes.current?.pendingCount ?? 0);

	const columns: TableColumn<Record<string, unknown>>[] = [
		{ key: 'user', label: 'Requester' },
		{ key: 'matric', label: 'Matric / Class' },
		{ key: 'delivery', label: 'Delivery Address' },
		{ key: 'status', label: 'Status' },
		{ key: 'date', label: 'Requested' }
	];

	function field(obj: Record<string, unknown>, ...keys: string[]): string {
		for (const k of keys) {
			const v = obj[k] ?? obj[k[0].toLowerCase() + k.slice(1)];
			if (v !== undefined && v !== null && v !== '') return String(v);
		}
		return '';
	}

	async function handleProcess(id: number, action: 'inProcess' | 'pickup') {
		busyId = id;
		try {
			await processSmartCardAction({ id, action });
			toast.success(
				action === 'inProcess'
					? 'Smart card marked as In Process.'
					: 'Customer notified for smart card pickup.'
			);
			await queryRes.refresh();
		} catch (err) {
			toast.error(err instanceof Error ? err.message : 'Smart card update failed');
		} finally {
			busyId = null;
		}
	}
</script>

<div class="motion-enter space-y-6">
	<PageHeader
		group="Users & Access"
		title="Smart Card Requests"
		description="Advance student smart card orders through production and trigger pickup notifications."
		refreshing={queryRes.loading}
		onRefresh={() => queryRes.refresh()}
	/>

	<section class="grid gap-4 sm:grid-cols-3">
		<KpiCard
			title="Pending Smart Cards"
			value={pendingCount}
			tone={pendingCount > 0 ? 'warning' : 'success'}
			badge={pendingCount > 0 ? 'Pending Queue' : 'Clear'}
		/>
		<KpiCard title="Loaded Page Rows" value={cards.length} />
		<KpiCard title="Workflow" value="Request → Process → Pickup" />
	</section>

	<AdminDataTable
		rows={cards}
		{columns}
		loading={queryRes.loading}
		bind:search={keyword}
		bind:page
		searchPlaceholder="Search by student name or matric number..."
		onSearchSubmit={() => (page = 1)}
	>
		{#snippet cell({ row, column })}
			{#if column.key === 'user'}
				<span class="font-medium">
					{field(row, 'FullName', 'StudentName', 'UserName', 'Email') || '—'}
				</span>
			{:else if column.key === 'matric'}
				<span class="font-mono">{field(row, 'MatriculationNumber', 'RequestingClass') || '—'}</span>
			{:else if column.key === 'delivery'}
				{field(row, 'DeliveryAddress', 'Address') || '—'}
			{:else if column.key === 'status'}
				{@const st = field(row, 'StatusName', 'Status') || 'Pending'}
				<StatusBadge
					label={st}
					tone={st.toLowerCase().includes('pick')
						? 'success'
						: st.toLowerCase().includes('process')
							? 'info'
							: 'warning'}
				/>
			{:else if column.key === 'date'}
				{formatDate(field(row, 'CreatedDate', 'RequestDate', 'Date'))}
			{/if}
		{/snippet}

		{#snippet rowActions({ row })}
			{@const id = Number(field(row, 'Id', 'id') || 0)}
			<Button
				size="sm"
				variant="outline"
				class="btn-press h-7 text-xs"
				disabled={busyId === id || !id}
				onclick={() => handleProcess(id, 'inProcess')}
			>
				Mark In Process
			</Button>
			<Button
				size="sm"
				class="btn-press h-7 text-xs"
				disabled={busyId === id || !id}
				onclick={() => handleProcess(id, 'pickup')}
			>
				Call for Pickup
			</Button>
		{/snippet}
	</AdminDataTable>
</div>
