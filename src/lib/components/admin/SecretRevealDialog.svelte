<script lang="ts">
	import KeyRoundIcon from '@lucide/svelte/icons/key-round';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import CopyButton from './CopyButton.svelte';

	let {
		open = $bindable(false),
		title = 'One-Time Terminal Key',
		warning = 'This secret is stored hashed on the server and will never be shown again. Configure the device before closing.',
		secretValue = '',
		meta = []
	}: {
		open: boolean;
		title?: string;
		warning?: string;
		secretValue: string;
		meta?: { label: string; value: string }[];
	} = $props();
</script>

<Dialog.Root bind:open>
	<Dialog.Content class="sm:max-w-lg">
		<Dialog.Header>
			<Dialog.Title class="flex items-center gap-2">
				<KeyRoundIcon class="text-primary size-4" />
				<span>{title}</span>
			</Dialog.Title>
			<Dialog.Description>{warning}</Dialog.Description>
		</Dialog.Header>

		<div class="space-y-3 py-2">
			<div
				class="flex items-center justify-between gap-2 rounded-lg border border-amber-500/30 bg-amber-500/8 p-3"
			>
				<code class="text-foreground min-w-0 flex-1 font-mono text-xs break-all select-all">
					{secretValue || '—'}
				</code>
				{#if secretValue}
					<CopyButton value={secretValue} label="Copy secret key" />
				{/if}
			</div>

			{#if meta.length > 0}
				<div class="bg-muted/40 grid grid-cols-2 gap-2 rounded-lg border p-3 text-xs">
					{#each meta as item (item.label)}
						<div>
							<p class="text-muted-foreground">{item.label}</p>
							<p class="text-foreground font-mono font-medium">{item.value}</p>
						</div>
					{/each}
				</div>
			{/if}
		</div>

		<Dialog.Footer>
			<Button class="btn-press" onclick={() => (open = false)}>I have saved this key</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>
