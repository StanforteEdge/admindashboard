<script lang="ts">
	import StatusBadge from './StatusBadge.svelte';
	import { formatDateTime, formatNaira, formatNumber } from '#lib/format.js';
	import { cn } from '#lib/utils.js';

	let {
		data,
		emptyText = 'No details available.',
		excludeKeys = [],
		compact = false,
		class: className
	}: {
		data: unknown;
		emptyText?: string;
		excludeKeys?: string[];
		compact?: boolean;
		class?: string;
	} = $props();

	const CURRENCY_KEY_RE =
		/(amount|balance|fee|price|total|vat|credit|debit|limit|revenue|principal|payout|cost|charge|deposit|withdraw)/i;
	const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2})?(\.\d+)?(Z|[+-]\d{2}:?\d{2})?)?$/;

	function humanizeKey(key: string): string {
		return key
			.replace(/([a-z0-9])([A-Z])/g, '$1 $2')
			.replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
			.replace(/[_-]+/g, ' ')
			.replace(/\bId\b/g, 'ID')
			.replace(/\bUrl\b/g, 'URL')
			.replace(/\bVat\b/g, 'VAT')
			.replace(/\bSms\b/g, 'SMS')
			.replace(/\bIso\b/g, 'ISO')
			.replace(/^./, (c) => c.toUpperCase())
			.trim();
	}

	function isPlainObject(v: unknown): v is Record<string, unknown> {
		return typeof v === 'object' && v !== null && !Array.isArray(v);
	}

	function formatScalar(key: string, value: unknown): string {
		if (value === null || value === undefined || value === '') return '—';
		if (typeof value === 'number') {
			if (CURRENCY_KEY_RE.test(key) && !/count|qty|quantity|days|id$/i.test(key)) {
				return formatNaira(value);
			}
			return formatNumber(value);
		}
		if (typeof value === 'string') {
			if (ISO_DATE_RE.test(value)) {
				const formatted = formatDateTime(value);
				if (formatted && formatted !== '—') return formatted;
			}
			return value;
		}
		return String(value);
	}

	function getEntries(obj: Record<string, unknown>): [string, unknown][] {
		const excluded = new Set(excludeKeys.map((k) => k.toLowerCase()));
		return Object.entries(obj).filter(
			([k, v]) => !excluded.has(k.toLowerCase()) && v !== undefined && v !== null && v !== ''
		);
	}
</script>

{#if data === null || data === undefined || data === ''}
	<p class={cn('text-muted-foreground text-xs', className)}>{emptyText}</p>
{:else if typeof data === 'string' || typeof data === 'number' || typeof data === 'boolean'}
	<div class={cn('bg-muted/40 rounded-lg border px-3.5 py-2.5 text-sm', className)}>
		{#if typeof data === 'boolean'}
			<StatusBadge label={data ? 'Yes' : 'No'} tone={data ? 'success' : 'neutral'} />
		{:else}
			<p class="text-foreground break-words whitespace-pre-wrap">{String(data)}</p>
		{/if}
	</div>
{:else if Array.isArray(data)}
	{#if data.length === 0}
		<p class={cn('text-muted-foreground text-xs', className)}>{emptyText}</p>
	{:else}
		<div class={cn('space-y-2', className)}>
			{#each data as item, idx (idx)}
				{#if isPlainObject(item)}
					{@const entries = getEntries(item)}
					<div class="border-border/70 bg-muted/20 rounded-lg border p-3">
						<dl class={cn('grid gap-x-4 gap-y-2', compact ? 'grid-cols-1' : 'sm:grid-cols-2')}>
							{#each entries as [k, v] (k)}
								<div class="min-w-0">
									<dt class="text-muted-foreground text-[11px] font-medium">{humanizeKey(k)}</dt>
									<dd class="text-foreground mt-0.5 text-xs break-words">
										{#if typeof v === 'boolean'}
											<StatusBadge label={v ? 'Yes' : 'No'} tone={v ? 'success' : 'neutral'} />
										{:else if isPlainObject(v) || Array.isArray(v)}
											{Array.isArray(v) ? `${v.length} items` : `${Object.keys(v).length} fields`}
										{:else}
											{formatScalar(k, v)}
										{/if}
									</dd>
								</div>
							{/each}
						</dl>
					</div>
				{:else}
					<div class="border-border/70 rounded-md border px-3 py-2 text-xs">
						{formatScalar('', item)}
					</div>
				{/if}
			{/each}
		</div>
	{/if}
{:else if isPlainObject(data)}
	{@const entries = getEntries(data)}
	{#if entries.length === 0}
		<p class={cn('text-muted-foreground text-xs', className)}>{emptyText}</p>
	{:else}
		<div
			class={cn(
				'border-border/70 bg-muted/20 rounded-lg border',
				compact ? 'p-3' : 'p-4',
				className
			)}
		>
			<dl class={cn('grid gap-x-4 gap-y-3', compact ? 'grid-cols-1' : 'sm:grid-cols-2')}>
				{#each entries as [k, v] (k)}
					{#if isPlainObject(v)}
						<div class="min-w-0 sm:col-span-2">
							<dt class="text-muted-foreground mb-1.5 text-[11px] font-medium">
								{humanizeKey(k)}
							</dt>
							<dd class="border-border/60 bg-background/70 rounded-md border p-3">
								<dl class="grid gap-x-4 gap-y-2 sm:grid-cols-2">
									{#each getEntries(v) as [subK, subV] (subK)}
										<div class="min-w-0">
											<dt class="text-muted-foreground text-[11px]">{humanizeKey(subK)}</dt>
											<dd class="text-foreground mt-0.5 text-xs break-words">
												{#if typeof subV === 'boolean'}
													<StatusBadge
														label={subV ? 'Yes' : 'No'}
														tone={subV ? 'success' : 'neutral'}
													/>
												{:else}
													{formatScalar(subK, subV)}
												{/if}
											</dd>
										</div>
									{/each}
								</dl>
							</dd>
						</div>
					{:else if Array.isArray(v)}
						<div class="min-w-0 sm:col-span-2">
							<dt class="text-muted-foreground mb-1 text-[11px] font-medium">
								{humanizeKey(k)} ({v.length})
							</dt>
							<dd class="space-y-1.5">
								{#if v.length === 0}
									<span class="text-muted-foreground text-xs">None</span>
								{:else}
									{#each v.slice(0, 10) as row, i (i)}
										<div
											class="border-border/60 bg-background/70 rounded-md border px-3 py-2 text-xs"
										>
											{#if isPlainObject(row)}
												<div class="flex flex-wrap gap-x-4 gap-y-1">
													{#each getEntries(row) as [rk, rv] (rk)}
														<span>
															<span class="text-muted-foreground">{humanizeKey(rk)}:</span>
															<span class="text-foreground font-medium">
																{typeof rv === 'boolean'
																	? rv
																		? 'Yes'
																		: 'No'
																	: formatScalar(rk, rv)}
															</span>
														</span>
													{/each}
												</div>
											{:else}
												{formatScalar('', row)}
											{/if}
										</div>
									{/each}
								{/if}
							</dd>
						</div>
					{:else}
						<div class="min-w-0">
							<dt class="text-muted-foreground text-[11px] font-medium">{humanizeKey(k)}</dt>
							<dd class="text-foreground mt-0.5 text-xs font-medium break-words">
								{#if typeof v === 'boolean'}
									<StatusBadge label={v ? 'Yes' : 'No'} tone={v ? 'success' : 'neutral'} />
								{:else}
									{formatScalar(k, v)}
								{/if}
							</dd>
						</div>
					{/if}
				{/each}
			</dl>
		</div>
	{/if}
{/if}
