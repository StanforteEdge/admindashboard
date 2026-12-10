<script lang="ts">
	import { cn } from '#lib/utils.js';
	import { formatNumber } from '#lib/format.js';

	export interface DonutSlice {
		label: string;
		value: number;
		color?: string;
	}

	const DEFAULT_COLORS = [
		'var(--chart-1)',
		'var(--chart-2)',
		'var(--chart-3)',
		'var(--chart-4)',
		'var(--chart-5)'
	];

	let {
		title,
		subtitle,
		slices = [],
		centerLabel = 'Total',
		valueFormatter = formatNumber,
		class: className
	}: {
		title: string;
		subtitle?: string;
		slices: DonutSlice[];
		centerLabel?: string;
		valueFormatter?: (v: number) => string;
		class?: string;
	} = $props();

	let activeIdx = $state<number | null>(null);

	const cleanSlices = $derived(
		slices.map((s, idx) => ({
			...s,
			value: Math.max(0, s.value),
			color: s.color ?? DEFAULT_COLORS[idx % DEFAULT_COLORS.length]
		}))
	);

	const total = $derived(cleanSlices.reduce((sum, s) => sum + s.value, 0));

	const radius = 56;
	const circumference = 2 * Math.PI * radius;

	const segments = $derived.by(() => {
		let offset = 0;
		return cleanSlices.map((slice) => {
			const ratio = total > 0 ? slice.value / total : 0;
			const length = ratio * circumference;
			const seg = {
				...slice,
				ratio,
				dasharray: `${length} ${circumference}`,
				dashoffset: -offset
			};
			offset += length;
			return seg;
		});
	});

	const activeSlice = $derived(activeIdx !== null ? segments[activeIdx] : null);
</script>

<div class={cn('surface-card rounded-xl p-4 sm:p-5', className)}>
	<div class="mb-3">
		<h3 class="text-foreground text-sm font-medium">{title}</h3>
		{#if subtitle}
			<p class="text-muted-foreground text-xs">{subtitle}</p>
		{/if}
	</div>

	{#if total === 0}
		<div
			class="text-muted-foreground flex h-44 items-center justify-center rounded-lg border border-dashed text-xs"
		>
			No breakdown data available
		</div>
	{:else}
		<div class="flex flex-col items-center gap-4 sm:flex-row sm:items-center">
			<div class="relative size-36 shrink-0">
				<svg viewBox="0 0 144 144" class="size-full -rotate-90" role="img" aria-label={title}>
					<circle cx="72" cy="72" r={radius} fill="none" stroke="var(--muted)" stroke-width="16" />
					{#each segments as seg, i (seg.label + i)}
						{#if seg.value > 0}
							<circle
								cx="72"
								cy="72"
								r={radius}
								fill="none"
								stroke={seg.color}
								stroke-width={activeIdx === i ? '19' : '16'}
								stroke-dasharray={seg.dasharray}
								stroke-dashoffset={seg.dashoffset}
								opacity={activeIdx === null || activeIdx === i ? 1 : 0.45}
								class="cursor-pointer transition-opacity duration-150"
								role="presentation"
								onmouseenter={() => (activeIdx = i)}
								onmouseleave={() => (activeIdx = null)}
							/>
						{/if}
					{/each}
				</svg>
				<div
					class="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center"
				>
					<span class="text-muted-foreground max-w-[88px] truncate text-[11px] font-medium">
						{activeSlice ? activeSlice.label : centerLabel}
					</span>
					<span class="text-foreground font-mono text-sm font-medium tabular-nums">
						{valueFormatter(activeSlice ? activeSlice.value : total)}
					</span>
				</div>
			</div>

			<div class="w-full min-w-0 flex-1 space-y-2">
				{#each segments as seg, i (seg.label + i)}
					<button
						type="button"
						class={cn(
							'flex w-full items-center justify-between gap-2 rounded-md px-2 py-1 text-left text-xs transition-colors',
							activeIdx === i ? 'bg-muted' : 'hover:bg-muted/60'
						)}
						onmouseenter={() => (activeIdx = i)}
						onmouseleave={() => (activeIdx = null)}
					>
						<span class="flex min-w-0 items-center gap-2">
							<span class="size-2.5 shrink-0 rounded-xs" style="background: {seg.color}"></span>
							<span class="text-foreground truncate font-medium">{seg.label}</span>
						</span>
						<span class="text-muted-foreground shrink-0 tabular-nums">
							{valueFormatter(seg.value)}
							<span class="ml-1 opacity-75">({Math.round(seg.ratio * 100)}%)</span>
						</span>
					</button>
				{/each}
			</div>
		</div>
	{/if}
</div>
