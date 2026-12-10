<script lang="ts">
	import { SvelteURLSearchParams } from 'svelte/reactivity';
	import DownloadIcon from '@lucide/svelte/icons/download';
	import UserPlusIcon from '@lucide/svelte/icons/user-plus';
	import { toast } from 'svelte-sonner';
	import AdminDataTable, { type TableColumn } from '#lib/components/admin/AdminDataTable.svelte';
	import ConfirmActionDialog from '#lib/components/admin/ConfirmActionDialog.svelte';
	import CopyButton from '#lib/components/admin/CopyButton.svelte';
	import DonutBreakdownChart from '#lib/components/admin/DonutBreakdownChart.svelte';
	import PageHeader from '#lib/components/admin/PageHeader.svelte';
	import StatusBadge from '#lib/components/admin/StatusBadge.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import { formatDate } from '#lib/format.js';
	import {
		accountLifecycleAction,
		createUserAccount,
		getAccountsDirectory,
		getUserById
	} from '#lib/remote/users.remote.js';

	type RoleTab =
		'students' | 'parents' | 'vendors' | 'verifiedVendors' | 'mentors' | 'admins' | 'schools';

	let role = $state<RoleTab>('students');
	let keyword = $state('');
	let from = $state('');
	let to = $state('');
	let page = $state(1);

	const directory = $derived(
		getAccountsDirectory({
			role,
			keyword: keyword || undefined,
			from: from || undefined,
			to: to || undefined,
			page,
			pageSize: 20
		})
	);

	const users = $derived(directory.current?.users ?? []);
	const schools = $derived(directory.current?.schools ?? []);
	const vendorRatio = $derived(directory.current?.vendorRatio);

	let selectedUserId = $state('');
	const userDetailQuery = $derived(selectedUserId ? getUserById({ id: selectedUserId }) : null);

	let createOpen = $state(false);
	let busy = $state(false);
	let newUser = $state({
		firstname: '',
		surname: '',
		emailAddress: '',
		phoneNumber: '',
		password: '',
		schoolId: '',
		isAdmin: false,
		isVendor: false,
		isParent: false,
		isStudent: true,
		isMentor: false
	});

	let deleteTargetId = $state('');
	let deleteOpen = $state(false);

	const columns: TableColumn<Record<string, unknown>>[] = [
		{ key: 'name', label: 'Name' },
		{ key: 'email', label: 'Email' },
		{ key: 'phone', label: 'Phone' },
		{ key: 'status', label: 'Status' },
		{ key: 'created', label: 'Joined' }
	];

	function field(obj: Record<string, unknown>, ...keys: string[]): string {
		for (const k of keys) {
			const v = obj[k] ?? obj[k[0].toLowerCase() + k.slice(1)];
			if (v !== undefined && v !== null && v !== '') return String(v);
		}
		return '';
	}

	async function handleAction(
		id: string,
		action:
			| 'suspend'
			| 'activate'
			| 'suspendVendor'
			| 'activateVendor'
			| 'addAdmin'
			| 'removeAdmin'
			| 'resetPassword'
			| 'delete'
	) {
		busy = true;
		try {
			await accountLifecycleAction({ id, action });
			toast.success(`Action "${action}" executed.`);
			deleteOpen = false;
			await Promise.all([directory.refresh(), userDetailQuery?.refresh()]);
		} catch (err) {
			toast.error(err instanceof Error ? err.message : 'Account action failed');
		} finally {
			busy = false;
		}
	}

	async function submitCreateUser(e: SubmitEvent) {
		e.preventDefault();
		busy = true;
		try {
			await createUserAccount({
				firstname: newUser.firstname,
				surname: newUser.surname,
				emailAddress: newUser.emailAddress,
				phoneNumber: newUser.phoneNumber,
				password: newUser.password,
				schoolId: newUser.schoolId ? Number(newUser.schoolId) : undefined,
				isAdmin: newUser.isAdmin,
				isVendor: newUser.isVendor,
				isParent: newUser.isParent,
				isStudent: newUser.isStudent,
				isMentor: newUser.isMentor
			});
			toast.success('Account created successfully.');
			createOpen = false;
			await directory.refresh();
		} catch (err) {
			toast.error(err instanceof Error ? err.message : 'Failed to create account');
		} finally {
			busy = false;
		}
	}

	const exportHref = $derived.by(() => {
		const map: Partial<Record<RoleTab, string>> = {
			students: '/api/export/students',
			parents: '/api/export/parents',
			vendors: '/api/export/vendors'
		};
		const base = map[role];
		if (!base) return null;
		const qs = new SvelteURLSearchParams();
		if (from) qs.set('from', from);
		if (to) qs.set('to', to);
		const s = qs.toString();
		return s ? `${base}?${s}` : base;
	});
</script>

<div class="motion-enter space-y-6">
	<PageHeader
		group="Users & Access"
		title="Accounts Directory"
		description="Manage administrators, students, parents, vendors, mentors, and school accounts with Excel exports."
		refreshing={directory.loading}
		onRefresh={() => directory.refresh()}
	>
		{#snippet actions()}
			{#if exportHref}
				<Button variant="outline" size="sm" class="btn-press" href={exportHref}>
					<DownloadIcon class="size-3.5" />
					<span>Export Excel</span>
				</Button>
			{/if}
			<Button size="sm" class="btn-press" onclick={() => (createOpen = true)}>
				<UserPlusIcon class="size-3.5" />
				<span>New Account</span>
			</Button>
		{/snippet}
	</PageHeader>

	<!-- Role Tabs & Analytics -->
	<section class="grid gap-4 lg:grid-cols-12">
		<div class="surface-card flex flex-col justify-between rounded-xl p-4 lg:col-span-8">
			<div class="space-y-3">
				<p class="text-xs font-semibold">Directory Segment</p>
				<div class="flex flex-wrap gap-1.5">
					{#each [{ id: 'students', label: 'Students' }, { id: 'parents', label: 'Parents' }, { id: 'vendors', label: 'Vendors' }, { id: 'verifiedVendors', label: 'Verified Vendors' }, { id: 'mentors', label: 'Mentors' }, { id: 'admins', label: 'Admins' }, { id: 'schools', label: 'School Accounts' }] as tab (tab.id)}
						<Button
							size="sm"
							variant={role === tab.id ? 'default' : 'outline'}
							class="btn-press h-8 text-xs"
							onclick={() => {
								role = tab.id as RoleTab;
								page = 1;
							}}
						>
							{tab.label}
						</Button>
					{/each}
				</div>
			</div>

			<div class="border-border/70 mt-4 flex flex-wrap items-center gap-2 border-t pt-3">
				<span class="text-muted-foreground text-xs">Date range:</span>
				<Input type="date" bind:value={from} class="h-8 w-36 text-xs" />
				<Input type="date" bind:value={to} class="h-8 w-36 text-xs" />
				{#if from || to}
					<Button
						size="sm"
						variant="ghost"
						class="h-8 text-xs"
						onclick={() => {
							from = '';
							to = '';
						}}
					>
						Clear
					</Button>
				{/if}
			</div>
		</div>

		<DonutBreakdownChart
			class="lg:col-span-4"
			title="Vendor Account Overlap"
			subtitle="Vendors with vs without student accounts"
			slices={vendorRatio
				? [
						{ label: 'With Student Acct', value: vendorRatio.withStudent, color: 'var(--chart-1)' },
						{ label: 'Vendor Only', value: vendorRatio.withoutStudent, color: 'var(--chart-2)' }
					]
				: []}
			centerLabel="Vendors"
		/>
	</section>

	<AdminDataTable
		rows={users}
		{columns}
		loading={directory.loading}
		bind:search={keyword}
		bind:page
		searchPlaceholder="Search by name, email or phone..."
		onSearchSubmit={() => (page = 1)}
	>
		{#snippet cell({ row, column })}
			{#if column.key === 'name'}
				{@const uid = field(row, 'Id', 'id')}
				<div class="flex items-center gap-1.5">
					<button
						type="button"
						class="text-foreground hover:text-secondary text-left font-medium hover:underline"
						onclick={() => (selectedUserId = uid)}
					>
						{`${field(row, 'Firstname', 'firstname')} ${field(row, 'Surname', 'surname')}`.trim() ||
							field(row, 'Fullname', 'BusinessName', 'EmailAddress') ||
							'User'}
					</button>
					{#if uid}
						<CopyButton value={uid} label="Copy user ID" />
					{/if}
				</div>
			{:else if column.key === 'email'}
				<span class="text-muted-foreground">
					{field(row, 'EmailAddress', 'Email', 'email') || '—'}
				</span>
			{:else if column.key === 'phone'}
				<span class="font-mono">{field(row, 'PhoneNumber', 'phoneNumber') || '—'}</span>
			{:else if column.key === 'status'}
				{@const active = row.IsActive ?? row.isActive ?? true}
				<StatusBadge label={active ? 'Active' : 'Suspended'} tone={active ? 'success' : 'danger'} />
			{:else if column.key === 'created'}
				{formatDate(field(row, 'CreatedDate', 'createdDate', 'createdAt'))}
			{/if}
		{/snippet}

		{#snippet rowActions({ row })}
			{@const uid = field(row, 'Id', 'id')}
			{@const active = Boolean(row.IsActive ?? row.isActive ?? true)}
			<Button
				size="sm"
				variant="outline"
				class="btn-press h-7 text-xs"
				onclick={() => (selectedUserId = uid)}
			>
				Inspect
			</Button>
			<Button
				size="sm"
				variant="outline"
				class="btn-press h-7 text-xs"
				onclick={() => handleAction(uid, active ? 'suspend' : 'activate')}
			>
				{active ? 'Suspend' : 'Activate'}
			</Button>
		{/snippet}
	</AdminDataTable>
</div>

<!-- User Inspector Drawer/Modal -->
<Dialog.Root open={Boolean(selectedUserId)} onOpenChange={(o) => !o && (selectedUserId = '')}>
	<Dialog.Content class="max-h-[85vh] overflow-y-auto sm:max-w-xl">
		<Dialog.Header>
			<Dialog.Title>Account Governance</Dialog.Title>
			<Dialog.Description class="font-mono text-xs">{selectedUserId}</Dialog.Description>
		</Dialog.Header>

		{#if userDetailQuery?.loading}
			<p class="text-muted-foreground py-6 text-xs">Loading user profile...</p>
		{:else if userDetailQuery?.current}
			{@const u = userDetailQuery.current}
			{@const uid = field(u, 'Id', 'id') || selectedUserId}
			{@const isActive = Boolean(u.IsActive ?? u.isActive ?? true)}
			{@const isAdmin = Boolean(u.IsAdmin ?? u.isAdmin)}
			<div class="space-y-4 text-xs">
				<div class="bg-muted/40 grid grid-cols-2 gap-3 rounded-lg border p-3">
					<div>
						<p class="text-muted-foreground">Full Name</p>
						<p class="font-semibold">{field(u, 'Firstname')} {field(u, 'Surname')}</p>
					</div>
					<div>
						<p class="text-muted-foreground">Email</p>
						<p class="font-medium">{field(u, 'EmailAddress')}</p>
					</div>
					<div>
						<p class="text-muted-foreground">School</p>
						<p>{field(u, 'SchoolName') || '—'}</p>
					</div>
					<div>
						<p class="text-muted-foreground">Roles</p>
						<p>{Array.isArray(u.Roles) ? u.Roles.join(', ') : '—'}</p>
					</div>
				</div>

				<div class="flex flex-wrap gap-2">
					<Button
						size="sm"
						variant="outline"
						class="btn-press h-8 text-xs"
						disabled={busy}
						onclick={() => handleAction(uid, isActive ? 'suspend' : 'activate')}
					>
						{isActive ? 'Suspend Account' : 'Activate Account'}
					</Button>
					<Button
						size="sm"
						variant="outline"
						class="btn-press h-8 text-xs"
						disabled={busy}
						onclick={() => handleAction(uid, isAdmin ? 'removeAdmin' : 'addAdmin')}
					>
						{isAdmin ? 'Remove Admin Role' : 'Grant Admin Role'}
					</Button>
					<Button
						size="sm"
						variant="outline"
						class="btn-press h-8 text-xs"
						disabled={busy}
						onclick={() => handleAction(uid, 'suspendVendor')}
					>
						Suspend Vendor Access
					</Button>
					<Button
						size="sm"
						variant="outline"
						class="btn-press h-8 text-xs"
						disabled={busy}
						onclick={() => handleAction(uid, 'activateVendor')}
					>
						Activate Vendor Access
					</Button>
					<Button
						size="sm"
						variant="outline"
						class="btn-press h-8 text-xs"
						disabled={busy}
						onclick={() => handleAction(uid, 'resetPassword')}
					>
						Admin Reset Password
					</Button>
					<Button
						size="sm"
						variant="destructive"
						class="btn-press h-8 text-xs"
						disabled={busy}
						onclick={() => {
							deleteTargetId = uid;
							deleteOpen = true;
						}}
					>
						Delete Account
					</Button>
				</div>
			</div>
		{/if}
	</Dialog.Content>
</Dialog.Root>

<!-- Create Account Dialog -->
<Dialog.Root bind:open={createOpen}>
	<Dialog.Content class="sm:max-w-lg">
		<Dialog.Header>
			<Dialog.Title>Create User Account</Dialog.Title>
		</Dialog.Header>
		<form class="space-y-3 py-2" onsubmit={submitCreateUser}>
			<div class="grid grid-cols-2 gap-3">
				<div class="space-y-1.5">
					<Label for="nu-fn">First Name</Label>
					<Input id="nu-fn" bind:value={newUser.firstname} required />
				</div>
				<div class="space-y-1.5">
					<Label for="nu-sn">Surname</Label>
					<Input id="nu-sn" bind:value={newUser.surname} required />
				</div>
			</div>
			<div class="grid grid-cols-2 gap-3">
				<div class="space-y-1.5">
					<Label for="nu-em">Email</Label>
					<Input id="nu-em" type="email" bind:value={newUser.emailAddress} required />
				</div>
				<div class="space-y-1.5">
					<Label for="nu-ph">Phone Number</Label>
					<Input id="nu-ph" bind:value={newUser.phoneNumber} required />
				</div>
			</div>
			<div class="grid grid-cols-2 gap-3">
				<div class="space-y-1.5">
					<Label for="nu-pw">Password</Label>
					<Input id="nu-pw" type="password" bind:value={newUser.password} required />
				</div>
				<div class="space-y-1.5">
					<Label for="nu-sc">School (Optional)</Label>
					<select
						id="nu-sc"
						bind:value={newUser.schoolId}
						class="border-input bg-background h-9 w-full rounded-md border px-3 text-sm"
					>
						<option value="">None</option>
						{#each schools as sc (field(sc, 'Id', 'id'))}
							<option value={field(sc, 'Id', 'id')}>{field(sc, 'Name', 'name')}</option>
						{/each}
					</select>
				</div>
			</div>
			<div class="flex flex-wrap gap-4 pt-1 text-xs">
				<label class="flex items-center gap-1.5">
					<input type="checkbox" bind:checked={newUser.isStudent} /> Student
				</label>
				<label class="flex items-center gap-1.5">
					<input type="checkbox" bind:checked={newUser.isParent} /> Parent
				</label>
				<label class="flex items-center gap-1.5">
					<input type="checkbox" bind:checked={newUser.isVendor} /> Vendor
				</label>
				<label class="flex items-center gap-1.5">
					<input type="checkbox" bind:checked={newUser.isMentor} /> Mentor
				</label>
				<label class="flex items-center gap-1.5">
					<input type="checkbox" bind:checked={newUser.isAdmin} /> Admin
				</label>
			</div>
			<Dialog.Footer>
				<Button type="button" variant="outline" onclick={() => (createOpen = false)}>Cancel</Button>
				<Button type="submit" class="btn-press" disabled={busy}>Create Account</Button>
			</Dialog.Footer>
		</form>
	</Dialog.Content>
</Dialog.Root>

<ConfirmActionDialog
	bind:open={deleteOpen}
	title="Delete User Account?"
	description="This permanently removes or deactivates the selected user account."
	confirmLabel="Delete Account"
	confirmPhrase="DELETE"
	destructive={true}
	{busy}
	onConfirm={() => handleAction(deleteTargetId, 'delete')}
/>
