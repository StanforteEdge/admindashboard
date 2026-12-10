<script lang="ts">
	import { cn } from '#lib/utils.js';

	export type StatusTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

	let {
		label,
		tone = 'neutral',
		class: className
	}: {
		label: string;
		tone?: StatusTone;
		class?: string;
	} = $props();

	const toneClasses: Record<StatusTone, string> = {
		success:
			'bg-emerald-500/12 text-emerald-700 border-emerald-500/25 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30',
		warning:
			'bg-amber-500/12 text-amber-800 border-amber-500/25 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30',
		danger:
			'bg-red-500/12 text-red-700 border-red-500/25 dark:bg-red-500/15 dark:text-red-300 dark:border-red-500/30',
		info: 'bg-sky-500/12 text-sky-700 border-sky-500/25 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30',
		neutral: 'bg-muted text-muted-foreground border-border'
	};

	const dotClasses: Record<StatusTone, string> = {
		success: 'bg-emerald-600 dark:bg-emerald-400',
		warning: 'bg-amber-500 dark:bg-amber-400',
		danger: 'bg-red-600 dark:bg-red-400',
		info: 'bg-sky-600 dark:bg-sky-400',
		neutral: 'bg-muted-foreground/70'
	};
</script>

<span
	class={cn(
		'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap',
		toneClasses[tone],
		className
	)}
>
	<span class={cn('size-1.5 rounded-full', dotClasses[tone])} aria-hidden="true"></span>
	{label}
</span>
