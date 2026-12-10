<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import KeyRoundIcon from '@lucide/svelte/icons/key-round';
	import LogOutIcon from '@lucide/svelte/icons/log-out';
	import { toast } from 'svelte-sonner';
	import FacityLogo from './FacityLogo.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import * as Sidebar from '#lib/components/ui/sidebar/index.js';
	import { NAV_GROUPS } from '#lib/config/navigation.js';
	import { changeMyPassword } from '#lib/remote/auth.remote.js';
	import type { AdminSessionUser } from '#lib/types.js';
	import NavIcon from './NavIcon.svelte';

	let { admin }: { admin: Omit<AdminSessionUser, 'isAdmin' | 'expiresAt'> | null } = $props();

	let passwordDialogOpen = $state(false);
	let newPassword = $state('');
	let confirmPassword = $state('');
	let changingPassword = $state(false);
	let loggingOut = $state(false);

	function isActive(href: string): boolean {
		const current = page.url.pathname;
		if (href === '/') return current === '/';
		return current === href || current.startsWith(`${href}/`);
	}

	async function handleLogout() {
		loggingOut = true;
		try {
			const res = await fetch('/api/auth/logout', { method: 'POST' });
			if (!res.ok) {
				throw new Error(`Sign out failed (${res.status})`);
			}
			await goto('/login', { invalidateAll: true });
		} catch (err) {
			toast.error(err instanceof Error ? err.message : 'Unable to sign out');
		} finally {
			loggingOut = false;
		}
	}

	async function handleChangePassword(e: SubmitEvent) {
		e.preventDefault();
		if (newPassword.length < 6) {
			toast.error('New password must be at least 6 characters.');
			return;
		}
		if (newPassword !== confirmPassword) {
			toast.error('Passwords do not match.');
			return;
		}
		changingPassword = true;
		try {
			await changeMyPassword({ password: newPassword });
			toast.success('Administrator password updated.');
			newPassword = '';
			confirmPassword = '';
			passwordDialogOpen = false;
		} catch (err) {
			toast.error(err instanceof Error ? err.message : 'Failed to update password');
		} finally {
			changingPassword = false;
		}
	}
</script>

<Sidebar.Root collapsible="icon" variant="sidebar">
	<Sidebar.Header class="border-sidebar-border/80 border-b px-3 py-3">
		<a href="/" class="flex items-center gap-2 no-underline">
			<FacityLogo size="md" wordmarkClass="group-data-[collapsible=icon]:hidden" />
		</a>
	</Sidebar.Header>

	<Sidebar.Content class="py-2">
		{#each NAV_GROUPS as group (group.id)}
			<Sidebar.Group class="pt-3 first:pt-1">
				<Sidebar.GroupLabel class="text-muted-foreground text-xs font-medium">
					{group.label}
				</Sidebar.GroupLabel>
				<Sidebar.GroupContent>
					<Sidebar.Menu>
						{#each group.items as item (item.href)}
							{@const active = isActive(item.href)}
							<Sidebar.MenuItem>
								<Sidebar.MenuButton isActive={active} tooltipContent={item.title}>
									{#snippet child({ props })}
										<a href={item.href} {...props}>
											<NavIcon name={item.icon} class="size-4 shrink-0" />
											<span>{item.title}</span>
										</a>
									{/snippet}
								</Sidebar.MenuButton>
							</Sidebar.MenuItem>
						{/each}
					</Sidebar.Menu>
				</Sidebar.GroupContent>
			</Sidebar.Group>
		{/each}
	</Sidebar.Content>

	<Sidebar.Footer class="border-sidebar-border/80 border-t p-3">
		{#if admin}
			<div class="space-y-2 group-data-[collapsible=icon]:hidden">
				<div class="flex items-center justify-between gap-2">
					<div class="min-w-0">
						<p class="text-sidebar-foreground truncate text-xs font-semibold">
							{admin.firstName}
							{admin.surname}
						</p>
						<p class="text-muted-foreground truncate text-[11px]">{admin.email}</p>
					</div>
					<span
						class="border-border bg-muted text-muted-foreground shrink-0 rounded-md border px-1.5 py-0.5 font-mono text-[11px]"
					>
						Admin
					</span>
				</div>
				<div class="grid grid-cols-2 gap-1.5">
					<Button
						variant="outline"
						size="sm"
						class="btn-press h-7 justify-start px-2 text-xs"
						onclick={() => (passwordDialogOpen = true)}
					>
						<KeyRoundIcon class="size-3" />
						<span>Password</span>
					</Button>
					<Button
						variant="outline"
						size="sm"
						class="btn-press text-destructive hover:text-destructive h-7 justify-start px-2 text-xs"
						disabled={loggingOut}
						onclick={handleLogout}
					>
						<LogOutIcon class="size-3" />
						<span>{loggingOut ? 'Exiting...' : 'Sign out'}</span>
					</Button>
				</div>
			</div>
			<div class="hidden justify-center group-data-[collapsible=icon]:flex">
				<Button
					variant="ghost"
					size="icon"
					class="size-8"
					title="Sign out"
					disabled={loggingOut}
					onclick={handleLogout}
				>
					<LogOutIcon class="size-4" />
				</Button>
			</div>
		{/if}
	</Sidebar.Footer>
	<Sidebar.Rail />
</Sidebar.Root>

<Dialog.Root bind:open={passwordDialogOpen}>
	<Dialog.Content class="sm:max-w-md">
		<Dialog.Header>
			<Dialog.Title>Change Administrator Password</Dialog.Title>
		</Dialog.Header>
		<form class="space-y-3 py-2" onsubmit={handleChangePassword}>
			<div class="space-y-1.5">
				<Label for="new-admin-pw">New Password</Label>
				<Input
					id="new-admin-pw"
					type="password"
					bind:value={newPassword}
					placeholder="Minimum 6 characters"
					required
				/>
			</div>
			<div class="space-y-1.5">
				<Label for="confirm-admin-pw">Confirm New Password</Label>
				<Input
					id="confirm-admin-pw"
					type="password"
					bind:value={confirmPassword}
					placeholder="Repeat new password"
					required
				/>
			</div>
			<Dialog.Footer>
				<Button type="button" variant="outline" onclick={() => (passwordDialogOpen = false)}>
					Cancel
				</Button>
				<Button type="submit" class="btn-press" disabled={changingPassword}>
					{changingPassword ? 'Saving...' : 'Update Password'}
				</Button>
			</Dialog.Footer>
		</form>
	</Dialog.Content>
</Dialog.Root>
