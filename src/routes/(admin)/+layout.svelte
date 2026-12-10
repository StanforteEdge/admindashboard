<script lang="ts">
	import { page } from '$app/state';
	import MoonIcon from '@lucide/svelte/icons/moon';
	import SearchIcon from '@lucide/svelte/icons/search';
	import SunIcon from '@lucide/svelte/icons/sun';
	import { mode, toggleMode } from 'mode-watcher';
	import AdminSidebar from '#lib/components/admin/AdminSidebar.svelte';
	import CommandPalette from '#lib/components/admin/CommandPalette.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Sidebar from '#lib/components/ui/sidebar/index.js';
	import { findNavGroup, findNavItem } from '#lib/config/navigation.js';

	let { data, children } = $props();
	let paletteOpen = $state(false);

	const currentItem = $derived(findNavItem(page.url.pathname));
	const currentGroup = $derived(findNavGroup(page.url.pathname));
</script>

<Sidebar.Provider>
	<AdminSidebar admin={data.admin} />
	<Sidebar.Inset>
		<header
			class="bg-background/85 border-border/70 sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-3 border-b px-4 backdrop-blur-md sm:px-6"
		>
			<div class="flex min-w-0 items-center gap-2.5">
				<Sidebar.Trigger class="btn-press" />
				<div class="bg-border hidden h-4 w-px sm:block"></div>
				<div class="flex min-w-0 items-center gap-1.5 text-xs sm:text-sm">
					{#if currentGroup}
						<span class="text-muted-foreground hidden truncate sm:inline">
							{currentGroup.label}
						</span>
						<span class="text-muted-foreground hidden sm:inline">/</span>
					{/if}
					<span class="text-foreground truncate font-medium">
						{currentItem?.title ?? 'Administration'}
					</span>
				</div>
			</div>

			<div class="flex items-center gap-2">
				<Button
					variant="outline"
					size="sm"
					class="btn-press text-muted-foreground hidden h-8 gap-2 px-2.5 text-xs md:inline-flex"
					onclick={() => (paletteOpen = true)}
				>
					<SearchIcon class="size-3.5" />
					<span>Search</span>
					<kbd
						class="bg-muted text-muted-foreground rounded border px-1.5 py-0.5 font-mono text-[11px]"
					>
						Ctrl K
					</kbd>
				</Button>
				<Button
					variant="ghost"
					size="icon"
					class="size-8 md:hidden"
					aria-label="Open module search"
					onclick={() => (paletteOpen = true)}
				>
					<SearchIcon class="size-4" />
				</Button>

				<Button
					variant="ghost"
					size="icon"
					class="btn-press size-8"
					aria-label="Toggle color theme"
					onclick={toggleMode}
				>
					{#if mode.current === 'dark'}
						<SunIcon class="size-4" />
					{:else}
						<MoonIcon class="size-4" />
					{/if}
				</Button>
			</div>
		</header>

		<main class="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6">
			{@render children()}
		</main>
	</Sidebar.Inset>
</Sidebar.Provider>

<CommandPalette bind:open={paletteOpen} />
