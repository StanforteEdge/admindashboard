export interface NavItem {
	title: string;
	href: string;
	icon: string;
	description?: string;
	keywords?: string[];
}

export interface NavGroup {
	id: string;
	label: string;
	items: NavItem[];
}

export const NAV_GROUPS: NavGroup[] = [
	{
		id: 'overview',
		label: 'Overview',
		items: [
			{
				title: 'Executive Dashboard',
				href: '/',
				icon: 'layout-dashboard',
				description: 'Cross-module KPIs, live analytics charts & action queue',
				keywords: ['home', 'analytics', 'charts', 'kpi', 'summary']
			}
		]
	},
	{
		id: 'facity-ops',
		label: 'Facity Operations',
		items: [
			{
				title: 'System Health & Base',
				href: '/facity/health',
				icon: 'activity',
				description: 'Live service health, base account checks & test funding',
				keywords: ['health', 'base account', 'uptime', 'status']
			},
			{
				title: 'Vendors, Outlets & POS',
				href: '/facity/vendors',
				icon: 'store',
				description: 'Approve pending vendors, outlets, terminals & offline auth',
				keywords: ['vendor', 'outlet', 'terminal', 'offline', 'pos', 'till']
			},
			{
				title: 'Ledger & Reconciliation',
				href: '/facity/ledger',
				icon: 'book-open-check',
				description: 'Double-entry ledger movements, wallet drift & reconciliation',
				keywords: ['ledger', 'reconcile', 'audit', 'credits', 'debits']
			},
			{
				title: 'School Cards',
				href: '/facity/school-cards',
				icon: 'credit-card',
				description: 'Search student Facity cards & permanent loss/theft block',
				keywords: ['card', 'block', 'lost', 'stolen', 'student']
			}
		]
	},
	{
		id: 'users-access',
		label: 'Users & Access',
		items: [
			{
				title: 'Accounts Directory',
				href: '/users',
				icon: 'users',
				description: 'Admins, students, parents, vendors, mentors, schools & exports',
				keywords: ['admin', 'student', 'parent', 'vendor', 'mentor', 'role', 'suspend']
			},
			{
				title: 'Smart Card Requests',
				href: '/users/smart-cards',
				icon: 'id-card',
				description: 'Smart card fulfillment queue, in-process & pickup calls',
				keywords: ['smartcard', 'pickup', 'queue', 'card request']
			}
		]
	},
	{
		id: 'finance-treasury',
		label: 'Finance & Treasury',
		items: [
			{
				title: 'Wallets & Transfers',
				href: '/finance/wallets',
				icon: 'wallet',
				description: 'Wallet transactions, bank transfer approvals & Asset Matrix',
				keywords: ['wallet', '9psb', 'asset matrix', 'bank transfer', 'fund']
			},
			{
				title: 'Payments & Gateways',
				href: '/finance/payments',
				icon: 'landmark',
				description: 'Payment audit log, Paystack/manual confirm & gateway config',
				keywords: ['payment', 'paystack', 'manual', 'gateway', 'bank']
			},
			{
				title: 'AM Savings & Tiers',
				href: '/finance/savings',
				icon: 'piggy-bank',
				description: 'Savings dashboard, interest tiers, penalty config & legacy',
				keywords: ['amsaving', 'saving', 'interest', 'tier', 'penalty']
			},
			{
				title: 'Credits & Investments',
				href: '/finance/credits-investments',
				icon: 'trending-up',
				description: 'Credit facility, overdue tracking, investments & payouts',
				keywords: ['credit', 'debt', 'overdue', 'investment', 'interest']
			},
			{
				title: 'Airtime, Data & Bills',
				href: '/finance/bills',
				icon: 'smartphone',
				description: 'Airtime/data logs, networks, data plans & electricity providers',
				keywords: ['airtime', 'data', 'cable', 'electricity', 'bills']
			}
		]
	},
	{
		id: 'marketplace',
		label: 'Marketplace',
		items: [
			{
				title: 'Orders',
				href: '/commerce/orders',
				icon: 'shopping-bag',
				description: 'Order queue, 7-day volume & approve/reject/deliver actions',
				keywords: ['order', 'delivery', 'pickup', 'approve', 'reject']
			},
			{
				title: 'Products & Categories',
				href: '/commerce/products',
				icon: 'package',
				description: 'Catalog management, publish status, top sellers & categories',
				keywords: ['product', 'category', 'catalog', 'publish']
			},
			{
				title: 'Shipping & Referrals',
				href: '/commerce/shipping-referrals',
				icon: 'truck',
				description: 'Shipping zones/details, referral awards & referral tracking',
				keywords: ['shipping', 'referral', 'award', 'delivery']
			}
		]
	},
	{
		id: 'campus-content',
		label: 'Campus & Content',
		items: [
			{
				title: 'Schools & Shuttle',
				href: '/campus/schools',
				icon: 'graduation-cap',
				description: 'Schools CRUD, top student counts, shuttle routes & school wallets',
				keywords: ['school', 'shuttle', 'destination', 'secondary']
			},
			{
				title: 'Events & Calendars',
				href: '/campus/events',
				icon: 'calendar-days',
				description: 'Ticketed events, category sales, QR validator & calendar types',
				keywords: ['event', 'ticket', 'calendar', 'qr', 'sales']
			},
			{
				title: 'Learning & Assessments',
				href: '/campus/learning',
				icon: 'book-open',
				description: 'Career assessments, mentoring, mock tests & surveys',
				keywords: ['assessment', 'mentoring', 'mock test', 'survey']
			},
			{
				title: 'Blogs & Community',
				href: '/campus/content',
				icon: 'newspaper',
				description: 'CMS articles/pages, publish controls & community groups',
				keywords: ['blog', 'cms', 'community', 'discussion', 'group']
			}
		]
	},
	{
		id: 'system-comms',
		label: 'System & Comms',
		items: [
			{
				title: 'Emails, SMS & Templates',
				href: '/system/messages',
				icon: 'mail',
				description: 'Email/SMS logs, failure diagnosis, resend & templates',
				keywords: ['email', 'sms', 'template', 'resend', 'message']
			},
			{
				title: 'Locations',
				href: '/system/locations',
				icon: 'globe',
				description: 'Countries, states & cities enable/disable CRUD',
				keywords: ['country', 'state', 'city', 'location']
			},
			{
				title: 'Media & Files',
				href: '/system/files',
				icon: 'folder-open',
				description: 'Azure Blob file browser, image/PDF upload & cleanup',
				keywords: ['file', 'upload', 'image', 'pdf', 'blob']
			}
		]
	}
];

export const ALL_NAV_ITEMS: NavItem[] = NAV_GROUPS.flatMap((g) => g.items);

export function findNavItem(pathname: string): NavItem | undefined {
	if (pathname === '/') return ALL_NAV_ITEMS[0];
	return ALL_NAV_ITEMS.find((item) => item.href !== '/' && pathname.startsWith(item.href));
}

export function findNavGroup(pathname: string): NavGroup | undefined {
	const item = findNavItem(pathname);
	if (!item) return undefined;
	return NAV_GROUPS.find((g) => g.items.some((i) => i.href === item.href));
}
