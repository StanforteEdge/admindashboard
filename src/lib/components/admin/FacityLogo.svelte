<script lang="ts">
	import { cn } from '#lib/utils.js';

	let {
		showWordmark = true,
		size = 'md',
		class: className,
		wordmarkClass
	}: {
		showWordmark?: boolean;
		size?: 'sm' | 'md' | 'lg';
		class?: string;
		wordmarkClass?: string;
	} = $props();

	const markSizes = {
		sm: 'size-6',
		md: 'size-7',
		lg: 'size-9'
	} as const;

	const textSizes = {
		sm: 'text-lg',
		md: 'text-xl',
		lg: 'text-2xl'
	} as const;
</script>

<span class={cn('inline-flex items-center gap-2 select-none', className)}>
	<svg
		viewBox="0 0 36 36"
		fill="none"
		xmlns="http://www.w3.org/2000/svg"
		class={cn(markSizes[size], 'shrink-0')}
		aria-hidden="true"
	>
		<!-- Facity primary green top bar -->
		<path
			d="M12.4 4.2H29.1C30.7 4.2 32 5.5 32 7.1V9.8H16.6C14.5 9.8 13.3 10.7 12.4 12.3V4.2Z"
			fill="var(--primary)"
		/>
		<!-- Facity secondary blue rounded U mark -->
		<path
			d="M6.6 6.6V20.4C6.6 26.75 11.75 31.9 18.1 31.9C24.45 31.9 29.6 26.75 29.6 20.4V17.4"
			stroke="var(--secondary)"
			stroke-width="4.8"
			stroke-linecap="round"
		/>
	</svg>

	{#if showWordmark}
		<span
			class={cn(
				'text-secondary leading-none font-bold tracking-tight',
				textSizes[size],
				wordmarkClass
			)}
		>
			Facity
		</span>
	{/if}
</span>
