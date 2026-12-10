import { query } from '$app/server';
import {
	extractList,
	facityFetch,
	pick,
	pickNum,
	pickStr,
	requireAdmin
} from '#lib/server/facity-api.js';
import { vNum, vObj, vOpt } from '#lib/validation.js';

function isoDate(d: Date): string {
	return d.toISOString().slice(0, 10);
}

function settled<T>(r: PromiseSettledResult<T>, fallback: T): T {
	return r.status === 'fulfilled' ? r.value : fallback;
}

export const getExecutiveOverview = query(
	vObj({
		days: vOpt(vNum({ min: 1, max: 365, integer: true }))
	}),
	async ({ days }) => {
		requireAdmin();
		const periodDays = days ?? 30;
		const toDate = new Date();
		const fromDate = new Date(toDate.getTime() - (periodDays - 1) * 86400_000);
		const from = isoDate(fromDate);
		const to = isoDate(toDate);

		const [
			healthRes,
			ledgerRes,
			savingsDashRes,
			interestRes,
			orders7dRes,
			pendingOrdersRes,
			latestOrders48Res,
			completedOrders48Res,
			pendingSmartCardsRes,
			vendorStudentRatioRes,
			pendingPaymentsRes,
			bankTransfersCountRes,
			topSchoolsRes,
			topProductsRes,
			pendingAssessmentsRes,
			pendingMentoringRes,
			calendarEventsCountRes,
			pendingVendorsRes
		] = await Promise.allSettled([
			facityFetch<Record<string, unknown>>('/api/facity/health'),
			facityFetch<Record<string, unknown>>('/api/facity/ledger/summary', {
				query: { from, to }
			}),
			facityFetch<Record<string, unknown>>('/api/AMSaving/getSavingsDashboard'),
			facityFetch<Record<string, unknown>>('/api/AMSaving/getInterestSummary'),
			facityFetch<unknown[]>('/api/Order/GetOrderCountForThePast7Days'),
			facityFetch<unknown>('/api/Order/GetPendingOrderCounts'),
			facityFetch<unknown>('/api/Order/GetLatestOrderCountsInPast48Hrs'),
			facityFetch<unknown>('/api/Order/GetCompletedOrderCountsInPast48Hrs'),
			facityFetch<Record<string, unknown>>('/api/Account/GetPendingUserSmartCardsCount'),
			facityFetch<Record<string, unknown>>('/api/Account/GetVendorWithStudentAccountCount'),
			facityFetch<Record<string, unknown>>('/api/Payment/GetPendingPaymentSummary', {
				query: { daysBack: periodDays }
			}),
			facityFetch<unknown>('/api/Wallet/GetBankTransferRequestCounts'),
			facityFetch<unknown[]>('/api/School/GetTopSchoolStudentCount', {
				query: { pageSize: 7 }
			}),
			facityFetch<Record<string, unknown>>('/api/Product/GetTopSellingProductCount', {
				query: { size: 6, daysBack: periodDays }
			}),
			facityFetch<unknown>('/api/Assessment/GetPendingCareerAssessmentCounts'),
			facityFetch<unknown>('/api/Mentoring/GetPendingMentoringCounts'),
			facityFetch<unknown>('/api/Calenders/GetAdminCalenderEventsCount'),
			facityFetch<unknown>('/api/facity/admin/vendors/pending')
		]);

		const health = settled(healthRes, null);
		const ledger = settled(ledgerRes, {});
		const savingsDash = settled(savingsDashRes, {});
		const interest = settled(interestRes, {});
		const orders7dRaw = extractList<Record<string, unknown>>(settled(orders7dRes, []));
		const topSchoolsRaw = extractList<Record<string, unknown>>(settled(topSchoolsRes, []));
		const topProductsObj = settled(topProductsRes, {});
		const vendorRatioObj = settled(vendorStudentRatioRes, {});
		const pendingVendors = extractList<Record<string, unknown>>(settled(pendingVendorsRes, []));

		const toScalar = (r: PromiseSettledResult<unknown>, ...keys: string[]) => {
			const val = settled(r, 0);
			if (typeof val === 'number') return val;
			if (val && typeof val === 'object') return pickNum(val, ...keys, 'count', 'total');
			return 0;
		};

		const orderTrend = orders7dRaw.map((item) => {
			const rawDate = pickStr(item, 'Date', 'date');
			const label = rawDate ? rawDate.slice(5, 10) : '—';
			return {
				label,
				value: pickNum(item, 'Count', 'count')
			};
		});

		const topSchools = topSchoolsRaw.map((s) => ({
			label: pickStr(s, 'Name', 'name') || 'School',
			value: pickNum(s, 'Count', 'count')
		}));

		const normalProducts = extractList<Record<string, unknown>>(
			pick(topProductsObj, 'NormalProducts', 'normalProducts') ?? []
		);
		const creditProducts = extractList<Record<string, unknown>>(
			pick(topProductsObj, 'ProductsWithCredit', 'productsWithCredit') ?? []
		);
		const creditMap = new Map<string, number>();
		for (const cp of creditProducts) {
			creditMap.set(pickStr(cp, 'Name', 'name'), pickNum(cp, 'Count', 'count'));
		}
		const productNames = Array.from(
			new Set([
				...normalProducts.map((p) => pickStr(p, 'Name', 'name')),
				...creditProducts.map((p) => pickStr(p, 'Name', 'name'))
			])
		).slice(0, 6);
		const normalMap = new Map<string, number>();
		for (const np of normalProducts) {
			normalMap.set(pickStr(np, 'Name', 'name'), pickNum(np, 'Count', 'count'));
		}
		const topProductsComparison = productNames.map((name) => ({
			label: name || 'Product',
			value: normalMap.get(name) ?? 0,
			secondary: creditMap.get(name) ?? 0
		}));

		const totalCredits = pickNum(ledger, 'totalCredits', 'credits', 'TotalCredits');
		const totalDebits = pickNum(ledger, 'totalDebits', 'debits', 'TotalDebits');
		const entryCount = pickNum(ledger, 'entryCount', 'count', 'totalEntries');

		return {
			period: { from, to, days: periodDays },
			health,
			ledger: {
				totalCredits,
				totalDebits,
				netFlow: totalCredits - totalDebits,
				entryCount,
				raw: ledger
			},
			savings: {
				totalSavingsBalance: pickNum(
					savingsDash,
					'totalActiveBalance',
					'totalBalance',
					'totalPrincipal',
					'totalSavingsBalance'
				),
				activeCount: pickNum(savingsDash, 'activeSavingsCount', 'totalActiveCount', 'activeCount'),
				flexibleBalance: pickNum(savingsDash, 'flexibleBalance', 'totalFlexibleBalance'),
				targetBalance: pickNum(savingsDash, 'targetBalance', 'totalTargetBalance'),
				totalInterestAccrued: pickNum(
					interest,
					'totalInterestAccrued',
					'totalAccruedInterest',
					'totalInterest'
				),
				totalInterestPaid: pickNum(interest, 'totalInterestPaid', 'paidInterest'),
				raw: savingsDash,
				interestRaw: interest
			},
			orders: {
				trend7d: orderTrend,
				pendingCount: toScalar(pendingOrdersRes, 'Count', 'pendingOrdersCount'),
				latest48hCount: toScalar(latestOrders48Res, 'Count'),
				completed48hCount: toScalar(completedOrders48Res, 'Count')
			},
			accounts: {
				vendorWithStudent: pickNum(vendorRatioObj, 'VendorWithStudentAccountCount'),
				vendorWithoutStudent: pickNum(vendorRatioObj, 'VendorWithOutStudentAccountCount'),
				pendingSmartCards: pickNum(settled(pendingSmartCardsRes, {}), 'Count', 'count')
			},
			queues: {
				pendingVendors: pendingVendors.length,
				pendingSmartCards: pickNum(settled(pendingSmartCardsRes, {}), 'Count', 'count'),
				pendingPayments: pickNum(settled(pendingPaymentsRes, {}), 'PendingCount', 'count'),
				bankTransferRequests: toScalar(bankTransfersCountRes, 'Count'),
				pendingOrders: toScalar(pendingOrdersRes, 'Count'),
				pendingCareerAssessments: toScalar(pendingAssessmentsRes, 'Count'),
				pendingMentoring: toScalar(pendingMentoringRes, 'Count'),
				calendarEvents: toScalar(calendarEventsCountRes, 'Count')
			},
			charts: {
				orderTrend,
				topSchools,
				topProductsComparison
			}
		};
	}
);
