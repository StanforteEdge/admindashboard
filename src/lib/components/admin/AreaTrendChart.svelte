<script lang="ts">
	import { cn } from '#lib/utils.js';
	import { formatNumber } from '#lib/format.js';

	export interface TrendPoint {
		label: string;
		value: number;
		secondary?: number;
	}

	let {
		title,
		subtitle,
		data = [],
		primaryLabel = 'Count',
		secondaryLabel,
		valueFormatter = formatNumber,
		color = 'var(--chart-1)',
		secondaryColor = 'var(--chart-2)',
		height = 220,
		class: className
	}: {
		title: string;
		subtitle?: string;
		data: TrendPoint[];
		primaryLabel?: string;
		secondaryLabel?: string;
		valueFormatter?: (v: number) => string;
		color?: string;
		secondaryColor?: string;
		height?: number;
		class?: string;
	} = $props();

	const width = 620;
	const padL = 48;
	const padR = 16;
	const padT = 16;
	const padB = 28;
	const innerW = width - padL - padR;

	let hoveredIdx = $state<number | null>(null);
	const uid = $props.id();

	const innerH = $derived(height - padT - padB);

	const maxVal = $derived.by(() => {
		if (!data.length) return 10;
		const m = Math.max(...data.map((d) => Math.max(d.value, d.secondary ?? 0)), 1);
		return m * 1.15;
	});

	const coords = $derived.by(() => {
		if (!data.length) return [];
		return data.map((d, i) => {
			const x = data.length === 1 ? padL + innerW / 2 : padL + (i / (data.length - 1)) * innerW;
			const y = padT + innerH - (d.value / maxVal) * innerH;
			const y2 =
				d.secondary !== undefined ? padT + innerH - (d.secondary / maxVal) * innerH : undefined;
			return { x, y, y2, ...d };
		});
	});

	function buildSmoothPath(pts: { x: number; y: number }[]): string {
		if (!pts.length) return '';
		if (pts.length === 1) return `M ${pts[0].x} ${pts[0].y}`;
		let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
		for (let i = 0; i < pts.length - 1; i++) {
			const p0 = pts[i];
			const p1 = pts[i + 1];
			const cx = ((p0.x + p1.x) / 2).toFixed(1);
			d += ` C ${cx} ${p0.y.toFixed(1)}, ${cx} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
		}
		return d;
	}

	const linePath = $derived(buildSmoothPath(coords));
	const areaPath = $derived.by(() => {
		if (!coords.length) return '';
		const baseline = (padT + innerH).toFixed(1);
		return `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${baseline} L ${coords[0].x.toFixed(1)} ${baseline} Z`;
	});

	const secondaryPath = $derived.by(() => {
		const pts = coords
			.filter((c): c is typeof c & { y2: number } => c.y2 !== undefined)
			.map((c) => ({ x: c.x, y: c.y2 }));
		return buildSmoothPath(pts);
	});

	const ticks = $derived(
		[0, 0.25, 0.5, 0.75, 1].map((t) => ({
			y: padT + innerH - t * innerH,
			val: Math.round(t * maxVal)
		}))
	);

	const activePoint = $derived(hoveredIdx !== null ? coords[hoveredIdx] : null);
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
				<span class="size-2 rounded-full" style="background: {color}"></span>
				{primaryLabel}
			</span>
			{#if secondaryLabel}
				<span class="text-muted-foreground inline-flex items-center gap-1.5">
					<span class="size-2 rounded-full" style="background: {secondaryColor}"></span>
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
			No time-series records for this period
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
				<defs>
					<linearGradient id="area-grad-{uid}" x1="0" y1="0" x2="0" y2="1">
						<stop offset="0%" stop-color={color} stop-opacity="0.28" />
						<stop offset="100%" stop-color={color} stop-opacity="0.01" />
					</linearGradient>
				</defs>

				<!-- Horizontal Gridlines -->
				{#each ticks as tick (tick.val + '-' + tick.y)}
					<line
						x1={padL}
						x2={width - padR}
						y1={tick.y}
						y2={tick.y}
						stroke="var(--border)"
						stroke-dasharray="3 3"
						stroke-width="1"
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

				<!-- Area & Line -->
				<path d={areaPath} fill="url(#area-grad-{uid})" />
				<path d={linePath} fill="none" stroke={color} stroke-width="2.25" stroke-linecap="round" />

				{#if secondaryPath}
					<path
						d={secondaryPath}
						fill="none"
						stroke={secondaryColor}
						stroke-width="2"
						stroke-dasharray="4 3"
						stroke-linecap="round"
					/>
				{/if}

				<!-- Active crosshair -->
				{#if activePoint}
					<line
						x1={activePoint.x}
						x2={activePoint.x}
						y1={padT}
						y2={padT + innerH}
						stroke="var(--foreground)"
						stroke-opacity="0.22"
						stroke-width="1"
					/>
					<circle
						cx={activePoint.x}
						cy={activePoint.y}
						r="4.5"
						fill={color}
						stroke="var(--card)"
						stroke-width="2"
					/>
					{#if activePoint.y2 !== undefined}
						<circle
							cx={activePoint.x}
							cy={activePoint.y2}
							r="4"
							fill={secondaryColor}
							stroke="var(--card)"
							stroke-width="2"
						/>
					{/if}
				{/if}

				<!-- X-Axis labels & interactive columns -->
				{#each coords as pt, i (pt.label + i)}
					{@const showLabel =
						coords.length <= 8 || i % Math.ceil(coords.length / 7) === 0 || i === coords.length - 1}
					{#if showLabel}
						<text
							x={pt.x}
							y={height - 6}
							text-anchor="middle"
							class="fill-muted-foreground font-mono text-[11px]"
						>
							{pt.label}
						</text>
					{/if}
					{@const colW = coords.length > 1 ? innerW / (coords.length - 1) : innerW}
					<rect
						x={pt.x - colW / 2}
						y={padT}
						width={colW}
						height={innerH}
						fill="transparent"
						role="presentation"
						onmouseenter={() => (hoveredIdx = i)}
					/>
				{/each}
			</svg>

			{#if activePoint}
				<div
					class="bg-popover text-popover-foreground pointer-events-none absolute top-2 right-2 rounded-lg border px-2.5 py-1.5 text-xs shadow-md"
				>
					<p class="font-medium">{activePoint.label}</p>
					<p class="text-muted-foreground tabular-nums">
						{primaryLabel}:
						<span class="text-foreground font-semibold">{valueFormatter(activePoint.value)}</span>
					</p>
					{#if secondaryLabel && activePoint.secondary !== undefined}
						<p class="text-muted-foreground tabular-nums">
							{secondaryLabel}:
							<span class="text-foreground font-semibold">
								{valueFormatter(activePoint.secondary)}
							</span>
						</p>
					{/if}
				</div>
			{/if}
		</div>
	{/if}
</div>
