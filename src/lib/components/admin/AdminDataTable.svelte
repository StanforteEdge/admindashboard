<script lang="ts" module>
	export interface TableColumn<Row> {
		key: string;
		label: string;
		align?: 'left' | 'right';
		class?: string;
		render?: (row: Row) => string;
	}
</script>

<script lang="ts" generics="T extends Record<string, unknown>">
	import type { Snippet } from 'svelte';
	import ChevronLeftIcon from '@lucide/svelte/icons/chevron-left';
	import ChevronRightIcon from '@lucide/svelte/icons/chevron-right';
	import SearchIcon from '@lucide/svelte/icons/search';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Skeleton } from '#lib/components/ui/skeleton/index.js';
	import * as Table from '#lib/components/ui/table/index.js';
	import { cn } from '#lib/utils.js';

	let {
		rows = [],
		columns,
		loading = false,
		search = $bindable(''),
		searchPlaceholder = 'Filter records...',
		page = $bindable(1),
		pageSize = 20,
		hasMore,
		emptyTitle = 'No matching records',
		emptyDescription = 'Try adjusting your search or date filter.',
		onSearchSubmit,
		onPageChange,
		cell,
		rowActions,
		toolbarExtra,
		class: className
	}: {
		rows: T[];
		columns: TableColumn<T>[];
		loading?: boolean;
		search?: string;
		searchPlaceholder?: string;
		page?: number;
		pageSize?: number;
		hasMore?: boolean;
		emptyTitle?: string;
		emptyDescription?: string;
		onSearchSubmit?: (value: string) => void;
		onPageChange?: (nextPage: number) => void;
		cell?: Snippet<[{ row: T; column: TableColumn<T>; index: number }]>;
		rowActions?: Snippet<[{ row: T; index: number }]>;
		toolbarExtra?: Snippet;
		class?: string;
	} = $props();

	const canNext = $derived(hasMore !== undefined ? hasMore : rows.length >= pageSize);

	function changePage(next: number) {
		if (next < 1) return;
		page = next;
		onPageChange?.(next);
	}
</script>

<div class={cn('surface-card overflow-hidden rounded-xl', className)}>
	<div
		class="border-border/70 flex flex-col gap-2.5 border-b p-3.5 sm:flex-row sm:items-center sm:justify-between"
	>
		<form
			class="relative flex w-full max-w-sm items-center gap-2"
			onsubmit={(e) => {
				e.preventDefault();
				onSearchSubmit?.(search);
			}}
		>
			<SearchIcon class="text-muted-foreground pointer-events-none absolute left-2.5 size-3.5" />
			<Input bind:value={search} placeholder={searchPlaceholder} class="h-8 pl-8 text-xs" />
			{#if onSearchSubmit}
				<Button type="submit" variant="secondary" size="sm" class="btn-press h-8 text-xs">
					Search
				</Button>
			{/if}
		</form>
		<div class="flex flex-wrap items-center gap-2">
			{@render toolbarExtra?.()}
		</div>
	</div>

	<div class="overflow-x-auto">
		<Table.Root>
			<Table.Header>
				<Table.Row class="bg-muted/40 hover:bg-muted/40">
					{#each columns as col (col.key)}
						<Table.Head
							class={cn(
								'text-xs font-semibold whitespace-nowrap',
								col.align === 'right' && 'text-right',
								col.class
							)}
						>
							{col.label}
						</Table.Head>
					{/each}
					{#if rowActions}
						<Table.Head class="text-right text-xs font-semibold whitespace-nowrap">
							Actions
						</Table.Head>
					{/if}
				</Table.Row>
			</Table.Header>

			<Table.Body>
				{#if loading}
					{#each Array.from({ length: 5 }, (_, i) => i) as idx (idx)}
						<Table.Row>
							{#each columns as col (col.key)}
								<Table.Cell>
									<Skeleton class="h-4 w-24" />
								</Table.Cell>
							{/each}
							{#if rowActions}
								<Table.Cell class="text-right">
									<Skeleton class="ml-auto h-7 w-16" />
								</Table.Cell>
							{/if}
						</Table.Row>
					{/each}
				{:else if rows.length === 0}
					<Table.Row>
						<Table.Cell colspan={columns.length + (rowActions ? 1 : 0)} class="py-10 text-center">
							<p class="text-foreground text-sm font-medium">{emptyTitle}</p>
							<p class="text-muted-foreground mt-0.5 text-xs">{emptyDescription}</p>
						</Table.Cell>
					</Table.Row>
				{:else}
					{#each rows as row, index (index)}
						<Table.Row class="hover:bg-muted/35">
							{#each columns as column (column.key)}
								<Table.Cell
									class={cn(
										'text-xs',
										column.align === 'right' && 'text-right tabular-nums',
										column.class
									)}
								>
									{#if cell}
										{@render cell({ row, column, index })}
									{:else}
										{column.render ? column.render(row) : String(row[column.key] ?? '—')}
									{/if}
								</Table.Cell>
							{/each}
							{#if rowActions}
								<Table.Cell class="text-right">
									<div class="inline-flex items-center justify-end gap-1">
										{@render rowActions({ row, index })}
									</div>
								</Table.Cell>
							{/if}
						</Table.Row>
					{/each}
				{/if}
			</Table.Body>
		</Table.Root>
	</div>

	<div class="border-border/70 flex items-center justify-between border-t px-3.5 py-2.5 text-xs">
		<span class="text-muted-foreground tabular-nums">
			Page {page} · {rows.length}
			{rows.length === 1 ? 'record' : 'records'}
		</span>
		<div class="flex items-center gap-1.5">
			<Button
				variant="outline"
				size="sm"
				class="btn-press h-7 px-2 text-xs"
				disabled={loading || page <= 1}
				onclick={() => changePage(page - 1)}
			>
				<ChevronLeftIcon class="size-3.5" />
				Prev
			</Button>
			<Button
				variant="outline"
				size="sm"
				class="btn-press h-7 px-2 text-xs"
				disabled={loading || !canNext}
				onclick={() => changePage(page + 1)}
			>
				Next
				<ChevronRightIcon class="size-3.5" />
			</Button>
		</div>
	</div>
</div>
