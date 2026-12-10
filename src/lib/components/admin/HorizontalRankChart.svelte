<script lang="ts">
	import { cn } from '#lib/utils.js';
	import { formatNumber } from '#lib/format.js';

	export interface RankItem {
		label: string;
		value: number;
		hint?: string;
	}

	let {
		title,
		subtitle,
		items = [],
		color = 'var(--chart-1)',
		valueFormatter = formatNumber,
		maxItems = 7,
		class: className
	}: {
		title: string;
		subtitle?: string;
		items: RankItem[];
		color?: string;
		valueFormatter?: (v: number) => string;
		maxItems?: number;
		class?: string;
	} = $props();

	const visible = $derived(items.slice(0, maxItems));
	const maxVal = $derived(Math.max(...visible.map((i) => i.value), 1));
</script>

<div class={cn('surface-card rounded-xl p-4 sm:p-5', className)}>
	<div class="mb-3">
		<h3 class="text-foreground text-sm font-medium">{title}</h3>
		{#if subtitle}
			<p class="text-muted-foreground text-xs">{subtitle}</p>
		{/if}
	</div>

	{#if !visible.length}
		<div
			class="text-muted-foreground flex h-40 items-center justify-center rounded-lg border border-dashed text-xs"
		>
			No ranked records available
		</div>
	{:else}
		<div class="space-y-3">
			{#each visible as item, idx (item.label + idx)}
				{@const pct = Math.max(4, Math.min(100, (item.value / maxVal) * 100))}
				<div class="space-y-1">
					<div class="flex items-baseline justify-between gap-2 text-xs">
						<span class="text-foreground truncate font-medium">
							<span class="text-muted-foreground mr-1.5 tabular-nums">{idx + 1}.</span>
							{item.label}
						</span>
						<span class="text-foreground shrink-0 font-semibold tabular-nums">
							{valueFormatter(item.value)}
						</span>
					</div>
					<div class="bg-muted h-2 w-full overflow-hidden rounded-full">
						<div
							class="h-full rounded-full transition-opacity duration-150"
							style="width: {pct}%; background: {color}"
						></div>
					</div>
					{#if item.hint}
						<p class="text-muted-foreground truncate text-[11px]">{item.hint}</p>
					{/if}
				</div>
			{/each}
		</div>
	{/if}
</div>
