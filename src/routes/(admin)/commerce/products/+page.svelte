<script lang="ts">
	import { toast } from 'svelte-sonner';
	import AdminDataTable, { type TableColumn } from '#lib/components/admin/AdminDataTable.svelte';
	import BarComparisonChart from '#lib/components/admin/BarComparisonChart.svelte';
	import KpiCard from '#lib/components/admin/KpiCard.svelte';
	import PageHeader from '#lib/components/admin/PageHeader.svelte';
	import StatusBadge from '#lib/components/admin/StatusBadge.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import * as Tabs from '#lib/components/ui/tabs/index.js';
	import { formatNaira } from '#lib/format.js';
	import {
		deleteCategory,
		getProductsOverview,
		productLifecycleAction,
		saveCategory
	} from '#lib/remote/commerce.remote.js';

	let keyword = $state('');
	let page = $state(1);
	let busy = $state(false);

	const overview = $derived(
		getProductsOverview({ keyword: keyword || undefined, page, pageSize: 25 })
	);

	const products = $derived(overview.current?.products ?? []);
	const categories = $derived(overview.current?.categories ?? []);
	const topProducts = $derived(overview.current?.topProducts ?? []);

	let catOpen = $state(false);
	let catForm = $state({ name: '', description: '', orderBy: '0' });

	function field(obj: Record<string, unknown>, ...keys: string[]): string {
		for (const k of keys) {
			const v = obj[k] ?? obj[k[0].toLowerCase() + k.slice(1)];
			if (v !== undefined && v !== null && v !== '') return String(v);
		}
		return '';
	}

	const columns: TableColumn<Record<string, unknown>>[] = [
		{ key: 'name', label: 'Product' },
		{ key: 'vendor', label: 'Vendor' },
		{ key: 'price', label: 'Price', align: 'right' },
		{ key: 'stock', label: 'Qty', align: 'right' },
		{ key: 'status', label: 'Publish Status' }
	];

	async function handleProductAction(id: number, action: 'publish' | 'unpublish' | 'delete') {
		busy = true;
		try {
			await productLifecycleAction({ id, action });
			toast.success(`Product ${action} completed.`);
			await overview.refresh();
		} catch (err) {
			toast.error(err instanceof Error ? err.message : 'Product action failed');
		} finally {
			busy = false;
		}
	}

	async function submitCategory(e: SubmitEvent) {
		e.preventDefault();
		busy = true;
		try {
			await saveCategory({
				name: catForm.name,
				description: catForm.description || undefined,
				orderBy: Number(catForm.orderBy) || 0,
				useAsFilter: true,
				useforVariation: false
			});
			toast.success('Category saved.');
			catOpen = false;
			catForm = { name: '', description: '', orderBy: '0' };
			await overview.refresh();
		} catch (err) {
			toast.error(err instanceof Error ? err.message : 'Failed to save category');
		} finally {
			busy = false;
		}
	}

	async function handleDeleteCategory(id: number) {
		busy = true;
		try {
			await deleteCategory({ id });
			toast.success('Category deleted.');
			await overview.refresh();
		} catch (err) {
			toast.error(err instanceof Error ? err.message : 'Failed to delete category');
		} finally {
			busy = false;
		}
	}
</script>

<div class="motion-enter space-y-6">
	<PageHeader
		group="Marketplace"
		title="Products & Categories"
		description="Review vendor catalog items, publish/unpublish listings, and maintain marketplace categories."
		refreshing={overview.loading}
		onRefresh={() => overview.refresh()}
	>
		{#snippet actions()}
			<Button size="sm" class="btn-press" onclick={() => (catOpen = true)}>Add Category</Button>
		{/snippet}
	</PageHeader>

	<section class="grid gap-4 sm:grid-cols-3">
		<KpiCard title="Loaded Products" value={products.length} />
		<KpiCard title="Categories" value={categories.length} tone="info" />
		<KpiCard title="Top Sellers Tracked" value={topProducts.length} tone="success" />
	</section>

	<BarComparisonChart
		title="Top Selling Products (Normal vs Credit)"
		subtitle="30-day sales volume comparison"
		data={topProducts}
		primaryLabel="Normal"
		secondaryLabel="Credit"
		primaryColor="var(--chart-1)"
		secondaryColor="var(--chart-3)"
	/>

	<Tabs.Root value="products" class="space-y-4">
		<Tabs.List>
			<Tabs.Trigger value="products">Products ({products.length})</Tabs.Trigger>
			<Tabs.Trigger value="categories">Categories ({categories.length})</Tabs.Trigger>
		</Tabs.List>

		<Tabs.Content value="products">
			<AdminDataTable
				rows={products}
				{columns}
				loading={overview.loading}
				bind:search={keyword}
				bind:page
				searchPlaceholder="Search product name..."
				onSearchSubmit={() => (page = 1)}
			>
				{#snippet cell({ row, column })}
					{#if column.key === 'name'}
						<span class="font-medium">{field(row, 'Name', 'Title')}</span>
					{:else if column.key === 'vendor'}
						{field(row, 'VendorName', 'BusinessName') || '—'}
					{:else if column.key === 'price'}
						<span class="font-semibold">
							{formatNaira(Number(field(row, 'Amount', 'Price') || 0))}
						</span>
					{:else if column.key === 'stock'}
						{field(row, 'Quantity') || '∞'}
					{:else if column.key === 'status'}
						{@const st =
							field(row, 'ProductStatusName', 'PublishStatusName', 'Status') || 'Published'}
						<StatusBadge
							label={st}
							tone={st.toLowerCase().includes('unpub') ? 'warning' : 'success'}
						/>
					{/if}
				{/snippet}

				{#snippet rowActions({ row })}
					{@const id = Number(field(row, 'Id', 'id') || 0)}
					<Button
						size="sm"
						variant="outline"
						class="btn-press h-7 text-xs"
						disabled={busy}
						onclick={() => handleProductAction(id, 'publish')}
					>
						Publish
					</Button>
					<Button
						size="sm"
						variant="outline"
						class="btn-press h-7 text-xs"
						disabled={busy}
						onclick={() => handleProductAction(id, 'unpublish')}
					>
						Unpublish
					</Button>
					<Button
						size="sm"
						variant="destructive"
						class="btn-press h-7 text-xs"
						disabled={busy}
						onclick={() => handleProductAction(id, 'delete')}
					>
						Delete
					</Button>
				{/snippet}
			</AdminDataTable>
		</Tabs.Content>

		<Tabs.Content value="categories">
			<div class="surface-card overflow-hidden rounded-xl">
				<div class="divide-border/70 divide-y">
					{#if categories.length === 0}
						<p class="text-muted-foreground p-8 text-center text-xs">No categories found.</p>
					{:else}
						{#each categories as cat (field(cat, 'Id', 'id'))}
							{@const cid = Number(field(cat, 'Id', 'id') || 0)}
							<div class="flex items-center justify-between gap-3 px-4 py-3 text-xs">
								<div>
									<p class="font-semibold">{field(cat, 'Name')}</p>
									<p class="text-muted-foreground">
										{field(cat, 'Description') || `Order #${field(cat, 'OrderBy') || 0}`}
									</p>
								</div>
								<Button
									size="sm"
									variant="destructive"
									class="btn-press h-7 text-xs"
									disabled={busy}
									onclick={() => handleDeleteCategory(cid)}
								>
									Delete
								</Button>
							</div>
						{/each}
					{/if}
				</div>
			</div>
		</Tabs.Content>
	</Tabs.Root>
</div>

<Dialog.Root bind:open={catOpen}>
	<Dialog.Content class="sm:max-w-md">
		<Dialog.Header>
			<Dialog.Title>Create Category</Dialog.Title>
		</Dialog.Header>
		<form class="space-y-3 py-2" onsubmit={submitCategory}>
			<div class="space-y-1.5">
				<Label for="cat-name">Category Name</Label>
				<Input id="cat-name" bind:value={catForm.name} required />
			</div>
			<div class="space-y-1.5">
				<Label for="cat-desc">Description</Label>
				<Input id="cat-desc" bind:value={catForm.description} />
			</div>
			<div class="space-y-1.5">
				<Label for="cat-order">Display Order</Label>
				<Input id="cat-order" type="number" bind:value={catForm.orderBy} />
			</div>
			<Dialog.Footer>
				<Button type="button" variant="outline" onclick={() => (catOpen = false)}>Cancel</Button>
				<Button type="submit" class="btn-press" disabled={busy}>Create Category</Button>
			</Dialog.Footer>
		</form>
	</Dialog.Content>
</Dialog.Root>
