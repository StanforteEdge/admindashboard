import { command, query } from '$app/server';
import {
	extractList,
	facityFetch,
	pickNum,
	pickStr,
	requireAdmin
} from '#lib/server/facity-api.js';
import { vBool, vNum, vObj, vOpt, vStr } from '#lib/validation.js';

// === Wallets & Bank Transfers ===

export const getWalletsOverview = query(
	vObj({
		keyword: vOpt(vStr()),
		daysBack: vOpt(vNum({ min: 1, max: 365, integer: true })),
		page: vOpt(vNum({ min: 1, integer: true })),
		pageSize: vOpt(vNum({ min: 1, max: 100, integer: true }))
	}),
	async ({ keyword, daysBack, page, pageSize }) => {
		requireAdmin();
		const zeroPage = Math.max(0, (page ?? 1) - 1);
		const [txRes, transfersRes, transferCountRes, flowsRes, amBalanceRes, amBanksRes] =
			await Promise.allSettled([
				facityFetch<unknown>('/api/Wallet/GetWalletTransactions', {
					query: { keyword, desc: true, page: zeroPage, pageSize: pageSize ?? 25 }
				}),
				facityFetch<unknown>('/api/Wallet/GetBankTransferRequests', {
					query: { keyword, page: zeroPage, pageSize: pageSize ?? 25 }
				}),
				facityFetch<unknown>('/api/Wallet/GetBankTransferRequestCounts'),
				facityFetch<unknown>('/api/Wallet/GetWalletFlows', {
					query: { daysBack: daysBack ?? 30 }
				}),
				facityFetch<Record<string, unknown>>('/api/Wallet/getBalanceAssetMatrix'),
				facityFetch<unknown>('/api/Wallet/getBanksAssetMatrix')
			]);

		const rawCount = transferCountRes.status === 'fulfilled' ? transferCountRes.value : 0;
		const transferCount =
			typeof rawCount === 'number' ? rawCount : pickNum(rawCount, 'Count', 'count');

		return {
			transactions: txRes.status === 'fulfilled' ? extractList(txRes.value) : [],
			bankTransfers: transfersRes.status === 'fulfilled' ? extractList(transfersRes.value) : [],
			transferRequestCount: transferCount,
			flows: flowsRes.status === 'fulfilled' ? flowsRes.value : null,
			assetMatrixBalance: amBalanceRes.status === 'fulfilled' ? amBalanceRes.value : null,
			assetMatrixBanks: amBanksRes.status === 'fulfilled' ? extractList(amBanksRes.value) : []
		};
	}
);

export const approveOrRejectBankTransfer = command(
	vObj({
		walletTransactionId: vStr({ min: 1 }),
		approve: vBool(false)
	}),
	async ({ walletTransactionId, approve }) => {
		requireAdmin();
		return facityFetch('/api/Wallet/ApproveOrRejectTransaction', {
			method: 'POST',
			body: { WalletTransactionId: walletTransactionId, Status: approve }
		});
	}
);

export const retryWalletTransaction = command(vObj({ id: vStr({ min: 1 }) }), async ({ id }) => {
	requireAdmin();
	return facityFetch('/api/Wallet/RetryUncompletedTransaction', {
		method: 'POST',
		body: { Id: id }
	});
});

export const fundClientWallet = command(
	vObj({
		emailAddress: vStr({ min: 3, label: 'Customer email' }),
		amount: vNum({ min: 1, label: 'Amount' })
	}),
	async ({ emailAddress, amount }) => {
		requireAdmin();
		return facityFetch('/api/Wallet/FundClientWallet', {
			method: 'POST',
			body: { EmailAddress: emailAddress, Amount: amount }
		});
	}
);

export const lookupAssetMatrixAccount = command(
	vObj({ accountNumber: vStr({ min: 5, label: 'Account number' }) }),
	async ({ accountNumber }) => {
		requireAdmin();
		return facityFetch<Record<string, unknown>>(
			`/api/Wallet/getBalanceForIndividualAssetMatrix/${encodeURIComponent(accountNumber)}`
		);
	}
);

export const queryAssetMatrixTransfer = command(
	vObj({
		settlementAccountNumber: vStr({ min: 1 }),
		paymentReference: vStr({ min: 1 })
	}),
	async ({ settlementAccountNumber, paymentReference }) => {
		requireAdmin();
		return facityFetch<Record<string, unknown>>('/api/Wallet/queryTransferAssetMatrix', {
			method: 'POST',
			body: { settlementAccountNumber, paymentReference }
		});
	}
);

// === Payments & Gateways ===

export const getPaymentsOverview = query(
	vObj({
		keyword: vOpt(vStr()),
		daysBack: vOpt(vNum({ min: 1, max: 365, integer: true })),
		page: vOpt(vNum({ min: 1, integer: true })),
		pageSize: vOpt(vNum({ min: 1, max: 100, integer: true }))
	}),
	async ({ keyword, daysBack, page, pageSize }) => {
		requireAdmin();
		const zeroPage = Math.max(0, (page ?? 1) - 1);
		const [paymentsRes, pendingRes, gatewaysRes, typesRes, statusesRes] = await Promise.allSettled([
			facityFetch<unknown>('/api/Payment/GetPayments', {
				query: { keyword, page: zeroPage, pageSize: pageSize ?? 25 }
			}),
			facityFetch<Record<string, unknown>>('/api/Payment/GetPendingPaymentSummary', {
				query: { daysBack: daysBack ?? 30 }
			}),
			facityFetch<unknown>('/api/Payment/GetPaymentGateways'),
			facityFetch<unknown>('/api/Payment/GetPaymentTypes'),
			facityFetch<unknown>('/api/Payment/GetPaymentStatuses')
		]);

		return {
			payments: paymentsRes.status === 'fulfilled' ? extractList(paymentsRes.value) : [],
			pendingCount:
				pendingRes.status === 'fulfilled' ? pickNum(pendingRes.value, 'PendingCount', 'count') : 0,
			gateways: gatewaysRes.status === 'fulfilled' ? extractList(gatewaysRes.value) : [],
			paymentTypes: typesRes.status === 'fulfilled' ? extractList(typesRes.value) : [],
			paymentStatuses: statusesRes.status === 'fulfilled' ? extractList(statusesRes.value) : []
		};
	}
);

export const confirmPaystackPayment = command(vObj({ id: vStr({ min: 1 }) }), async ({ id }) => {
	requireAdmin();
	return facityFetch('/api/Payment/ConfirmPaystackPayment', {
		method: 'POST',
		body: { Id: id }
	});
});

export const confirmManualPayment = command(
	vObj({ id: vStr({ min: 1 }), approve: vBool(true) }),
	async ({ id, approve }) => {
		requireAdmin();
		return facityFetch('/api/Payment/ConfirmManualPayment', {
			method: 'POST',
			body: { Id: id, PaymentStatus: approve }
		});
	}
);

// === AM Savings & Tiers ===

export const getSavingsOverview = query(
	vObj({
		keyword: vOpt(vStr()),
		page: vOpt(vNum({ min: 1, integer: true })),
		pageSize: vOpt(vNum({ min: 1, max: 100, integer: true }))
	}),
	async ({ keyword, page, pageSize }) => {
		requireAdmin();
		const zeroPage = Math.max(0, (page ?? 1) - 1);
		const [dashRes, interestRes, allRes, tiersRes, penaltyRes, legacyRes] =
			await Promise.allSettled([
				facityFetch<Record<string, unknown>>('/api/AMSaving/getSavingsDashboard'),
				facityFetch<Record<string, unknown>>('/api/AMSaving/getInterestSummary'),
				facityFetch<unknown>('/api/AMSaving/getAllAMSavings', {
					query: { keyword, page: zeroPage, pageSize: pageSize ?? 25 }
				}),
				facityFetch<unknown>('/api/AMSaving/getInterestTiers'),
				facityFetch<Record<string, unknown>>('/api/AMSaving/getPenaltyConfig'),
				facityFetch<unknown>('/api/Saving/GetSavingTransactions', {
					query: { keyword, page: zeroPage, pageSize: 15 }
				})
			]);

		return {
			dashboard: dashRes.status === 'fulfilled' ? dashRes.value : {},
			interestSummary: interestRes.status === 'fulfilled' ? interestRes.value : {},
			savings: allRes.status === 'fulfilled' ? extractList(allRes.value) : [],
			tiers: tiersRes.status === 'fulfilled' ? extractList(tiersRes.value) : [],
			penaltyConfig: penaltyRes.status === 'fulfilled' ? penaltyRes.value : {},
			legacyTransactions: legacyRes.status === 'fulfilled' ? extractList(legacyRes.value) : []
		};
	}
);

export const createInterestTier = command(
	vObj({
		savingProductType: vNum({ min: 0, integer: true }),
		minDays: vNum({ min: 0, integer: true }),
		maxDays: vOpt(vNum({ min: 1, integer: true })),
		interestRate: vNum({ min: 0 })
	}),
	async (input) => {
		requireAdmin();
		return facityFetch('/api/AMSaving/createInterestTier', {
			method: 'POST',
			body: {
				SavingProductType: input.savingProductType,
				MinDays: input.minDays,
				MaxDays: input.maxDays ?? null,
				InterestRate: input.interestRate
			}
		});
	}
);

export const updateInterestTier = command(
	vObj({
		tierId: vStr({ min: 1 }),
		minDays: vNum({ min: 0, integer: true }),
		maxDays: vOpt(vNum({ min: 1, integer: true })),
		interestRate: vNum({ min: 0 })
	}),
	async (input) => {
		requireAdmin();
		return facityFetch(`/api/AMSaving/updateInterestTier/${encodeURIComponent(input.tierId)}`, {
			method: 'PUT',
			body: {
				Id: Number(input.tierId) || input.tierId,
				MinDays: input.minDays,
				MaxDays: input.maxDays ?? null,
				InterestRate: input.interestRate
			}
		});
	}
);

export const deleteInterestTier = command(
	vObj({ tierId: vStr({ min: 1 }) }),
	async ({ tierId }) => {
		requireAdmin();
		return facityFetch(`/api/AMSaving/deleteInterestTier/${encodeURIComponent(tierId)}`, {
			method: 'DELETE'
		});
	}
);

export const updatePenaltyRate = command(
	vObj({ penaltyRate: vNum({ min: 0, max: 100 }) }),
	async ({ penaltyRate }) => {
		requireAdmin();
		return facityFetch('/api/AMSaving/updatePenaltyRate', {
			method: 'PUT',
			body: { PenaltyRate: penaltyRate }
		});
	}
);

// === Credits & Investments ===

export const getCreditsAndInvestments = query(
	vObj({
		keyword: vOpt(vStr()),
		page: vOpt(vNum({ min: 1, integer: true })),
		pageSize: vOpt(vNum({ min: 1, max: 100, integer: true }))
	}),
	async ({ keyword, page, pageSize }) => {
		requireAdmin();
		const zeroPage = Math.max(0, (page ?? 1) - 1);
		const [creditsRes, overdueRes, creditTxRes, invRes, trendingRes, userInvRes] =
			await Promise.allSettled([
				facityFetch<unknown>('/api/Credit/GetCredits', {
					query: { keyword, page: zeroPage, pageSize: pageSize ?? 20 }
				}),
				facityFetch<unknown>('/api/Credit/GetOverdueCreditInformation'),
				facityFetch<unknown>('/api/Credit/GetCreditTransactions', {
					query: { page: 0, pageSize: 20 }
				}),
				facityFetch<unknown>('/api/Investment/GetInvestments', {
					query: { keyword, page: zeroPage, pageSize: pageSize ?? 20 }
				}),
				facityFetch<unknown>('/api/Investment/GetTop5TrendingInvestments'),
				facityFetch<unknown>('/api/Investment/GetUserInvestments', {
					query: { keyword, page: zeroPage, pageSize: 20 }
				})
			]);

		return {
			credits: creditsRes.status === 'fulfilled' ? extractList(creditsRes.value) : [],
			overdueCredits: overdueRes.status === 'fulfilled' ? extractList(overdueRes.value) : [],
			creditTransactions: creditTxRes.status === 'fulfilled' ? extractList(creditTxRes.value) : [],
			investments: invRes.status === 'fulfilled' ? extractList(invRes.value) : [],
			trendingInvestments: trendingRes.status === 'fulfilled' ? extractList(trendingRes.value) : [],
			userInvestments: userInvRes.status === 'fulfilled' ? extractList(userInvRes.value) : []
		};
	}
);

export const saveInvestment = command(
	vObj({
		id: vOpt(vNum({ integer: true })),
		title: vStr({ min: 1, label: 'Title' }),
		amount: vNum({ min: 1, label: 'Minimum amount' }),
		interest: vNum({ min: 0, label: 'Interest %' }),
		durationInMonths: vNum({ min: 1, integer: true }),
		commencementDate: vStr({ min: 1 }),
		closingDate: vStr({ min: 1 }),
		summary: vOpt(vStr()),
		fullDetails: vOpt(vStr())
	}),
	async (input) => {
		requireAdmin();
		const isUpdate = input.id !== undefined && input.id > 0;
		const path = isUpdate ? '/api/Investment/UpdateInvestment' : '/api/Investment/CreateInvestment';
		return facityFetch(path, {
			method: 'POST',
			body: {
				Id: input.id ?? 0,
				Title: input.title,
				Amount: input.amount,
				Interest: input.interest,
				DurationInMonths: input.durationInMonths,
				CommencementDate: input.commencementDate,
				ClosingDate: input.closingDate,
				Summary: input.summary ?? '',
				FullDetails: input.fullDetails ?? ''
			}
		});
	}
);

export const payInvestmentInterest = command(
	vObj({
		investmentId: vNum({ min: 1, integer: true }),
		percentToPay: vNum({ min: 0.01, max: 100 })
	}),
	async ({ investmentId, percentToPay }) => {
		requireAdmin();
		return facityFetch('/api/Investment/PayInterestOnInvestment', {
			method: 'POST',
			body: { InvestmentId: investmentId, PercentToPay: percentToPay }
		});
	}
);

export const deleteInvestment = command(
	vObj({ id: vNum({ min: 1, integer: true }) }),
	async ({ id }) => {
		requireAdmin();
		return facityFetch('/api/Investment/DeleteInvestment', {
			method: 'POST',
			body: { Id: id }
		});
	}
);

// === Airtime, Data & Bills ===

export const getBillsOverview = query(
	vObj({
		page: vOpt(vNum({ min: 1, integer: true })),
		pageSize: vOpt(vNum({ min: 1, max: 100, integer: true }))
	}),
	async ({ page, pageSize }) => {
		requireAdmin();
		const zeroPage = Math.max(0, (page ?? 1) - 1);
		const [txRes, networksRes, elecRes] = await Promise.allSettled([
			facityFetch<unknown>('/api/Communication/GetAirtimeDataTransactions', {
				query: { page: zeroPage, pageSize: pageSize ?? 25 }
			}),
			facityFetch<unknown>('/api/Communication/GetNetworks'),
			facityFetch<unknown>('/api/Communication/GetElectricityProviders')
		]);

		const transactions = txRes.status === 'fulfilled' ? extractList(txRes.value) : [];
		const networkCounts = new Map<string, number>();
		for (const tx of transactions) {
			const net = pickStr(tx, 'Network', 'network', 'NetworkProvider', 'Provider') || 'Other';
			networkCounts.set(net, (networkCounts.get(net) ?? 0) + 1);
		}

		return {
			transactions,
			networks: networksRes.status === 'fulfilled' ? extractList(networksRes.value) : [],
			electricityProviders: elecRes.status === 'fulfilled' ? extractList(elecRes.value) : [],
			networkSlices: Array.from(networkCounts.entries()).map(([label, value]) => ({ label, value }))
		};
	}
);
