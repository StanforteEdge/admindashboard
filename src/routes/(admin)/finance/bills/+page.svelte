<script lang="ts">
	import AdminDataTable, { type TableColumn } from '#lib/components/admin/AdminDataTable.svelte';
	import DonutBreakdownChart from '#lib/components/admin/DonutBreakdownChart.svelte';
	import KpiCard from '#lib/components/admin/KpiCard.svelte';
	import PageHeader from '#lib/components/admin/PageHeader.svelte';
	import StatusBadge from '#lib/components/admin/StatusBadge.svelte';
	import { formatDateTime, formatNaira } from '#lib/format.js';
	import { getBillsOverview } from '#lib/remote/finance.remote.js';

	let page = $state(1);
	let search = $state('');
	const overview = $derived(getBillsOverview({ page, pageSize: 25 }));

	const rawTx = $derived(overview.current?.transactions ?? []);
	const transactions = $derived(
		search
			? rawTx.filter((r) => JSON.stringify(r).toLowerCase().includes(search.toLowerCase()))
			: rawTx
	);
	const networks = $derived(overview.current?.networks ?? []);
	const electricity = $derived(overview.current?.electricityProviders ?? []);
	const networkSlices = $derived(overview.current?.networkSlices ?? []);

	function field(obj: Record<string, unknown>, ...keys: string[]): string {
		for (const k of keys) {
			const v = obj[k] ?? obj[k[0].toLowerCase() + k.slice(1)];
			if (v !== undefined && v !== null && v !== '') return String(v);
		}
		return '';
	}

	const columns: TableColumn<Record<string, unknown>>[] = [
		{ key: 'phone', label: 'Phone / Meter' },
		{ key: 'network', label: 'Provider' },
		{ key: 'plan', label: 'Plan / Type' },
		{ key: 'amount', label: 'Amount', align: 'right' },
		{ key: 'status', label: 'Status' },
		{ key: 'date', label: 'Date' }
	];
</script>

<div class="motion-enter space-y-6">
	<PageHeader
		group="Finance & Treasury"
		title="Airtime, Data & Utility Bills"
		description="Audit telecom airtime/data transactions, supported mobile networks, and Asset Matrix electricity providers."
		refreshing={overview.loading}
		onRefresh={() => overview.refresh()}
	/>

	<section class="grid gap-4 sm:grid-cols-3">
		<KpiCard title="Loaded Bill Transactions" value={rawTx.length} />
		<KpiCard title="Telecom Networks" value={networks.length} tone="info" />
		<KpiCard title="Electricity Discos" value={electricity.length} tone="success" />
	</section>

	<section class="grid gap-4 lg:grid-cols-12">
		<DonutBreakdownChart
			class="lg:col-span-5"
			title="Volume by Telecom Network"
			slices={networkSlices}
			centerLabel="Txns"
		/>
		<div class="surface-card rounded-xl p-4 sm:p-5 lg:col-span-7">
			<h3 class="mb-3 text-sm font-semibold">Electricity Providers (Asset Matrix)</h3>
			{#if electricity.length === 0}
				<p class="text-muted-foreground text-xs">No electricity providers returned.</p>
			{:else}
				<div class="flex flex-wrap gap-2">
					{#each electricity as disco, idx (idx)}
						<StatusBadge
							label={typeof disco === 'string'
								? disco
								: field(disco, 'Name', 'name', 'Code', 'code')}
							tone="neutral"
						/>
					{/each}
				</div>
			{/if}
		</div>
	</section>

	<AdminDataTable
		rows={transactions}
		{columns}
		loading={overview.loading}
		bind:search
		bind:page
		searchPlaceholder="Filter loaded transactions..."
	>
		{#snippet cell({ row, column })}
			{#if column.key === 'phone'}
				<span class="font-mono">
					{field(row, 'PhoneNumber', 'MeterNumber', 'Recipient') || '—'}
				</span>
			{:else if column.key === 'network'}
				{field(row, 'Network', 'NetworkProvider', 'Provider') || '—'}
			{:else if column.key === 'plan'}
				{field(row, 'PlanName', 'TypeName', 'Type') || 'Airtime'}
			{:else if column.key === 'amount'}
				<span class="font-semibold">
					{formatNaira(Number(field(row, 'Amount', 'PlanAmount') || 0))}
				</span>
			{:else if column.key === 'status'}
				{@const st = field(row, 'StatusName', 'Status') || 'Completed'}
				<StatusBadge label={st} tone={st.toLowerCase().includes('fail') ? 'danger' : 'success'} />
			{:else if column.key === 'date'}
				{formatDateTime(field(row, 'CreatedDate', 'Date'))}
			{/if}
		{/snippet}
	</AdminDataTable>
</div>
