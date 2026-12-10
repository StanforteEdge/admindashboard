<script lang="ts">
	import { toast } from 'svelte-sonner';
	import KpiCard from '#lib/components/admin/KpiCard.svelte';
	import PageHeader from '#lib/components/admin/PageHeader.svelte';
	import StatusBadge from '#lib/components/admin/StatusBadge.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import { Skeleton } from '#lib/components/ui/skeleton/index.js';
	import { formatDateTime } from '#lib/format.js';
	import { checkBaseAccount, fundBaseAccount, getFacityHealth } from '#lib/remote/facity.remote.js';

	const healthQuery = getFacityHealth();
	let checkingBase = $state(false);
	let fundingBase = $state(false);
	let fundAmount = $state('10000');
	let fundNarration = $state('Admin QA test base account top-up');
	let lastBaseResult = $state<Record<string, unknown> | null>(null);

	const health = $derived(healthQuery.current ?? {});
	const overallStatus = $derived(String(health.status ?? health.overallStatus ?? 'Unknown'));
	const overallTone = $derived.by(() => {
		const s = overallStatus.toLowerCase();
		if (s.includes('red') || s.includes('fail') || s.includes('unhealthy'))
			return 'danger' as const;
		if (s.includes('amber') || s.includes('warn') || s.includes('degraded'))
			return 'warning' as const;
		return 'success' as const;
	});

	const checksList = $derived.by(() => {
		const raw = health.checks ?? health.Checks;
		if (Array.isArray(raw)) {
			return raw.map((c: Record<string, unknown>, idx) => ({
				name: String(c.name ?? c.Name ?? `Subsystem ${idx + 1}`),
				status: String(c.status ?? c.Status ?? 'Unknown'),
				detail: String(c.detail ?? c.message ?? c.description ?? ''),
				colour: String(c.colour ?? ''),
				checkedAt: String(c.checkedAt ?? '')
			}));
		}
		return Object.entries(health)
			.filter(([k]) => !['status', 'colour', 'checkedAt', 'checkFailed'].includes(k))
			.map(([k, v]) => {
				if (v && typeof v === 'object') {
					const obj = v as Record<string, unknown>;
					return {
						name: k,
						status: String(obj.status ?? obj.Status ?? 'OK'),
						detail: String(obj.message ?? obj.detail ?? JSON.stringify(obj)),
						colour: String(obj.colour ?? ''),
						checkedAt: String(obj.checkedAt ?? '')
					};
				}
				return { name: k, status: String(v ?? 'OK'), detail: '', colour: '', checkedAt: '' };
			});
	});

	async function runBaseCheck() {
		checkingBase = true;
		try {
			lastBaseResult = await checkBaseAccount();
			await healthQuery.refresh();
			toast.success('Base account check completed.');
		} catch (err) {
			toast.error(err instanceof Error ? err.message : 'Base account check failed');
		} finally {
			checkingBase = false;
		}
	}

	async function submitFundBase(e: SubmitEvent) {
		e.preventDefault();
		const amt = Number(fundAmount);
		if (!Number.isFinite(amt) || amt <= 0) {
			toast.error('Enter a valid positive amount.');
			return;
		}
		fundingBase = true;
		try {
			lastBaseResult = await fundBaseAccount({
				amount: amt,
				narration: fundNarration
			});
			await healthQuery.refresh();
			toast.success('Base account funding request submitted.');
		} catch (err) {
			toast.error(err instanceof Error ? err.message : 'Base account funding refused');
		} finally {
			fundingBase = false;
		}
	}
</script>

<div class="motion-enter space-y-6">
	<PageHeader
		group="Facity Operations"
		title="System Health & Base Account"
		description="Inspect live Facity checks, trigger immediate base-account verification, and simulate non-production base inflows."
		refreshing={healthQuery.loading}
		onRefresh={() => healthQuery.refresh()}
	>
		{#snippet actions()}
			<Button class="btn-press" size="sm" disabled={checkingBase} onclick={runBaseCheck}>
				{checkingBase ? 'Checking...' : 'Check Base Account Now'}
			</Button>
		{/snippet}
	</PageHeader>

	{#if healthQuery.error}
		<div
			class="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-700 dark:text-red-300"
		>
			{healthQuery.error.message}
		</div>
	{:else if healthQuery.loading && !healthQuery.current}
		<div class="grid gap-4 sm:grid-cols-3">
			{#each [1, 2, 3] as idx (idx)}
				<Skeleton class="h-24 rounded-xl" />
			{/each}
		</div>
	{:else}
		<section class="grid gap-4 sm:grid-cols-3">
			<KpiCard
				title="Overall System Health"
				value={overallStatus}
				badge={overallStatus}
				tone={overallTone}
				subtitle={health.checkedAt
					? `Checked ${formatDateTime(String(health.checkedAt))}`
					: 'Live check'}
			/>
			<KpiCard
				title="Reported Subsystems"
				value={checksList.length}
				subtitle="Active checks returned by /api/facity/health"
			/>
			<KpiCard
				title="Non-Production Guard"
				value="Active"
				badge="Environment-enforced"
				tone="info"
				subtitle="Fund base account is refused in production"
			/>
		</section>

		<section class="grid gap-4 lg:grid-cols-12">
			<div class="surface-card rounded-xl p-5 lg:col-span-7">
				<div class="mb-4 flex items-center justify-between">
					<h3 class="text-foreground text-sm font-semibold">Subsystem Diagnostics</h3>
					<StatusBadge label={overallStatus} tone={overallTone} />
				</div>
				{#if checksList.length === 0}
					<pre
						class="bg-muted/50 max-h-80 overflow-auto rounded-lg p-3 font-mono text-xs">{JSON.stringify(
							health,
							null,
							2
						)}</pre>
				{:else}
					<div class="space-y-2.5">
						{#each checksList as item (item.name)}
							{@const st = item.status.toLowerCase()}
							<div
								class="border-border/70 flex items-start justify-between gap-3 rounded-lg border p-3 text-xs"
							>
								<div class="min-w-0 space-y-0.5">
									<p class="text-foreground font-semibold">{item.name}</p>
									{#if item.detail}
										<p class="text-muted-foreground break-words">{item.detail}</p>
									{/if}
									{#if item.checkedAt}
										<p class="text-muted-foreground text-[11px]">
											Checked {formatDateTime(item.checkedAt)}
										</p>
									{/if}
								</div>
								<StatusBadge
									label={item.status}
									tone={st.includes('red') || st.includes('fail') || st.includes('unhealthy')
										? 'danger'
										: st.includes('amber') || st.includes('warn') || st.includes('degraded')
											? 'warning'
											: 'success'}
								/>
							</div>
						{/each}
					</div>
				{/if}
			</div>

			<div class="space-y-4 lg:col-span-5">
				<div class="surface-card rounded-xl p-5">
					<h3 class="text-foreground text-sm font-semibold">Fund Base Account (Non-Production)</h3>
					<p class="text-muted-foreground mt-1 text-xs">
						Triggers simulated inflow webhook on the Facity base account. Refused in production by
						the service gateway.
					</p>
					<form class="mt-4 space-y-3" onsubmit={submitFundBase}>
						<div class="space-y-1.5">
							<Label for="base-amount">Amount (NGN)</Label>
							<Input
								id="base-amount"
								type="number"
								min="1"
								step="0.01"
								bind:value={fundAmount}
								required
							/>
						</div>
						<div class="space-y-1.5">
							<Label for="base-narration">Narration</Label>
							<Input
								id="base-narration"
								bind:value={fundNarration}
								placeholder="Reason for test funding"
							/>
						</div>
						<Button type="submit" class="btn-press w-full" disabled={fundingBase}>
							{fundingBase ? 'Submitting inflow...' : 'Simulate Base Account Funding'}
						</Button>
					</form>
				</div>

				{#if lastBaseResult}
					<div class="surface-card rounded-xl p-4">
						<p class="text-foreground mb-2 text-xs font-semibold">Latest Operation Response</p>
						<pre
							class="bg-muted/50 max-h-48 overflow-auto rounded-lg p-2.5 font-mono text-[11px]">{JSON.stringify(
								lastBaseResult,
								null,
								2
							)}</pre>
					</div>
				{/if}
			</div>
		</section>
	{/if}
</div>
