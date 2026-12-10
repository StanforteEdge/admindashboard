<script lang="ts">
	import { goto } from '$app/navigation';
	import * as Command from '#lib/components/ui/command/index.js';
	import { NAV_GROUPS } from '#lib/config/navigation.js';
	import NavIcon from './NavIcon.svelte';

	let { open = $bindable(false) }: { open: boolean } = $props();

	function handleKeydown(e: KeyboardEvent) {
		if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
			e.preventDefault();
			open = !open;
		}
	}

	async function navigate(href: string) {
		open = false;
		await goto(href);
	}
</script>

<svelte:window onkeydown={handleKeydown} />

<Command.Dialog bind:open title="Search modules" description="Open any Facity admin module">
	<Command.Input placeholder="Search modules" />
	<Command.List>
		<Command.Empty>No matching module</Command.Empty>
		{#each NAV_GROUPS as group (group.id)}
			<Command.Group heading={group.label}>
				{#each group.items as item (item.href)}
					<Command.Item
						value={`${item.title} ${group.label} ${(item.keywords ?? []).join(' ')}`}
						onSelect={() => navigate(item.href)}
					>
						<NavIcon name={item.icon} class="text-muted-foreground size-4" />
						<div class="min-w-0 flex-1">
							<p class="truncate text-sm font-medium">{item.title}</p>
							{#if item.description}
								<p class="text-muted-foreground truncate text-xs">{item.description}</p>
							{/if}
						</div>
					</Command.Item>
				{/each}
			</Command.Group>
		{/each}
	</Command.List>
</Command.Dialog>
