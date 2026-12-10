<script lang="ts">
	import { toast } from 'svelte-sonner';
	import AdminDataTable, { type TableColumn } from '#lib/components/admin/AdminDataTable.svelte';
	import DonutBreakdownChart from '#lib/components/admin/DonutBreakdownChart.svelte';
	import KpiCard from '#lib/components/admin/KpiCard.svelte';
	import PageHeader from '#lib/components/admin/PageHeader.svelte';
	import StatusBadge from '#lib/components/admin/StatusBadge.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import { formatDate, formatNaira } from '#lib/format.js';
	import {
		createInterestTier,
		deleteInterestTier,
		getSavingsOverview,
		updatePenaltyRate
	} from '#lib/remote/finance.remote.js';

	let keyword = $state('');
	let page = $state(1);
	let busy = $state(false);
	const overview = $derived(
		getSavingsOverview({ keyword: keyword || undefined, page, pageSize: 25 })
	);

	const dash = $derived(overview.current?.dashboard ?? {});
	const interest = $derived(overview.current?.interestSummary ?? {});
	const savings = $derived(overview.current?.savings ?? []);
	const tiers = $derived(overview.current?.tiers ?? []);
	const penalty = $derived(overview.current?.penaltyConfig ?? {});

	let tierOpen = $state(false);
	let tierForm = $state({
		savingProductType: '0',
		minDays: '30',
		maxDays: '90',
		interestRate: '10'
	});
	let penaltyRateInput = $state('');

	$effect(() => {
		const cur = num(penalty, 'penaltyRate', 'rate', 'earlyBreakPenaltyRate');
		if (!penaltyRateInput && cur > 0) penaltyRateInput = String(cur);
	});

	function field(obj: unknown, ...keys: string[]): string {
		if (!obj || typeof obj !== 'object') return '';
		const rec = obj as Record<string, unknown>;
		for (const k of keys) {
			const v = rec[k] ?? rec[k[0].toLowerCase() + k.slice(1)];
			if (v !== undefined && v !== null && v !== '') return String(v);
		}
		return '';
	}

	function num(obj: unknown, ...keys: string[]): number {
		const n = Number(field(obj, ...keys));
		return Number.isFinite(n) ? n : 0;
	}

	const savingsSlices = $derived.by(() => {
		const flex = num(dash, 'flexibleBalance', 'totalFlexibleBalance');
		const target = num(dash, 'targetBalance', 'totalTargetBalance');
		if (flex === 0 && target === 0) return [];
		return [
			{ label: 'Flexible Savings', value: flex, color: 'var(--chart-1)' },
			{ label: 'Target Savings', value: target, color: 'var(--chart-2)' }
		];
	});

	const columns: TableColumn<Record<string, unknown>>[] = [
		{ key: 'name', label: 'Plan Name' },
		{ key: 'owner', label: 'Customer' },
		{ key: 'type', label: 'Type' },
		{ key: 'balance', label: 'Balance', align: 'right' },
		{ key: 'status', label: 'Status' },
		{ key: 'maturity', label: 'Maturity' }
	];

	async function submitTier(e: SubmitEvent) {
		e.preventDefault();
		busy = true;
		try {
			await createInterestTier({
				savingProductType: Number(tierForm.savingProductType),
				minDays: Number(tierForm.minDays),
				maxDays: tierForm.maxDays ? Number(tierForm.maxDays) : undefined,
				interestRate: Number(tierForm.interestRate)
			});
			toast.success('Interest rate tier created.');
			tierOpen = false;
			await overview.refresh();
		} catch (err) {
			toast.error(err instanceof Error ? err.message : 'Failed to create tier');
		} finally {
			busy = false;
		}
	}

	async function handleDeleteTier(tierId: string) {
		busy = true;
		try {
			await deleteInterestTier({ tierId });
			toast.success('Interest tier removed.');
			await overview.refresh();
		} catch (err) {
			toast.error(err instanceof Error ? err.message : 'Failed to delete tier');
		} finally {
			busy = false;
		}
	}

	async function submitPenalty(e: SubmitEvent) {
		e.preventDefault();
		busy = true;
		try {
			await updatePenaltyRate({ penaltyRate: Number(penaltyRateInput) });
			toast.success('Early-break penalty rate updated.');
			await overview.refresh();
		} catch (err) {
			toast.error(err instanceof Error ? err.message : 'Failed to update penalty rate');
		} finally {
			busy = false;
		}
	}
</script>

<div class="motion-enter space-y-6">
	<PageHeader
		group="Finance & Treasury"
		title="AM Savings & Interest Tiers"
		description="Monitor Asset Matrix flexible/target savings, manage interest rate tiers, and configure early-break penalty rules."
		refreshing={overview.loading}
		onRefresh={() => overview.refresh()}
	>
		{#snippet actions()}
			<Button size="sm" class="btn-press" onclick={() => (tierOpen = true)}>
				Add Interest Tier
			</Button>
		{/snippet}
	</PageHeader>

	<section class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
		<KpiCard
			title="Total Active AM Savings"
			value={formatNaira(num(dash, 'totalActiveBalance', 'totalBalance', 'totalPrincipal'))}
			tone="success"
		/>
		<KpiCard
			title="Total Interest Accrued"
			value={formatNaira(
				num(interest, 'totalInterestAccrued', 'totalAccruedInterest', 'totalInterest')
			)}
			tone="info"
		/>
		<KpiCard title="Interest Rate Tiers" value={tiers.length} />
		<KpiCard
			title="Early-Break Penalty"
			value="{num(penalty, 'penaltyRate', 'rate', 'earlyBreakPenaltyRate')}%"
			tone="warning"
		/>
	</section>

	<section class="grid gap-4 lg:grid-cols-12">
		<DonutBreakdownChart
			class="lg:col-span-5"
			title="Flexible vs Target Principal"
			slices={savingsSlices}
			centerLabel="Principal"
			valueFormatter={formatNaira}
		/>

		<div class="surface-card rounded-xl p-4 sm:p-5 lg:col-span-7">
			<div class="mb-3 flex flex-wrap items-center justify-between gap-2">
				<h3 class="text-sm font-semibold">Interest Rate Tiers & Penalty Config</h3>
				<form class="flex items-center gap-2" onsubmit={submitPenalty}>
					<Input
						type="number"
						min="0"
						max="100"
						step="0.1"
						bind:value={penaltyRateInput}
						placeholder="Penalty %"
						class="h-8 w-24 text-xs"
						required
					/>
					<Button
						type="submit"
						size="sm"
						variant="outline"
						class="btn-press h-8 text-xs"
						disabled={busy}
					>
						Save Penalty %
					</Button>
				</form>
			</div>

			<div class="divide-border/70 divide-y">
				{#if tiers.length === 0}
					<p class="text-muted-foreground py-6 text-center text-xs">
						No interest tiers configured.
					</p>
				{:else}
					{#each tiers as t (field(t, 'id', 'Id'))}
						{@const tid = field(t, 'id', 'Id')}
						<div class="flex items-center justify-between gap-3 py-2.5 text-xs">
							<div>
								<p class="font-semibold">
									{num(t, 'savingProductType') === 1 ? 'Target Saving' : 'Flexible Saving'} ·
									{field(t, 'minDays')}–{field(t, 'maxDays') || '∞'} days
								</p>
								<p class="text-muted-foreground">Tier ID: {tid}</p>
							</div>
							<div class="flex items-center gap-2">
								<StatusBadge label="{field(t, 'interestRate', 'rate')}% p.a." tone="info" />
								<Button
									size="sm"
									variant="ghost"
									class="text-destructive h-7 text-xs"
									disabled={busy}
									onclick={() => handleDeleteTier(tid)}
								>
									Delete
								</Button>
							</div>
						</div>
					{/each}
				{/if}
			</div>
		</div>
	</section>

	<AdminDataTable
		rows={savings}
		{columns}
		loading={overview.loading}
		bind:search={keyword}
		bind:page
		searchPlaceholder="Search AM savings plans by name or user..."
		onSearchSubmit={() => (page = 1)}
	>
		{#snippet cell({ row, column })}
			{#if column.key === 'name'}
				<span class="font-medium">{field(row, 'name', 'savingName') || 'Saving Plan'}</span>
			{:else if column.key === 'owner'}
				{field(row, 'userName', 'userEmail', 'ownerName') || '—'}
			{:else if column.key === 'type'}
				{field(row, 'productTypeName', 'productType') || '—'}
			{:else if column.key === 'balance'}
				<span class="font-semibold">
					{formatNaira(num(row, 'balance', 'currentBalance', 'principal'))}
				</span>
			{:else if column.key === 'status'}
				{@const st = field(row, 'statusName', 'status') || 'Active'}
				<StatusBadge
					label={st}
					tone={st.toLowerCase().includes('active') ? 'success' : 'neutral'}
				/>
			{:else if column.key === 'maturity'}
				{formatDate(field(row, 'maturityDate', 'createdAt'))}
			{/if}
		{/snippet}
	</AdminDataTable>
</div>

<Dialog.Root bind:open={tierOpen}>
	<Dialog.Content class="sm:max-w-md">
		<Dialog.Header>
			<Dialog.Title>Create Interest Rate Tier</Dialog.Title>
		</Dialog.Header>
		<form class="space-y-3 py-2" onsubmit={submitTier}>
			<div class="space-y-1.5">
				<Label for="tier-type">Product Type</Label>
				<select
					id="tier-type"
					bind:value={tierForm.savingProductType}
					class="border-input bg-background h-9 w-full rounded-md border px-3 text-sm"
				>
					<option value="0">Flexible Saving (0)</option>
					<option value="1">Target Saving (1)</option>
				</select>
			</div>
			<div class="grid grid-cols-3 gap-2">
				<div class="space-y-1.5">
					<Label for="tier-min">Min Days</Label>
					<Input id="tier-min" type="number" bind:value={tierForm.minDays} required />
				</div>
				<div class="space-y-1.5">
					<Label for="tier-max">Max Days</Label>
					<Input id="tier-max" type="number" bind:value={tierForm.maxDays} />
				</div>
				<div class="space-y-1.5">
					<Label for="tier-rate">Rate (%)</Label>
					<Input
						id="tier-rate"
						type="number"
						step="0.1"
						bind:value={tierForm.interestRate}
						required
					/>
				</div>
			</div>
			<Dialog.Footer>
				<Button type="button" variant="outline" onclick={() => (tierOpen = false)}>Cancel</Button>
				<Button type="submit" class="btn-press" disabled={busy}>Create Tier</Button>
			</Dialog.Footer>
		</form>
	</Dialog.Content>
</Dialog.Root>
