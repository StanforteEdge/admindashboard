<script lang="ts">
	import { toast } from 'svelte-sonner';
	import AdminDataTable, { type TableColumn } from '#lib/components/admin/AdminDataTable.svelte';
	import DonutBreakdownChart from '#lib/components/admin/DonutBreakdownChart.svelte';
	import KpiCard from '#lib/components/admin/KpiCard.svelte';
	import PageHeader from '#lib/components/admin/PageHeader.svelte';
	import StatusBadge from '#lib/components/admin/StatusBadge.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import * as Tabs from '#lib/components/ui/tabs/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import { formatDateTime } from '#lib/format.js';
	import {
		getEmailTemplate,
		getMessageFailureReason,
		getMessagesOverview,
		resendMessage,
		saveEmailTemplate
	} from '#lib/remote/system.remote.js';

	let keyword = $state('');
	let page = $state(1);
	let busy = $state(false);

	const dataQuery = $derived(
		getMessagesOverview({ keyword: keyword || undefined, page, pageSize: 25 })
	);

	const emails = $derived(dataQuery.current?.emails ?? []);
	const smsList = $derived(dataQuery.current?.sms ?? []);
	const templateTypes = $derived(dataQuery.current?.templateTypes ?? []);
	const emailStats = $derived(dataQuery.current?.emailStats);
	const smsStats = $derived(dataQuery.current?.smsStats);

	let selectedTemplateType = $state<number | null>(null);
	const templateQuery = $derived(
		selectedTemplateType !== null ? getEmailTemplate({ emailType: selectedTemplateType }) : null
	);

	let tplSubject = $state('');
	let tplBody = $state('');
	let tplSms = $state('');
	let tplId = $state('');

	$effect(() => {
		const t = templateQuery?.current;
		if (t && typeof t === 'object') {
			tplId = field(t, 'Id', 'id');
			tplSubject = field(t, 'Subject');
			tplBody = field(t, 'Template', 'Body');
			tplSms = field(t, 'SMSMessage');
		}
	});

	let failureModal = $state<{ open: boolean; text: string }>({ open: false, text: '' });

	function field(obj: Record<string, unknown>, ...keys: string[]): string {
		for (const k of keys) {
			const v = obj[k] ?? obj[k[0].toLowerCase() + k.slice(1)];
			if (v !== undefined && v !== null && v !== '') return String(v);
		}
		return '';
	}

	const emailCols: TableColumn<Record<string, unknown>>[] = [
		{ key: 'to', label: 'Recipient' },
		{ key: 'subject', label: 'Subject' },
		{ key: 'status', label: 'Status' },
		{ key: 'date', label: 'Timestamp' }
	];

	const smsCols: TableColumn<Record<string, unknown>>[] = [
		{ key: 'to', label: 'Phone' },
		{ key: 'message', label: 'Message' },
		{ key: 'status', label: 'Status' },
		{ key: 'date', label: 'Timestamp' }
	];

	async function inspectFailure(kind: 'email' | 'sms', id: string) {
		busy = true;
		try {
			const res = await getMessageFailureReason({ kind, id });
			failureModal = {
				open: true,
				text: typeof res === 'string' ? res : JSON.stringify(res, null, 2)
			};
		} catch (err) {
			toast.error(err instanceof Error ? err.message : 'Unable to fetch failure reason');
		} finally {
			busy = false;
		}
	}

	async function handleResend(kind: 'email' | 'sms', id: string) {
		busy = true;
		try {
			await resendMessage({ kind, id });
			toast.success(`${kind.toUpperCase()} re-queued for delivery.`);
			await dataQuery.refresh();
		} catch (err) {
			toast.error(err instanceof Error ? err.message : 'Resend failed');
		} finally {
			busy = false;
		}
	}

	async function submitTemplate(e: SubmitEvent) {
		e.preventDefault();
		if (selectedTemplateType === null) return;
		busy = true;
		try {
			await saveEmailTemplate({
				id: tplId || undefined,
				emailType: selectedTemplateType,
				subject: tplSubject,
				template: tplBody,
				smsMessage: tplSms || undefined
			});
			toast.success('Notification template saved.');
			await templateQuery?.refresh();
		} catch (err) {
			toast.error(err instanceof Error ? err.message : 'Failed to save template');
		} finally {
			busy = false;
		}
	}
</script>

<div class="motion-enter space-y-6">
	<PageHeader
		group="System & Comms"
		title="Emails, SMS & Templates"
		description="Inspect outbound email/SMS delivery logs, diagnose failures, resend failed notifications, and edit templates."
		refreshing={dataQuery.loading}
		onRefresh={() => dataQuery.refresh()}
	/>

	<section class="grid gap-4 sm:grid-cols-4">
		<KpiCard title="Emails Loaded" value={emails.length} />
		<KpiCard title="SMS Loaded" value={smsList.length} tone="info" />
		<KpiCard
			title="Failed (Current Page)"
			value={(emailStats?.failed ?? 0) + (smsStats?.failed ?? 0)}
			tone={(emailStats?.failed ?? 0) + (smsStats?.failed ?? 0) > 0 ? 'danger' : 'success'}
		/>
		<KpiCard title="Template Types" value={templateTypes.length} />
	</section>

	<section class="grid gap-4 lg:grid-cols-2">
		<DonutBreakdownChart
			title="Email Delivery Status"
			slices={emailStats
				? [
						{ label: 'Sent', value: emailStats.sent, color: 'var(--chart-1)' },
						{ label: 'Pending', value: emailStats.pending, color: 'var(--chart-3)' },
						{ label: 'Failed', value: emailStats.failed, color: 'var(--chart-5)' }
					]
				: []}
			centerLabel="Emails"
		/>
		<DonutBreakdownChart
			title="SMS Delivery Status"
			slices={smsStats
				? [
						{ label: 'Sent', value: smsStats.sent, color: 'var(--chart-1)' },
						{ label: 'Pending', value: smsStats.pending, color: 'var(--chart-3)' },
						{ label: 'Failed', value: smsStats.failed, color: 'var(--chart-5)' }
					]
				: []}
			centerLabel="SMS"
		/>
	</section>

	<Tabs.Root value="emails" class="space-y-4">
		<Tabs.List>
			<Tabs.Trigger value="emails">Emails ({emails.length})</Tabs.Trigger>
			<Tabs.Trigger value="sms">SMS ({smsList.length})</Tabs.Trigger>
			<Tabs.Trigger value="templates">Message Templates ({templateTypes.length})</Tabs.Trigger>
		</Tabs.List>

		<Tabs.Content value="emails">
			<AdminDataTable
				rows={emails}
				columns={emailCols}
				loading={dataQuery.loading}
				bind:search={keyword}
				bind:page
				searchPlaceholder="Search recipient or subject..."
				onSearchSubmit={() => (page = 1)}
			>
				{#snippet cell({ row, column })}
					{#if column.key === 'to'}
						{field(row, 'ToEmail', 'Recipient', 'EmailAddress') || '—'}
					{:else if column.key === 'subject'}
						{field(row, 'Subject') || '—'}
					{:else if column.key === 'status'}
						{@const st = field(row, 'StatusName', 'Status', 'IsSent') || 'Sent'}
						<StatusBadge
							label={st}
							tone={st.toLowerCase().includes('fail') || st === 'false' ? 'danger' : 'success'}
						/>
					{:else if column.key === 'date'}
						{formatDateTime(field(row, 'CreatedDate', 'SentDate'))}
					{/if}
				{/snippet}
				{#snippet rowActions({ row })}
					{@const id = field(row, 'Id', 'id')}
					<Button
						size="sm"
						variant="outline"
						class="btn-press h-7 text-xs"
						disabled={busy}
						onclick={() => inspectFailure('email', id)}
					>
						Reason
					</Button>
					<Button
						size="sm"
						class="btn-press h-7 text-xs"
						disabled={busy}
						onclick={() => handleResend('email', id)}
					>
						Resend
					</Button>
				{/snippet}
			</AdminDataTable>
		</Tabs.Content>

		<Tabs.Content value="sms">
			<AdminDataTable
				rows={smsList}
				columns={smsCols}
				loading={dataQuery.loading}
				bind:search={keyword}
				bind:page
				searchPlaceholder="Search phone or SMS text..."
				onSearchSubmit={() => (page = 1)}
			>
				{#snippet cell({ row, column })}
					{#if column.key === 'to'}
						<span class="font-mono">
							{field(row, 'PhoneNumber', 'ToNumber', 'Recipient') || '—'}
						</span>
					{:else if column.key === 'message'}
						<span class="line-clamp-1">{field(row, 'Message', 'Body') || '—'}</span>
					{:else if column.key === 'status'}
						{@const st = field(row, 'StatusName', 'Status', 'IsSent') || 'Sent'}
						<StatusBadge
							label={st}
							tone={st.toLowerCase().includes('fail') || st === 'false' ? 'danger' : 'success'}
						/>
					{:else if column.key === 'date'}
						{formatDateTime(field(row, 'CreatedDate', 'SentDate'))}
					{/if}
				{/snippet}
				{#snippet rowActions({ row })}
					{@const id = field(row, 'Id', 'id')}
					<Button
						size="sm"
						variant="outline"
						class="btn-press h-7 text-xs"
						disabled={busy}
						onclick={() => inspectFailure('sms', id)}
					>
						Reason
					</Button>
					<Button
						size="sm"
						class="btn-press h-7 text-xs"
						disabled={busy}
						onclick={() => handleResend('sms', id)}
					>
						Resend
					</Button>
				{/snippet}
			</AdminDataTable>
		</Tabs.Content>

		<Tabs.Content value="templates">
			<div class="grid gap-4 lg:grid-cols-12">
				<div class="surface-card rounded-xl p-4 lg:col-span-5">
					<h3 class="mb-3 text-sm font-semibold">Template Types</h3>
					<div class="space-y-1.5">
						{#each templateTypes as tt (field(tt, 'Id', 'id', 'Value'))}
							{@const val = Number(field(tt, 'Id', 'id', 'Value') || 0)}
							<Button
								variant={selectedTemplateType === val ? 'default' : 'outline'}
								size="sm"
								class="btn-press w-full justify-start text-xs"
								onclick={() => (selectedTemplateType = val)}
							>
								{field(tt, 'Name', 'Title')}
							</Button>
						{/each}
					</div>
				</div>

				<div class="surface-card rounded-xl p-5 lg:col-span-7">
					{#if selectedTemplateType === null}
						<p class="text-muted-foreground py-10 text-center text-xs">
							Select a template type on the left to inspect or edit it.
						</p>
					{:else if templateQuery?.loading}
						<p class="text-muted-foreground py-10 text-center text-xs">Loading template...</p>
					{:else}
						<form class="space-y-3" onsubmit={submitTemplate}>
							<div class="space-y-1.5">
								<Label for="tpl-sub">Email Subject</Label>
								<Input id="tpl-sub" bind:value={tplSubject} required />
							</div>
							<div class="space-y-1.5">
								<Label for="tpl-body">Email Template Body (HTML / Text)</Label>
								<Textarea id="tpl-body" rows={6} bind:value={tplBody} required />
							</div>
							<div class="space-y-1.5">
								<Label for="tpl-sms">SMS Message</Label>
								<Textarea id="tpl-sms" rows={3} bind:value={tplSms} />
							</div>
							<Button type="submit" class="btn-press" disabled={busy}>Save Template</Button>
						</form>
					{/if}
				</div>
			</div>
		</Tabs.Content>
	</Tabs.Root>
</div>

<Dialog.Root open={failureModal.open} onOpenChange={(o) => (failureModal.open = o)}>
	<Dialog.Content class="sm:max-w-lg">
		<Dialog.Header><Dialog.Title>Delivery Failure Diagnostics</Dialog.Title></Dialog.Header>
		<pre
			class="bg-muted/50 max-h-72 overflow-auto rounded-lg p-3 font-mono text-xs">{failureModal.text ||
				'No failure reason recorded.'}</pre>
	</Dialog.Content>
</Dialog.Root>
