import { command, query } from '$app/server';
import {
	extractList,
	facityFetch,
	pickNum,
	pickStr,
	requireAdmin
} from '#lib/server/facity-api.js';
import { vBool, vNum, vObj, vOpt, vStr } from '#lib/validation.js';

// === Facity Health & Base Account ===

export const getFacityHealth = query(async () => {
	requireAdmin();
	return facityFetch<Record<string, unknown>>('/api/facity/health');
});

export const checkBaseAccount = command(async () => {
	requireAdmin();
	return facityFetch<Record<string, unknown>>('/api/facity/health/check-base-account', {
		method: 'POST'
	});
});

export const fundBaseAccount = command(
	vObj({
		amount: vNum({ min: 1, label: 'Amount' }),
		narration: vOpt(vStr({ max: 200 }))
	}),
	async ({ amount, narration }) => {
		requireAdmin();
		return facityFetch<Record<string, unknown>>('/api/facity/health/fund-base-account', {
			method: 'POST',
			body: {
				Amount: amount,
				Narration: narration ?? 'Admin test base account funding'
			}
		});
	}
);

// === Facity Vendors, Outlets, Terminals & Offline Auth ===

export const getFacityVendorsOverview = query(
	vObj({
		schoolId: vOpt(vNum({ integer: true }))
	}),
	async ({ schoolId }) => {
		requireAdmin();
		const [pendingRes, vendorsRes, offlineRes, secondarySchoolsRes, allSchoolsRes] =
			await Promise.allSettled([
				facityFetch<unknown>('/api/facity/admin/vendors/pending'),
				facityFetch<unknown>('/api/facity/admin/vendors', {
					query: schoolId ? { schoolId } : undefined
				}),
				facityFetch<Record<string, unknown>>('/api/facity/admin/offline-authorization'),
				facityFetch<unknown>('/api/School/GetSecondarySchools'),
				facityFetch<unknown>('/api/School/GetLiteSchools')
			]);

		const secondaryRaw =
			secondarySchoolsRes.status === 'fulfilled' ? extractList(secondarySchoolsRes.value) : [];
		const liteRaw = allSchoolsRes.status === 'fulfilled' ? extractList(allSchoolsRes.value) : [];

		const byId = new Map<string, Record<string, unknown>>();
		const secondarySchools: Record<string, unknown>[] = [];
		for (const sc of secondaryRaw) {
			const id = pickStr(sc, 'Id', 'id');
			if (!id) continue;
			const entry = { ...sc, isSecondary: true };
			secondarySchools.push(entry);
			byId.set(id, entry);
		}
		for (const sc of liteRaw) {
			const id = pickStr(sc, 'Id', 'id');
			if (!id || byId.has(id)) continue;
			byId.set(id, { ...sc, isSecondary: false });
		}

		return {
			pendingVendors: pendingRes.status === 'fulfilled' ? extractList(pendingRes.value) : [],
			vendors: vendorsRes.status === 'fulfilled' ? extractList(vendorsRes.value) : [],
			offlineAuth: offlineRes.status === 'fulfilled' ? offlineRes.value : {},
			secondarySchools,
			schools: Array.from(byId.values())
		};
	}
);

export const approveSelfRegisteredVendor = command(
	vObj({
		userId: vStr({ min: 1, label: 'User ID' }),
		schoolId: vNum({ min: 1, integer: true, label: 'School' }),
		outletName: vStr({ min: 1, label: 'Outlet name' }),
		outletCategory: vOpt(vStr()),
		minimumSettlementAmount: vOpt(vNum({ min: 0 })),
		autoSweepAfterDays: vOpt(vNum({ min: 0, integer: true }))
	}),
	async (input) => {
		requireAdmin();
		return facityFetch('/api/facity/admin/vendors/approve', {
			method: 'POST',
			body: {
				UserId: input.userId,
				SchoolId: input.schoolId,
				OutletName: input.outletName,
				OutletCategory: input.outletCategory ?? 'Canteen',
				MinimumSettlementAmount: input.minimumSettlementAmount,
				AutoSweepAfterDays: input.autoSweepAfterDays
			}
		});
	}
);

export const createFacityVendor = command(
	vObj({
		businessName: vStr({ min: 1, label: 'Business name' }),
		contactName: vStr({ min: 1, label: 'Contact name' }),
		contactPhone: vStr({ min: 5, label: 'Contact phone' }),
		contactEmail: vStr({ min: 3, label: 'Contact email' }),
		schoolId: vNum({ min: 1, integer: true, label: 'School' }),
		userId: vOpt(vStr()),
		minimumSettlementAmount: vOpt(vNum({ min: 0 })),
		autoSweepAfterDays: vOpt(vNum({ min: 0, integer: true }))
	}),
	async (input) => {
		requireAdmin();
		return facityFetch('/api/facity/admin/vendors', {
			method: 'POST',
			body: {
				BusinessName: input.businessName,
				ContactName: input.contactName,
				ContactPhone: input.contactPhone,
				ContactEmail: input.contactEmail,
				SchoolId: input.schoolId,
				UserId: input.userId,
				MinimumSettlementAmount: input.minimumSettlementAmount,
				AutoSweepAfterDays: input.autoSweepAfterDays
			}
		});
	}
);

export const completeVendorSetup = command(
	vObj({
		vendorId: vStr({ min: 1 }),
		outletName: vOpt(vStr()),
		outletCategory: vOpt(vStr())
	}),
	async ({ vendorId, outletName, outletCategory }) => {
		requireAdmin();
		return facityFetch(`/api/facity/admin/vendors/${encodeURIComponent(vendorId)}/complete-setup`, {
			method: 'POST',
			body: {
				OutletName: outletName || 'Main Outlet',
				OutletCategory: outletCategory || 'Canteen'
			}
		});
	}
);

export const getVendorOutlets = query(
	vObj({ vendorId: vStr({ min: 1 }) }),
	async ({ vendorId }) => {
		requireAdmin();
		const res = await facityFetch<unknown>(
			`/api/facity/admin/vendors/${encodeURIComponent(vendorId)}/outlets`
		);
		return extractList(res);
	}
);

export const createVendorOutlet = command(
	vObj({
		vendorId: vStr({ min: 1 }),
		name: vStr({ min: 1, label: 'Outlet name' }),
		category: vOpt(vStr())
	}),
	async ({ vendorId, name, category }) => {
		requireAdmin();
		return facityFetch(`/api/facity/admin/vendors/${encodeURIComponent(vendorId)}/outlets`, {
			method: 'POST',
			body: { Name: name, Category: category || 'General' }
		});
	}
);

export const getOutletTerminals = query(
	vObj({ outletId: vStr({ min: 1 }) }),
	async ({ outletId }) => {
		requireAdmin();
		const res = await facityFetch<unknown>(
			`/api/facity/admin/outlets/${encodeURIComponent(outletId)}/terminals`
		);
		return extractList(res);
	}
);

export const registerTerminal = command(
	vObj({
		outletId: vStr({ min: 1 }),
		deviceLabel: vStr({ min: 1, label: 'Device label' }),
		deviceIdentifier: vStr({ min: 1, label: 'Device identifier' }),
		operatorName: vOpt(vStr()),
		allowOfflineAuthorization: vBool(false)
	}),
	async (input) => {
		requireAdmin();
		return facityFetch<Record<string, unknown>>('/api/facity/admin/terminals', {
			method: 'POST',
			body: {
				OutletId: input.outletId,
				DeviceLabel: input.deviceLabel,
				DeviceIdentifier: input.deviceIdentifier,
				OperatorName: input.operatorName,
				AllowOfflineAuthorization: input.allowOfflineAuthorization
			}
		});
	}
);

export const regenerateTerminalKey = command(
	vObj({ terminalId: vStr({ min: 1 }) }),
	async ({ terminalId }) => {
		requireAdmin();
		return facityFetch<Record<string, unknown>>(
			`/api/facity/admin/terminals/${encodeURIComponent(terminalId)}/regenerate-key`,
			{ method: 'POST' }
		);
	}
);

export const setTerminalActive = command(
	vObj({ terminalId: vStr({ min: 1 }), isActive: vBool(true) }),
	async ({ terminalId, isActive }) => {
		requireAdmin();
		return facityFetch(`/api/facity/admin/terminals/${encodeURIComponent(terminalId)}/active`, {
			method: 'POST',
			body: { IsActive: isActive }
		});
	}
);

export const setTerminalOfflineAuth = command(
	vObj({ terminalId: vStr({ min: 1 }), isActive: vBool(false) }),
	async ({ terminalId, isActive }) => {
		requireAdmin();
		return facityFetch(
			`/api/facity/admin/terminals/${encodeURIComponent(terminalId)}/offline-authorization`,
			{
				method: 'POST',
				body: { IsActive: isActive }
			}
		);
	}
);

export const revokeAllOfflineAuth = command(async () => {
	requireAdmin();
	return facityFetch('/api/facity/admin/offline-authorization/revoke-all', {
		method: 'POST'
	});
});

// === Facity Ledger & Wallet Reconciliation ===

export const getFacityLedgerData = query(
	vObj({
		from: vOpt(vStr()),
		to: vOpt(vStr()),
		walletId: vOpt(vStr()),
		reference: vOpt(vStr()),
		page: vOpt(vNum({ min: 1, integer: true })),
		pageSize: vOpt(vNum({ min: 1, max: 100, integer: true }))
	}),
	async ({ from, to, walletId, reference, page, pageSize }) => {
		requireAdmin();
		const [summaryRes, entriesRes, walletsRes] = await Promise.allSettled([
			facityFetch<Record<string, unknown>>('/api/facity/ledger/summary', {
				query: { from, to, walletId }
			}),
			facityFetch<unknown>('/api/facity/ledger/entries', {
				query: {
					from,
					to,
					walletId,
					reference,
					page: page ?? 1,
					pageSize: pageSize ?? 25
				}
			}),
			facityFetch<unknown>('/api/facity/ledger/wallets')
		]);

		const summary = summaryRes.status === 'fulfilled' ? summaryRes.value : {};
		const entries = entriesRes.status === 'fulfilled' ? extractList(entriesRes.value) : [];
		const wallets = walletsRes.status === 'fulfilled' ? extractList(walletsRes.value) : [];

		const totalCredits = pickNum(summary, 'totalCredits', 'credits');
		const totalDebits = pickNum(summary, 'totalDebits', 'debits');

		// Compute provider drift per wallet for chart
		const walletDrift = wallets
			.map((w) => {
				const recorded = pickNum(w, 'recordedBalance', 'balance', 'ourBalance');
				const provider = pickNum(w, 'providerBalance', 'externalBalance', 'bankBalance');
				return {
					label: pickStr(w, 'ownerName', 'label', 'accountNumber', 'id') || 'Wallet',
					recorded,
					provider,
					drift: Math.abs(recorded - provider)
				};
			})
			.sort((a, b) => b.drift - a.drift)
			.slice(0, 8);

		return {
			summary: {
				totalCredits,
				totalDebits,
				net: totalCredits - totalDebits,
				entryCount: pickNum(summary, 'entryCount', 'count')
			},
			entries,
			wallets,
			walletDrift
		};
	}
);

export const reconcileWallet = command(
	vObj({
		walletId: vStr({ min: 1 }),
		reason: vStr({ min: 3, label: 'Reconciliation reason' })
	}),
	async ({ walletId, reason }) => {
		requireAdmin();
		return facityFetch(`/api/facity/ledger/wallets/${encodeURIComponent(walletId)}/reconcile`, {
			method: 'POST',
			body: { Reason: reason }
		});
	}
);

// === Facity School Cards ===

export const searchSchoolCards = query(vObj({ search: vOpt(vStr()) }), async ({ search }) => {
	requireAdmin();
	const res = await facityFetch<unknown>('/api/facity/school/cards', {
		query: search ? { search } : undefined
	});
	return extractList(res);
});

export const blockSchoolCard = command(
	vObj({
		cardId: vStr({ min: 1 }),
		reason: vStr({ min: 3, label: 'Block reason' })
	}),
	async ({ cardId, reason }) => {
		requireAdmin();
		return facityFetch(`/api/facity/school/cards/${encodeURIComponent(cardId)}/block`, {
			method: 'POST',
			body: { Reason: reason }
		});
	}
);
