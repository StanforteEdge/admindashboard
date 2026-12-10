<script lang="ts">
	import AreaTrendChart from '#lib/components/admin/AreaTrendChart.svelte';
	import BarComparisonChart from '#lib/components/admin/BarComparisonChart.svelte';
	import DonutBreakdownChart from '#lib/components/admin/DonutBreakdownChart.svelte';
	import HorizontalRankChart from '#lib/components/admin/HorizontalRankChart.svelte';
	import KpiCard from '#lib/components/admin/KpiCard.svelte';
	import PageHeader from '#lib/components/admin/PageHeader.svelte';
	import StatusBadge from '#lib/components/admin/StatusBadge.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Skeleton } from '#lib/components/ui/skeleton/index.js';
	import { formatCompact, formatNaira, formatNumber } from '#lib/format.js';
	import { getExecutiveOverview } from '#lib/remote/dashboard.remote.js';

	let selectedDays = $state(30);
	const overview = $derived(getExecutiveOverview({ days: selectedDays }));

	const data = $derived(overview.current);

	const healthChecks = $derived.by(() => {
		const h = data?.health;
		if (!h || typeof h !== 'object') return [];
		const checks = (h as Record<string, unknown>).checks ?? (h as Record<string, unknown>).Checks;
		if (Array.isArray(checks)) {
			return checks.map((c: Record<string, unknown>, idx) => ({
				name: String(c.name ?? c.Name ?? `Check ${idx + 1}`),
				status: String(c.status ?? c.Status ?? 'Unknown'),
				detail: String(c.detail ?? c.message ?? c.Detail ?? c.Message ?? '')
			}));
		}
		return Object.entries(h)
			.filter(([k]) => !['status', 'colour', 'checkedAt', 'checkFailed'].includes(k))
			.map(([k, v]) => {
				if (v && typeof v === 'object') {
					const obj = v as Record<string, unknown>;
					return {
						name: k,
						status: String(obj.status ?? obj.Status ?? 'OK'),
						detail: String(obj.message ?? obj.detail ?? '')
					};
				}
				return { name: k, status: String(v ?? 'OK'), detail: '' };
			});
	});

	const ledgerComparison = $derived(
		data
			? [
					{
						label: `${data.period.days}d Flow`,
						value: data.ledger.totalCredits,
						secondary: data.ledger.totalDebits
					}
				]
			: []
	);

	const savingsSlices = $derived.by(() => {
		if (!data) return [];
		const flex = data.savings.flexibleBalance;
		const target = data.savings.targetBalance;
		if (flex === 0 && target === 0 && data.savings.totalSavingsBalance > 0) {
			return [{ label: 'Total Active AM Savings', value: data.savings.totalSavingsBalance }];
		}
		return [
			{ label: 'Flexible Savings', value: flex, color: 'var(--chart-1)' },
			{ label: 'Target Savings', value: target, color: 'var(--chart-2)' }
		];
	});

	const accountMixSlices = $derived.by(() => {
		if (!data) return [];
		return [
			{
				label: 'Vendors w/ Student Acct',
				value: data.accounts.vendorWithStudent,
				color: 'var(--chart-1)'
			},
			{
				label: 'Vendors w/o Student Acct',
				value: data.accounts.vendorWithoutStudent,
				color: 'var(--chart-3)'
			}
		];
	});

	const orderFulfillmentSlices = $derived.by(() => {
		if (!data) return [];
		return [
			{ label: 'Completed (48h)', value: data.orders.completed48hCount, color: 'var(--chart-1)' },
			{ label: 'Latest (48h)', value: data.orders.latest48hCount, color: 'var(--chart-2)' },
			{ label: 'Pending Orders', value: data.orders.pendingCount, color: 'var(--chart-3)' }
		];
	});
</script>

<div class="motion-enter space-y-6">
	<PageHeader
		group="Overview"
		title="Operations Overview"
		description="Live Facity ledger throughput, AM Savings telemetry, order velocity, and operational queues"
		refreshing={overview.loading}
		onRefresh={() => overview.refresh()}
	>
		{#snippet actions()}
			<div class="bg-muted/60 inline-flex items-center rounded-lg border p-0.5">
				{#each [7, 30, 90] as d (d)}
					<Button
						size="sm"
						variant={selectedDays === d ? 'default' : 'ghost'}
						class="btn-press h-7 px-2.5 text-xs"
						onclick={() => (selectedDays = d)}
					>
						{d}d
					</Button>
				{/each}
			</div>
		{/snippet}
	</PageHeader>

	{#if overview.error}
		<div
			class="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-700 dark:text-red-300"
		>
			Failed to load executive overview: {overview.error.message}
		</div>
	{:else if !data && overview.loading}
		<div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
			{#each Array.from({ length: 5 }, (_, i) => i) as idx (idx)}
				<Skeleton class="h-28 rounded-xl" />
			{/each}
		</div>
		<div class="grid gap-4 lg:grid-cols-2">
			<Skeleton class="h-72 rounded-xl" />
			<Skeleton class="h-72 rounded-xl" />
		</div>
	{:else if data}
		<!-- Top KPI Strip -->
		<section class="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
			<KpiCard
				title="Ledger Credits ({data.period.days}d)"
				value={formatNaira(data.ledger.totalCredits)}
				subtitle="Debits: {formatNaira(data.ledger.totalDebits)}"
				badge="{formatCompact(data.ledger.entryCount)} entries"
				tone="success"
				href="/facity/ledger"
			/>
			<KpiCard
				title="AM Savings Pool"
				value={formatNaira(data.savings.totalSavingsBalance)}
				subtitle="Interest accrued: {formatNaira(data.savings.totalInterestAccrued)}"
				badge="{formatNumber(data.savings.activeCount)} active"
				tone="info"
				href="/finance/savings"
			/>
			<KpiCard
				title="Orders (Last 48h)"
				value={formatNumber(data.orders.latest48hCount)}
				subtitle="Completed: {formatNumber(data.orders.completed48hCount)}"
				badge="{formatNumber(data.orders.pendingCount)} pending"
				tone={data.orders.pendingCount > 0 ? 'warning' : 'success'}
				href="/commerce/orders"
			/>
			<KpiCard
				title="Pending Vendor Approvals"
				value={formatNumber(data.queues.pendingVendors)}
				subtitle="Self-registered Facity vendors"
				tone={data.queues.pendingVendors > 0 ? 'warning' : 'success'}
				badge={data.queues.pendingVendors > 0 ? 'Action needed' : 'Clear'}
				href="/facity/vendors"
			/>
			<KpiCard
				title="Transfer & Payment Queue"
				value={formatNumber(data.queues.bankTransferRequests + data.queues.pendingPayments)}
				subtitle="Transfers: {data.queues.bankTransferRequests} · Payments: {data.queues
					.pendingPayments}"
				tone={data.queues.bankTransferRequests + data.queues.pendingPayments > 0
					? 'warning'
					: 'neutral'}
				href="/finance/wallets"
			/>
		</section>

		<!-- Row 1 Charts: Order Velocity + Ledger Credits vs Debits -->
		<section class="grid gap-4 lg:grid-cols-12">
			<AreaTrendChart
				class="lg:col-span-7"
				title="7-Day Marketplace Order Velocity"
				subtitle="Daily order counts across all student & vendor storefronts"
				data={data.charts.orderTrend}
				primaryLabel="Orders"
				color="var(--chart-1)"
			/>
			<BarComparisonChart
				class="lg:col-span-5"
				title="Facity Ledger Inflow vs Outflow ({data.period.days}d)"
				subtitle="Gross credits vs debits (non-netted per finance standard)"
				data={ledgerComparison}
				primaryLabel="Total Credits"
				secondaryLabel="Total Debits"
				primaryColor="var(--chart-1)"
				secondaryColor="var(--chart-5)"
				valueFormatter={formatNaira}
			/>
		</section>

		<!-- Row 2 Charts: Top Schools + Top Products Comparison -->
		<section class="grid gap-4 lg:grid-cols-12">
			<HorizontalRankChart
				class="lg:col-span-5"
				title="Top Schools by Student Accounts"
				subtitle="Leading campus institutions on Facity"
				items={data.charts.topSchools}
				color="var(--chart-2)"
			/>
			<BarComparisonChart
				class="lg:col-span-7"
				title="Top Selling Products (Normal vs Credit)"
				subtitle="Order volume comparison over the past {data.period.days} days"
				data={data.charts.topProductsComparison}
				primaryLabel="Normal Orders"
				secondaryLabel="Credit Orders"
				primaryColor="var(--chart-1)"
				secondaryColor="var(--chart-3)"
			/>
		</section>

		<!-- Row 3 Charts: 3 Breakdown Donuts -->
		<section class="grid gap-4 md:grid-cols-3">
			<DonutBreakdownChart
				title="AM Savings Mix"
				subtitle="Flexible vs Target principal pools"
				slices={savingsSlices}
				centerLabel="Savings"
				valueFormatter={formatNaira}
			/>
			<DonutBreakdownChart
				title="Vendor & Student Account Mix"
				subtitle="Vendors linked to student profiles"
				slices={accountMixSlices}
				centerLabel="Vendors"
			/>
			<DonutBreakdownChart
				title="Order Fulfillment Split"
				subtitle="48-hour activity & pending backlog"
				slices={orderFulfillmentSlices}
				centerLabel="Orders"
			/>
		</section>

		<!-- Row 4: Operational Pending Queue & Facity Health Matrix -->
		<section class="grid gap-4 lg:grid-cols-12">
			<div class="surface-card rounded-xl p-4 sm:p-5 lg:col-span-7">
				<div class="mb-3 flex items-center justify-between">
					<div>
						<h3 class="text-foreground text-sm font-medium">Operational Action Queue</h3>
						<p class="text-muted-foreground text-xs">
							Pending items requiring administrative review across modules
						</p>
					</div>
				</div>
				<div class="divide-border/70 divide-y">
					{#each [{ label: 'Self-registered vendors awaiting school assignment', count: data.queues.pendingVendors, href: '/facity/vendors' }, { label: 'Smart card requests pending processing or pickup', count: data.queues.pendingSmartCards, href: '/users/smart-cards' }, { label: 'Bank transfer withdrawal requests', count: data.queues.bankTransferRequests, href: '/finance/wallets' }, { label: 'Pending marketplace payments', count: data.queues.pendingPayments, href: '/finance/payments' }, { label: 'Pending marketplace orders', count: data.queues.pendingOrders, href: '/commerce/orders' }, { label: 'Pending career assessments & mentoring responses', count: data.queues.pendingCareerAssessments + data.queues.pendingMentoring, href: '/campus/learning' }] as row (row.label)}
						<a
							href={row.href}
							class="hover:bg-muted/40 -mx-2 flex items-center justify-between gap-3 rounded-md px-2 py-2.5 text-xs no-underline transition-colors"
						>
							<span class="text-foreground font-medium">{row.label}</span>
							<span class="inline-flex shrink-0 items-center gap-2 font-mono text-xs tabular-nums">
								{#if row.count > 0}
									<span class="size-1.5 rounded-full bg-amber-500" aria-hidden="true"></span>
									<span class="text-foreground font-medium">{formatNumber(row.count)}</span>
								{:else}
									<span class="text-muted-foreground">{formatNumber(row.count)}</span>
								{/if}
							</span>
						</a>
					{/each}
				</div>
			</div>

			<div class="surface-card rounded-xl p-4 sm:p-5 lg:col-span-5">
				<div class="mb-3 flex items-center justify-between">
					<div>
						<h3 class="text-foreground text-sm font-medium">Facity Health Matrix</h3>
						<p class="text-muted-foreground text-xs">
							Live subsystem telemetry from <code>/api/facity/health</code>
						</p>
					</div>
					<a href="/facity/health" class="text-secondary text-xs font-medium hover:underline">
						Inspect
					</a>
				</div>
				{#if healthChecks.length === 0}
					<p class="text-muted-foreground text-xs">
						Overall status: <strong class="text-foreground">
							{String((data.health as Record<string, unknown> | null)?.status ?? 'Green')}
						</strong>
					</p>
				{:else}
					<div class="space-y-2">
						{#each healthChecks.slice(0, 8) as check (check.name)}
							{@const st = check.status.toLowerCase()}
							<div
								class="border-border/70 flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs"
							>
								<div class="min-w-0">
									<p class="text-foreground truncate font-medium">{check.name}</p>
									{#if check.detail}
										<p class="text-muted-foreground truncate text-[11px]">{check.detail}</p>
									{/if}
								</div>
								<StatusBadge
									label={check.status}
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
		</section>
	{/if}
</div>
