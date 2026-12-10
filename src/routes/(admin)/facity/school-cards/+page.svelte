<script lang="ts">
	import { toast } from 'svelte-sonner';
	import AdminDataTable, { type TableColumn } from '#lib/components/admin/AdminDataTable.svelte';
	import ConfirmActionDialog from '#lib/components/admin/ConfirmActionDialog.svelte';
	import PageHeader from '#lib/components/admin/PageHeader.svelte';
	import StatusBadge from '#lib/components/admin/StatusBadge.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import { formatNaira } from '#lib/format.js';
	import { blockSchoolCard, searchSchoolCards } from '#lib/remote/facity.remote.js';

	let search = $state('');
	let page = $state(1);
	const cardsQuery = $derived(searchSchoolCards({ search: search || undefined }));

	let blockTargetId = $state('');
	let blockOpen = $state(false);
	let blocking = $state(false);

	const columns: TableColumn<Record<string, unknown>>[] = [
		{ key: 'student', label: 'Student' },
		{ key: 'reference', label: 'Card Reference' },
		{ key: 'school', label: 'School' },
		{ key: 'balance', label: 'Balance', align: 'right' },
		{ key: 'status', label: 'Status' }
	];

	function field(obj: Record<string, unknown>, ...keys: string[]): string {
		for (const k of keys) {
			const v = obj[k] ?? obj[k[0].toLowerCase() + k.slice(1)];
			if (v !== undefined && v !== null && v !== '') return String(v);
		}
		return '';
	}

	async function handleBlock(reason: string) {
		if (!blockTargetId) return;
		blocking = true;
		try {
			await blockSchoolCard({ cardId: blockTargetId, reason });
			toast.success('Card permanently blocked and credential destroyed.');
			blockOpen = false;
			await cardsQuery.refresh();
		} catch (err) {
			toast.error(err instanceof Error ? err.message : 'Unable to block card');
		} finally {
			blocking = false;
		}
	}
</script>

<div class="motion-enter space-y-6">
	<PageHeader
		group="Facity Operations"
		title="School Cards"
		description="Identify student Facity cards by student name or card reference and permanently block lost or stolen cards."
		refreshing={cardsQuery.loading}
		onRefresh={() => cardsQuery.refresh()}
	/>

	<AdminDataTable
		rows={cardsQuery.current ?? []}
		{columns}
		loading={cardsQuery.loading}
		bind:search
		bind:page
		searchPlaceholder="Search by child's name or card reference..."
	>
		{#snippet cell({ row, column })}
			{#if column.key === 'student'}
				<span class="font-medium">
					{field(row, 'studentName', 'childName', 'holderName') || '—'}
				</span>
			{:else if column.key === 'reference'}
				<span class="font-mono">
					{field(row, 'cardReference', 'reference', 'cardId', 'id') || '—'}
				</span>
			{:else if column.key === 'school'}
				{field(row, 'schoolName', 'school') || '—'}
			{:else if column.key === 'balance'}
				<span class="font-semibold">{formatNaira(Number(field(row, 'balance') || 0))}</span>
			{:else if column.key === 'status'}
				{@const st = field(row, 'status', 'cardStatus') || 'Active'}
				<StatusBadge
					label={st}
					tone={st.toLowerCase().includes('block') || st.toLowerCase().includes('lost')
						? 'danger'
						: st.toLowerCase().includes('freeze')
							? 'warning'
							: 'success'}
				/>
			{/if}
		{/snippet}
		{#snippet rowActions({ row })}
			{@const id = field(row, 'cardId', 'id')}
			<Button
				size="sm"
				variant="destructive"
				class="btn-press h-7 text-xs"
				onclick={() => {
					blockTargetId = id;
					blockOpen = true;
				}}
			>
				Permanent Block
			</Button>
		{/snippet}
	</AdminDataTable>
</div>

<ConfirmActionDialog
	bind:open={blockOpen}
	title="Permanently Block Student Card?"
	description="This destroys the card's decryptable QR credential immediately. Allocated funds remain safe for parent reissue or pull-back."
	confirmLabel="Block Card Permanently"
	destructive={true}
	requireReason={true}
	reasonLabel="Loss / Theft Report Reason"
	confirmPhrase="BLOCK CARD"
	busy={blocking}
	onConfirm={handleBlock}
/>
