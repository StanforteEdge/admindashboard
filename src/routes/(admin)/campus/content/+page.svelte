<script lang="ts">
	import { toast } from 'svelte-sonner';
	import KpiCard from '#lib/components/admin/KpiCard.svelte';
	import PageHeader from '#lib/components/admin/PageHeader.svelte';
	import StatusBadge from '#lib/components/admin/StatusBadge.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import * as Tabs from '#lib/components/ui/tabs/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import { formatDate } from '#lib/format.js';
	import {
		blogLifecycleAction,
		createBlogPost,
		createCommunityGroup,
		deleteCommunityGroup,
		getContentOverview
	} from '#lib/remote/campus.remote.js';

	let keyword = $state('');
	let busy = $state(false);
	const dataQuery = $derived(
		getContentOverview({ keyword: keyword || undefined, page: 1, pageSize: 25 })
	);

	const blogs = $derived(dataQuery.current?.blogs ?? []);
	const pageTypes = $derived(dataQuery.current?.pageTypes ?? []);
	const groups = $derived(dataQuery.current?.groups ?? []);
	const discussions = $derived(dataQuery.current?.discussions ?? []);

	let blogOpen = $state(false);
	let blogForm = $state({ name: '', summary: '', content: '', tags: '', pageType: '0' });

	let groupOpen = $state(false);
	let groupForm = $state({ name: '', description: '', isPrivate: false });

	function field(obj: Record<string, unknown>, ...keys: string[]): string {
		for (const k of keys) {
			const v = obj[k] ?? obj[k[0].toLowerCase() + k.slice(1)];
			if (v !== undefined && v !== null && v !== '') return String(v);
		}
		return '';
	}

	async function submitBlog(e: SubmitEvent) {
		e.preventDefault();
		busy = true;
		try {
			await createBlogPost({
				name: blogForm.name,
				summary: blogForm.summary || undefined,
				content: blogForm.content,
				tags: blogForm.tags || undefined,
				pageType: Number(blogForm.pageType)
			});
			toast.success('Blog / CMS page created.');
			blogOpen = false;
			blogForm = { name: '', summary: '', content: '', tags: '', pageType: '0' };
			await dataQuery.refresh();
		} catch (err) {
			toast.error(err instanceof Error ? err.message : 'Failed to create post');
		} finally {
			busy = false;
		}
	}

	async function handleBlogAction(id: number, action: 'publish' | 'unpublish' | 'delete') {
		busy = true;
		try {
			await blogLifecycleAction({ id, action });
			toast.success(`Blog ${action} completed.`);
			await dataQuery.refresh();
		} catch (err) {
			toast.error(err instanceof Error ? err.message : 'Blog action failed');
		} finally {
			busy = false;
		}
	}

	async function submitGroup(e: SubmitEvent) {
		e.preventDefault();
		busy = true;
		try {
			await createCommunityGroup(groupForm);
			toast.success('Community group created.');
			groupOpen = false;
			groupForm = { name: '', description: '', isPrivate: false };
			await dataQuery.refresh();
		} catch (err) {
			toast.error(err instanceof Error ? err.message : 'Group creation failed');
		} finally {
			busy = false;
		}
	}

	async function handleDeleteGroup(id: string) {
		busy = true;
		try {
			await deleteCommunityGroup({ id });
			toast.success('Community group deleted.');
			await dataQuery.refresh();
		} catch (err) {
			toast.error(err instanceof Error ? err.message : 'Delete failed');
		} finally {
			busy = false;
		}
	}
</script>

<div class="motion-enter space-y-6">
	<PageHeader
		group="Campus & Content"
		title="Blogs & Community"
		description="Manage CMS articles/pages, publishing status, community groups, and public discussion threads."
		refreshing={dataQuery.loading}
		onRefresh={() => dataQuery.refresh()}
	>
		{#snippet actions()}
			<Button variant="outline" size="sm" class="btn-press" onclick={() => (groupOpen = true)}>
				New Group
			</Button>
			<Button size="sm" class="btn-press" onclick={() => (blogOpen = true)}>New Article</Button>
		{/snippet}
	</PageHeader>

	<section class="grid gap-4 sm:grid-cols-3">
		<KpiCard title="Articles & Pages" value={blogs.length} />
		<KpiCard title="Community Groups" value={groups.length} tone="info" />
		<KpiCard title="Public Discussions" value={discussions.length} tone="success" />
	</section>

	<Tabs.Root value="blogs" class="space-y-4">
		<Tabs.List>
			<Tabs.Trigger value="blogs">Blogs & CMS ({blogs.length})</Tabs.Trigger>
			<Tabs.Trigger value="groups">Groups ({groups.length})</Tabs.Trigger>
			<Tabs.Trigger value="discussions">Discussions ({discussions.length})</Tabs.Trigger>
		</Tabs.List>

		<Tabs.Content value="blogs">
			<div class="surface-card overflow-hidden rounded-xl">
				<div class="divide-border/70 divide-y">
					{#if blogs.length === 0}
						<p class="text-muted-foreground p-8 text-center text-xs">No blog posts found.</p>
					{:else}
						{#each blogs as b (field(b, 'Id', 'id'))}
							{@const id = Number(field(b, 'Id', 'id') || 0)}
							{@const published = Boolean(b.IsPublished ?? b.isPublished)}
							<div class="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs">
								<div class="max-w-xl min-w-0">
									<p class="font-semibold">{field(b, 'Name', 'Title')}</p>
									<p class="text-muted-foreground truncate">
										{field(b, 'Summary')} · {formatDate(field(b, 'ArticleDate', 'CreatedDate'))}
									</p>
								</div>
								<div class="flex items-center gap-1.5">
									<StatusBadge
										label={published ? 'Published' : 'Draft'}
										tone={published ? 'success' : 'neutral'}
									/>
									<Button
										size="sm"
										variant="outline"
										class="btn-press h-7 text-xs"
										disabled={busy}
										onclick={() => handleBlogAction(id, published ? 'unpublish' : 'publish')}
									>
										{published ? 'Unpublish' : 'Publish'}
									</Button>
									<Button
										size="sm"
										variant="destructive"
										class="btn-press h-7 text-xs"
										disabled={busy}
										onclick={() => handleBlogAction(id, 'delete')}
									>
										Delete
									</Button>
								</div>
							</div>
						{/each}
					{/if}
				</div>
			</div>
		</Tabs.Content>

		<Tabs.Content value="groups">
			<div class="surface-card overflow-hidden rounded-xl">
				<div class="divide-border/70 divide-y">
					{#if groups.length === 0}
						<p class="text-muted-foreground p-8 text-center text-xs">No community groups found.</p>
					{:else}
						{#each groups as g (field(g, 'Id', 'id'))}
							{@const id = field(g, 'Id', 'id')}
							<div class="flex items-center justify-between gap-3 px-4 py-3 text-xs">
								<div>
									<p class="font-semibold">{field(g, 'Name')}</p>
									<p class="text-muted-foreground">{field(g, 'Description')}</p>
								</div>
								<Button
									size="sm"
									variant="destructive"
									class="btn-press h-7 text-xs"
									disabled={busy}
									onclick={() => handleDeleteGroup(id)}
								>
									Delete
								</Button>
							</div>
						{/each}
					{/if}
				</div>
			</div>
		</Tabs.Content>

		<Tabs.Content value="discussions">
			<div class="surface-card overflow-hidden rounded-xl">
				<div class="divide-border/70 divide-y">
					{#if discussions.length === 0}
						<p class="text-muted-foreground p-8 text-center text-xs">
							No public discussions found.
						</p>
					{:else}
						{#each discussions as d, idx (idx)}
							<div class="px-4 py-3 text-xs">
								<p class="font-semibold">{field(d, 'Topic', 'Title')}</p>
								<p class="text-muted-foreground">
									{field(d, 'AuthorName', 'CreatedBy')} · {formatDate(field(d, 'CreatedDate'))}
								</p>
							</div>
						{/each}
					{/if}
				</div>
			</div>
		</Tabs.Content>
	</Tabs.Root>
</div>

<Dialog.Root bind:open={blogOpen}>
	<Dialog.Content class="sm:max-w-lg">
		<Dialog.Header><Dialog.Title>Create Blog / CMS Page</Dialog.Title></Dialog.Header>
		<form class="space-y-3 py-2" onsubmit={submitBlog}>
			<div class="space-y-1.5">
				<Label for="bl-name">Title</Label>
				<Input id="bl-name" bind:value={blogForm.name} required />
			</div>
			<div class="space-y-1.5">
				<Label for="bl-type">Page Type</Label>
				<select
					id="bl-type"
					bind:value={blogForm.pageType}
					class="border-input bg-background h-9 w-full rounded-md border px-3 text-sm"
				>
					{#if pageTypes.length === 0}
						<option value="0">Article (0)</option>
					{:else}
						{#each pageTypes as pt (field(pt, 'Id', 'id', 'Value'))}
							<option value={field(pt, 'Id', 'id', 'Value')}>{field(pt, 'Name', 'Title')}</option>
						{/each}
					{/if}
				</select>
			</div>
			<div class="space-y-1.5">
				<Label for="bl-sum">Summary</Label>
				<Input id="bl-sum" bind:value={blogForm.summary} />
			</div>
			<div class="space-y-1.5">
				<Label for="bl-body">Body Content</Label>
				<Textarea id="bl-body" rows={4} bind:value={blogForm.content} required />
			</div>
			<Dialog.Footer>
				<Button type="button" variant="outline" onclick={() => (blogOpen = false)}>Cancel</Button>
				<Button type="submit" class="btn-press" disabled={busy}>Create Post</Button>
			</Dialog.Footer>
		</form>
	</Dialog.Content>
</Dialog.Root>

<Dialog.Root bind:open={groupOpen}>
	<Dialog.Content class="sm:max-w-md">
		<Dialog.Header><Dialog.Title>Create Community Group</Dialog.Title></Dialog.Header>
		<form class="space-y-3 py-2" onsubmit={submitGroup}>
			<div class="space-y-1.5">
				<Label for="gr-name">Group Name</Label>
				<Input id="gr-name" bind:value={groupForm.name} required />
			</div>
			<div class="space-y-1.5">
				<Label for="gr-desc">Description</Label>
				<Textarea id="gr-desc" bind:value={groupForm.description} required />
			</div>
			<label class="flex items-center gap-2 text-xs">
				<input type="checkbox" bind:checked={groupForm.isPrivate} />
				<span>Private group (invite only)</span>
			</label>
			<Dialog.Footer>
				<Button type="button" variant="outline" onclick={() => (groupOpen = false)}>Cancel</Button>
				<Button type="submit" class="btn-press" disabled={busy}>Create Group</Button>
			</Dialog.Footer>
		</form>
	</Dialog.Content>
</Dialog.Root>
