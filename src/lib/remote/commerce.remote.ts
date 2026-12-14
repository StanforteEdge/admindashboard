import { command, query } from '$app/server';
import {
	extractList,
	facityFetch,
	pick,
	pickNum,
	pickStr,
	requireAdmin
} from '#lib/server/facity-api.js';
import { vBool, vEnum, vNum, vObj, vOpt, vStr } from '#lib/validation.js';

// === Orders ===

export const getOrdersOverview = query(
	vObj({
		keyword: vOpt(vStr()),
		page: vOpt(vNum({ min: 1, integer: true })),
		pageSize: vOpt(vNum({ min: 1, max: 100, integer: true }))
	}),
	async ({ keyword, page, pageSize }) => {
		requireAdmin();
		const [ordersRes, trendRes, pendingRes, latest48Res, completed48Res] = await Promise.allSettled(
			[
				facityFetch<unknown>('/api/Order/GetOrders', {
					query: { keyword, page: Math.max(0, (page ?? 1) - 1), pageSize: pageSize ?? 25 }
				}),
				facityFetch<unknown>('/api/Order/GetOrderCountForThePast7Days'),
				facityFetch<unknown>('/api/Order/GetPendingOrderCounts'),
				facityFetch<unknown>('/api/Order/GetLatestOrderCountsInPast48Hrs'),
				facityFetch<unknown>('/api/Order/GetCompletedOrderCountsInPast48Hrs')
			]
		);

		const toScalar = (r: PromiseSettledResult<unknown>) => {
			if (r.status !== 'fulfilled') return 0;
			if (typeof r.value === 'number') return r.value;
			return pickNum(r.value, 'Count', 'count');
		};

		const trendRaw = trendRes.status === 'fulfilled' ? extractList(trendRes.value) : [];
		return {
			orders: ordersRes.status === 'fulfilled' ? extractList(ordersRes.value) : [],
			trend7d: trendRaw.map((t) => ({
				label: pickStr(t, 'Date', 'date').slice(5, 10) || '—',
				value: pickNum(t, 'Count', 'count')
			})),
			pendingCount: toScalar(pendingRes),
			latest48h: toScalar(latest48Res),
			completed48h: toScalar(completed48Res)
		};
	}
);

export const getOrderDetail = query(
	vObj({ orderId: vStr({ min: 1 }), fallbackId: vOpt(vStr()) }),
	async ({ orderId, fallbackId }) => {
		requireAdmin();
		const isEmptyOrder = (res: Record<string, unknown> | null | undefined) => {
			if (!res || typeof res !== 'object') return true;
			const id = pickStr(res, 'Id', 'id');
			const code = pickStr(res, 'OrderId', 'orderId');
			const total = pickNum(res, 'TotalAmount', 'totalAmount');
			return (!id || id === '00000000-0000-0000-0000-000000000000') && !code && total === 0;
		};

		const primary = await facityFetch<Record<string, unknown>>('/api/Order/GetOrder', {
			query: { orderId }
		});
		if (!isEmptyOrder(primary) || !fallbackId || fallbackId === orderId) {
			return primary;
		}
		try {
			const fallback = await facityFetch<Record<string, unknown>>('/api/Order/GetOrder', {
				query: { orderId: fallbackId }
			});
			return isEmptyOrder(fallback) ? primary : fallback;
		} catch {
			return primary;
		}
	}
);

export const orderTransitionAction = command(
	vObj({
		id: vStr({ min: 1 }),
		action: vEnum(['approve', 'deliver', 'pickup', 'cancel', 'reject']),
		reason: vOpt(vStr())
	}),
	async ({ id, action, reason }) => {
		requireAdmin();
		if (action === 'cancel' || action === 'reject') {
			const path = action === 'cancel' ? '/api/Order/CancelOrder' : '/api/Order/RejectOrder';
			return facityFetch(path, {
				method: 'POST',
				body: { Id: id, Reason: reason || 'Cancelled/Rejected by admin' }
			});
		}
		const map = {
			approve: '/api/Order/ApproveOrder',
			deliver: '/api/Order/MarkOrderAsDelivered',
			pickup: '/api/Order/MarkOrderAsPickedUp'
		} as const;
		return facityFetch(map[action], {
			method: 'POST',
			body: { Id: id }
		});
	}
);

// === Products & Categories ===

export const getProductsOverview = query(
	vObj({
		keyword: vOpt(vStr()),
		productStatus: vOpt(vNum({ integer: true })),
		category: vOpt(vStr()),
		page: vOpt(vNum({ min: 1, integer: true })),
		pageSize: vOpt(vNum({ min: 1, max: 100, integer: true }))
	}),
	async ({ keyword, productStatus, category, page, pageSize }) => {
		requireAdmin();
		const [productsRes, categoriesRes, topRes, publishStatusesRes] = await Promise.allSettled([
			facityFetch<unknown>('/api/Product/GetProducts', {
				query: {
					keyword,
					productStatus,
					category,
					page: Math.max(0, (page ?? 1) - 1),
					pageSize: pageSize ?? 25
				}
			}),
			facityFetch<unknown>('/api/Category/GetAllCategories'),
			facityFetch<Record<string, unknown>>('/api/Product/GetTopSellingProductCount', {
				query: { size: 6, daysBack: 30 }
			}),
			facityFetch<unknown>('/api/Product/GetPublishStatus')
		]);

		const topObj = topRes.status === 'fulfilled' ? topRes.value : {};
		const normal = extractList<Record<string, unknown>>(
			pick(topObj, 'NormalProducts', 'normalProducts') ?? []
		);
		const credit = extractList<Record<string, unknown>>(
			pick(topObj, 'ProductsWithCredit', 'productsWithCredit') ?? []
		);

		return {
			products: productsRes.status === 'fulfilled' ? extractList(productsRes.value) : [],
			categories: categoriesRes.status === 'fulfilled' ? extractList(categoriesRes.value) : [],
			publishStatuses:
				publishStatusesRes.status === 'fulfilled' ? extractList(publishStatusesRes.value) : [],
			topProducts: normal.map((p) => {
				const name = pickStr(p, 'Name', 'name') || 'Product';
				const cMatch = credit.find((c) => pickStr(c, 'Name', 'name') === name);
				return {
					label: name,
					value: pickNum(p, 'Count', 'count'),
					secondary: cMatch ? pickNum(cMatch, 'Count', 'count') : 0
				};
			})
		};
	}
);

export const productLifecycleAction = command(
	vObj({
		id: vNum({ min: 1, integer: true }),
		action: vEnum(['publish', 'unpublish', 'delete'])
	}),
	async ({ id, action }) => {
		requireAdmin();
		const map = {
			publish: '/api/Product/PublishProduct',
			unpublish: '/api/Product/UnPublishProduct',
			delete: '/api/Product/DeleteProduct'
		} as const;
		return facityFetch(map[action], { method: 'POST', body: { Id: id } });
	}
);

export const saveCategory = command(
	vObj({
		id: vOpt(vNum({ integer: true })),
		name: vStr({ min: 1, label: 'Category name' }),
		description: vOpt(vStr()),
		parentId: vOpt(vNum({ integer: true })),
		orderBy: vOpt(vNum({ integer: true })),
		useAsFilter: vBool(true),
		useforVariation: vBool(false)
	}),
	async (input) => {
		requireAdmin();
		const isUpdate = input.id !== undefined && input.id > 0;
		return facityFetch(isUpdate ? '/api/Category/UpdateCategory' : '/api/Category/CreateCategory', {
			method: 'POST',
			body: {
				...(isUpdate ? { Id: input.id } : {}),
				Name: input.name,
				Description: input.description ?? '',
				ParentId: input.parentId ?? null,
				OrderBy: input.orderBy ?? 0,
				UseAsFilter: input.useAsFilter,
				UseforVariation: input.useforVariation
			}
		});
	}
);

export const deleteCategory = command(
	vObj({ id: vNum({ min: 1, integer: true }) }),
	async ({ id }) => {
		requireAdmin();
		return facityFetch('/api/Category/DeleteCategory', {
			method: 'POST',
			body: id
		});
	}
);

// === Shipping & Referrals ===

export const getShippingAndReferrals = query(
	vObj({
		keyword: vOpt(vStr()),
		page: vOpt(vNum({ min: 1, integer: true })),
		pageSize: vOpt(vNum({ min: 1, max: 100, integer: true }))
	}),
	async ({ keyword, page, pageSize }) => {
		requireAdmin();
		const zeroPage = Math.max(0, (page ?? 1) - 1);
		const [shippingRes, awardsRes, referralsRes, actionsRes] = await Promise.allSettled([
			facityFetch<unknown>('/api/Shipping/GetShippingDetails', {
				query: { keyword, page: zeroPage, pageSize: pageSize ?? 25 }
			}),
			facityFetch<unknown>('/api/Referral/GetReferralAwards', {
				query: { page: zeroPage, pageSize: pageSize ?? 25 }
			}),
			facityFetch<unknown>('/api/Referral/GetReferrals', {
				query: { keyword, page: zeroPage, pageSize: pageSize ?? 25 }
			}),
			facityFetch<unknown>('/api/Referral/GetAwardActions')
		]);

		return {
			shippingDetails: shippingRes.status === 'fulfilled' ? extractList(shippingRes.value) : [],
			awards: awardsRes.status === 'fulfilled' ? extractList(awardsRes.value) : [],
			referrals: referralsRes.status === 'fulfilled' ? extractList(referralsRes.value) : [],
			awardActions: actionsRes.status === 'fulfilled' ? extractList(actionsRes.value) : []
		};
	}
);

export const createShippingDetail = command(
	vObj({
		name: vStr({ min: 1, label: 'Zone name' }),
		deliveryAmount: vNum({ min: 0 }),
		weightPerKG: vOpt(vNum({ min: 0 })),
		additionalUnitWeight: vOpt(vNum({ min: 0 })),
		additionalUnitWeightAmount: vOpt(vNum({ min: 0 })),
		cappedKG: vOpt(vNum({ min: 0 })),
		cappedAmount: vOpt(vNum({ min: 0 })),
		enableWeightOption: vBool(false),
		includeCappedKG: vBool(false),
		hasCappedAmount: vBool(false)
	}),
	async (input) => {
		requireAdmin();
		return facityFetch('/api/Shipping/CreateShippingDetail', {
			method: 'POST',
			body: {
				Name: input.name,
				DeliveryAmount: input.deliveryAmount,
				WeightPerKG: input.weightPerKG ?? 0,
				AdditionalUnitWeight: input.additionalUnitWeight ?? 0,
				AdditionalUnitWeightAmount: input.additionalUnitWeightAmount ?? 0,
				CappedKG: input.cappedKG ?? 0,
				CappedAmount: input.cappedAmount ?? 0,
				EnableWeightOption: input.enableWeightOption,
				IncludeCappedKG: input.includeCappedKG,
				HasCappedAmount: input.hasCappedAmount
			}
		});
	}
);

export const deleteShippingDetail = command(
	vObj({ id: vNum({ min: 1, integer: true }) }),
	async ({ id }) => {
		requireAdmin();
		return facityFetch('/api/Shipping/DeleteShippingDetail', {
			method: 'POST',
			body: id
		});
	}
);

export const createReferralAward = command(
	vObj({
		awardTitle: vStr({ min: 1, label: 'Award title' }),
		awardAction: vNum({ min: 0, integer: true }),
		amount: vNum({ min: 0 }),
		startDateIsoString: vStr({ min: 1 }),
		endDateIsoString: vStr({ min: 1 }),
		isCash: vBool(true),
		hasRaffleDraw: vBool(false),
		isActive: vBool(true)
	}),
	async (input) => {
		requireAdmin();
		return facityFetch('/api/Referral/CreateReferralAward', {
			method: 'POST',
			body: {
				AwardTitle: input.awardTitle,
				AwardAction: input.awardAction,
				Amount: input.amount,
				StartDateIsoString: input.startDateIsoString,
				EndDateIsoString: input.endDateIsoString,
				IsCash: input.isCash,
				HasRaffleDraw: input.hasRaffleDraw,
				IsActive: input.isActive
			}
		});
	}
);

export const referralAwardAction = command(
	vObj({
		id: vStr({ min: 1 }),
		action: vEnum(['suspend', 'activate', 'delete'])
	}),
	async ({ id, action }) => {
		requireAdmin();
		const map = {
			suspend: '/api/Referral/SuspendReferralAward',
			activate: '/api/Referral/ActivateReferralAward',
			delete: '/api/Referral/DeleteReferralAward'
		} as const;
		return facityFetch(map[action], { method: 'POST', body: { Id: id } });
	}
);
