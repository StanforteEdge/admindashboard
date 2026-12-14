<script lang="ts">
	import { toast } from 'svelte-sonner';
	import BarComparisonChart from '#lib/components/admin/BarComparisonChart.svelte';
	import KpiCard from '#lib/components/admin/KpiCard.svelte';
	import PageHeader from '#lib/components/admin/PageHeader.svelte';
	import ReadableDetails from '#lib/components/admin/ReadableDetails.svelte';
	import StatusBadge from '#lib/components/admin/StatusBadge.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import * as Tabs from '#lib/components/ui/tabs/index.js';
	import { formatDate, formatNaira } from '#lib/format.js';
	import {
		createCalendarType,
		deleteCalendarEvent,
		deleteCalendarType,
		deleteEvent,
		endEventSale,
		getEventAnalytics,
		getEventsAndCalendars,
		validateEventTicket
	} from '#lib/remote/campus.remote.js';

	let selectedDate = $state(new Date().toISOString().slice(0, 10));
	let selectedEventId = $state('');
	let ticketRef = $state('');
	let ticketResult = $state<Record<string, unknown> | null>(null);
	let busy = $state(false);

	const dataQuery = $derived(getEventsAndCalendars({ date: selectedDate }));
	const analyticsQuery = $derived(
		selectedEventId ? getEventAnalytics({ eventId: selectedEventId }) : null
	);

	const events = $derived(dataQuery.current?.events ?? []);
	const tickets = $derived(dataQuery.current?.tickets ?? []);
	const calendarEvents = $derived(dataQuery.current?.calendarEvents ?? []);
	const calendarTypes = $derived(dataQuery.current?.calendarTypes ?? []);

	let typeOpen = $state(false);
	let typeForm = $state({ name: '', bookingsLimit: '10', allowMultiple: false, adminOnly: false });

	function field(obj: Record<string, unknown>, ...keys: string[]): string {
		for (const k of keys) {
			const v = obj[k] ?? obj[k[0].toLowerCase() + k.slice(1)];
			if (v !== undefined && v !== null && v !== '') return String(v);
		}
		return '';
	}

	const categorySalesBars = $derived.by(() => {
		const list = analyticsQuery?.current?.categorySales ?? [];
		return list.map((c) => ({
			label: field(c, 'CategoryName', 'Name', 'Category') || 'Tier',
			value: Number(field(c, 'TotalRevenue', 'Amount', 'SalesAmount') || 0),
			secondary: Number(field(c, 'TicketsSold', 'Count') || 0)
		}));
	});

	async function handleValidateTicket(e: SubmitEvent) {
		e.preventDefault();
		busy = true;
		try {
			ticketResult = await validateEventTicket({ referenceNumber: ticketRef });
			toast.success('Ticket checked.');
		} catch (err) {
			toast.error(err instanceof Error ? err.message : 'Ticket validation failed');
		} finally {
			busy = false;
		}
	}

	async function handleEndSale(eventId: string) {
		busy = true;
		try {
			await endEventSale({ eventId });
			toast.success('Event ticket sales ended.');
			await dataQuery.refresh();
		} catch (err) {
			toast.error(err instanceof Error ? err.message : 'Failed to end sales');
		} finally {
			busy = false;
		}
	}

	async function handleDeleteEvent(eventId: string) {
		busy = true;
		try {
			await deleteEvent({ eventId });
			toast.success('Event soft-deleted.');
			await dataQuery.refresh();
		} catch (err) {
			toast.error(err instanceof Error ? err.message : 'Failed to delete event');
		} finally {
			busy = false;
		}
	}

	async function submitCalendarType(e: SubmitEvent) {
		e.preventDefault();
		busy = true;
		try {
			await createCalendarType({
				name: typeForm.name,
				bookingsLimit: Number(typeForm.bookingsLimit),
				allowMutipleBookings: typeForm.allowMultiple,
				forAdminOnly: typeForm.adminOnly,
				isActive: true
			});
			toast.success('Calendar type created.');
			typeOpen = false;
			typeForm = { name: '', bookingsLimit: '10', allowMultiple: false, adminOnly: false };
			await dataQuery.refresh();
		} catch (err) {
			toast.error(err instanceof Error ? err.message : 'Failed to create calendar type');
		} finally {
			busy = false;
		}
	}
</script>

<div class="motion-enter space-y-6">
	<PageHeader
		group="Campus & Content"
		title="Events & Calendars"
		description="Inspect ticketed events, category revenue analytics, QR ticket validation, and admin calendar schedules."
		refreshing={dataQuery.loading}
		onRefresh={() => dataQuery.refresh()}
	>
		{#snippet actions()}
			<Input type="date" bind:value={selectedDate} class="h-8 w-36 text-xs" />
			<Button size="sm" class="btn-press" onclick={() => (typeOpen = true)}>
				New Calendar Type
			</Button>
		{/snippet}
	</PageHeader>

	<section class="grid gap-4 sm:grid-cols-4">
		<KpiCard title="All Events" value={events.length} />
		<KpiCard title="Total Tickets" value={tickets.length} tone="info" />
		<KpiCard title="Calendar Events" value={calendarEvents.length} tone="success" />
		<KpiCard title="Calendar Types" value={calendarTypes.length} />
	</section>

	<section class="grid gap-4 lg:grid-cols-12">
		<div class="surface-card rounded-xl p-4 sm:p-5 lg:col-span-5">
			<h3 class="text-sm font-semibold">QR Ticket Validator</h3>
			<p class="text-muted-foreground mt-0.5 text-xs">
				Verify any event ticket via <code>GET /api/Event/validate</code>.
			</p>
			<form class="mt-3 flex gap-2" onsubmit={handleValidateTicket}>
				<Input
					bind:value={ticketRef}
					placeholder="Ticket reference number"
					class="h-8 text-xs"
					required
				/>
				<Button type="submit" size="sm" class="btn-press h-8 text-xs" disabled={busy}>
					Validate
				</Button>
			</form>
			{#if ticketResult}
				<div class="mt-3">
					<ReadableDetails data={ticketResult} compact={true} />
				</div>
			{/if}
		</div>

		<BarComparisonChart
			class="lg:col-span-7"
			title={selectedEventId
				? 'Selected Event Category Sales'
				: 'Select an event below to view category sales'}
			data={categorySalesBars}
			primaryLabel="Revenue"
			secondaryLabel="Tickets Sold"
			valueFormatter={formatNaira}
		/>
	</section>

	<Tabs.Root value="events" class="space-y-4">
		<Tabs.List>
			<Tabs.Trigger value="events">Events ({events.length})</Tabs.Trigger>
			<Tabs.Trigger value="calendars">Calendar Events ({calendarEvents.length})</Tabs.Trigger>
			<Tabs.Trigger value="types">Calendar Types ({calendarTypes.length})</Tabs.Trigger>
		</Tabs.List>

		<Tabs.Content value="events">
			<div class="surface-card overflow-hidden rounded-xl">
				<div class="divide-border/70 divide-y">
					{#if events.length === 0}
						<p class="text-muted-foreground p-8 text-center text-xs">No events found.</p>
					{:else}
						{#each events as ev (field(ev, 'Id', 'EventId', 'id'))}
							{@const id = field(ev, 'Id', 'EventId', 'id')}
							{@const deleted = Boolean(ev.IsDeleted ?? ev.isDeleted)}
							<div class="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs">
								<div>
									<p class="font-semibold">{field(ev, 'Name', 'Title')}</p>
									<p class="text-muted-foreground">
										{field(ev, 'Venue')} · {formatDate(field(ev, 'DateOfEvent'))}
									</p>
								</div>
								<div class="flex flex-wrap items-center gap-1.5">
									<StatusBadge
										label={deleted ? 'Deleted' : 'Active'}
										tone={deleted ? 'danger' : 'success'}
									/>
									<Button
										size="sm"
										variant="outline"
										class="btn-press h-7 text-xs"
										onclick={() => (selectedEventId = id)}
									>
										Analytics
									</Button>
									<Button
										size="sm"
										variant="outline"
										class="btn-press h-7 text-xs"
										disabled={busy}
										onclick={() => handleEndSale(id)}
									>
										End Sale
									</Button>
									<Button
										size="sm"
										variant="destructive"
										class="btn-press h-7 text-xs"
										disabled={busy}
										onclick={() => handleDeleteEvent(id)}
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

		<Tabs.Content value="calendars">
			<div class="surface-card overflow-hidden rounded-xl">
				<div class="divide-border/70 divide-y">
					{#if calendarEvents.length === 0}
						<p class="text-muted-foreground p-8 text-center text-xs">
							No calendar events for {selectedDate}.
						</p>
					{:else}
						{#each calendarEvents as ce (field(ce, 'Id', 'id'))}
							{@const id = field(ce, 'Id', 'id')}
							<div class="flex items-center justify-between gap-3 px-4 py-3 text-xs">
								<div>
									<p class="font-semibold">{field(ce, 'Title', 'Name')}</p>
									<p class="text-muted-foreground">
										{field(ce, 'ShortDescription')} · {field(ce, 'EventDateTime')}
									</p>
								</div>
								<Button
									size="sm"
									variant="destructive"
									class="btn-press h-7 text-xs"
									disabled={busy}
									onclick={async () => {
										await deleteCalendarEvent({ id });
										toast.success('Calendar event removed.');
										await dataQuery.refresh();
									}}
								>
									Delete
								</Button>
							</div>
						{/each}
					{/if}
				</div>
			</div>
		</Tabs.Content>

		<Tabs.Content value="types">
			<div class="surface-card overflow-hidden rounded-xl">
				<div class="divide-border/70 divide-y">
					{#if calendarTypes.length === 0}
						<p class="text-muted-foreground p-8 text-center text-xs">No calendar types found.</p>
					{:else}
						{#each calendarTypes as ct (field(ct, 'Id', 'id'))}
							{@const id = field(ct, 'Id', 'id')}
							<div class="flex items-center justify-between gap-3 px-4 py-3 text-xs">
								<div>
									<p class="font-semibold">{field(ct, 'Name')}</p>
									<p class="text-muted-foreground">Limit: {field(ct, 'BookingsLimit') || '∞'}</p>
								</div>
								<Button
									size="sm"
									variant="destructive"
									class="btn-press h-7 text-xs"
									disabled={busy}
									onclick={async () => {
										await deleteCalendarType({ id });
										toast.success('Calendar type removed.');
										await dataQuery.refresh();
									}}
								>
									Delete
								</Button>
							</div>
						{/each}
					{/if}
				</div>
			</div>
		</Tabs.Content>
	</Tabs.Root>
</div>

<Dialog.Root bind:open={typeOpen}>
	<Dialog.Content class="sm:max-w-md">
		<Dialog.Header><Dialog.Title>Create Calendar Type</Dialog.Title></Dialog.Header>
		<form class="space-y-3 py-2" onsubmit={submitCalendarType}>
			<div class="space-y-1.5">
				<Label for="ct-name">Name</Label>
				<Input id="ct-name" bind:value={typeForm.name} required />
			</div>
			<div class="space-y-1.5">
				<Label for="ct-lim">Bookings Limit</Label>
				<Input id="ct-lim" type="number" min="1" bind:value={typeForm.bookingsLimit} required />
			</div>
			<div class="flex gap-4 text-xs">
				<label class="flex items-center gap-1.5">
					<input type="checkbox" bind:checked={typeForm.allowMultiple} /> Allow Multiple
				</label>
				<label class="flex items-center gap-1.5">
					<input type="checkbox" bind:checked={typeForm.adminOnly} /> Admin Only
				</label>
			</div>
			<Dialog.Footer>
				<Button type="button" variant="outline" onclick={() => (typeOpen = false)}>Cancel</Button>
				<Button type="submit" class="btn-press" disabled={busy}>Create</Button>
			</Dialog.Footer>
		</form>
	</Dialog.Content>
</Dialog.Root>
