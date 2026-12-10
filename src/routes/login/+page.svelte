<script lang="ts">
	import { enhance } from '$app/forms';
	import { page } from '$app/state';
	import MoonIcon from '@lucide/svelte/icons/moon';
	import SunIcon from '@lucide/svelte/icons/sun';
	import { mode, toggleMode } from 'mode-watcher';
	import FacityLogo from '#lib/components/admin/FacityLogo.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import type { ActionData } from './$types';

	let { form }: { form: ActionData } = $props();

	const nextTarget = $derived(page.url.searchParams.get('next') ?? '/');
	let isSubmitting = $state(false);
</script>

<div class="bg-background grid min-h-svh lg:grid-cols-2">
	<!-- Left: Desktop Visual Panel -->
	<aside class="hidden p-4 lg:flex">
		<div
			class="border-border/60 relative flex flex-1 flex-col justify-between overflow-hidden rounded-2xl border bg-neutral-950"
		>
			<img
				src="/images/login-visual.jpg"
				alt=""
				class="absolute inset-0 size-full object-cover"
				decoding="async"
				fetchpriority="high"
			/>
			<div
				class="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/45 via-transparent to-black/60"
				aria-hidden="true"
			></div>

			<div class="relative z-10 p-8">
				<FacityLogo size="lg" wordmarkClass="text-white" />
			</div>

			<div class="relative z-10 max-w-md p-8">
				<p class="text-lg leading-snug font-medium text-white">
					Campus payments, wallets, and commerce in one place
				</p>
			</div>
		</div>
	</aside>

	<!-- Right: Sign-In Form Column -->
	<div class="flex min-h-svh flex-col justify-between px-6 py-6 sm:px-10">
		<header class="flex items-center justify-between">
			<div class="lg:invisible">
				<FacityLogo size="md" />
			</div>

			<Button
				variant="ghost"
				size="icon"
				class="btn-press size-8"
				aria-label="Toggle color theme"
				onclick={toggleMode}
			>
				{#if mode.current === 'dark'}
					<SunIcon class="size-4" />
				{:else}
					<MoonIcon class="size-4" />
				{/if}
			</Button>
		</header>

		<main class="motion-enter mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-8">
			<div class="mb-8 space-y-2">
				<h1 class="text-foreground text-2xl font-medium tracking-tight sm:text-3xl">Sign in</h1>
				<p class="text-muted-foreground text-sm">Enter your administrator credentials</p>
			</div>

			{#if form?.error}
				<div
					role="alert"
					class="mb-5 rounded-lg border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300"
				>
					<p>{form.error}</p>
				</div>
			{/if}

			<form
				method="POST"
				class="space-y-4"
				use:enhance={() => {
					isSubmitting = true;
					return async ({ update }) => {
						try {
							await update();
						} finally {
							isSubmitting = false;
						}
					};
				}}
			>
				<input type="hidden" name="next" value={nextTarget} />

				<div class="space-y-1.5">
					<Label for="admin-email">Email</Label>
					<Input
						id="admin-email"
						name="emailAddress"
						type="email"
						value={form?.emailAddress ?? ''}
						placeholder="name@facity.co"
						autocomplete="username"
						class="h-10"
						required
					/>
				</div>

				<div class="space-y-1.5">
					<Label for="admin-password">Password</Label>
					<Input
						id="admin-password"
						name="password"
						type="password"
						placeholder="Enter password"
						autocomplete="current-password"
						class="h-10"
						required
					/>
				</div>

				<Button type="submit" class="btn-press mt-2 h-10 w-full" disabled={isSubmitting}>
					{isSubmitting ? 'Signing in...' : 'Sign in'}
				</Button>
			</form>
		</main>

		<footer class="flex items-center justify-between text-xs">
			<span class="text-muted-foreground">Facity</span>
		</footer>
	</div>
</div>
