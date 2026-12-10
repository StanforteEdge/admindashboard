<script lang="ts">
	import { toast } from 'svelte-sonner';
	import AdminDataTable, { type TableColumn } from '#lib/components/admin/AdminDataTable.svelte';
	import CopyButton from '#lib/components/admin/CopyButton.svelte';
	import DonutBreakdownChart from '#lib/components/admin/DonutBreakdownChart.svelte';
	import KpiCard from '#lib/components/admin/KpiCard.svelte';
	import PageHeader from '#lib/components/admin/PageHeader.svelte';
	import StatusBadge from '#lib/components/admin/StatusBadge.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import * as Tabs from '#lib/components/ui/tabs/index.js';
	import { formatDateTime, formatNaira } from '#lib/format.js';
	import {
		approveOrRejectBankTransfer,
		fundClientWallet,
		getWalletsOverview,
		lookupAssetMatrixAccount,
		queryAssetMatrixTransfer,
		retryWalletTransaction
	} from '#lib/remote/finance.remote.js';

	let keyword = $state('');
	let page = $state(1);
	const overview = $derived(
		getWalletsOverview({ keyword: keyword || undefined, daysBack: 30, page, pageSize: 25 })
	);

	const transactions = $derived(overview.current?.transactions ?? []);
	const bankTransfers = $derived(overview.current?.bankTransfers ?? []);
	const transferRequestCount = $derived(overview.current?.transferRequestCount ?? 0);
	const amBalance = $derived(overview.current?.assetMatrixBalance);
	const amBanks = $derived(overview.current?.assetMatrixBanks ?? []);

	let fundOpen = $state(false);
	let fundEmail = $state('');
	let fundAmount = $state('');
	let busy = $state(false);

	let amAccountLookup = $state('');
	let amAccountResult = $state<Record<string, unknown> | null>(null);
	let amSettlementAcct = $state('');
	let amPaymentRef = $state('');
	let amQueryResult = $state<Record<string, unknown> | null>(null);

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
		const s = field(obj, ...keys);
		const n = Number(s);
		return Number.isFinite(n) ? n : 0;
	}

	const txTypeBreakdown = $derived.by(() => {
		const counts: Record<string, number> = {};
		for (const tx of transactions) {
			const label = field(tx, 'TransactionTypeName', 'Type', 'StatusName', 'Status') || 'Other';
			counts[label] = (counts[label] ?? 0) + 1;
		}
		return Object.entries(counts).map(([label, value]) => ({ label, value }));
	});

	const txColumns: TableColumn<Record<string, unknown>>[] = [
		{ key: 'ref', label: 'Reference' },
		{ key: 'user', label: 'Customer' },
		{ key: 'amount', label: 'Amount', align: 'right' },
		{ key: 'status', label: 'Status' },
		{ key: 'date', label: 'Timestamp' }
	];

	async function handleTransferDecision(id: string, approve: boolean) {
		busy = true;
		try {
			await approveOrRejectBankTransfer({ walletTransactionId: id, approve });
			toast.success(approve ? 'Bank transfer approved.' : 'Bank transfer rejected.');
			await overview.refresh();
		} catch (err) {
			toast.error(err instanceof Error ? err.message : 'Decision failed');
		} finally {
			busy = false;
		}
	}

	async function handleRetry(id: string) {
		busy = true;
		try {
			await retryWalletTransaction({ id });
			toast.success('Retry triggered for uncompleted transaction.');
			await overview.refresh();
		} catch (err) {
			toast.error(err instanceof Error ? err.message : 'Retry failed');
		} finally {
			busy = false;
		}
	}

	async function submitFundClient(e: SubmitEvent) {
		e.preventDefault();
		busy = true;
		try {
			await fundClientWallet({ emailAddress: fundEmail, amount: Number(fundAmount) });
			toast.success('Client wallet funded.');
			fundOpen = false;
			fundEmail = '';
			fundAmount = '';
			await overview.refresh();
		} catch (err) {
			toast.error(err instanceof Error ? err.message : 'Failed to fund client wallet');
		} finally {
			busy = false;
		}
	}

	async function submitLookupAccount(e: SubmitEvent) {
		e.preventDefault();
		busy = true;
		try {
			amAccountResult = await lookupAssetMatrixAccount({ accountNumber: amAccountLookup });
		} catch (err) {
			toast.error(err instanceof Error ? err.message : 'Lookup failed');
		} finally {
			busy = false;
		}
	}

	async function submitQueryTransfer(e: SubmitEvent) {
		e.preventDefault();
		busy = true;
		try {
			amQueryResult = await queryAssetMatrixTransfer({
				settlementAccountNumber: amSettlementAcct,
				paymentReference: amPaymentRef
			});
		} catch (err) {
			toast.error(err instanceof Error ? err.message : 'Transfer query failed');
		} finally {
			busy = false;
		}
	}
</script>

<div class="motion-enter space-y-6">
	<PageHeader
		group="Finance & Treasury"
		title="Wallets & Bank Transfers"
		description="Inspect 9PSB and Asset Matrix wallet transactions, approve/reject bank transfers, and query global treasury balances."
		refreshing={overview.loading}
		onRefresh={() => overview.refresh()}
	>
		{#snippet actions()}
			<Button size="sm" class="btn-press" onclick={() => (fundOpen = true)}>
				Fund Client Wallet
			</Button>
		{/snippet}
	</PageHeader>

	<section class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
		<KpiCard
			title="Asset Matrix Global Balance"
			value={formatNaira(num(amBalance, 'balance', 'availableBalance', 'ledgerBalance', 'data'))}
			tone="success"
			subtitle="Live provider pool"
		/>
		<KpiCard
			title="Bank Transfer Requests"
			value={transferRequestCount}
			tone={transferRequestCount > 0 ? 'warning' : 'success'}
			badge={transferRequestCount > 0 ? 'Pending Approval' : 'Clear'}
		/>
		<KpiCard title="Loaded Wallet Transactions" value={transactions.length} />
		<KpiCard
			title="Asset Matrix Banks"
			value={amBanks.length}
			subtitle="Supported settlement banks"
		/>
	</section>

	<section class="grid gap-4 lg:grid-cols-12">
		<DonutBreakdownChart
			class="lg:col-span-5"
			title="Wallet Transaction Mix"
			subtitle="Breakdown across current transaction page"
			slices={txTypeBreakdown}
			centerLabel="Txns"
		/>
		<div class="surface-card rounded-xl p-4 sm:p-5 lg:col-span-7">
			<h3 class="text-sm font-semibold">Asset Matrix Diagnostics</h3>
			<p class="text-muted-foreground mb-3 text-xs">
				Verify individual virtual account balances or query upstream settlement transfer references.
			</p>
			<div class="grid gap-4 sm:grid-cols-2">
				<form class="space-y-2" onsubmit={submitLookupAccount}>
					<Label for="am-acct" class="text-xs">Individual Account Balance</Label>
					<div class="flex gap-2">
						<Input
							id="am-acct"
							bind:value={amAccountLookup}
							placeholder="Account number"
							class="h-8 text-xs"
							required
						/>
						<Button
							type="submit"
							size="sm"
							variant="secondary"
							class="btn-press h-8 text-xs"
							disabled={busy}
						>
							Check
						</Button>
					</div>
					{#if amAccountResult}
						<pre
							class="bg-muted/50 max-h-28 overflow-auto rounded p-2 font-mono text-[10px]">{JSON.stringify(
								amAccountResult,
								null,
								2
							)}</pre>
					{/if}
				</form>

				<form class="space-y-2" onsubmit={submitQueryTransfer}>
					<Label for="am-settle" class="text-xs">Query Transfer Status</Label>
					<Input
						id="am-settle"
						bind:value={amSettlementAcct}
						placeholder="Settlement account number"
						class="h-8 text-xs"
						required
					/>
					<div class="flex gap-2">
						<Input
							bind:value={amPaymentRef}
							placeholder="Payment reference"
							class="h-8 text-xs"
							required
						/>
						<Button
							type="submit"
							size="sm"
							variant="secondary"
							class="btn-press h-8 text-xs"
							disabled={busy}
						>
							Query
						</Button>
					</div>
					{#if amQueryResult}
						<pre
							class="bg-muted/50 max-h-28 overflow-auto rounded p-2 font-mono text-[10px]">{JSON.stringify(
								amQueryResult,
								null,
								2
							)}</pre>
					{/if}
				</form>
			</div>
		</div>
	</section>

	<Tabs.Root value="transactions" class="space-y-4">
		<Tabs.List>
			<Tabs.Trigger value="transactions">Wallet Transactions ({transactions.length})</Tabs.Trigger>
			<Tabs.Trigger value="transfers">Bank Transfer Requests ({bankTransfers.length})</Tabs.Trigger>
		</Tabs.List>

		<Tabs.Content value="transactions">
			<AdminDataTable
				rows={transactions}
				columns={txColumns}
				loading={overview.loading}
				bind:search={keyword}
				bind:page
				searchPlaceholder="Search transactions by reference, email or narration..."
				onSearchSubmit={() => (page = 1)}
			>
				{#snippet cell({ row, column })}
					{#if column.key === 'ref'}
						{@const ref = field(row, 'Reference', 'TransactionReference', 'Id')}
						<div class="flex items-center gap-1 font-mono">
							<span class="truncate">{ref || '—'}</span>
							{#if ref}
								<CopyButton value={ref} />
							{/if}
						</div>
					{:else if column.key === 'user'}
						{field(row, 'UserFullName', 'CustomerName', 'Email', 'AccountName') || '—'}
					{:else if column.key === 'amount'}
						<span class="font-semibold">{formatNaira(num(row, 'Amount', 'Value'))}</span>
					{:else if column.key === 'status'}
						{@const st = field(row, 'StatusName', 'Status') || 'Unknown'}
						<StatusBadge
							label={st}
							tone={st.toLowerCase().includes('fail') || st.toLowerCase().includes('reject')
								? 'danger'
								: st.toLowerCase().includes('pend')
									? 'warning'
									: 'success'}
						/>
					{:else if column.key === 'date'}
						{formatDateTime(field(row, 'CreatedDate', 'TransactionDate', 'Date'))}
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
							onclick={() => handleRetry(id)}
						>
							Retry
						</Button>
					{/if}
				{/snippet}
			</AdminDataTable>
		</Tabs.Content>

		<Tabs.Content value="transfers">
			<div class="surface-card overflow-hidden rounded-xl">
				<div class="divide-border/70 divide-y">
					{#if bankTransfers.length === 0}
						<p class="text-muted-foreground p-8 text-center text-xs">
							No bank transfer requests found.
						</p>
					{:else}
						{#each bankTransfers as req (field(req, 'Id', 'id'))}
							{@const id = field(req, 'Id', 'id')}
							<div class="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs">
								<div>
									<p class="font-semibold">
										{field(req, 'AccountName', 'UserFullName', 'Email') || 'Transfer Request'} ·
										{formatNaira(num(req, 'Amount'))}
									</p>
									<p class="text-muted-foreground font-mono text-[11px]">
										{field(req, 'AccountNumber')} · {field(req, 'BankName')} · {formatDateTime(
											field(req, 'CreatedDate')
										)}
									</p>
								</div>
								<div class="flex items-center gap-2">
									<Button
										size="sm"
										variant="outline"
										class="btn-press h-7 text-xs"
										disabled={busy}
										onclick={() => handleTransferDecision(id, false)}
									>
										Reject
									</Button>
									<Button
										size="sm"
										class="btn-press h-7 text-xs"
										disabled={busy}
										onclick={() => handleTransferDecision(id, true)}
									>
										Approve
									</Button>
								</div>
							</div>
						{/each}
					{/if}
				</div>
			</div>
		</Tabs.Content>
	</Tabs.Root>
</div>

<Dialog.Root bind:open={fundOpen}>
	<Dialog.Content class="sm:max-w-md">
		<Dialog.Header>
			<Dialog.Title>Fund Client Wallet</Dialog.Title>
			<Dialog.Description>
				Credits a user's Facity wallet directly via <code>POST /api/Wallet/FundClientWallet</code>.
			</Dialog.Description>
		</Dialog.Header>
		<form class="space-y-3 py-2" onsubmit={submitFundClient}>
			<div class="space-y-1.5">
				<Label for="fc-email">User Email Address</Label>
				<Input id="fc-email" type="email" bind:value={fundEmail} required />
			</div>
			<div class="space-y-1.5">
				<Label for="fc-amt">Amount (NGN)</Label>
				<Input id="fc-amt" type="number" min="1" step="0.01" bind:value={fundAmount} required />
			</div>
			<Dialog.Footer>
				<Button type="button" variant="outline" onclick={() => (fundOpen = false)}>Cancel</Button>
				<Button type="submit" class="btn-press" disabled={busy}>Credit Wallet</Button>
			</Dialog.Footer>
		</form>
	</Dialog.Content>
</Dialog.Root>
