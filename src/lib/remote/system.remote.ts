import { command, query } from '$app/server';
import { extractList, facityFetch, pickStr, requireAdmin } from '#lib/server/facity-api.js';
import { vBool, vEnum, vNum, vObj, vOpt, vStr } from '#lib/validation.js';

// === Messages & Templates ===

export const getMessagesOverview = query(
	vObj({
		keyword: vOpt(vStr()),
		page: vOpt(vNum({ min: 1, integer: true })),
		pageSize: vOpt(vNum({ min: 1, max: 100, integer: true }))
	}),
	async ({ keyword, page, pageSize }) => {
		requireAdmin();
		const zeroPage = Math.max(0, (page ?? 1) - 1);
		const [emailsRes, smsRes, templateTypesRes] = await Promise.allSettled([
			facityFetch<unknown>('/api/Message/GetEmails', {
				query: { keyword, page: zeroPage, pageSize: pageSize ?? 25 }
			}),
			facityFetch<unknown>('/api/Message/GetSMSs', {
				query: { keyword, page: zeroPage, pageSize: pageSize ?? 25 }
			}),
			facityFetch<unknown>('/api/MessageTemplate/GetEmailTemplateTypes')
		]);

		const emails = emailsRes.status === 'fulfilled' ? extractList(emailsRes.value) : [];
		const sms = smsRes.status === 'fulfilled' ? extractList(smsRes.value) : [];

		const countStatus = (rows: Record<string, unknown>[]) => {
			let sent = 0;
			let failed = 0;
			let pending = 0;
			for (const r of rows) {
				const st = pickStr(r, 'StatusName', 'Status', 'IsSent').toLowerCase();
				if (st.includes('fail') || st === 'false') failed++;
				else if (st.includes('pend') || st.includes('queue')) pending++;
				else sent++;
			}
			return { sent, failed, pending };
		};

		return {
			emails,
			sms,
			templateTypes:
				templateTypesRes.status === 'fulfilled' ? extractList(templateTypesRes.value) : [],
			emailStats: countStatus(emails),
			smsStats: countStatus(sms)
		};
	}
);

export const getMessageFailureReason = command(
	vObj({
		kind: vEnum(['email', 'sms']),
		id: vStr({ min: 1 })
	}),
	async ({ kind, id }) => {
		requireAdmin();
		const path =
			kind === 'email'
				? '/api/Message/GetFailureReasonForEmail'
				: '/api/Message/GetFailureReasonForSMS';
		return facityFetch<unknown>(path, { query: { id } });
	}
);

export const resendMessage = command(
	vObj({
		kind: vEnum(['email', 'sms']),
		id: vStr({ min: 1 })
	}),
	async ({ kind, id }) => {
		requireAdmin();
		const path = kind === 'email' ? '/api/Message/ResendEmail' : '/api/Message/ResendSMS';
		return facityFetch(path, { method: 'POST', body: { Id: id } });
	}
);

export const getEmailTemplate = query(
	vObj({ emailType: vNum({ integer: true }) }),
	async ({ emailType }) => {
		requireAdmin();
		return facityFetch<Record<string, unknown>>('/api/MessageTemplate/GetEmailTemplate', {
			query: { emailType }
		});
	}
);

export const saveEmailTemplate = command(
	vObj({
		id: vOpt(vStr()),
		emailType: vOpt(vNum({ integer: true })),
		subject: vStr({ min: 1 }),
		template: vStr({ min: 1 }),
		smsMessage: vOpt(vStr())
	}),
	async (input) => {
		requireAdmin();
		if (input.id) {
			return facityFetch('/api/MessageTemplate/UpdateEmailTemplate', {
				method: 'POST',
				body: {
					Id: input.id,
					Subject: input.subject,
					Template: input.template,
					SMSMessage: input.smsMessage ?? ''
				}
			});
		}
		return facityFetch('/api/MessageTemplate/CreateEmailTemplate', {
			method: 'POST',
			body: {
				EmailType: input.emailType ?? 0,
				Subject: input.subject,
				Template: input.template,
				SMSMessage: input.smsMessage ?? ''
			}
		});
	}
);

// === Locations (Countries, States, Cities) ===

export const getLocationsOverview = query(
	vObj({
		countryId: vOpt(vNum({ integer: true })),
		stateId: vOpt(vNum({ integer: true })),
		countriesPage: vOpt(vNum({ min: 1, integer: true })),
		statesPage: vOpt(vNum({ min: 1, integer: true })),
		citiesPage: vOpt(vNum({ min: 1, integer: true })),
		pageSize: vOpt(vNum({ min: 1, max: 100, integer: true }))
	}),
	async ({ countryId, stateId, countriesPage, statesPage, citiesPage, pageSize }) => {
		requireAdmin();
		const size = pageSize ?? 25;
		const cPage = Math.max(0, (countriesPage ?? 1) - 1);
		const sPage = Math.max(0, (statesPage ?? 1) - 1);
		const ciPage = Math.max(0, (citiesPage ?? 1) - 1);

		const [countriesRes, statesRes, citiesRes, allCountriesRes, allStatesRes] =
			await Promise.allSettled([
				facityFetch<unknown>('/api/Country/GetCountries', {
					query: { page: cPage, pageSize: size }
				}),
				facityFetch<unknown>('/api/State/GetStates', {
					query: { countryId, page: sPage, pageSize: size }
				}),
				facityFetch<unknown>('/api/City/GetCities', {
					query: { countryId, stateId, page: ciPage, pageSize: size }
				}),
				facityFetch<unknown>('/api/Country/GetCountries', {
					query: { page: 0, pageSize: 250 }
				}),
				facityFetch<unknown>('/api/State/GetStates', {
					query: { page: 0, pageSize: 250 }
				})
			]);

		const countries = countriesRes.status === 'fulfilled' ? extractList(countriesRes.value) : [];
		const states = statesRes.status === 'fulfilled' ? extractList(statesRes.value) : [];
		const cities = citiesRes.status === 'fulfilled' ? extractList(citiesRes.value) : [];

		return {
			countries,
			states,
			cities,
			allCountries:
				allCountriesRes.status === 'fulfilled' ? extractList(allCountriesRes.value) : countries,
			allStates: allStatesRes.status === 'fulfilled' ? extractList(allStatesRes.value) : states
		};
	}
);

export const createLocationEntity = command(
	vObj({
		kind: vEnum(['country', 'state', 'city']),
		name: vStr({ min: 1 }),
		parentId: vOpt(vNum({ integer: true })),
		twoLetterIsoCode: vOpt(vStr()),
		threeLetterIsoCode: vOpt(vStr()),
		enable: vBool(true)
	}),
	async (input) => {
		requireAdmin();
		if (input.kind === 'country') {
			return facityFetch('/api/Country/CreateCountry', {
				method: 'POST',
				body: {
					Name: input.name,
					TwoLetterIsoCode: input.twoLetterIsoCode ?? 'NG',
					ThreeLetterIsoCode: input.threeLetterIsoCode ?? 'NGA',
					Enable: input.enable
				}
			});
		}
		if (input.kind === 'state') {
			return facityFetch('/api/State/CreateState', {
				method: 'POST',
				body: {
					CountryId: input.parentId ?? 1,
					Name: input.name,
					Enable: input.enable
				}
			});
		}
		return facityFetch('/api/City/CreateCity', {
			method: 'POST',
			body: {
				StateId: input.parentId ?? 1,
				Name: input.name,
				Enable: input.enable
			}
		});
	}
);

export const locationEntityAction = command(
	vObj({
		kind: vEnum(['country', 'state', 'city']),
		id: vNum({ min: 1, integer: true }),
		action: vEnum(['enable', 'disable', 'delete'])
	}),
	async ({ kind, id, action }) => {
		requireAdmin();
		const map: Record<typeof kind, Record<typeof action, string>> = {
			country: {
				enable: '/api/Country/EnableCountry',
				disable: '/api/Country/DisableCountry',
				delete: '/api/Country/DeleteCountry'
			},
			state: {
				enable: '/api/State/EnableState',
				disable: '/api/State/DisableState',
				delete: '/api/State/DeleteState'
			},
			city: {
				enable: '/api/City/EnableCity',
				disable: '/api/City/DisableCity',
				delete: '/api/City/DeleteCity'
			}
		};
		return facityFetch(map[kind][action], { method: 'POST', body: id });
	}
);

// === Media & Files ===

export const getFilesList = query(vObj({ directory: vOpt(vStr()) }), async ({ directory }) => {
	requireAdmin();
	const res = await facityFetch<unknown>('/api/FileUpload/GetFiles', {
		query: directory ? { directory } : undefined
	});
	return extractList(res);
});

export const deleteMediaEntry = command(
	vObj({
		kind: vEnum(['file', 'folder']),
		folder: vOpt(vStr()),
		fileName: vStr({ min: 1 })
	}),
	async ({ kind, folder, fileName }) => {
		requireAdmin();
		const path = kind === 'file' ? '/api/FileUpload/DeleteFile' : '/api/FileUpload/DeleteFolder';
		return facityFetch(path, {
			method: 'POST',
			body: { Folder: folder ?? '', FileName: fileName }
		});
	}
);
