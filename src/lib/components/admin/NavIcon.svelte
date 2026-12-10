<script lang="ts">
	import ActivityIcon from '@lucide/svelte/icons/activity';
	import BookOpenCheckIcon from '@lucide/svelte/icons/book-open-check';
	import BookOpenIcon from '@lucide/svelte/icons/book-open';
	import CalendarDaysIcon from '@lucide/svelte/icons/calendar-days';
	import CreditCardIcon from '@lucide/svelte/icons/credit-card';
	import FolderOpenIcon from '@lucide/svelte/icons/folder-open';
	import GlobeIcon from '@lucide/svelte/icons/globe';
	import GraduationCapIcon from '@lucide/svelte/icons/graduation-cap';
	import IdCardIcon from '@lucide/svelte/icons/id-card';
	import LandmarkIcon from '@lucide/svelte/icons/landmark';
	import LayoutDashboardIcon from '@lucide/svelte/icons/layout-dashboard';
	import MailIcon from '@lucide/svelte/icons/mail';
	import NewspaperIcon from '@lucide/svelte/icons/newspaper';
	import PackageIcon from '@lucide/svelte/icons/package';
	import PiggyBankIcon from '@lucide/svelte/icons/piggy-bank';
	import ShoppingBagIcon from '@lucide/svelte/icons/shopping-bag';
	import SmartphoneIcon from '@lucide/svelte/icons/smartphone';
	import StoreIcon from '@lucide/svelte/icons/store';
	import TrendingUpIcon from '@lucide/svelte/icons/trending-up';
	import TruckIcon from '@lucide/svelte/icons/truck';
	import UsersIcon from '@lucide/svelte/icons/users';
	import WalletIcon from '@lucide/svelte/icons/wallet';

	let { name, class: className = 'size-4' }: { name: string; class?: string } = $props();
</script>

{#if name === 'layout-dashboard'}
	<LayoutDashboardIcon class={className} />
{:else if name === 'activity'}
	<ActivityIcon class={className} />
{:else if name === 'store'}
	<StoreIcon class={className} />
{:else if name === 'book-open-check'}
	<BookOpenCheckIcon class={className} />
{:else if name === 'credit-card'}
	<CreditCardIcon class={className} />
{:else if name === 'users'}
	<UsersIcon class={className} />
{:else if name === 'id-card'}
	<IdCardIcon class={className} />
{:else if name === 'wallet'}
	<WalletIcon class={className} />
{:else if name === 'landmark'}
	<LandmarkIcon class={className} />
{:else if name === 'piggy-bank'}
	<PiggyBankIcon class={className} />
{:else if name === 'trending-up'}
	<TrendingUpIcon class={className} />
{:else if name === 'smartphone'}
	<SmartphoneIcon class={className} />
{:else if name === 'shopping-bag'}
	<ShoppingBagIcon class={className} />
{:else if name === 'package'}
	<PackageIcon class={className} />
{:else if name === 'truck'}
	<TruckIcon class={className} />
{:else if name === 'graduation-cap'}
	<GraduationCapIcon class={className} />
{:else if name === 'calendar-days'}
	<CalendarDaysIcon class={className} />
{:else if name === 'book-open'}
	<BookOpenIcon class={className} />
{:else if name === 'newspaper'}
	<NewspaperIcon class={className} />
{:else if name === 'mail'}
	<MailIcon class={className} />
{:else if name === 'globe'}
	<GlobeIcon class={className} />
{:else if name === 'folder-open'}
	<FolderOpenIcon class={className} />
{:else}
	<LayoutDashboardIcon class={className} />
{/if}
