<script lang="ts">
	import * as AlertDialog from '#lib/components/ui/alert-dialog/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import { Button } from '#lib/components/ui/button/index.js';

	let {
		open = $bindable(false),
		title,
		description,
		confirmLabel = 'Confirm',
		destructive = false,
		requireReason = false,
		reasonLabel = 'Audit reason',
		reasonPlaceholder = 'Explain why this administrative action is required...',
		confirmPhrase,
		busy = false,
		onConfirm
	}: {
		open: boolean;
		title: string;
		description: string;
		confirmLabel?: string;
		destructive?: boolean;
		requireReason?: boolean;
		reasonLabel?: string;
		reasonPlaceholder?: string;
		confirmPhrase?: string;
		busy?: boolean;
		onConfirm: (reason: string) => void | Promise<void>;
	} = $props();

	let reason = $state('');
	let phraseInput = $state('');

	const canSubmit = $derived.by(() => {
		if (busy) return false;
		if (requireReason && reason.trim().length < 3) return false;
		if (confirmPhrase && phraseInput.trim() !== confirmPhrase) return false;
		return true;
	});

	$effect(() => {
		if (!open) {
			reason = '';
			phraseInput = '';
		}
	});

	async function submit() {
		if (!canSubmit) return;
		await onConfirm(reason.trim());
	}
</script>

<AlertDialog.Root bind:open>
	<AlertDialog.Content>
		<AlertDialog.Header>
			<AlertDialog.Title>{title}</AlertDialog.Title>
			<AlertDialog.Description>{description}</AlertDialog.Description>
		</AlertDialog.Header>

		{#if requireReason || confirmPhrase}
			<div class="space-y-3 py-2">
				{#if requireReason}
					<div class="space-y-1.5">
						<Label for="confirm-reason">{reasonLabel}</Label>
						<Input
							id="confirm-reason"
							bind:value={reason}
							placeholder={reasonPlaceholder}
							disabled={busy}
						/>
					</div>
				{/if}
				{#if confirmPhrase}
					<div class="space-y-1.5">
						<Label for="confirm-phrase">
							Type <code class="bg-muted rounded px-1.5 py-0.5 font-mono text-xs">
								{confirmPhrase}
							</code> to confirm
						</Label>
						<Input
							id="confirm-phrase"
							bind:value={phraseInput}
							placeholder={confirmPhrase}
							disabled={busy}
						/>
					</div>
				{/if}
			</div>
		{/if}

		<AlertDialog.Footer>
			<AlertDialog.Cancel disabled={busy}>Cancel</AlertDialog.Cancel>
			<Button
				variant={destructive ? 'destructive' : 'default'}
				class="btn-press"
				disabled={!canSubmit}
				onclick={submit}
			>
				{busy ? 'Processing...' : confirmLabel}
			</Button>
		</AlertDialog.Footer>
	</AlertDialog.Content>
</AlertDialog.Root>
