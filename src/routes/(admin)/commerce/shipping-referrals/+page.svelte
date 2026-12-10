<script lang="ts">
	import { toast } from 'svelte-sonner';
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
		createReferralAward,
		createShippingDetail,
		deleteShippingDetail,
		getShippingAndReferrals,
		referralAwardAction
	} from '#lib/remote/commerce.remote.js';

	let busy = $state(false);
	const dataQuery = getShippingAndReferrals({ page: 1, pageSize: 25 });

	const shipping = $derived(dataQuery.current?.shippingDetails ?? []);
	const awards = $derived(dataQuery.current?.awards ?? []);
	const referrals = $derived(dataQuery.current?.referrals ?? []);
	const awardActions = $derived(dataQuery.current?.awardActions ?? []);

	let shipOpen = $state(false);
	let shipForm = $state({ name: '', deliveryAmount: '1500' });

	let awardOpen = $state(false);
	let awardForm = $state({
		awardTitle: '',
		awardAction: '0',
		amount: '500',
		startDateIsoString: new Date().toISOString().slice(0, 10),
		endDateIsoString: new Date(Date.now() + 30 * 86400_000).toISOString().slice(0, 10),
		isCash: true,
		hasRaffleDraw: false
	});

	function field(obj: Record<string, unknown>, ...keys: string[]): string {
		for (const k of keys) {
			const v = obj[k] ?? obj[k[0].toLowerCase() + k.slice(1)];
			if (v !== undefined && v !== null && v !== '') return String(v);
		}
		return '';
	}

	async function submitShipping(e: SubmitEvent) {
		e.preventDefault();
		busy = true;
		try {
			await createShippingDetail({
				name: shipForm.name,
				deliveryAmount: Number(shipForm.deliveryAmount),
				enableWeightOption: false,
				includeCappedKG: false,
				hasCappedAmount: false
			});
			toast.success('Shipping zone created.');
			shipOpen = false;
			shipForm = { name: '', deliveryAmount: '1500' };
			await dataQuery.refresh();
		} catch (err) {
			toast.error(err instanceof Error ? err.message : 'Failed to create shipping detail');
		} finally {
			busy = false;
		}
	}

	async function handleDeleteShipping(id: number) {
		busy = true;
		try {
			await deleteShippingDetail({ id });
			toast.success('Shipping rule deleted.');
			await dataQuery.refresh();
		} catch (err) {
			toast.error(err instanceof Error ? err.message : 'Delete failed');
		} finally {
			busy = false;
		}
	}

	async function submitAward(e: SubmitEvent) {
		e.preventDefault();
		busy = true;
		try {
			await createReferralAward({
				awardTitle: awardForm.awardTitle,
				awardAction: Number(awardForm.awardAction),
				amount: Number(awardForm.amount),
				startDateIsoString: awardForm.startDateIsoString,
				endDateIsoString: awardForm.endDateIsoString,
				isCash: awardForm.isCash,
				hasRaffleDraw: awardForm.hasRaffleDraw,
				isActive: true
			});
			toast.success('Referral award created.');
			awardOpen = false;
			await dataQuery.refresh();
		} catch (err) {
			toast.error(err instanceof Error ? err.message : 'Failed to create award');
		} finally {
			busy = false;
		}
	}

	async function handleAwardAction(id: string, action: 'suspend' | 'activate' | 'delete') {
		busy = true;
		try {
			await referralAwardAction({ id, action });
			toast.success(`Referral award ${action} completed.`);
			await dataQuery.refresh();
		} catch (err) {
			toast.error(err instanceof Error ? err.message : 'Action failed');
		} finally {
			busy = false;
		}
	}
</script>

<div class="motion-enter space-y-6">
	<PageHeader
		group="Marketplace"
		title="Shipping & Referrals"
		description="Configure shipping rate rules and manage referral award campaigns."
		refreshing={dataQuery.loading}
		onRefresh={() => dataQuery.refresh()}
	>
		{#snippet actions()}
			<Button variant="outline" size="sm" class="btn-press" onclick={() => (shipOpen = true)}>
				Add Shipping Rule
			</Button>
			<Button size="sm" class="btn-press" onclick={() => (awardOpen = true)}>
				Create Referral Award
			</Button>
		{/snippet}
	</PageHeader>

	<section class="grid gap-4 sm:grid-cols-3">
		<KpiCard title="Shipping Rules" value={shipping.length} />
		<KpiCard title="Referral Awards" value={awards.length} tone="info" />
		<KpiCard title="Tracked Referrals" value={referrals.length} tone="success" />
	</section>

	<Tabs.Root value="shipping" class="space-y-4">
		<Tabs.List>
			<Tabs.Trigger value="shipping">Shipping Rules ({shipping.length})</Tabs.Trigger>
			<Tabs.Trigger value="awards">Referral Awards ({awards.length})</Tabs.Trigger>
			<Tabs.Trigger value="referrals">Referrals ({referrals.length})</Tabs.Trigger>
		</Tabs.List>

		<Tabs.Content value="shipping">
			<div class="surface-card overflow-hidden rounded-xl">
				<div class="divide-border/70 divide-y">
					{#if shipping.length === 0}
						<p class="text-muted-foreground p-8 text-center text-xs">
							No shipping details configured.
						</p>
					{:else}
						{#each shipping as item (field(item, 'Id', 'id'))}
							{@const id = Number(field(item, 'Id', 'id') || 0)}
							<div class="flex items-center justify-between gap-3 px-4 py-3 text-xs">
								<div>
									<p class="font-semibold">{field(item, 'Name')}</p>
									<p class="text-muted-foreground">
										Delivery Fee: {formatNaira(Number(field(item, 'DeliveryAmount') || 0))}
									</p>
								</div>
								<Button
									size="sm"
									variant="destructive"
									class="btn-press h-7 text-xs"
									disabled={busy}
									onclick={() => handleDeleteShipping(id)}
								>
									Delete
								</Button>
							</div>
						{/each}
					{/if}
				</div>
			</div>
		</Tabs.Content>

		<Tabs.Content value="awards">
			<div class="surface-card overflow-hidden rounded-xl">
				<div class="divide-border/70 divide-y">
					{#if awards.length === 0}
						<p class="text-muted-foreground p-8 text-center text-xs">
							No referral awards configured.
						</p>
					{:else}
						{#each awards as aw (field(aw, 'Id', 'id'))}
							{@const id = field(aw, 'Id', 'id')}
							{@const active = Boolean(aw.IsActive ?? aw.isActive)}
							<div class="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs">
								<div>
									<p class="font-semibold">{field(aw, 'AwardTitle', 'Title')}</p>
									<p class="text-muted-foreground">
										Reward: {formatNaira(Number(field(aw, 'Amount') || 0))} · {formatDate(
											field(aw, 'StartDate')
										)} → {formatDate(field(aw, 'EndDate'))}
									</p>
								</div>
								<div class="flex items-center gap-2">
									<StatusBadge
										label={active ? 'Active' : 'Suspended'}
										tone={active ? 'success' : 'warning'}
									/>
									<Button
										size="sm"
										variant="outline"
										class="btn-press h-7 text-xs"
										disabled={busy}
										onclick={() => handleAwardAction(id, active ? 'suspend' : 'activate')}
									>
										{active ? 'Suspend' : 'Activate'}
									</Button>
									<Button
										size="sm"
										variant="destructive"
										class="btn-press h-7 text-xs"
										disabled={busy}
										onclick={() => handleAwardAction(id, 'delete')}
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

		<Tabs.Content value="referrals">
			<div class="surface-card overflow-hidden rounded-xl">
				<div class="divide-border/70 divide-y">
					{#if referrals.length === 0}
						<p class="text-muted-foreground p-8 text-center text-xs">No referral records yet.</p>
					{:else}
						{#each referrals as ref, idx (idx)}
							<div class="flex items-center justify-between gap-3 px-4 py-3 text-xs">
								<div>
									<p class="font-semibold">
										{field(ref, 'ReferrerName', 'Email', 'ReferredUser') || `Referral #${idx + 1}`}
									</p>
									<p class="text-muted-foreground">{formatDate(field(ref, 'CreatedDate'))}</p>
								</div>
								<StatusBadge label={field(ref, 'StatusName', 'Status') || 'Recorded'} tone="info" />
							</div>
						{/each}
					{/if}
				</div>
			</div>
		</Tabs.Content>
	</Tabs.Root>
</div>

<Dialog.Root bind:open={shipOpen}>
	<Dialog.Content class="sm:max-w-md">
		<Dialog.Header><Dialog.Title>Create Shipping Rule</Dialog.Title></Dialog.Header>
		<form class="space-y-3 py-2" onsubmit={submitShipping}>
			<div class="space-y-1.5">
				<Label for="sh-name">Zone / Rule Name</Label>
				<Input id="sh-name" bind:value={shipForm.name} required />
			</div>
			<div class="space-y-1.5">
				<Label for="sh-amt">Delivery Amount (NGN)</Label>
				<Input id="sh-amt" type="number" bind:value={shipForm.deliveryAmount} required />
			</div>
			<Dialog.Footer>
				<Button type="button" variant="outline" onclick={() => (shipOpen = false)}>Cancel</Button>
				<Button type="submit" class="btn-press" disabled={busy}>Save Rule</Button>
			</Dialog.Footer>
		</form>
	</Dialog.Content>
</Dialog.Root>

<Dialog.Root bind:open={awardOpen}>
	<Dialog.Content class="sm:max-w-md">
		<Dialog.Header><Dialog.Title>Create Referral Award</Dialog.Title></Dialog.Header>
		<form class="space-y-3 py-2" onsubmit={submitAward}>
			<div class="space-y-1.5">
				<Label for="aw-title">Award Title</Label>
				<Input id="aw-title" bind:value={awardForm.awardTitle} required />
			</div>
			<div class="grid grid-cols-2 gap-2">
				<div class="space-y-1.5">
					<Label for="aw-action">Action Trigger</Label>
					<select
						id="aw-action"
						bind:value={awardForm.awardAction}
						class="border-input bg-background h-9 w-full rounded-md border px-3 text-sm"
					>
						{#if awardActions.length === 0}
							<option value="0">Registration (0)</option>
						{:else}
							{#each awardActions as act (field(act, 'Id', 'id', 'Value'))}
								<option value={field(act, 'Id', 'id', 'Value')}>
									{field(act, 'Name', 'Title')}
								</option>
							{/each}
						{/if}
					</select>
				</div>
				<div class="space-y-1.5">
					<Label for="aw-amt">Reward Amount (NGN)</Label>
					<Input id="aw-amt" type="number" bind:value={awardForm.amount} required />
				</div>
			</div>
			<div class="grid grid-cols-2 gap-2">
				<div class="space-y-1.5">
					<Label for="aw-start">Start Date</Label>
					<Input id="aw-start" type="date" bind:value={awardForm.startDateIsoString} required />
				</div>
				<div class="space-y-1.5">
					<Label for="aw-end">End Date</Label>
					<Input id="aw-end" type="date" bind:value={awardForm.endDateIsoString} required />
				</div>
			</div>
			<Dialog.Footer>
				<Button type="button" variant="outline" onclick={() => (awardOpen = false)}>Cancel</Button>
				<Button type="submit" class="btn-press" disabled={busy}>Create Award</Button>
			</Dialog.Footer>
		</form>
	</Dialog.Content>
</Dialog.Root>
