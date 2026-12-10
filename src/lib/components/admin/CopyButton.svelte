<script lang="ts">
	import CheckIcon from '@lucide/svelte/icons/check';
	import CopyIcon from '@lucide/svelte/icons/copy';
	import { cn } from '#lib/utils.js';

	let {
		value,
		label = 'Copy',
		class: className
	}: {
		value: string;
		label?: string;
		class?: string;
	} = $props();

	let copied = $state(false);
	let timer: ReturnType<typeof setTimeout> | undefined;

	async function handleCopy() {
		if (!value) return;
		try {
			await navigator.clipboard.writeText(value);
			copied = true;
			if (timer) clearTimeout(timer);
			timer = setTimeout(() => {
				copied = false;
			}, 1600);
		} catch {
			// Clipboard unavailable
		}
	}
</script>

<button
	type="button"
	onclick={handleCopy}
	title={copied ? 'Copied' : `${label}: ${value}`}
	aria-label={copied ? 'Copied to clipboard' : label}
	class={cn(
		'btn-press text-muted-foreground hover:border-border hover:bg-muted/70 hover:text-foreground relative inline-flex size-7 items-center justify-center rounded-md border border-transparent',
		className
	)}
>
	<span
		class={cn(
			'absolute inset-0 flex items-center justify-center transition-[transform,opacity] duration-150',
			copied ? 'scale-75 opacity-0' : 'scale-100 opacity-100'
		)}
	>
		<CopyIcon class="size-3.5" />
	</span>
	<span
		class={cn(
			'absolute inset-0 flex items-center justify-center text-emerald-600 transition-[transform,opacity] duration-150 dark:text-emerald-400',
			copied ? 'scale-100 opacity-100' : 'scale-75 opacity-0'
		)}
	>
		<CheckIcon class="size-3.5" />
	</span>
</button>
