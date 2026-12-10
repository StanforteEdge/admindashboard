<script lang="ts">
	import ChevronLeftIcon from '@lucide/svelte/icons/chevron-left';
	import ChevronRightIcon from '@lucide/svelte/icons/chevron-right';
	import { toast } from 'svelte-sonner';
	import KpiCard from '#lib/components/admin/KpiCard.svelte';
	import PageHeader from '#lib/components/admin/PageHeader.svelte';
	import StatusBadge from '#lib/components/admin/StatusBadge.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import * as Tabs from '#lib/components/ui/tabs/index.js';
	import {
		createLocationEntity,
		getLocationsOverview,
		locationEntityAction
	} from '#lib/remote/system.remote.js';

	const PAGE_SIZE = 25;

	let countryFilter = $state('');
	let stateFilter = $state('');
	let countriesPage = $state(1);
	let statesPage = $state(1);
	let citiesPage = $state(1);
	let busy = $state(false);

	const dataQuery = $derived(
		getLocationsOverview({
			countryId: countryFilter ? Number(countryFilter) : undefined,
			stateId: stateFilter ? Number(stateFilter) : undefined,
			countriesPage,
			statesPage,
			citiesPage,
			pageSize: PAGE_SIZE
		})
	);

	const countries = $derived(dataQuery.current?.countries ?? []);
	const states = $derived(dataQuery.current?.states ?? []);
	const cities = $derived(dataQuery.current?.cities ?? []);
	const allCountries = $derived(dataQuery.current?.allCountries ?? []);
	const allStates = $derived(dataQuery.current?.allStates ?? []);

	let createKind = $state<'country' | 'state' | 'city' | null>(null);
	let locName = $state('');
	let parentId = $state('');
	let iso2 = $state('NG');
	let iso3 = $state('NGA');

	function field(obj: Record<string, unknown>, ...keys: string[]): string {
		for (const k of keys) {
			const v = obj[k] ?? obj[k[0].toLowerCase() + k.slice(1)];
			if (v !== undefined && v !== null && v !== '') return String(v);
		}
		return '';
	}

	function openCreate(kind: 'country' | 'state' | 'city') {
		createKind = kind;
		locName = '';
		if (kind === 'state') {
			parentId = countryFilter || (allCountries[0] ? field(allCountries[0], 'Id', 'id') : '');
		} else if (kind === 'city') {
			parentId = stateFilter || (allStates[0] ? field(allStates[0], 'Id', 'id') : '');
		} else {
			parentId = '';
		}
	}

	async function submitCreate(e: SubmitEvent) {
		e.preventDefault();
		if (!createKind) return;
		if (createKind !== 'country' && !parentId) {
			toast.error(createKind === 'state' ? 'Select a country.' : 'Select a state.');
			return;
		}
		busy = true;
		try {
			await createLocationEntity({
				kind: createKind,
				name: locName,
				parentId: parentId ? Number(parentId) : undefined,
				twoLetterIsoCode: iso2,
				threeLetterIsoCode: iso3,
				enable: true
			});
			toast.success(`${createKind} created.`);
			createKind = null;
			locName = '';
			parentId = '';
			await dataQuery.refresh();
		} catch (err) {
			toast.error(err instanceof Error ? err.message : 'Creation failed');
		} finally {
			busy = false;
		}
	}

	async function runAction(
		kind: 'country' | 'state' | 'city',
		id: number,
		action: 'enable' | 'disable' | 'delete'
	) {
		busy = true;
		try {
			await locationEntityAction({ kind, id, action });
			toast.success(`${kind} ${action}d.`);
			await dataQuery.refresh();
		} catch (err) {
			toast.error(err instanceof Error ? err.message : 'Action failed');
		} finally {
			busy = false;
		}
	}

	const sections = $derived([
		{
			tab: 'countries',
			kind: 'country' as const,
			list: countries,
			page: countriesPage,
			setPage: (p: number) => (countriesPage = p)
		},
		{
			tab: 'states',
			kind: 'state' as const,
			list: states,
			page: statesPage,
			setPage: (p: number) => (statesPage = p)
		},
		{
			tab: 'cities',
			kind: 'city' as const,
			list: cities,
			page: citiesPage,
			setPage: (p: number) => (citiesPage = p)
		}
	]);
</script>

<div class="motion-enter space-y-6">
	<PageHeader
		group="System & Comms"
		title="Locations (Countries, States & Cities)"
		description="Manage geographic hierarchy and active regions available across schools, shipping, and user onboarding"
		refreshing={dataQuery.loading}
		onRefresh={() => dataQuery.refresh()}
	>
		{#snippet actions()}
			<Button
				variant="outline"
				size="sm"
				class="btn-press"
				onclick={() => openCreate('country')}
			>
				Add Country
			</Button>
			<Button variant="outline" size="sm" class="btn-press" onclick={() => openCreate('state')}>
				Add State
			</Button>
			<Button size="sm" class="btn-press" onclick={() => openCreate('city')}>Add City</Button>
		{/snippet}
	</PageHeader>

	<section class="grid gap-4 sm:grid-cols-3">
		<KpiCard title="Countries" value={allCountries.length || countries.length} />
		<KpiCard title="States" value={allStates.length || states.length} tone="info" />
		<KpiCard title="Cities (Page {citiesPage})" value={cities.length} tone="success" />
	</section>

	<div class="flex flex-wrap items-center gap-3">
		<div class="flex items-center gap-2 text-xs">
			<Label for="filter-country" class="text-muted-foreground">Country</Label>
			<select
				id="filter-country"
				class="border-input bg-background h-8 rounded-md border px-2.5 text-xs"
				bind:value={countryFilter}
				onchange={() => {
					stateFilter = '';
					statesPage = 1;
					citiesPage = 1;
				}}
			>
				<option value="">All countries</option>
				{#each allCountries as c (field(c, 'Id', 'id'))}
					<option value={field(c, 'Id', 'id')}>{field(c, 'Name')}</option>
				{/each}
			</select>
		</div>

		<div class="flex items-center gap-2 text-xs">
			<Label for="filter-state" class="text-muted-foreground">State</Label>
			<select
				id="filter-state"
				class="border-input bg-background h-8 rounded-md border px-2.5 text-xs"
				bind:value={stateFilter}
				onchange={() => (citiesPage = 1)}
			>
				<option value="">All states</option>
				{#each allStates as s (field(s, 'Id', 'id'))}
					<option value={field(s, 'Id', 'id')}>{field(s, 'Name')}</option>
				{/each}
			</select>
		</div>
	</div>

	<Tabs.Root value="countries" class="space-y-4">
		<Tabs.List>
			<Tabs.Trigger value="countries">Countries ({countries.length})</Tabs.Trigger>
			<Tabs.Trigger value="states">States ({states.length})</Tabs.Trigger>
			<Tabs.Trigger value="cities">Cities ({cities.length})</Tabs.Trigger>
		</Tabs.List>

		{#each sections as sec (sec.tab)}
			<Tabs.Content value={sec.tab}>
				<div class="surface-card overflow-hidden rounded-xl">
					<div class="divide-border/70 divide-y">
						{#if dataQuery.loading && sec.list.length === 0}
							<p class="text-muted-foreground p-8 text-center text-xs">Loading {sec.tab}...</p>
						{:else if sec.list.length === 0}
							<p class="text-muted-foreground p-8 text-center text-xs">No {sec.tab} found.</p>
						{:else}
							{#each sec.list as item (field(item, 'Id', 'id'))}
								{@const id = Number(field(item, 'Id', 'id') || 0)}
								{@const enabled = Boolean(item.Enable ?? item.enable ?? true)}
								<div class="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs">
									<div>
										<p class="font-medium">{field(item, 'Name')}</p>
										<p class="text-muted-foreground font-mono text-[11px]">ID: {id}</p>
									</div>
									<div class="flex items-center gap-1.5">
										<StatusBadge
											label={enabled ? 'Enabled' : 'Disabled'}
											tone={enabled ? 'success' : 'neutral'}
										/>
										<Button
											size="sm"
											variant="outline"
											class="btn-press h-7 text-xs"
											disabled={busy}
											onclick={() => runAction(sec.kind, id, enabled ? 'disable' : 'enable')}
										>
											{enabled ? 'Disable' : 'Enable'}
										</Button>
										<Button
											size="sm"
											variant="destructive"
											class="btn-press h-7 text-xs"
											disabled={busy}
											onclick={() => runAction(sec.kind, id, 'delete')}
										>
											Delete
										</Button>
									</div>
								</div>
							{/each}
						{/if}
					</div>

					<div
						class="border-border/70 flex items-center justify-between border-t px-4 py-2.5 text-xs"
					>
						<span class="text-muted-foreground font-mono tabular-nums">
							Page {sec.page} · {sec.list.length} shown
						</span>
						<div class="flex items-center gap-1.5">
							<Button
								size="sm"
								variant="outline"
								class="btn-press h-7 px-2 text-xs"
								disabled={sec.page <= 1 || dataQuery.loading}
								onclick={() => sec.setPage(Math.max(1, sec.page - 1))}
							>
								<ChevronLeftIcon class="size-3.5" />
								<span>Previous</span>
							</Button>
							<Button
								size="sm"
								variant="outline"
								class="btn-press h-7 px-2 text-xs"
								disabled={sec.list.length < PAGE_SIZE || dataQuery.loading}
								onclick={() => sec.setPage(sec.page + 1)}
							>
								<span>Next</span>
								<ChevronRightIcon class="size-3.5" />
							</Button>
						</div>
					</div>
				</div>
			</Tabs.Content>
		{/each}
	</Tabs.Root>
</div>

<Dialog.Root open={Boolean(createKind)} onOpenChange={(o) => !o && (createKind = null)}>
	<Dialog.Content class="sm:max-w-md">
		<Dialog.Header>
			<Dialog.Title>
				{createKind === 'country'
					? 'Add Country'
					: createKind === 'state'
						? 'Add State'
						: 'Add City'}
			</Dialog.Title>
		</Dialog.Header>
		<form class="space-y-3 py-2" onsubmit={submitCreate}>
			{#if createKind === 'state'}
				<div class="space-y-1.5">
					<Label for="loc-country-select">Country</Label>
					<select
						id="loc-country-select"
						class="border-input bg-background h-9 w-full rounded-md border px-3 text-sm"
						bind:value={parentId}
						required
					>
						<option value="" disabled>Select country</option>
						{#each allCountries as c (field(c, 'Id', 'id'))}
							<option value={field(c, 'Id', 'id')}>
								{field(c, 'Name')}
							</option>
						{/each}
					</select>
				</div>
			{:else if createKind === 'city'}
				<div class="space-y-1.5">
					<Label for="loc-state-select">State</Label>
					<select
						id="loc-state-select"
						class="border-input bg-background h-9 w-full rounded-md border px-3 text-sm"
						bind:value={parentId}
						required
					>
						<option value="" disabled>Select state</option>
						{#each allStates as s (field(s, 'Id', 'id'))}
							<option value={field(s, 'Id', 'id')}>
								{field(s, 'Name')}
							</option>
						{/each}
					</select>
				</div>
			{/if}

			<div class="space-y-1.5">
				<Label for="loc-name">Name</Label>
				<Input id="loc-name" bind:value={locName} required />
			</div>

			{#if createKind === 'country'}
				<div class="grid grid-cols-2 gap-2">
					<div class="space-y-1.5">
						<Label for="loc-iso2">ISO-2</Label>
						<Input id="loc-iso2" bind:value={iso2} maxlength={2} />
					</div>
					<div class="space-y-1.5">
						<Label for="loc-iso3">ISO-3</Label>
						<Input id="loc-iso3" bind:value={iso3} maxlength={3} />
					</div>
				</div>
			{/if}

			<Dialog.Footer>
				<Button type="button" variant="outline" onclick={() => (createKind = null)}>Cancel</Button>
				<Button type="submit" class="btn-press" disabled={busy}>Create</Button>
			</Dialog.Footer>
		</form>
	</Dialog.Content>
</Dialog.Root>
