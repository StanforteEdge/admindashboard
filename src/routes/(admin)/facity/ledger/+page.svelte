<script lang="ts">
	import { toast } from 'svelte-sonner';
	import AdminDataTable, { type TableColumn } from '#lib/components/admin/AdminDataTable.svelte';
	import BarComparisonChart from '#lib/components/admin/BarComparisonChart.svelte';
	import ConfirmActionDialog from '#lib/components/admin/ConfirmActionDialog.svelte';
	import CopyButton from '#lib/components/admin/CopyButton.svelte';
	import KpiCard from '#lib/components/admin/KpiCard.svelte';
	import PageHeader from '#lib/components/admin/PageHeader.svelte';
	import StatusBadge from '#lib/components/admin/StatusBadge.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { formatDateTime, formatNaira, formatNumber } from '#lib/format.js';
	import { getFacityLedgerData, reconcileWallet } from '#lib/remote/facity.remote.js';

	const today = new Date().toISOString().slice(0, 10);
	const thirtyAgo = new Date(Date.now() - 29 * 86400_000).toISOString().slice(0, 10);

	let from = $state(thirtyAgo);
	let to = $state(today);
	let reference = $state('');
	let walletId = $state('');
	let page = $state(1);

	const ledgerQuery = $derived(
		getFacityLedgerData({
			from,
			to,
			reference: reference || undefined,
			walletId: walletId || undefined,
			page,
			pageSize: 25
		})
	);

	const summary = $derived(ledgerQuery.current?.summary);
	const entries = $derived(ledgerQuery.current?.entries ?? []);
	const wallets = $derived(ledgerQuery.current?.wallets ?? []);
	const walletDrift = $derived(ledgerQuery.current?.walletDrift ?? []);

	let reconcileTargetId = $state('');
	let reconcileOpen = $state(false);
	let reconciling = $state(false);

	const entryColumns: TableColumn<Record<string, unknown>>[] = [
		{ key: 'reference', label: 'Reference' },
		{ key: 'direction', label: 'Direction' },
		{ key: 'amount', label: 'Amount', align: 'right' },
		{ key: 'description', label: 'Narration' },
		{ key: 'createdAt', label: 'Timestamp' }
	];

	function field(obj: Record<string, unknown>, ...keys: string[]): string {
		for (const k of keys) {
			const v = obj[k] ?? obj[k[0].toLowerCase() + k.slice(1)];
			if (v !== undefined && v !== null && v !== '') return String(v);
		}
		return '';
	}

	function num(obj: Record<string, unknown>, ...keys: string[]): number {
		for (const k of keys) {
			const v = obj[k] ?? obj[k[0].toLowerCase() + k.slice(1)];
			if (typeof v === 'number' && Number.isFinite(v)) return v;
			if (typeof v === 'string' && v !== '' && Number.isFinite(Number(v))) return Number(v);
		}
		return 0;
	}

	async function handleReconcile(reason: string) {
		if (!reconcileTargetId) return;
		reconciling = true;
		try {
			await reconcileWallet({ walletId: reconcileTargetId, reason });
			toast.success('Wallet reconciled with provider adjustment entry.');
			reconcileOpen = false;
			await ledgerQuery.refresh();
		} catch (err) {
			toast.error(err instanceof Error ? err.message : 'Reconciliation failed');
		} finally {
			reconciling = false;
		}
	}
</script>

<div class="motion-enter space-y-6">
	<PageHeader
		group="Facity Operations"
		title="Ledger & Wallet Reconciliation"
		description="Non-netted ledger credits and debits, movement audit trail, and provider-backed wallet reconciliation."
		refreshing={ledgerQuery.loading}
		onRefresh={() => ledgerQuery.refresh()}
	>
		{#snippet actions()}
			<div class="flex flex-wrap items-center gap-2">
				<Input type="date" bind:value={from} class="h-8 w-36 text-xs" />
				<Input type="date" bind:value={to} class="h-8 w-36 text-xs" />
			</div>
		{/snippet}
	</PageHeader>

	{#if summary}
		<section class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
			<KpiCard title="Total Credits" value={formatNaira(summary.totalCredits)} tone="success" />
			<KpiCard title="Total Debits" value={formatNaira(summary.totalDebits)} tone="danger" />
			<KpiCard title="Net Movement" value={formatNaira(summary.net)} tone="info" />
			<KpiCard title="Entries in Range" value={formatNumber(summary.entryCount)} />
		</section>
	{/if}

	<section class="grid gap-4 lg:grid-cols-2">
		<BarComparisonChart
			title="Period Credits vs Debits"
			subtitle="{from} to {to}"
			data={summary
				? [
						{
							label: `${from} → ${to}`,
							value: summary.totalCredits,
							secondary: summary.totalDebits
						}
					]
				: []}
			primaryLabel="Credits"
			secondaryLabel="Debits"
			primaryColor="var(--chart-1)"
			secondaryColor="var(--chart-5)"
			valueFormatter={formatNaira}
		/>
		<BarComparisonChart
			title="Wallet Recorded vs Provider Balance"
			subtitle="Top wallets sorted by provider balance drift"
			data={walletDrift.map((w) => ({
				label: w.label,
				value: w.recorded,
				secondary: w.provider
			}))}
			primaryLabel="Recorded"
			secondaryLabel="Provider"
			primaryColor="var(--chart-2)"
			secondaryColor="var(--chart-1)"
			valueFormatter={formatNaira}
		/>
	</section>

	<AdminDataTable
		rows={entries}
		columns={entryColumns}
		loading={ledgerQuery.loading}
		bind:search={reference}
		bind:page
		searchPlaceholder="Filter by ledger reference..."
		onSearchSubmit={() => (page = 1)}
	>
		{#snippet cell({ row, column })}
			{#if column.key === 'reference'}
				{@const ref = field(row, 'reference', 'transactionReference', 'id')}
				<div class="flex items-center gap-1 font-mono">
					<span class="truncate">{ref || '—'}</span>
					{#if ref}
						<CopyButton value={ref} label="Copy reference" />
					{/if}
				</div>
			{:else if column.key === 'direction'}
				{@const dir = field(row, 'direction', 'entryType', 'type') || 'Movement'}
				<StatusBadge
					label={dir}
					tone={dir.toLowerCase().includes('credit')
						? 'success'
						: dir.toLowerCase().includes('debit')
							? 'danger'
							: 'neutral'}
				/>
			{:else if column.key === 'amount'}
				<span class="font-semibold">{formatNaira(num(row, 'amount', 'value'))}</span>
			{:else if column.key === 'description'}
				<span class="text-muted-foreground">
					{field(row, 'description', 'narration', 'reason') || '—'}
				</span>
			{:else if column.key === 'createdAt'}
				{formatDateTime(field(row, 'createdAt', 'postedAt', 'timestamp', 'date'))}
			{/if}
		{/snippet}
	</AdminDataTable>

	<!-- Wallets Reconciliation Table -->
	<div class="surface-card overflow-hidden rounded-xl">
		<div class="border-border/70 border-b px-4 py-3">
			<h3 class="text-sm font-semibold">Facity Wallets & Provider Reconciliation</h3>
			<p class="text-muted-foreground text-xs">
				Reconciliation posts a formal adjustment entry against the provider's live balance and
				records the mandatory reason.
			</p>
		</div>
		<div class="divide-border/70 divide-y">
			{#if wallets.length === 0}
				<p class="text-muted-foreground p-6 text-center text-xs">No Facity wallets returned.</p>
			{:else}
				{#each wallets as w (field(w, 'walletId', 'id'))}
					{@const wid = field(w, 'walletId', 'id')}
					{@const rec = num(w, 'recordedBalance', 'balance', 'ourBalance')}
					{@const prov = num(w, 'providerBalance', 'externalBalance', 'bankBalance')}
					{@const drift = rec - prov}
					<div class="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs">
						<div class="min-w-0">
							<p class="text-foreground font-semibold">
								{field(w, 'ownerName', 'label', 'accountNumber') || wid}
							</p>
							<p class="text-muted-foreground font-mono text-[11px]">
								Wallet: {wid} · Checked: {formatDateTime(field(w, 'lastCheckedAt', 'checkedAt'))}
							</p>
						</div>
						<div class="flex flex-wrap items-center gap-4">
							<div class="text-right">
								<p class="text-muted-foreground text-[11px]">Recorded / Provider</p>
								<p class="font-semibold tabular-nums">
									{formatNaira(rec)} / {formatNaira(prov)}
								</p>
							</div>
							<StatusBadge
								label={Math.abs(drift) < 0.01 ? 'Matched' : `Drift ${formatNaira(drift)}`}
								tone={Math.abs(drift) < 0.01 ? 'success' : 'warning'}
							/>
							<Button
								size="sm"
								variant="outline"
								class="btn-press h-7 text-xs"
								onclick={() => {
									reconcileTargetId = wid;
									reconcileOpen = true;
								}}
							>
								Reconcile
							</Button>
						</div>
					</div>
				{/each}
			{/if}
		</div>
	</div>
</div>

<ConfirmActionDialog
	bind:open={reconcileOpen}
	title="Reconcile Wallet Against Provider"
	description="This posts an immutable adjustment entry to align our recorded balance with the provider balance."
	confirmLabel="Post Adjustment & Reconcile"
	requireReason={true}
	reasonLabel="Audit Reason (Required)"
	reasonPlaceholder="e.g. Provider webhook delayed credit confirmed via bank statement"
	busy={reconciling}
	onConfirm={handleReconcile}
/>
