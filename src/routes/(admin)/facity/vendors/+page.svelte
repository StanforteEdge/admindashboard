<script lang="ts">
	import { toast } from 'svelte-sonner';
	import ConfirmActionDialog from '#lib/components/admin/ConfirmActionDialog.svelte';
	import CopyButton from '#lib/components/admin/CopyButton.svelte';
	import KpiCard from '#lib/components/admin/KpiCard.svelte';
	import PageHeader from '#lib/components/admin/PageHeader.svelte';
	import ReadableDetails from '#lib/components/admin/ReadableDetails.svelte';
	import SecretRevealDialog from '#lib/components/admin/SecretRevealDialog.svelte';
	import StatusBadge from '#lib/components/admin/StatusBadge.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import * as Tabs from '#lib/components/ui/tabs/index.js';
	import { formatNaira } from '#lib/format.js';
	import {
		approveSelfRegisteredVendor,
		completeVendorSetup,
		createFacityVendor,
		createVendorOutlet,
		getFacityVendorsOverview,
		getOutletTerminals,
		getVendorOutlets,
		regenerateTerminalKey,
		registerTerminal,
		revokeAllOfflineAuth,
		setTerminalActive,
		setTerminalOfflineAuth
	} from '#lib/remote/facity.remote.js';

	let schoolFilter = $state('');
	let schoolScope = $state<'secondary' | 'all'>('secondary');
	let vendorSearch = $state('');
	let vendorStatus = $state('all');
	let vendorSort = $state<'name' | 'settlement'>('name');
	const schoolFilterNum = $derived(schoolFilter ? Number(schoolFilter) : undefined);
	const overview = $derived(getFacityVendorsOverview({ schoolId: schoolFilterNum }));

	const pendingVendors = $derived(overview.current?.pendingVendors ?? []);
	const vendors = $derived(overview.current?.vendors ?? []);
	const filteredVendors = $derived.by(() => {
		const term = vendorSearch.trim().toLowerCase();
		return vendors
			.filter((vendor) => {
				const text = [
					s(vendor, 'businessName', 'name'),
					s(vendor, 'schoolName', 'school'),
					s(vendor, 'contactName'),
					s(vendor, 'contactEmail', 'email'),
					s(vendor, 'contactPhone', 'phone'),
					s(vendor, 'id', 'vendorId')
				]
					.join(' ')
					.toLowerCase();
				const activeValue = vendor.IsActive ?? vendor.isActive ?? vendor.Active ?? vendor.active;
				const active =
					activeValue === undefined
						? true
						: activeValue === true ||
							activeValue === 1 ||
							String(activeValue).toLowerCase() === 'true';
				return (
					(!term || text.includes(term)) &&
					(vendorStatus === 'all' || (vendorStatus === 'active' ? active : !active))
				);
			})
			.sort((a, b) =>
				vendorSort === 'name'
					? s(a, 'businessName', 'name').localeCompare(s(b, 'businessName', 'name'))
					: Number(s(b, 'minimumSettlementAmount') || 0) -
						Number(s(a, 'minimumSettlementAmount') || 0)
			);
	});
	const secondarySchools = $derived(overview.current?.secondarySchools ?? []);
	const allSchools = $derived(overview.current?.schools ?? []);
	const schools = $derived(
		schoolScope === 'secondary' && secondarySchools.length > 0 ? secondarySchools : allSchools
	);
	const offlineAuth = $derived(overview.current?.offlineAuth ?? {});

	// Selected vendor & outlet drilldown
	let selectedVendorId = $state('');
	let selectedOutletId = $state('');
	const outletsQuery = $derived(
		selectedVendorId ? getVendorOutlets({ vendorId: selectedVendorId }) : null
	);
	const terminalsQuery = $derived(
		selectedOutletId ? getOutletTerminals({ outletId: selectedOutletId }) : null
	);

	// Modals
	let approveTarget = $state<Record<string, unknown> | null>(null);
	let approveSchoolId = $state('');
	let approveOutletName = $state('Main Canteen');
	let approveOutletCategory = $state('Canteen');
	let approveMinSettlement = $state('1000');
	let approveSweepDays = $state('1');
	let busy = $state(false);

	let createVendorOpen = $state(false);
	let newVendor = $state({
		businessName: '',
		contactName: '',
		contactPhone: '',
		contactEmail: '',
		schoolId: '',
		userId: '',
		minimumSettlementAmount: '1000',
		autoSweepAfterDays: '1'
	});

	let createOutletOpen = $state(false);
	let newOutletName = $state('');
	let newOutletCategory = $state('Canteen');

	let createTerminalOpen = $state(false);
	let newTerminal = $state({
		deviceLabel: '',
		deviceIdentifier: '',
		operatorName: '',
		allowOfflineAuthorization: false
	});

	let revokeAllOpen = $state(false);
	let secretDialogOpen = $state(false);
	let secretTitle = $state('One-Time Terminal Key');
	let secretValue = $state('');
	let secretMeta = $state<{ label: string; value: string }[]>([]);

	function s(obj: Record<string, unknown>, ...keys: string[]): string {
		for (const k of keys) {
			const v = obj[k] ?? obj[k[0].toLowerCase() + k.slice(1)];
			if (v !== undefined && v !== null && v !== '') return String(v);
		}
		return '';
	}

	function showSecret(title: string, res: Record<string, unknown>) {
		const key = s(res, 'apiKey', 'key', 'terminalKey', 'secretKey', 'secret', 'token');
		secretTitle = title;
		secretValue = key || JSON.stringify(res);
		secretMeta = [
			{ label: 'Terminal ID', value: s(res, 'terminalId', 'id') || '—' },
			{ label: 'Device', value: s(res, 'deviceLabel', 'label') || '—' }
		];
		secretDialogOpen = true;
	}

	async function submitApprove(e: SubmitEvent) {
		e.preventDefault();
		if (!approveTarget) return;
		const userId = s(approveTarget, 'userId', 'ownerUserId', 'id');
		if (!userId || !approveSchoolId) {
			toast.error('User ID and School are required.');
			return;
		}
		busy = true;
		try {
			await approveSelfRegisteredVendor({
				userId,
				schoolId: Number(approveSchoolId),
				outletName: approveOutletName,
				outletCategory: approveOutletCategory,
				minimumSettlementAmount: approveMinSettlement ? Number(approveMinSettlement) : undefined,
				autoSweepAfterDays: approveSweepDays ? Number(approveSweepDays) : undefined
			});
			toast.success('Vendor approved and wallet/outlet provisioned.');
			approveTarget = null;
			await overview.refresh();
		} catch (err) {
			toast.error(err instanceof Error ? err.message : 'Approval failed');
		} finally {
			busy = false;
		}
	}

	async function submitCreateVendor(e: SubmitEvent) {
		e.preventDefault();
		busy = true;
		try {
			await createFacityVendor({
				businessName: newVendor.businessName,
				contactName: newVendor.contactName,
				contactPhone: newVendor.contactPhone,
				contactEmail: newVendor.contactEmail,
				schoolId: Number(newVendor.schoolId),
				userId: newVendor.userId || undefined,
				minimumSettlementAmount: newVendor.minimumSettlementAmount
					? Number(newVendor.minimumSettlementAmount)
					: undefined,
				autoSweepAfterDays: newVendor.autoSweepAfterDays
					? Number(newVendor.autoSweepAfterDays)
					: undefined
			});
			toast.success('Facity vendor created.');
			createVendorOpen = false;
			await overview.refresh();
		} catch (err) {
			toast.error(err instanceof Error ? err.message : 'Failed to create vendor');
		} finally {
			busy = false;
		}
	}

	async function handleCompleteSetup(vendorId: string) {
		busy = true;
		try {
			await completeVendorSetup({ vendorId });
			toast.success('Vendor setup completed.');
			await overview.refresh();
		} catch (err) {
			toast.error(err instanceof Error ? err.message : 'Complete setup failed');
		} finally {
			busy = false;
		}
	}

	async function submitCreateOutlet(e: SubmitEvent) {
		e.preventDefault();
		if (!selectedVendorId) return;
		busy = true;
		try {
			await createVendorOutlet({
				vendorId: selectedVendorId,
				name: newOutletName,
				category: newOutletCategory
			});
			toast.success('Outlet added.');
			newOutletName = '';
			createOutletOpen = false;
			await outletsQuery?.refresh();
		} catch (err) {
			toast.error(err instanceof Error ? err.message : 'Failed to create outlet');
		} finally {
			busy = false;
		}
	}

	async function submitRegisterTerminal(e: SubmitEvent) {
		e.preventDefault();
		if (!selectedOutletId) return;
		busy = true;
		try {
			const res = await registerTerminal({
				outletId: selectedOutletId,
				deviceLabel: newTerminal.deviceLabel,
				deviceIdentifier: newTerminal.deviceIdentifier,
				operatorName: newTerminal.operatorName || undefined,
				allowOfflineAuthorization: newTerminal.allowOfflineAuthorization
			});
			createTerminalOpen = false;
			showSecret('New Terminal Registered — Save Key Now', res);
			await terminalsQuery?.refresh();
		} catch (err) {
			toast.error(err instanceof Error ? err.message : 'Failed to register terminal');
		} finally {
			busy = false;
		}
	}

	async function handleRegenerateKey(terminalId: string) {
		busy = true;
		try {
			const res = await regenerateTerminalKey({ terminalId });
			showSecret('Regenerated Terminal Key — Save Now', res);
			await terminalsQuery?.refresh();
		} catch (err) {
			toast.error(err instanceof Error ? err.message : 'Key regeneration failed');
		} finally {
			busy = false;
		}
	}

	async function handleToggleTerminalActive(terminalId: string, currentActive: boolean) {
		busy = true;
		try {
			await setTerminalActive({ terminalId, isActive: !currentActive });
			toast.success(!currentActive ? 'Terminal activated.' : 'Terminal deactivated.');
			await terminalsQuery?.refresh();
		} catch (err) {
			toast.error(err instanceof Error ? err.message : 'Failed to update terminal status');
		} finally {
			busy = false;
		}
	}

	async function handleToggleOffline(terminalId: string, nextValue: boolean) {
		busy = true;
		try {
			await setTerminalOfflineAuth({ terminalId, isActive: nextValue });
			toast.success(nextValue ? 'Offline auth enabled for device.' : 'Offline auth revoked.');
			await Promise.all([overview.refresh(), terminalsQuery?.refresh()]);
		} catch (err) {
			toast.error(err instanceof Error ? err.message : 'Failed to toggle offline authorization');
		} finally {
			busy = false;
		}
	}

	async function handleRevokeAllOffline() {
		busy = true;
		try {
			await revokeAllOfflineAuth();
			toast.success('All offline authorizations revoked across every terminal.');
			revokeAllOpen = false;
			await Promise.all([overview.refresh(), terminalsQuery?.refresh()]);
		} catch (err) {
			toast.error(err instanceof Error ? err.message : 'Emergency revoke failed');
		} finally {
			busy = false;
		}
	}

	const offlineTerminals = $derived.by(() => {
		const t = offlineAuth.terminals ?? offlineAuth.devices ?? offlineAuth.items;
		return Array.isArray(t) ? (t as Record<string, unknown>[]) : [];
	});
</script>

<div class="motion-enter space-y-6">
	<PageHeader
		group="Facity Operations"
		title="Vendors, Outlets & POS Terminals"
		description="Approve self-registered vendors against a school, provision outlets and till keys, and control offline authorization."
		refreshing={overview.loading}
		onRefresh={() => overview.refresh()}
	>
		{#snippet actions()}
			<Button
				variant="destructive"
				size="sm"
				class="btn-press"
				onclick={() => (revokeAllOpen = true)}
			>
				Revoke All Offline Auth
			</Button>
			<Button size="sm" class="btn-press" onclick={() => (createVendorOpen = true)}>
				Create Vendor
			</Button>
		{/snippet}
	</PageHeader>

	<section class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
		<KpiCard
			title="Pending Vendor Approvals"
			value={pendingVendors.length}
			tone={pendingVendors.length > 0 ? 'warning' : 'success'}
			badge={pendingVendors.length > 0 ? 'Needs School Gate' : 'Clear'}
		/>
		<KpiCard
			title="Active Facity Vendors"
			value={vendors.length}
			subtitle="Across filtered schools"
		/>
		<KpiCard
			title="Offline Master Switch"
			value={offlineAuth.enabled || offlineAuth.masterEnabled || offlineAuth.isEnabled
				? 'Enabled'
				: 'Disabled'}
			tone={offlineAuth.enabled || offlineAuth.masterEnabled ? 'info' : 'neutral'}
			subtitle="Deployment config controlled"
		/>
		<KpiCard
			title="Devices w/ Offline Auth"
			value={offlineTerminals.length}
			subtitle="Instant per-device revocation"
		/>
	</section>

	<Tabs.Root value="vendors" class="space-y-4">
		<Tabs.List>
			<Tabs.Trigger value="vendors">Vendors & Setup ({vendors.length})</Tabs.Trigger>
			<Tabs.Trigger value="pending">Pending Approvals ({pendingVendors.length})</Tabs.Trigger>
			<Tabs.Trigger value="offline">Offline Authorization</Tabs.Trigger>
		</Tabs.List>

		<!-- Tab 1: Active Vendors + Outlets/Terminals Drilldown -->
		<Tabs.Content value="vendors" class="space-y-4">
			<div class="surface-card flex flex-wrap items-center justify-between gap-3 rounded-xl p-4">
				<div class="flex flex-wrap items-center gap-2.5">
					<div class="bg-muted/60 inline-flex items-center rounded-lg border p-0.5">
						<Button
							size="sm"
							variant={schoolScope === 'secondary' ? 'default' : 'ghost'}
							class="btn-press h-7 px-2.5 text-xs"
							onclick={() => {
								schoolScope = 'secondary';
								schoolFilter = '';
							}}
						>
							Secondary Schools ({secondarySchools.length})
						</Button>
						<Button
							size="sm"
							variant={schoolScope === 'all' ? 'default' : 'ghost'}
							class="btn-press h-7 px-2.5 text-xs"
							onclick={() => {
								schoolScope = 'all';
								schoolFilter = '';
							}}
						>
							All Schools ({allSchools.length})
						</Button>
					</div>

					<div class="flex items-center gap-2">
						<Label for="vendor-school-filter" class="text-xs">School:</Label>
						<select
							id="vendor-school-filter"
							bind:value={schoolFilter}
							class="border-input bg-background h-8 rounded-md border px-2.5 text-xs"
						>
							<option value="">
								{schoolScope === 'secondary' ? 'All Secondary Schools' : 'All Schools'}
							</option>
							{#each schools as sc (s(sc, 'id', 'Id'))}
								<option value={s(sc, 'id', 'Id')}>
									{s(sc, 'name', 'Name', 'schoolName')}{schoolScope === 'all' && sc.isSecondary
										? ' (Secondary)'
										: ''}
								</option>
							{/each}
						</select>
					</div>
				</div>
				<p class="text-muted-foreground text-xs">
					Select any vendor row below to inspect its outlets and provision POS terminals.
				</p>
			</div>
			<div class="surface-card flex flex-wrap items-end gap-3 rounded-xl p-4">
				<div class="min-w-56 flex-1 space-y-1">
					<Label for="vendor-search" class="text-xs">Search vendors</Label>
					<Input
						id="vendor-search"
						bind:value={vendorSearch}
						placeholder="Business, contact, email, phone or ID..."
						class="h-8 text-xs"
					/>
				</div>
				<div class="space-y-1">
					<Label for="vendor-status" class="text-xs">Status</Label>
					<select
						id="vendor-status"
						bind:value={vendorStatus}
						class="border-input bg-background h-8 rounded-md border px-2.5 text-xs"
					>
						<option value="all">All statuses</option><option value="active">Active</option><option
							value="inactive"
						>
							Inactive
						</option>
					</select>
				</div>
				<div class="space-y-1">
					<Label for="vendor-sort" class="text-xs">Sort by</Label>
					<select
						id="vendor-sort"
						bind:value={vendorSort}
						class="border-input bg-background h-8 rounded-md border px-2.5 text-xs"
					>
						<option value="name">Business name</option><option value="settlement">
							Minimum settlement
						</option>
					</select>
				</div>
				<p class="text-muted-foreground text-xs">
					{filteredVendors.length} of {vendors.length} vendors
				</p>
			</div>

			<div class="grid gap-4 lg:grid-cols-12">
				<div class="surface-card overflow-hidden rounded-xl lg:col-span-7">
					<div class="border-border/70 border-b px-4 py-3">
						<h3 class="text-sm font-semibold">Facity Vendors</h3>
					</div>
					<div class="divide-border/70 divide-y">
						{#if filteredVendors.length === 0}
							<p class="text-muted-foreground p-6 text-center text-xs">No Facity vendors found.</p>
						{:else}
							{#each filteredVendors as v (s(v, 'id', 'vendorId'))}
								{@const vid = s(v, 'id', 'vendorId')}
								{@const active = selectedVendorId === vid}
								<div
									class="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs {active
										? 'bg-accent/50'
										: 'hover:bg-muted/35'}"
								>
									<div class="min-w-0">
										<p class="text-foreground font-semibold">
											{s(v, 'businessName', 'name') || 'Vendor'}
										</p>
										<p class="text-muted-foreground truncate">
											{s(v, 'schoolName', 'school') || `School #${s(v, 'schoolId') || '—'}`} · Min Settlement:
											{formatNaira(Number(s(v, 'minimumSettlementAmount') || 0))}
										</p>
										<div
											class="text-muted-foreground mt-1 flex items-center gap-1.5 font-mono text-[11px]"
										>
											<span>ID: {vid.slice(0, 12)}…</span>
											<CopyButton value={vid} label="Copy vendor ID" />
										</div>
									</div>
									<div class="flex items-center gap-1.5">
										<Button
											variant="outline"
											size="sm"
											class="btn-press h-7 text-xs"
											onclick={() => handleCompleteSetup(vid)}
										>
											Complete Setup
										</Button>
										<Button
											variant={active ? 'default' : 'secondary'}
											size="sm"
											class="btn-press h-7 text-xs"
											onclick={() => {
												selectedVendorId = vid;
												selectedOutletId = '';
											}}
										>
											Outlets
										</Button>
									</div>
								</div>
							{/each}
						{/if}
					</div>
				</div>

				<!-- Outlets & Terminals Panel -->
				<div class="space-y-4 lg:col-span-5">
					<div class="surface-card rounded-xl p-4">
						<div class="mb-3 flex items-center justify-between">
							<h3 class="text-sm font-semibold">Vendor Outlets</h3>
							{#if selectedVendorId}
								<Button
									size="sm"
									variant="outline"
									class="btn-press h-7 text-xs"
									onclick={() => (createOutletOpen = true)}
								>
									Add Outlet
								</Button>
							{/if}
						</div>

						{#if !selectedVendorId}
							<p class="text-muted-foreground py-6 text-center text-xs">
								Choose a vendor on the left to manage outlets.
							</p>
						{:else if outletsQuery?.loading}
							<p class="text-muted-foreground py-4 text-xs">Loading outlets...</p>
						{:else if !outletsQuery?.current?.length}
							<p class="text-muted-foreground py-4 text-xs">
								No outlets provisioned for this vendor yet.
							</p>
						{:else}
							<div class="space-y-2">
								{#each outletsQuery.current as outlet (s(outlet, 'id', 'outletId'))}
									{@const oid = s(outlet, 'id', 'outletId')}
									<div class="flex items-center justify-between rounded-lg border p-2.5 text-xs">
										<div>
											<p class="font-medium">{s(outlet, 'name')}</p>
											<p class="text-muted-foreground text-[11px]">
												{s(outlet, 'category') || 'General'}
											</p>
										</div>
										<Button
											size="sm"
											variant={selectedOutletId === oid ? 'default' : 'secondary'}
											class="btn-press h-7 text-xs"
											onclick={() => (selectedOutletId = oid)}
										>
											Terminals
										</Button>
									</div>
								{/each}
							</div>
						{/if}
					</div>

					{#if selectedOutletId}
						<div class="surface-card rounded-xl p-4">
							<div class="mb-3 flex items-center justify-between">
								<h3 class="text-sm font-semibold">POS Terminals</h3>
								<Button
									size="sm"
									class="btn-press h-7 text-xs"
									onclick={() => (createTerminalOpen = true)}
								>
									Register Terminal
								</Button>
							</div>
							{#if terminalsQuery?.loading}
								<p class="text-muted-foreground text-xs">Loading terminals...</p>
							{:else if !terminalsQuery?.current?.length}
								<p class="text-muted-foreground text-xs">No terminals registered on this outlet.</p>
							{:else}
								<div class="space-y-2">
									{#each terminalsQuery.current as term (s(term, 'id', 'terminalId'))}
										{@const tid = s(term, 'id', 'terminalId')}
										{@const isActive = Boolean(term.isActive ?? term.IsActive ?? true)}
										{@const allowOffline = Boolean(
											term.allowOfflineAuthorization ?? term.AllowOfflineAuthorization
										)}
										<div class="space-y-2 rounded-lg border p-3 text-xs">
											<div class="flex items-center justify-between gap-2">
												<div>
													<p class="font-semibold">
														{s(term, 'deviceLabel', 'label') || 'Terminal'}
													</p>
													<p class="text-muted-foreground font-mono text-[11px]">
														{s(term, 'deviceIdentifier')} · {s(term, 'operatorName') ||
															'Unassigned'}
													</p>
												</div>
												<StatusBadge
													label={isActive ? 'Active' : 'Inactive'}
													tone={isActive ? 'success' : 'danger'}
												/>
											</div>
											<div class="flex flex-wrap gap-1.5">
												<Button
													size="sm"
													variant="outline"
													class="btn-press h-7 text-[11px]"
													onclick={() => handleRegenerateKey(tid)}
												>
													Regenerate Key
												</Button>
												<Button
													size="sm"
													variant="outline"
													class="btn-press h-7 text-[11px]"
													onclick={() => handleToggleTerminalActive(tid, isActive)}
												>
													{isActive ? 'Deactivate' : 'Activate'}
												</Button>
												<Button
													size="sm"
													variant="outline"
													class="btn-press h-7 text-[11px]"
													onclick={() => handleToggleOffline(tid, !allowOffline)}
												>
													{allowOffline ? 'Revoke Offline' : 'Allow Offline'}
												</Button>
											</div>
										</div>
									{/each}
								</div>
							{/if}
						</div>
					{/if}
				</div>
			</div>
		</Tabs.Content>

		<!-- Tab 2: Pending Vendors -->
		<Tabs.Content value="pending">
			<div class="surface-card overflow-hidden rounded-xl">
				<div class="border-border/70 border-b px-4 py-3">
					<h3 class="text-sm font-semibold">Pending Self-Registered Vendors</h3>
					<p class="text-muted-foreground text-xs">
						Every approval requires assigning the specific school where cards will be accepted.
					</p>
				</div>
				<div class="divide-border/70 divide-y">
					{#if pendingVendors.length === 0}
						<p class="text-muted-foreground p-8 text-center text-xs">
							No self-registered vendors are waiting for approval.
						</p>
					{:else}
						{#each pendingVendors as pv, idx (idx)}
							<div class="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs">
								<div>
									<p class="text-foreground font-semibold">
										{s(pv, 'businessName', 'vendorName', 'name') || 'Pending Vendor'}
									</p>
									<p class="text-muted-foreground">
										{s(pv, 'email', 'contactEmail')} · {s(pv, 'phoneNumber', 'contactPhone')} · User ID:
										<span class="font-mono">{s(pv, 'userId', 'ownerUserId', 'id')}</span>
									</p>
								</div>
								<Button
									size="sm"
									class="btn-press"
									onclick={() => {
										approveTarget = pv;
										approveSchoolId = '';
									}}
								>
									Approve & Assign School
								</Button>
							</div>
						{/each}
					{/if}
				</div>
			</div>
		</Tabs.Content>

		<!-- Tab 3: Offline Authorization -->
		<Tabs.Content value="offline">
			<div class="surface-card rounded-xl p-5">
				<div class="mb-4 flex flex-wrap items-center justify-between gap-3">
					<div>
						<h3 class="text-sm font-semibold">Offline Authorization Matrix</h3>
						<p class="text-muted-foreground text-xs">
							Global availability is deployment-configured; per-device authorization can be revoked
							here immediately.
						</p>
					</div>
					<Button
						variant="destructive"
						size="sm"
						class="btn-press"
						onclick={() => (revokeAllOpen = true)}
					>
						Emergency Revoke All
					</Button>
				</div>

				{#if offlineTerminals.length === 0}
					<ReadableDetails
						data={offlineAuth}
						emptyText="No offline terminals currently authorized."
					/>
				{:else}
					<div class="space-y-2">
						{#each offlineTerminals as term (s(term, 'terminalId', 'id'))}
							{@const tid = s(term, 'terminalId', 'id')}
							<div class="flex items-center justify-between rounded-lg border p-3 text-xs">
								<div>
									<p class="font-semibold">{s(term, 'deviceLabel', 'label') || tid}</p>
									<p class="text-muted-foreground">{s(term, 'vendorName', 'outletName')}</p>
								</div>
								<Button
									size="sm"
									variant="outline"
									class="btn-press h-7 text-xs"
									onclick={() => handleToggleOffline(tid, false)}
								>
									Revoke Device
								</Button>
							</div>
						{/each}
					</div>
				{/if}
			</div>
		</Tabs.Content>
	</Tabs.Root>
</div>

<!-- Approve Pending Vendor Dialog -->
<Dialog.Root open={Boolean(approveTarget)} onOpenChange={(o) => !o && (approveTarget = null)}>
	<Dialog.Content class="sm:max-w-md">
		<Dialog.Header>
			<Dialog.Title>Approve Vendor for Card Payments</Dialog.Title>
			<Dialog.Description>
				School assignment is mandatory — cards only work at their own school's vendors.
			</Dialog.Description>
		</Dialog.Header>
		<form class="space-y-3 py-2" onsubmit={submitApprove}>
			<div class="space-y-1.5">
				<div class="flex items-center justify-between">
					<Label for="approve-school">School</Label>
					<label class="text-muted-foreground flex items-center gap-1.5 text-[11px]">
						<input
							type="checkbox"
							checked={schoolScope === 'all'}
							onchange={(e) => (schoolScope = e.currentTarget.checked ? 'all' : 'secondary')}
						/>
						<span>Include non-secondary schools</span>
					</label>
				</div>
				<select
					id="approve-school"
					bind:value={approveSchoolId}
					class="border-input bg-background h-9 w-full rounded-md border px-3 text-sm"
					required
				>
					<option value="">
						{schoolScope === 'secondary'
							? `Select a secondary school (${secondarySchools.length})...`
							: `Select a school (${allSchools.length})...`}
					</option>
					{#each schools as sc (s(sc, 'id', 'Id'))}
						<option value={s(sc, 'id', 'Id')}>
							{s(sc, 'name', 'Name', 'schoolName')}{schoolScope === 'all' && sc.isSecondary
								? ' (Secondary)'
								: ''}
						</option>
					{/each}
				</select>
			</div>
			<div class="grid grid-cols-2 gap-3">
				<div class="space-y-1.5">
					<Label for="approve-outlet">Outlet Name</Label>
					<Input id="approve-outlet" bind:value={approveOutletName} required />
				</div>
				<div class="space-y-1.5">
					<Label for="approve-cat">Category</Label>
					<Input id="approve-cat" bind:value={approveOutletCategory} />
				</div>
			</div>
			<div class="grid grid-cols-2 gap-3">
				<div class="space-y-1.5">
					<Label for="approve-min">Min Settlement (NGN)</Label>
					<Input id="approve-min" type="number" bind:value={approveMinSettlement} />
				</div>
				<div class="space-y-1.5">
					<Label for="approve-sweep">Auto-sweep (Days)</Label>
					<Input id="approve-sweep" type="number" bind:value={approveSweepDays} />
				</div>
			</div>
			<Dialog.Footer>
				<Button type="button" variant="outline" onclick={() => (approveTarget = null)}>
					Cancel
				</Button>
				<Button type="submit" class="btn-press" disabled={busy}>
					{busy ? 'Approving...' : 'Approve & Provision'}
				</Button>
			</Dialog.Footer>
		</form>
	</Dialog.Content>
</Dialog.Root>

<!-- Create Vendor Dialog -->
<Dialog.Root bind:open={createVendorOpen}>
	<Dialog.Content class="sm:max-w-lg">
		<Dialog.Header>
			<Dialog.Title>Create Facity Vendor</Dialog.Title>
			<Dialog.Description>
				Creates the vendor and provisions its settlement wallet in one call.
			</Dialog.Description>
		</Dialog.Header>
		<form class="space-y-3 py-2" onsubmit={submitCreateVendor}>
			<div class="grid grid-cols-2 gap-3">
				<div class="space-y-1.5">
					<Label for="cv-biz">Business Name</Label>
					<Input id="cv-biz" bind:value={newVendor.businessName} required />
				</div>
				<div class="space-y-1.5">
					<div class="flex items-center justify-between gap-2">
						<Label for="cv-school">School</Label>
						<label class="text-muted-foreground flex items-center gap-1 text-[11px]">
							<input
								type="checkbox"
								checked={schoolScope === 'all'}
								onchange={(e) => (schoolScope = e.currentTarget.checked ? 'all' : 'secondary')}
							/>
							<span>All</span>
						</label>
					</div>
					<select
						id="cv-school"
						bind:value={newVendor.schoolId}
						class="border-input bg-background h-9 w-full rounded-md border px-3 text-sm"
						required
					>
						<option value="">
							{schoolScope === 'secondary'
								? `Select secondary school (${secondarySchools.length})...`
								: `Select school (${allSchools.length})...`}
						</option>
						{#each schools as sc (s(sc, 'id', 'Id'))}
							<option value={s(sc, 'id', 'Id')}>
								{s(sc, 'name', 'Name', 'schoolName')}{schoolScope === 'all' && sc.isSecondary
									? ' (Secondary)'
									: ''}
							</option>
						{/each}
					</select>
				</div>
			</div>
			<div class="grid grid-cols-2 gap-3">
				<div class="space-y-1.5">
					<Label for="cv-name">Contact Name</Label>
					<Input id="cv-name" bind:value={newVendor.contactName} required />
				</div>
				<div class="space-y-1.5">
					<Label for="cv-phone">Contact Phone</Label>
					<Input id="cv-phone" bind:value={newVendor.contactPhone} required />
				</div>
			</div>
			<div class="grid grid-cols-2 gap-3">
				<div class="space-y-1.5">
					<Label for="cv-email">Contact Email</Label>
					<Input id="cv-email" type="email" bind:value={newVendor.contactEmail} required />
				</div>
				<div class="space-y-1.5">
					<Label for="cv-uid">Owner User ID (optional)</Label>
					<Input id="cv-uid" bind:value={newVendor.userId} />
				</div>
			</div>
			<Dialog.Footer>
				<Button type="button" variant="outline" onclick={() => (createVendorOpen = false)}>
					Cancel
				</Button>
				<Button type="submit" class="btn-press" disabled={busy}>
					{busy ? 'Creating...' : 'Create Vendor'}
				</Button>
			</Dialog.Footer>
		</form>
	</Dialog.Content>
</Dialog.Root>

<!-- Create Outlet Dialog -->
<Dialog.Root bind:open={createOutletOpen}>
	<Dialog.Content class="sm:max-w-md">
		<Dialog.Header>
			<Dialog.Title>Add Vendor Outlet</Dialog.Title>
		</Dialog.Header>
		<form class="space-y-3 py-2" onsubmit={submitCreateOutlet}>
			<div class="space-y-1.5">
				<Label for="co-name">Outlet Name</Label>
				<Input id="co-name" bind:value={newOutletName} required />
			</div>
			<div class="space-y-1.5">
				<Label for="co-cat">Category</Label>
				<Input id="co-cat" bind:value={newOutletCategory} />
			</div>
			<Dialog.Footer>
				<Button type="button" variant="outline" onclick={() => (createOutletOpen = false)}>
					Cancel
				</Button>
				<Button type="submit" class="btn-press" disabled={busy}>Create Outlet</Button>
			</Dialog.Footer>
		</form>
	</Dialog.Content>
</Dialog.Root>

<!-- Register Terminal Dialog -->
<Dialog.Root bind:open={createTerminalOpen}>
	<Dialog.Content class="sm:max-w-md">
		<Dialog.Header>
			<Dialog.Title>Register POS Terminal</Dialog.Title>
			<Dialog.Description>
				The device key is returned once in the next modal and cannot be retrieved later.
			</Dialog.Description>
		</Dialog.Header>
		<form class="space-y-3 py-2" onsubmit={submitRegisterTerminal}>
			<div class="space-y-1.5">
				<Label for="ct-label">Device Label</Label>
				<Input
					id="ct-label"
					bind:value={newTerminal.deviceLabel}
					placeholder="Canteen Till #1"
					required
				/>
			</div>
			<div class="space-y-1.5">
				<Label for="ct-id">Device Identifier (Hardware ID)</Label>
				<Input
					id="ct-id"
					bind:value={newTerminal.deviceIdentifier}
					placeholder="POS-ANDROID-001"
					required
				/>
			</div>
			<div class="space-y-1.5">
				<Label for="ct-op">Operator Name</Label>
				<Input id="ct-op" bind:value={newTerminal.operatorName} />
			</div>
			<label class="flex items-center gap-2 text-xs">
				<input type="checkbox" bind:checked={newTerminal.allowOfflineAuthorization} />
				<span>Allow offline authorization (if master switch permits)</span>
			</label>
			<Dialog.Footer>
				<Button type="button" variant="outline" onclick={() => (createTerminalOpen = false)}>
					Cancel
				</Button>
				<Button type="submit" class="btn-press" disabled={busy}>Register & Issue Key</Button>
			</Dialog.Footer>
		</form>
	</Dialog.Content>
</Dialog.Root>

<ConfirmActionDialog
	bind:open={revokeAllOpen}
	title="Revoke Offline Authorization Everywhere?"
	description="This immediately revokes offline card approval across every terminal on Facity."
	confirmLabel="Revoke All Devices"
	confirmPhrase="REVOKE ALL"
	destructive={true}
	{busy}
	onConfirm={handleRevokeAllOffline}
/>

<SecretRevealDialog
	bind:open={secretDialogOpen}
	title={secretTitle}
	{secretValue}
	meta={secretMeta}
/>
