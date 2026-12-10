<script lang="ts">
	import type { Snippet } from 'svelte';
	import RefreshCwIcon from '@lucide/svelte/icons/refresh-cw';
	import { Button } from '#lib/components/ui/button/index.js';
	import { cn } from '#lib/utils.js';

	let {
		title,
		description,
		group,
		onRefresh,
		refreshing = false,
		actions,
		class: className
	}: {
		title: string;
		description?: string;
		group?: string;
		onRefresh?: () => void;
		refreshing?: boolean;
		actions?: Snippet;
		class?: string;
	} = $props();
</script>

<div
	class={cn(
		'border-border/70 flex flex-col gap-3 border-b pb-4 sm:flex-row sm:items-end sm:justify-between',
		className
	)}
>
	<div class="min-w-0">
		{#if group}
			<p class="text-muted-foreground text-xs font-medium">{group}</p>
		{/if}
		<h1 class="text-foreground mt-0.5 text-xl font-medium tracking-tight sm:text-2xl">{title}</h1>
		{#if description}
			<p class="text-muted-foreground mt-1 max-w-2xl text-sm">{description}</p>
		{/if}
	</div>
	<div class="flex shrink-0 flex-wrap items-center gap-2">
		{#if onRefresh}
			<Button
				variant="outline"
				size="sm"
				class="btn-press"
				onclick={onRefresh}
				disabled={refreshing}
			>
				<RefreshCwIcon class={cn('size-3.5', refreshing && 'animate-spin')} />
				<span>{refreshing ? 'Refreshing' : 'Refresh'}</span>
			</Button>
		{/if}
		{@render actions?.()}
	</div>
</div>
