<script lang="ts">
	import { toast } from 'svelte-sonner';
	import AdminDataTable, { type TableColumn } from '#lib/components/admin/AdminDataTable.svelte';
	import HorizontalRankChart from '#lib/components/admin/HorizontalRankChart.svelte';
	import KpiCard from '#lib/components/admin/KpiCard.svelte';
	import PageHeader from '#lib/components/admin/PageHeader.svelte';
	import StatusBadge from '#lib/components/admin/StatusBadge.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import * as Tabs from '#lib/components/ui/tabs/index.js';
	import { formatDate, formatNaira } from '#lib/format.js';
	import {
		deleteInvestment,
		getCreditsAndInvestments,
		payInvestmentInterest,
		saveInvestment
	} from '#lib/remote/finance.remote.js';

	let keyword = $state('');
	let page = $state(1);
	let busy = $state(false);

	const dataQuery = $derived(
		getCreditsAndInvestments({ keyword: keyword || undefined, page, pageSize: 20 })
	);

	const credits = $derived(dataQuery.current?.credits ?? []);
	const overdue = $derived(dataQuery.current?.overdueCredits ?? []);
	const investments = $derived(dataQuery.current?.investments ?? []);
	const trending = $derived(dataQuery.current?.trendingInvestments ?? []);

	let createInvOpen = $state(false);
	let invForm = $state({
		title: '',
		amount: '5000',
		interest: '12',
		durationInMonths: '6',
		commencementDate: new Date().toISOString().slice(0, 10),
		closingDate: new Date(Date.now() + 30 * 86400_000).toISOString().slice(0, 10),
		summary: ''
	});

	function field(obj: Record<string, unknown>, ...keys: string[]): string {
		for (const k of keys) {
			const v = obj[k] ?? obj[k[0].toLowerCase() + k.slice(1)];
			if (v !== undefined && v !== null && v !== '') return String(v);
		}
		return '';
	}

	function num(obj: Record<string, unknown>, ...keys: string[]): number {
		const n = Number(field(obj, ...keys));
		return Number.isFinite(n) ? n : 0;
	}

	const trendingItems = $derived(
		trending.map((t) => ({
			label: field(t, 'Title', 'Name') || 'Investment',
			value: num(t, 'TotalInvested', 'Amount', 'Count', 'Interest'),
			hint: `Interest: ${field(t, 'Interest') || '0'}%`
		}))
	);

	const creditCols: TableColumn<Record<string, unknown>>[] = [
		{ key: 'user', label: 'Borrower' },
		{ key: 'amount', label: 'Credit Amount', align: 'right' },
		{ key: 'balance', label: 'Outstanding', align: 'right' },
		{ key: 'status', label: 'Status' },
		{ key: 'date', label: 'Due Date' }
	];

	async function submitInvestment(e: SubmitEvent) {
		e.preventDefault();
		busy = true;
		try {
			await saveInvestment({
				title: invForm.title,
				amount: Number(invForm.amount),
				interest: Number(invForm.interest),
				durationInMonths: Number(invForm.durationInMonths),
				commencementDate: invForm.commencementDate,
				closingDate: invForm.closingDate,
				summary: invForm.summary || undefined
			});
			toast.success('Investment product created.');
			createInvOpen = false;
			await dataQuery.refresh();
		} catch (err) {
			toast.error(err instanceof Error ? err.message : 'Failed to create investment');
		} finally {
			busy = false;
		}
	}

	async function handlePayInterest(id: number) {
		busy = true;
		try {
			await payInvestmentInterest({ investmentId: id, percentToPay: 100 });
			toast.success('Interest payout triggered.');
			await dataQuery.refresh();
		} catch (err) {
			toast.error(err instanceof Error ? err.message : 'Interest payout failed');
		} finally {
			busy = false;
		}
	}

	async function handleDeleteInv(id: number) {
		busy = true;
		try {
			await deleteInvestment({ id });
			toast.success('Investment deleted.');
			await dataQuery.refresh();
		} catch (err) {
			toast.error(err instanceof Error ? err.message : 'Delete failed');
		} finally {
			busy = false;
		}
	}
</script>

<div class="motion-enter space-y-6">
	<PageHeader
		group="Finance & Treasury"
		title="Credits & Investments"
		description="Track overdue credit facilities, create and manage investment offerings, and disburse investment interest."
		refreshing={dataQuery.loading}
		onRefresh={() => dataQuery.refresh()}
	>
		{#snippet actions()}
			<Button size="sm" class="btn-press" onclick={() => (createInvOpen = true)}>
				Create Investment
			</Button>
		{/snippet}
	</PageHeader>

	<section class="grid gap-4 sm:grid-cols-4">
		<KpiCard title="Credit Records" value={credits.length} />
		<KpiCard
			title="Overdue Credits"
			value={overdue.length}
			tone={overdue.length > 0 ? 'danger' : 'success'}
		/>
		<KpiCard title="Investment Offerings" value={investments.length} tone="info" />
		<KpiCard title="Trending Top 5" value={trending.length} />
	</section>

	<HorizontalRankChart
		title="Top 5 Trending Investments"
		subtitle="Highest-subscribed investment products"
		items={trendingItems}
		color="var(--chart-1)"
		valueFormatter={formatNaira}
	/>

	<Tabs.Root value="investments" class="space-y-4">
		<Tabs.List>
			<Tabs.Trigger value="investments">Investments ({investments.length})</Tabs.Trigger>
			<Tabs.Trigger value="credits">Credits ({credits.length})</Tabs.Trigger>
			<Tabs.Trigger value="overdue">Overdue ({overdue.length})</Tabs.Trigger>
		</Tabs.List>

		<Tabs.Content value="investments">
			<div class="surface-card overflow-hidden rounded-xl">
				<div class="divide-border/70 divide-y">
					{#if investments.length === 0}
						<p class="text-muted-foreground p-8 text-center text-xs">No investments found.</p>
					{:else}
						{#each investments as inv (field(inv, 'Id', 'id'))}
							{@const id = num(inv, 'Id', 'id')}
							<div class="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs">
								<div>
									<p class="font-semibold">{field(inv, 'Title', 'Name')}</p>
									<p class="text-muted-foreground">
										Unit: {formatNaira(num(inv, 'Amount'))} · Interest: {field(inv, 'Interest')}% ·
										{field(inv, 'DurationInMonths')} months · Closes {formatDate(
											field(inv, 'ClosingDate')
										)}
									</p>
								</div>
								<div class="flex items-center gap-2">
									<Button
										size="sm"
										variant="outline"
										class="btn-press h-7 text-xs"
										disabled={busy}
										onclick={() => handlePayInterest(id)}
									>
										Pay 100% Interest
									</Button>
									<Button
										size="sm"
										variant="destructive"
										class="btn-press h-7 text-xs"
										disabled={busy}
										onclick={() => handleDeleteInv(id)}
									>
										Delete
									</Button>
								</div>
							</div>
						{/each}
					{/if}
				</div>
			</div>
		</Tabs.Content>

		<Tabs.Content value="credits">
			<AdminDataTable
				rows={credits}
				columns={creditCols}
				loading={dataQuery.loading}
				bind:search={keyword}
				bind:page
				searchPlaceholder="Search borrower or reference..."
				onSearchSubmit={() => (page = 1)}
			>
				{#snippet cell({ row, column })}
					{#if column.key === 'user'}
						<span class="font-medium">
							{field(row, 'UserFullName', 'StudentName', 'Email') || '—'}
						</span>
					{:else if column.key === 'amount'}
						{formatNaira(num(row, 'Amount', 'TotalAmount'))}
					{:else if column.key === 'balance'}
						<span class="font-semibold">
							{formatNaira(num(row, 'Balance', 'AmountOwed', 'Outstanding'))}
						</span>
					{:else if column.key === 'status'}
						<StatusBadge label={field(row, 'StatusName', 'Status') || 'Active'} tone="info" />
					{:else if column.key === 'date'}
						{formatDate(field(row, 'DueDate', 'CreatedDate'))}
					{/if}
				{/snippet}
			</AdminDataTable>
		</Tabs.Content>

		<Tabs.Content value="overdue">
			<div class="surface-card overflow-hidden rounded-xl">
				<div class="divide-border/70 divide-y">
					{#if overdue.length === 0}
						<p class="text-muted-foreground p-8 text-center text-xs">No overdue credit accounts.</p>
					{:else}
						{#each overdue as item, idx (idx)}
							<div class="flex items-center justify-between gap-3 px-4 py-3 text-xs">
								<div>
									<p class="font-semibold">
										{field(item, 'UserFullName', 'StudentName', 'Email') || `Account #${idx + 1}`}
									</p>
									<p class="text-muted-foreground">Due {formatDate(field(item, 'DueDate'))}</p>
								</div>
								<StatusBadge
									label={formatNaira(num(item, 'Balance', 'AmountOwed', 'Amount'))}
									tone="danger"
								/>
							</div>
						{/each}
					{/if}
				</div>
			</div>
		</Tabs.Content>
	</Tabs.Root>
</div>

<Dialog.Root bind:open={createInvOpen}>
	<Dialog.Content class="sm:max-w-lg">
		<Dialog.Header>
			<Dialog.Title>Create Investment Offering</Dialog.Title>
		</Dialog.Header>
		<form class="space-y-3 py-2" onsubmit={submitInvestment}>
			<div class="space-y-1.5">
				<Label for="inv-title">Title</Label>
				<Input id="inv-title" bind:value={invForm.title} required />
			</div>
			<div class="grid grid-cols-3 gap-2">
				<div class="space-y-1.5">
					<Label for="inv-amt">Amount (NGN)</Label>
					<Input id="inv-amt" type="number" bind:value={invForm.amount} required />
				</div>
				<div class="space-y-1.5">
					<Label for="inv-int">Interest (%)</Label>
					<Input id="inv-int" type="number" step="0.1" bind:value={invForm.interest} required />
				</div>
				<div class="space-y-1.5">
					<Label for="inv-dur">Months</Label>
					<Input id="inv-dur" type="number" bind:value={invForm.durationInMonths} required />
				</div>
			</div>
			<div class="grid grid-cols-2 gap-2">
				<div class="space-y-1.5">
					<Label for="inv-start">Commencement Date</Label>
					<Input id="inv-start" type="date" bind:value={invForm.commencementDate} required />
				</div>
				<div class="space-y-1.5">
					<Label for="inv-close">Closing Date</Label>
					<Input id="inv-close" type="date" bind:value={invForm.closingDate} required />
				</div>
			</div>
			<div class="space-y-1.5">
				<Label for="inv-sum">Summary</Label>
				<Input id="inv-sum" bind:value={invForm.summary} />
			</div>
			<Dialog.Footer>
				<Button type="button" variant="outline" onclick={() => (createInvOpen = false)}>
					Cancel
				</Button>
				<Button type="submit" class="btn-press" disabled={busy}>Publish Investment</Button>
			</Dialog.Footer>
		</form>
	</Dialog.Content>
</Dialog.Root>
