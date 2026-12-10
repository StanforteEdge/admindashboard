<script lang="ts">
	import { toast } from 'svelte-sonner';
	import CopyButton from '#lib/components/admin/CopyButton.svelte';
	import KpiCard from '#lib/components/admin/KpiCard.svelte';
	import PageHeader from '#lib/components/admin/PageHeader.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import { deleteMediaEntry, getFilesList } from '#lib/remote/system.remote.js';

	let directory = $state('');
	const filesQuery = $derived(getFilesList({ directory: directory || undefined }));
	const files = $derived(filesQuery.current ?? []);

	let uploadKind = $state<'picture' | 'pdf'>('picture');
	let folder = $state('');
	let selectedFile = $state<File | null>(null);
	let uploading = $state(false);
	let lastUploadedUrl = $state('');
	let busy = $state(false);

	function field(obj: Record<string, unknown>, ...keys: string[]): string {
		for (const k of keys) {
			const v = obj[k] ?? obj[k[0].toLowerCase() + k.slice(1)];
			if (v !== undefined && v !== null && v !== '') return String(v);
		}
		return '';
	}

	async function handleUpload(e: SubmitEvent) {
		e.preventDefault();
		if (!selectedFile) {
			toast.error('Choose a file first.');
			return;
		}
		uploading = true;
		try {
			const fd = new FormData();
			fd.set('kind', uploadKind);
			fd.set('File', selectedFile);
			if (folder.trim()) fd.set('Folder', folder.trim());

			const res = await fetch('/api/upload', { method: 'POST', body: fd });
			if (!res.ok) throw new Error(await res.text());
			const json = (await res.json()) as Record<string, unknown>;
			lastUploadedUrl = String(json.url ?? json.fileUrl ?? json.data ?? JSON.stringify(json));
			toast.success('File uploaded to Azure Blob storage.');
			selectedFile = null;
			await filesQuery.refresh();
		} catch (err) {
			toast.error(err instanceof Error ? err.message : 'Upload failed');
		} finally {
			uploading = false;
		}
	}

	async function handleDelete(fileName: string) {
		busy = true;
		try {
			await deleteMediaEntry({
				kind: 'file',
				folder: directory || undefined,
				fileName
			});
			toast.success('File deleted.');
			await filesQuery.refresh();
		} catch (err) {
			toast.error(err instanceof Error ? err.message : 'Delete failed');
		} finally {
			busy = false;
		}
	}
</script>

<div class="motion-enter space-y-6">
	<PageHeader
		group="System & Comms"
		title="Media & Files"
		description="Browse Azure Blob assets, upload images or PDFs through the authenticated proxy, and delete stale files."
		refreshing={filesQuery.loading}
		onRefresh={() => filesQuery.refresh()}
	/>

	<section class="grid gap-4 sm:grid-cols-3">
		<KpiCard title="Files in Directory" value={files.length} />
		<KpiCard title="Current Directory" value={directory || 'Root'} tone="info" />
		<KpiCard title="Storage Backend" value="Azure Blob" tone="success" />
	</section>

	<section class="grid gap-4 lg:grid-cols-12">
		<div class="surface-card rounded-xl p-5 lg:col-span-5">
			<h3 class="text-sm font-semibold">Upload Media or PDF</h3>
			<form class="mt-3 space-y-3" onsubmit={handleUpload}>
				<div class="space-y-1.5">
					<Label for="up-kind">Upload Endpoint</Label>
					<select
						id="up-kind"
						bind:value={uploadKind}
						class="border-input bg-background h-9 w-full rounded-md border px-3 text-sm"
					>
						<option value="picture">Picture Upload (/api/FileUpload/PictureUpload)</option>
						<option value="pdf">PDF Upload (/api/FileUpload/PDFUpload)</option>
					</select>
				</div>
				<div class="space-y-1.5">
					<Label for="up-folder">Folder (Optional)</Label>
					<Input id="up-folder" bind:value={folder} placeholder="e.g. products" />
				</div>
				<div class="space-y-1.5">
					<Label for="up-file">File</Label>
					<Input
						id="up-file"
						type="file"
						onchange={(e) => {
							const input = e.currentTarget as HTMLInputElement;
							selectedFile = input.files?.[0] ?? null;
						}}
					/>
				</div>
				<Button type="submit" class="btn-press w-full" disabled={uploading}>
					{uploading ? 'Uploading...' : 'Upload File'}
				</Button>
			</form>
			{#if lastUploadedUrl}
				<div
					class="bg-muted/40 mt-3 flex items-center justify-between gap-2 rounded-lg border p-2.5 text-xs"
				>
					<span class="truncate font-mono">{lastUploadedUrl}</span>
					<CopyButton value={lastUploadedUrl} />
				</div>
			{/if}
		</div>

		<div class="surface-card overflow-hidden rounded-xl lg:col-span-7">
			<div class="border-border/70 flex items-center justify-between gap-2 border-b p-4">
				<h3 class="text-sm font-semibold">Stored Files</h3>
				<Input bind:value={directory} placeholder="Filter directory..." class="h-8 w-48 text-xs" />
			</div>
			<div class="divide-border/70 divide-y">
				{#if files.length === 0}
					<p class="text-muted-foreground p-8 text-center text-xs">
						No files returned in this directory.
					</p>
				{:else}
					{#each files as f, idx (idx)}
						{@const name = typeof f === 'string' ? f : field(f, 'FileName', 'Name', 'Url', 'Path')}
						{@const url = typeof f === 'string' ? f : field(f, 'Url', 'FilePath', 'Path', 'Name')}
						<div class="flex items-center justify-between gap-3 px-4 py-2.5 text-xs">
							<div class="flex min-w-0 items-center gap-2">
								<span class="truncate font-mono">{name}</span>
								{#if url}
									<CopyButton value={url} />
								{/if}
							</div>
							<Button
								size="sm"
								variant="destructive"
								class="btn-press h-7 text-xs"
								disabled={busy}
								onclick={() => handleDelete(name)}
							>
								Delete
							</Button>
						</div>
					{/each}
				{/if}
			</div>
		</div>
	</section>
</div>
