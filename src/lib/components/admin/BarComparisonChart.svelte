<script lang="ts">
	import { cn } from '#lib/utils.js';
	import { formatNumber } from '#lib/format.js';

	export interface BarDatum {
		label: string;
		value: number;
		secondary?: number;
	}

	let {
		title,
		subtitle,
		data = [],
		primaryLabel = 'Primary',
		secondaryLabel,
		primaryColor = 'var(--chart-1)',
		secondaryColor = 'var(--chart-2)',
		valueFormatter = formatNumber,
		height = 220,
		class: className
	}: {
		title: string;
		subtitle?: string;
		data: BarDatum[];
		primaryLabel?: string;
		secondaryLabel?: string;
		primaryColor?: string;
		secondaryColor?: string;
		valueFormatter?: (v: number) => string;
		height?: number;
		class?: string;
	} = $props();

	const width = 620;
	const padL = 52;
	const padR = 16;
	const padT = 16;
	const padB = 30;
	const innerW = width - padL - padR;

	let hoveredIdx = $state<number | null>(null);
	const innerH = $derived(height - padT - padB);

	const maxVal = $derived.by(() => {
		if (!data.length) return 10;
		return Math.max(...data.map((d) => Math.max(d.value, d.secondary ?? 0)), 1) * 1.15;
	});

	const ticks = $derived(
		[0, 0.25, 0.5, 0.75, 1].map((t) => ({
			y: padT + innerH - t * innerH,
			val: Math.round(t * maxVal)
		}))
	);

	const activeItem = $derived(hoveredIdx !== null ? data[hoveredIdx] : null);
</script>

<div class={cn('surface-card rounded-xl p-4 sm:p-5', className)}>
	<div class="mb-3 flex flex-wrap items-start justify-between gap-2">
		<div>
			<h3 class="text-foreground text-sm font-medium">{title}</h3>
			{#if subtitle}
				<p class="text-muted-foreground text-xs">{subtitle}</p>
			{/if}
		</div>
		<div class="flex items-center gap-3 text-xs">
			<span class="text-muted-foreground inline-flex items-center gap-1.5">
				<span class="size-2 rounded-xs" style="background: {primaryColor}"></span>
				{primaryLabel}
			</span>
			{#if secondaryLabel}
				<span class="text-muted-foreground inline-flex items-center gap-1.5">
					<span class="size-2 rounded-xs" style="background: {secondaryColor}"></span>
					{secondaryLabel}
				</span>
			{/if}
		</div>
	</div>

	{#if !data.length}
		<div
			class="text-muted-foreground flex items-center justify-center rounded-lg border border-dashed text-xs"
			style="height: {height}px"
		>
			No comparison records available
		</div>
	{:else}
		<div class="relative w-full">
			<svg
				viewBox="0 0 {width} {height}"
				class="h-auto w-full overflow-visible select-none"
				role="img"
				aria-label={title}
				onmouseleave={() => (hoveredIdx = null)}
			>
				{#each ticks as tick (tick.val + '-' + tick.y)}
					<line
						x1={padL}
						x2={width - padR}
						y1={tick.y}
						y2={tick.y}
						stroke="var(--border)"
						stroke-dasharray="3 3"
					/>
					<text
						x={padL - 8}
						y={tick.y + 3}
						text-anchor="end"
						class="fill-muted-foreground font-mono text-[11px] tabular-nums"
					>
						{valueFormatter(tick.val)}
					</text>
				{/each}

				{#each data as item, i (item.label + i)}
					{@const slotW = innerW / data.length}
					{@const hasSecond = secondaryLabel !== undefined && item.secondary !== undefined}
					{@const barW = Math.min(hasSecond ? slotW * 0.34 : slotW * 0.54, 28)}
					{@const center = padL + slotW * i + slotW / 2}
					{@const h1 = Math.max(2, (item.value / maxVal) * innerH)}
					{@const x1 = hasSecond ? center - barW - 2 : center - barW / 2}
					{@const y1 = padT + innerH - h1}

					<rect
						x={padL + slotW * i}
						y={padT}
						width={slotW}
						height={innerH}
						fill={hoveredIdx === i ? 'var(--muted)' : 'transparent'}
						fill-opacity="0.35"
						rx="4"
						role="presentation"
						onmouseenter={() => (hoveredIdx = i)}
					/>

					<rect
						x={x1}
						y={y1}
						width={barW}
						height={h1}
						rx="3"
						fill={primaryColor}
						opacity={hoveredIdx === null || hoveredIdx === i ? 1 : 0.6}
						class="pointer-events-none transition-opacity duration-150"
					/>

					{#if hasSecond && item.secondary !== undefined}
						{@const h2 = Math.max(2, (item.secondary / maxVal) * innerH)}
						{@const x2 = center + 2}
						{@const y2 = padT + innerH - h2}
						<rect
							x={x2}
							y={y2}
							width={barW}
							height={h2}
							rx="3"
							fill={secondaryColor}
							opacity={hoveredIdx === null || hoveredIdx === i ? 1 : 0.6}
							class="pointer-events-none transition-opacity duration-150"
						/>
					{/if}

					<text
						x={center}
						y={height - 8}
						text-anchor="middle"
						class="fill-muted-foreground font-mono text-[11px]"
					>
						{item.label.length > 10 ? `${item.label.slice(0, 9)}…` : item.label}
					</text>
				{/each}
			</svg>

			{#if activeItem}
				<div
					class="bg-popover text-popover-foreground pointer-events-none absolute top-2 right-2 rounded-lg border px-2.5 py-1.5 text-xs shadow-md"
				>
					<p class="font-medium">{activeItem.label}</p>
					<p class="text-muted-foreground tabular-nums">
						{primaryLabel}:
						<span class="text-foreground font-semibold">{valueFormatter(activeItem.value)}</span>
					</p>
					{#if secondaryLabel && activeItem.secondary !== undefined}
						<p class="text-muted-foreground tabular-nums">
							{secondaryLabel}:
							<span class="text-foreground font-semibold">
								{valueFormatter(activeItem.secondary)}
							</span>
						</p>
					{/if}
				</div>
			{/if}
		</div>
	{/if}
</div>
