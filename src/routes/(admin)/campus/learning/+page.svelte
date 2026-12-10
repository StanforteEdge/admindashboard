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
	import {
		createAssessmentItem,
		getLearningOverview,
		learningLifecycleAction,
		respondToStudentAssessment
	} from '#lib/remote/campus.remote.js';

	type LearningKind = 'assessment' | 'mentoring' | 'mockTest' | 'survey';

	let kind = $state<LearningKind>('assessment');
	let keyword = $state('');
	let busy = $state(false);

	const dataQuery = $derived(
		getLearningOverview({ kind, keyword: keyword || undefined, page: 1, pageSize: 25 })
	);

	const items = $derived(dataQuery.current?.items ?? []);
	const answered = $derived(dataQuery.current?.answered ?? []);
	const mentoringRequests = $derived(dataQuery.current?.mentoringRequests ?? []);
	const sectors = $derived(dataQuery.current?.sectors ?? []);

	let createOpen = $state(false);
	let form = $state({ name: '', description: '', sector: '0' });

	let respondTargetId = $state('');
	let feedbackText = $state('');

	function field(obj: Record<string, unknown>, ...keys: string[]): string {
		for (const k of keys) {
			const v = obj[k] ?? obj[k[0].toLowerCase() + k.slice(1)];
			if (v !== undefined && v !== null && v !== '') return String(v);
		}
		return '';
	}

	async function runLifecycle(id: string, action: 'activate' | 'suspend' | 'delete') {
		busy = true;
		try {
			await learningLifecycleAction({ kind, id, action });
			toast.success(`${kind} ${action} completed.`);
			await dataQuery.refresh();
		} catch (err) {
			toast.error(err instanceof Error ? err.message : 'Action failed');
		} finally {
			busy = false;
		}
	}

	async function submitCreate(e: SubmitEvent) {
		e.preventDefault();
		busy = true;
		try {
			await createAssessmentItem({
				kind,
				name: form.name,
				description: form.description,
				sector: Number(form.sector)
			});
			toast.success('Created successfully.');
			createOpen = false;
			form = { name: '', description: '', sector: '0' };
			await dataQuery.refresh();
		} catch (err) {
			toast.error(err instanceof Error ? err.message : 'Creation failed');
		} finally {
			busy = false;
		}
	}

	async function submitFeedback(e: SubmitEvent) {
		e.preventDefault();
		if (!respondTargetId || (kind !== 'assessment' && kind !== 'mentoring')) return;
		busy = true;
		try {
			await respondToStudentAssessment({
				kind,
				studentAssessmentId: respondTargetId,
				feedback: feedbackText
			});
			toast.success('Feedback sent to student.');
			respondTargetId = '';
			feedbackText = '';
			await dataQuery.refresh();
		} catch (err) {
			toast.error(err instanceof Error ? err.message : 'Feedback failed');
		} finally {
			busy = false;
		}
	}
</script>

<div class="motion-enter space-y-6">
	<PageHeader
		group="Campus & Content"
		title="Learning, Assessments & Surveys"
		description="Manage Career Assessments, Mentoring Assessments & Requests, Mock Tests, and Surveys."
		refreshing={dataQuery.loading}
		onRefresh={() => dataQuery.refresh()}
	>
		{#snippet actions()}
			<Button size="sm" class="btn-press" onclick={() => (createOpen = true)}>Create New</Button>
		{/snippet}
	</PageHeader>

	<div class="flex flex-wrap items-center justify-between gap-3">
		<div class="flex flex-wrap gap-1.5">
			{#each [{ id: 'assessment', label: 'Career Assessments' }, { id: 'mentoring', label: 'Mentoring' }, { id: 'mockTest', label: 'Mock Tests' }, { id: 'survey', label: 'Surveys' }] as tab (tab.id)}
				<Button
					size="sm"
					variant={kind === tab.id ? 'default' : 'outline'}
					class="btn-press h-8 text-xs"
					onclick={() => (kind = tab.id as LearningKind)}
				>
					{tab.label}
				</Button>
			{/each}
		</div>
		<Input bind:value={keyword} placeholder="Filter by title..." class="h-8 w-56 text-xs" />
	</div>

	<section class="grid gap-4 sm:grid-cols-3">
		<KpiCard title="Published / Admin Items" value={items.length} />
		<KpiCard title="Student Submissions" value={answered.length} tone="info" />
		<KpiCard
			title={kind === 'mentoring' ? 'Mentoring Requests' : 'Sectors Configured'}
			value={kind === 'mentoring' ? mentoringRequests.length : sectors.length}
			tone="success"
		/>
	</section>

	<Tabs.Root value="items" class="space-y-4">
		<Tabs.List>
			<Tabs.Trigger value="items">Configured Items ({items.length})</Tabs.Trigger>
			<Tabs.Trigger value="answered">Answered Submissions ({answered.length})</Tabs.Trigger>
			{#if kind === 'mentoring'}
				<Tabs.Trigger value="requests">
					Mentoring Requests ({mentoringRequests.length})
				</Tabs.Trigger>
			{/if}
		</Tabs.List>

		<Tabs.Content value="items">
			<div class="surface-card overflow-hidden rounded-xl">
				<div class="divide-border/70 divide-y">
					{#if items.length === 0}
						<p class="text-muted-foreground p-8 text-center text-xs">
							No items found for this module.
						</p>
					{:else}
						{#each items as item (field(item, 'Id', 'id'))}
							{@const id = field(item, 'Id', 'id')}
							{@const active = Boolean(item.IsActive ?? item.isActive ?? true)}
							<div class="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs">
								<div class="max-w-xl min-w-0">
									<p class="font-semibold">{field(item, 'Name', 'Title')}</p>
									<p class="text-muted-foreground truncate">{field(item, 'Description')}</p>
								</div>
								<div class="flex items-center gap-1.5">
									<StatusBadge
										label={active ? 'Active' : 'Suspended'}
										tone={active ? 'success' : 'warning'}
									/>
									<Button
										size="sm"
										variant="outline"
										class="btn-press h-7 text-xs"
										disabled={busy}
										onclick={() => runLifecycle(id, active ? 'suspend' : 'activate')}
									>
										{active ? 'Suspend' : 'Activate'}
									</Button>
									<Button
										size="sm"
										variant="destructive"
										class="btn-press h-7 text-xs"
										disabled={busy}
										onclick={() => runLifecycle(id, 'delete')}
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

		<Tabs.Content value="answered">
			<div class="surface-card overflow-hidden rounded-xl">
				<div class="divide-border/70 divide-y">
					{#if answered.length === 0}
						<p class="text-muted-foreground p-8 text-center text-xs">
							No student responses recorded yet.
						</p>
					{:else}
						{#each answered as ans (field(ans, 'Id', 'StudentAssessmentId', 'id'))}
							{@const id = field(ans, 'Id', 'StudentAssessmentId', 'id')}
							<div class="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs">
								<div>
									<p class="font-semibold">
										{field(ans, 'StudentName', 'UserName', 'Email') || 'Student'}
									</p>
									<p class="text-muted-foreground">{field(ans, 'AssessmentName', 'Name') || id}</p>
								</div>
								{#if kind === 'assessment' || kind === 'mentoring'}
									<Button
										size="sm"
										class="btn-press h-7 text-xs"
										onclick={() => (respondTargetId = id)}
									>
										Send Feedback
									</Button>
								{/if}
							</div>
						{/each}
					{/if}
				</div>
			</div>
		</Tabs.Content>

		{#if kind === 'mentoring'}
			<Tabs.Content value="requests">
				<div class="surface-card overflow-hidden rounded-xl">
					<div class="divide-border/70 divide-y">
						{#if mentoringRequests.length === 0}
							<p class="text-muted-foreground p-8 text-center text-xs">
								No mentoring requests found.
							</p>
						{:else}
							{#each mentoringRequests as req, idx (idx)}
								<div class="flex items-center justify-between gap-3 px-4 py-3 text-xs">
									<div>
										<p class="font-semibold">
											{field(req, 'StudentName', 'Email') || `Request #${idx + 1}`}
										</p>
										<p class="text-muted-foreground">{field(req, 'SectorName', 'Sector')}</p>
									</div>
									<StatusBadge
										label={field(req, 'StatusName', 'Status') || 'Pending'}
										tone="info"
									/>
								</div>
							{/each}
						{/if}
					</div>
				</div>
			</Tabs.Content>
		{/if}
	</Tabs.Root>
</div>

<Dialog.Root bind:open={createOpen}>
	<Dialog.Content class="sm:max-w-md">
		<Dialog.Header><Dialog.Title>Create {kind}</Dialog.Title></Dialog.Header>
		<form class="space-y-3 py-2" onsubmit={submitCreate}>
			<div class="space-y-1.5">
				<Label for="ln-name">Title</Label>
				<Input id="ln-name" bind:value={form.name} required />
			</div>
			<div class="space-y-1.5">
				<Label for="ln-desc">Description</Label>
				<Textarea id="ln-desc" bind:value={form.description} required />
			</div>
			<div class="space-y-1.5">
				<Label for="ln-sec">Sector</Label>
				<select
					id="ln-sec"
					bind:value={form.sector}
					class="border-input bg-background h-9 w-full rounded-md border px-3 text-sm"
				>
					{#if sectors.length === 0}
						<option value="0">General (0)</option>
					{:else}
						{#each sectors as sec (field(sec, 'Id', 'id'))}
							<option value={field(sec, 'Id', 'id')}>{field(sec, 'Name')}</option>
						{/each}
					{/if}
				</select>
			</div>
			<Dialog.Footer>
				<Button type="button" variant="outline" onclick={() => (createOpen = false)}>Cancel</Button>
				<Button type="submit" class="btn-press" disabled={busy}>Create</Button>
			</Dialog.Footer>
		</form>
	</Dialog.Content>
</Dialog.Root>

<Dialog.Root open={Boolean(respondTargetId)} onOpenChange={(o) => !o && (respondTargetId = '')}>
	<Dialog.Content class="sm:max-w-md">
		<Dialog.Header><Dialog.Title>Respond to Student Submission</Dialog.Title></Dialog.Header>
		<form class="space-y-3 py-2" onsubmit={submitFeedback}>
			<div class="space-y-1.5">
				<Label for="fb-text">Feedback</Label>
				<Textarea
					id="fb-text"
					bind:value={feedbackText}
					placeholder="Provide actionable feedback..."
					required
				/>
			</div>
			<Dialog.Footer>
				<Button type="button" variant="outline" onclick={() => (respondTargetId = '')}>
					Cancel
				</Button>
				<Button type="submit" class="btn-press" disabled={busy}>Send Feedback</Button>
			</Dialog.Footer>
		</form>
	</Dialog.Content>
</Dialog.Root>
