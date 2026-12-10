<script lang="ts">
	import ArrowUpRightIcon from '@lucide/svelte/icons/arrow-up-right';
	import type { StatusTone } from './StatusBadge.svelte';
	import { cn } from '#lib/utils.js';

	let {
		title,
		value,
		subtitle,
		badge,
		tone = 'neutral',
		href,
		class: className
	}: {
		title: string;
		value: string | number;
		subtitle?: string;
		badge?: string;
		tone?: StatusTone;
		href?: string;
		class?: string;
	} = $props();
	const toneText: Record<StatusTone, string> = {
		success: 'text-emerald-700 dark:text-emerald-400',
		warning: 'text-amber-700 dark:text-amber-400',
		danger: 'text-red-700 dark:text-red-400',
		info: 'text-secondary',
		neutral: 'text-muted-foreground'
	};
</script>

{#if href}
	<a
		{href}
		class={cn(
			'surface-card surface-interactive group block rounded-xl p-5 no-underline',
			className
		)}
	>
		<div class="flex items-start justify-between gap-2">
			<p class="text-muted-foreground text-xs font-medium">{title}</p>
			<ArrowUpRightIcon
				class="text-muted-foreground/60 group-hover:text-foreground size-3.5 shrink-0 transition-colors duration-150"
			/>
		</div>
		<div class="mt-2 flex items-baseline justify-between gap-2">
			<p class="text-foreground text-2xl font-medium tracking-tight tabular-nums">{value}</p>
			{#if badge}
				<span class={cn('shrink-0 font-mono text-xs tabular-nums', toneText[tone])}>{badge}</span>
			{/if}
		</div>
		{#if subtitle}
			<p class="text-muted-foreground mt-1.5 truncate text-xs">{subtitle}</p>
		{/if}
	</a>
{:else}
	<div class={cn('surface-card rounded-xl p-5', className)}>
		<div class="flex items-start justify-between gap-2">
			<p class="text-muted-foreground text-xs font-medium">{title}</p>
			{#if badge}
				<span class={cn('shrink-0 font-mono text-xs tabular-nums', toneText[tone])}>{badge}</span>
			{/if}
		</div>
		<p class="text-foreground mt-2 text-2xl font-medium tracking-tight tabular-nums">{value}</p>
		{#if subtitle}
			<p class="text-muted-foreground mt-1.5 truncate text-xs">{subtitle}</p>
		{/if}
	</div>
{/if}
