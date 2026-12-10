<script lang="ts">
	import { toast } from 'svelte-sonner';
	import AdminDataTable, { type TableColumn } from '#lib/components/admin/AdminDataTable.svelte';
	import CopyButton from '#lib/components/admin/CopyButton.svelte';
	import DonutBreakdownChart from '#lib/components/admin/DonutBreakdownChart.svelte';
	import KpiCard from '#lib/components/admin/KpiCard.svelte';
	import PageHeader from '#lib/components/admin/PageHeader.svelte';
	import StatusBadge from '#lib/components/admin/StatusBadge.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import { formatDateTime, formatNaira } from '#lib/format.js';
	import {
		confirmManualPayment,
		confirmPaystackPayment,
		getPaymentsOverview
	} from '#lib/remote/finance.remote.js';

	let keyword = $state('');
	let page = $state(1);
	let busy = $state(false);

	const overview = $derived(
		getPaymentsOverview({ keyword: keyword || undefined, daysBack: 30, page, pageSize: 25 })
	);

	const payments = $derived(overview.current?.payments ?? []);
	const pendingCount = $derived(overview.current?.pendingCount ?? 0);
	const gateways = $derived(overview.current?.gateways ?? []);
	const paymentTypes = $derived(overview.current?.paymentTypes ?? []);
	const paymentStatuses = $derived(overview.current?.paymentStatuses ?? []);

	function field(obj: Record<string, unknown>, ...keys: string[]): string {
		for (const k of keys) {
			const v = obj[k] ?? obj[k[0].toLowerCase() + k.slice(1)];
			if (v !== undefined && v !== null && v !== '') return String(v);
		}
		return '';
	}

	const gatewayNameById = $derived.by(() => {
		const map: Record<string, string> = {};
		for (const gw of gateways) {
			const id = field(gw, 'Id', 'id');
			const name = field(gw, 'Name', 'Title', 'GatewayName');
			if (id && name) map[id] = name;
		}
		return map;
	});

	function resolveGateway(row: Record<string, unknown>): string {
		const direct = field(row, 'PaymentGatewayName', 'Gateway', 'PaymentTypeName');
		if (direct) return direct;
		const raw = field(row, 'PaymentGateway', 'paymentGateway');
		if (!raw) return '—';
		return gatewayNameById[raw] ?? raw;
	}

	function resolveStatus(row: Record<string, unknown>): string {
		const s = field(row, 'PaymentStatus', 'PaymentStatusName', 'StatusName', 'Status');
		if (s) return s;
		const hasPaid = row.HasPaid ?? row.hasPaid;
		if (hasPaid === true) return 'Paid';
		if (hasPaid === false) return 'Pending';
		return 'Pending';
	}

	const statusMix = $derived.by(() => {
		const counts: Record<string, number> = {};
		for (const p of payments) {
			const s = resolveStatus(p);
			counts[s] = (counts[s] ?? 0) + 1;
		}
		return Object.entries(counts).map(([label, value]) => ({ label, value }));
	});

	const columns: TableColumn<Record<string, unknown>>[] = [
		{ key: 'ref', label: 'Payment Ref' },
		{ key: 'user', label: 'Payer' },
		{ key: 'amount', label: 'Amount', align: 'right' },
		{ key: 'gateway', label: 'Gateway / Type' },
		{ key: 'status', label: 'Status' },
		{ key: 'date', label: 'Date' }
	];

	async function handlePaystack(id: string) {
		busy = true;
		try {
			await confirmPaystackPayment({ id });
			toast.success('Paystack payment verified and confirmed.');
			await overview.refresh();
		} catch (err) {
			toast.error(err instanceof Error ? err.message : 'Paystack confirmation failed');
		} finally {
			busy = false;
		}
	}

	async function handleManual(id: string, approve: boolean) {
		busy = true;
		try {
			await confirmManualPayment({ id, approve });
			toast.success(approve ? 'Manual payment confirmed.' : 'Manual payment rejected.');
			await overview.refresh();
		} catch (err) {
			toast.error(err instanceof Error ? err.message : 'Manual payment action failed');
		} finally {
			busy = false;
		}
	}
</script>

<div class="motion-enter space-y-6">
	<PageHeader
		group="Finance & Treasury"
		title="Payments & Gateways"
		description="Audit payment records, verify Paystack callbacks, and approve or reject manual bank-deposit payments."
		refreshing={overview.loading}
		onRefresh={() => overview.refresh()}
	/>

	<section class="grid gap-4 sm:grid-cols-3">
		<KpiCard
			title="Pending Payments (30d)"
			value={pendingCount}
			tone={pendingCount > 0 ? 'warning' : 'success'}
		/>
		<KpiCard title="Configured Gateways" value={gateways.length} />
		<KpiCard title="Payment Types" value={paymentTypes.length} />
	</section>

	<section class="grid gap-4 lg:grid-cols-12">
		<DonutBreakdownChart
			class="lg:col-span-5"
			title="Payment Status Breakdown"
			slices={statusMix}
			centerLabel="Payments"
		/>
		<div class="surface-card rounded-xl p-4 sm:p-5 lg:col-span-7">
			<h3 class="mb-3 text-sm font-semibold">Active Payment Gateways</h3>
			{#if gateways.length === 0}
				<p class="text-muted-foreground text-xs">No gateways returned.</p>
			{:else}
				<div class="grid gap-2.5 sm:grid-cols-2">
					{#each gateways as gw, idx (idx)}
						<div class="rounded-lg border p-3 text-xs">
							<p class="font-semibold">
								{field(gw, 'Name', 'Title', 'GatewayName') || `Gateway #${idx + 1}`}
							</p>
							<p class="text-muted-foreground mt-0.5 text-[11px]">
								{field(gw, 'Description', 'Code') || 'Available'}
							</p>
						</div>
					{/each}
				</div>
			{/if}
		</div>
	</section>

	<AdminDataTable
		rows={payments}
		{columns}
		loading={overview.loading}
		bind:search={keyword}
		bind:page
		hasMore={payments.length >= 25}
		onPageChange={(next) => (page = next)}
		searchPlaceholder="Search payment reference, email or order..."
		onSearchSubmit={() => (page = 1)}
	>
		{#snippet cell({ row, column })}
			{#if column.key === 'ref'}
				{@const ref = field(row, 'TransactionId', 'OrderId', 'Reference', 'Id')}
				<div class="flex items-center gap-1 font-mono">
					<span class="truncate">{ref || '—'}</span>
					{#if ref}
						<CopyButton value={ref} />
					{/if}
				</div>
			{:else if column.key === 'user'}
				{@const fullName = `${field(row, 'Firstname')} ${field(row, 'Surname')}`.trim()}
				{@const email = field(row, 'Email', 'CustomerName', 'UserFullName')}
				<div class="min-w-0">
					<p class="truncate font-medium">{fullName || email || '—'}</p>
					{#if fullName && email}
						<p class="text-muted-foreground truncate text-[11px]">{email}</p>
					{/if}
				</div>
			{:else if column.key === 'amount'}
				<span class="font-mono font-medium tabular-nums">
					{formatNaira(Number(field(row, 'Amount', 'TotalAmount') || 0))}
				</span>
			{:else if column.key === 'gateway'}
				{resolveGateway(row)}
			{:else if column.key === 'status'}
				{@const st = resolveStatus(row)}
				<StatusBadge
					label={st}
					tone={st.toLowerCase().includes('paid') ||
					st.toLowerCase().includes('confirm') ||
					st.toLowerCase().includes('succ') ||
					st.toLowerCase().includes('complet')
						? 'success'
						: st.toLowerCase().includes('fail') || st.toLowerCase().includes('declin')
							? 'danger'
							: 'warning'}
				/>
			{:else if column.key === 'date'}
				{formatDateTime(
					field(row, 'CreateDate', 'PaymentCompletedDate', 'CreatedDate', 'PaymentDate')
				)}
			{/if}
		{/snippet}

		{#snippet rowActions({ row })}
			{@const id = field(row, 'Id', 'id')}
			{#if id}
				<Button
					size="sm"
					variant="outline"
					class="btn-press h-7 text-xs"
					disabled={busy}
					onclick={() => handlePaystack(id)}
				>
					Verify Paystack
				</Button>
				<Button
					size="sm"
					class="btn-press h-7 text-xs"
					disabled={busy}
					onclick={() => handleManual(id, true)}
				>
					Confirm Manual
				</Button>
			{/if}
		{/snippet}
	</AdminDataTable>
</div>
