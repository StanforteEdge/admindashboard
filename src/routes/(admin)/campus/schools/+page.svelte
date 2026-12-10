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
	import { formatNaira } from '#lib/format.js';
	import {
		createShuttleDestination,
		deleteSchool,
		getSchoolsAndShuttle,
		saveSchool,
		shuttleAccountToggle
	} from '#lib/remote/campus.remote.js';

	let keyword = $state('');
	let page = $state(1);
	let busy = $state(false);

	const dataQuery = $derived(
		getSchoolsAndShuttle({ keyword: keyword || undefined, page, pageSize: 25 })
	);

	const schools = $derived(dataQuery.current?.schools ?? []);
	const secondarySchools = $derived(dataQuery.current?.secondarySchools ?? []);
	const topSchools = $derived(dataQuery.current?.topSchools ?? []);
	const destinations = $derived(dataQuery.current?.destinations ?? []);
	const shuttleAccounts = $derived(dataQuery.current?.shuttleAccounts ?? []);

	let schoolOpen = $state(false);
	let schoolForm = $state({ name: '', address: '', overview: '', schoolType: '0' });

	let destOpen = $state(false);
	let destForm = $state({ address: '', price: '200', schoolAccountId: '' });

	function field(obj: Record<string, unknown>, ...keys: string[]): string {
		for (const k of keys) {
			const v = obj[k] ?? obj[k[0].toLowerCase() + k.slice(1)];
			if (v !== undefined && v !== null && v !== '') return String(v);
		}
		return '';
	}

	const schoolCols: TableColumn<Record<string, unknown>>[] = [
		{ key: 'name', label: 'School Name' },
		{ key: 'location', label: 'Location' },
		{ key: 'students', label: 'Students', align: 'right' }
	];

	async function submitSchool(e: SubmitEvent) {
		e.preventDefault();
		busy = true;
		try {
			await saveSchool({
				name: schoolForm.name,
				address: schoolForm.address || undefined,
				overview: schoolForm.overview || undefined,
				schoolType: Number(schoolForm.schoolType)
			});
			toast.success('School created.');
			schoolOpen = false;
			schoolForm = { name: '', address: '', overview: '', schoolType: '0' };
			await dataQuery.refresh();
		} catch (err) {
			toast.error(err instanceof Error ? err.message : 'Failed to create school');
		} finally {
			busy = false;
		}
	}

	async function handleDeleteSchool(id: number) {
		busy = true;
		try {
			await deleteSchool({ id });
			toast.success('School deleted.');
			await dataQuery.refresh();
		} catch (err) {
			toast.error(err instanceof Error ? err.message : 'Failed to delete school');
		} finally {
			busy = false;
		}
	}

	async function submitDestination(e: SubmitEvent) {
		e.preventDefault();
		busy = true;
		try {
			await createShuttleDestination({
				address: destForm.address,
				price: Number(destForm.price),
				schoolAccountId: destForm.schoolAccountId
			});
			toast.success('Shuttle destination created.');
			destOpen = false;
			await dataQuery.refresh();
		} catch (err) {
			toast.error(err instanceof Error ? err.message : 'Failed to add destination');
		} finally {
			busy = false;
		}
	}

	async function toggleShuttleAccount(
		id: string,
		action: 'approveDisapprove' | 'toggleWallet' | 'approveBank'
	) {
		busy = true;
		try {
			await shuttleAccountToggle({ id, action });
			toast.success('Shuttle school account updated.');
			await dataQuery.refresh();
		} catch (err) {
			toast.error(err instanceof Error ? err.message : 'Update failed');
		} finally {
			busy = false;
		}
	}
</script>

<div class="motion-enter space-y-6">
	<PageHeader
		group="Campus & Content"
		title="Schools & Shuttle Operations"
		description="Manage tertiary and secondary schools, top student enrollments, shuttle destinations, and school wallet approvals."
		refreshing={dataQuery.loading}
		onRefresh={() => dataQuery.refresh()}
	>
		{#snippet actions()}
			<Button variant="outline" size="sm" class="btn-press" onclick={() => (destOpen = true)}>
				Add Shuttle Route
			</Button>
			<Button size="sm" class="btn-press" onclick={() => (schoolOpen = true)}>Add School</Button>
		{/snippet}
	</PageHeader>

	<section class="grid gap-4 sm:grid-cols-4">
		<KpiCard title="Loaded Schools" value={schools.length} />
		<KpiCard title="Secondary Schools" value={secondarySchools.length} tone="info" />
		<KpiCard title="Shuttle Destinations" value={destinations.length} tone="success" />
		<KpiCard title="Shuttle School Accounts" value={shuttleAccounts.length} />
	</section>

	<HorizontalRankChart
		title="Top Schools by Student Count"
		items={topSchools}
		color="var(--chart-2)"
	/>

	<Tabs.Root value="schools" class="space-y-4">
		<Tabs.List>
			<Tabs.Trigger value="schools">Schools ({schools.length})</Tabs.Trigger>
			<Tabs.Trigger value="shuttle-accounts">
				Shuttle Accounts ({shuttleAccounts.length})
			</Tabs.Trigger>
			<Tabs.Trigger value="destinations">Destinations ({destinations.length})</Tabs.Trigger>
		</Tabs.List>

		<Tabs.Content value="schools">
			<AdminDataTable
				rows={schools}
				columns={schoolCols}
				loading={dataQuery.loading}
				bind:search={keyword}
				bind:page
				searchPlaceholder="Search schools..."
				onSearchSubmit={() => (page = 1)}
			>
				{#snippet cell({ row, column })}
					{#if column.key === 'name'}
						<span class="font-medium">{field(row, 'Name', 'SchoolName')}</span>
					{:else if column.key === 'location'}
						{[field(row, 'CityName'), field(row, 'StateName'), field(row, 'CountryName')]
							.filter(Boolean)
							.join(', ') ||
							field(row, 'Address') ||
							'—'}
					{:else if column.key === 'students'}
						<span class="font-semibold">{field(row, 'TotalStudents') || '0'}</span>
					{/if}
				{/snippet}
				{#snippet rowActions({ row })}
					{@const id = Number(field(row, 'Id', 'id') || 0)}
					<Button
						size="sm"
						variant="destructive"
						class="btn-press h-7 text-xs"
						disabled={busy}
						onclick={() => handleDeleteSchool(id)}
					>
						Delete
					</Button>
				{/snippet}
			</AdminDataTable>
		</Tabs.Content>

		<Tabs.Content value="shuttle-accounts">
			<div class="surface-card overflow-hidden rounded-xl">
				<div class="divide-border/70 divide-y">
					{#if shuttleAccounts.length === 0}
						<p class="text-muted-foreground p-8 text-center text-xs">
							No shuttle school accounts found.
						</p>
					{:else}
						{#each shuttleAccounts as acc (field(acc, 'Id', 'id'))}
							{@const id = field(acc, 'Id', 'id')}
							<div class="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs">
								<div>
									<p class="font-semibold">
										{field(acc, 'SchoolName', 'Name', 'BusinessName') || id}
									</p>
									<p class="text-muted-foreground font-mono text-[11px]">ID: {id}</p>
								</div>
								<div class="flex flex-wrap gap-1.5">
									<Button
										size="sm"
										variant="outline"
										class="btn-press h-7 text-xs"
										disabled={busy}
										onclick={() => toggleShuttleAccount(id, 'approveDisapprove')}
									>
										Toggle Approval
									</Button>
									<Button
										size="sm"
										variant="outline"
										class="btn-press h-7 text-xs"
										disabled={busy}
										onclick={() => toggleShuttleAccount(id, 'toggleWallet')}
									>
										Toggle Wallet
									</Button>
									<Button
										size="sm"
										class="btn-press h-7 text-xs"
										disabled={busy}
										onclick={() => toggleShuttleAccount(id, 'approveBank')}
									>
										Approve Bank
									</Button>
								</div>
							</div>
						{/each}
					{/if}
				</div>
			</div>
		</Tabs.Content>

		<Tabs.Content value="destinations">
			<div class="surface-card overflow-hidden rounded-xl">
				<div class="divide-border/70 divide-y">
					{#if destinations.length === 0}
						<p class="text-muted-foreground p-8 text-center text-xs">
							No shuttle destinations configured.
						</p>
					{:else}
						{#each destinations as dest, idx (idx)}
							<div class="flex items-center justify-between gap-3 px-4 py-3 text-xs">
								<div>
									<p class="font-semibold">{field(dest, 'Address', 'Destination')}</p>
									<p class="text-muted-foreground">
										School Account: {field(dest, 'SchoolAccountId') || '—'}
									</p>
								</div>
								<StatusBadge label={formatNaira(Number(field(dest, 'Price') || 0))} tone="info" />
							</div>
						{/each}
					{/if}
				</div>
			</div>
		</Tabs.Content>
	</Tabs.Root>
</div>

<Dialog.Root bind:open={schoolOpen}>
	<Dialog.Content class="sm:max-w-md">
		<Dialog.Header><Dialog.Title>Create School</Dialog.Title></Dialog.Header>
		<form class="space-y-3 py-2" onsubmit={submitSchool}>
			<div class="space-y-1.5">
				<Label for="sc-name">School Name</Label>
				<Input id="sc-name" bind:value={schoolForm.name} required />
			</div>
			<div class="space-y-1.5">
				<Label for="sc-addr">Address</Label>
				<Input id="sc-addr" bind:value={schoolForm.address} />
			</div>
			<div class="space-y-1.5">
				<Label for="sc-type">School Type</Label>
				<select
					id="sc-type"
					bind:value={schoolForm.schoolType}
					class="border-input bg-background h-9 w-full rounded-md border px-3 text-sm"
				>
					<option value="0">Tertiary / University (0)</option>
					<option value="1">Secondary School (1)</option>
				</select>
			</div>
			<Dialog.Footer>
				<Button type="button" variant="outline" onclick={() => (schoolOpen = false)}>Cancel</Button>
				<Button type="submit" class="btn-press" disabled={busy}>Create School</Button>
			</Dialog.Footer>
		</form>
	</Dialog.Content>
</Dialog.Root>

<Dialog.Root bind:open={destOpen}>
	<Dialog.Content class="sm:max-w-md">
		<Dialog.Header><Dialog.Title>Create Shuttle Destination</Dialog.Title></Dialog.Header>
		<form class="space-y-3 py-2" onsubmit={submitDestination}>
			<div class="space-y-1.5">
				<Label for="sd-addr">Destination Address</Label>
				<Input id="sd-addr" bind:value={destForm.address} required />
			</div>
			<div class="grid grid-cols-2 gap-2">
				<div class="space-y-1.5">
					<Label for="sd-price">Ticket Price (NGN)</Label>
					<Input id="sd-price" type="number" bind:value={destForm.price} required />
				</div>
				<div class="space-y-1.5">
					<Label for="sd-acct">School Account ID</Label>
					<Input id="sd-acct" bind:value={destForm.schoolAccountId} required />
				</div>
			</div>
			<Dialog.Footer>
				<Button type="button" variant="outline" onclick={() => (destOpen = false)}>Cancel</Button>
				<Button type="submit" class="btn-press" disabled={busy}>Add Destination</Button>
			</Dialog.Footer>
		</form>
	</Dialog.Content>
</Dialog.Root>
