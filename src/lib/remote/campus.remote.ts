import { command, query } from '$app/server';
import {
	extractList,
	facityFetch,
	pickNum,
	pickStr,
	requireAdmin
} from '#lib/server/facity-api.js';
import { vBool, vEnum, vNum, vObj, vOpt, vStr } from '#lib/validation.js';

// === Schools & Shuttle ===

export const getSchoolsAndShuttle = query(
	vObj({
		keyword: vOpt(vStr()),
		page: vOpt(vNum({ min: 1, integer: true })),
		pageSize: vOpt(vNum({ min: 1, max: 100, integer: true }))
	}),
	async ({ keyword, page, pageSize }) => {
		requireAdmin();
		const [schoolsRes, secRes, topRes, destRes, shuttleAcctsRes] = await Promise.allSettled([
			facityFetch<unknown>('/api/School/GetSchools', {
				query: { keyword, page: Math.max(0, (page ?? 1) - 1), pageSize: pageSize ?? 25 }
			}),
			facityFetch<unknown>('/api/School/GetSecondarySchools'),
			facityFetch<unknown>('/api/School/GetTopSchoolStudentCount', {
				query: { pageSize: 8 }
			}),
			facityFetch<unknown>('/api/Shuttle/Destinations'),
			facityFetch<unknown>('/api/Shuttle/GetSchoolAccounts')
		]);

		const topRaw = topRes.status === 'fulfilled' ? extractList(topRes.value) : [];
		return {
			schools: schoolsRes.status === 'fulfilled' ? extractList(schoolsRes.value) : [],
			secondarySchools: secRes.status === 'fulfilled' ? extractList(secRes.value) : [],
			topSchools: topRaw.map((s) => ({
				label: pickStr(s, 'Name', 'name') || 'School',
				value: pickNum(s, 'Count', 'count')
			})),
			destinations: destRes.status === 'fulfilled' ? extractList(destRes.value) : [],
			shuttleAccounts:
				shuttleAcctsRes.status === 'fulfilled' ? extractList(shuttleAcctsRes.value) : []
		};
	}
);

export const saveSchool = command(
	vObj({
		id: vOpt(vNum({ integer: true })),
		name: vStr({ min: 1, label: 'School name' }),
		address: vOpt(vStr()),
		overview: vOpt(vStr()),
		schoolType: vOpt(vNum({ integer: true })),
		countryId: vOpt(vNum({ integer: true })),
		stateId: vOpt(vNum({ integer: true })),
		cityId: vOpt(vNum({ integer: true }))
	}),
	async (input) => {
		requireAdmin();
		const isUpdate = input.id !== undefined && input.id > 0;
		return facityFetch(isUpdate ? '/api/School/UpdateSchool' : '/api/School/CreateSchool', {
			method: 'POST',
			body: {
				Id: input.id ?? 0,
				Name: input.name,
				Address: input.address ?? '',
				Overview: input.overview ?? '',
				SchoolType: input.schoolType ?? 0,
				CountryId: input.countryId ?? 1,
				StateId: input.stateId ?? 1,
				CityId: input.cityId ?? 1
			}
		});
	}
);

export const deleteSchool = command(
	vObj({ id: vNum({ min: 1, integer: true }) }),
	async ({ id }) => {
		requireAdmin();
		return facityFetch('/api/School/DeleteSchool', { method: 'POST', body: { Id: id } });
	}
);

export const createShuttleDestination = command(
	vObj({
		address: vStr({ min: 1, label: 'Destination address' }),
		price: vNum({ min: 0 }),
		schoolAccountId: vStr({ min: 1 })
	}),
	async ({ address, price, schoolAccountId }) => {
		requireAdmin();
		return facityFetch('/api/Shuttle/CreateDestination', {
			method: 'POST',
			body: { Address: address, Price: price, SchoolAccountId: schoolAccountId }
		});
	}
);

export const shuttleAccountToggle = command(
	vObj({
		id: vStr({ min: 1 }),
		action: vEnum(['approveDisapprove', 'toggleWallet', 'approveBank'])
	}),
	async ({ id, action }) => {
		requireAdmin();
		const map = {
			approveDisapprove: '/api/Shuttle/ApproveDisApproveSchoolAccount',
			toggleWallet: '/api/Shuttle/ActivateOrDeactivateFacityWallet',
			approveBank: '/api/Shuttle/ApproveBankChoice'
		} as const;
		return facityFetch(map[action], { query: { id } });
	}
);

// === Events & Calendars ===

export const getEventsAndCalendars = query(
	vObj({
		date: vOpt(vStr())
	}),
	async ({ date }) => {
		requireAdmin();
		const targetDate = date || new Date().toISOString().slice(0, 10);
		const [eventsRes, ticketsRes, calEventsRes, calTypesRes] = await Promise.allSettled([
			facityFetch<unknown>('/api/Event/get-all-events-Including-Deleted'),
			facityFetch<unknown>('/api/Event/get-all-tickets'),
			facityFetch<unknown>('/api/Calenders/GetAdminCalenderEvents', {
				query: { date: targetDate }
			}),
			facityFetch<unknown>('/api/Calenders/GetCalenderTypes', {
				query: { page: 0, pageSize: 50 }
			})
		]);

		return {
			events: eventsRes.status === 'fulfilled' ? extractList(eventsRes.value) : [],
			tickets: ticketsRes.status === 'fulfilled' ? extractList(ticketsRes.value) : [],
			calendarEvents: calEventsRes.status === 'fulfilled' ? extractList(calEventsRes.value) : [],
			calendarTypes: calTypesRes.status === 'fulfilled' ? extractList(calTypesRes.value) : []
		};
	}
);

export const getEventAnalytics = query(vObj({ eventId: vStr({ min: 1 }) }), async ({ eventId }) => {
	requireAdmin();
	const [salesAmt, soldCount, catSales] = await Promise.allSettled([
		facityFetch<unknown>(`/api/Event/sales-amount/${encodeURIComponent(eventId)}`),
		facityFetch<unknown>(`/api/Event/tickets-sold/${encodeURIComponent(eventId)}`),
		facityFetch<unknown>(`/api/Event/${encodeURIComponent(eventId)}/category-sales`)
	]);

	return {
		salesAmount: salesAmt.status === 'fulfilled' ? salesAmt.value : 0,
		ticketsSold: soldCount.status === 'fulfilled' ? soldCount.value : 0,
		categorySales: catSales.status === 'fulfilled' ? extractList(catSales.value) : []
	};
});

export const validateEventTicket = command(
	vObj({ referenceNumber: vStr({ min: 1, label: 'Reference number' }) }),
	async ({ referenceNumber }) => {
		requireAdmin();
		return facityFetch<Record<string, unknown>>('/api/Event/validate', {
			query: { referenceNumber }
		});
	}
);

export const endEventSale = command(vObj({ eventId: vStr({ min: 1 }) }), async ({ eventId }) => {
	requireAdmin();
	return facityFetch(`/api/Event/end-sale/${encodeURIComponent(eventId)}`, { method: 'POST' });
});

export const deleteEvent = command(vObj({ eventId: vStr({ min: 1 }) }), async ({ eventId }) => {
	requireAdmin();
	return facityFetch(`/api/Event/${encodeURIComponent(eventId)}`, { method: 'DELETE' });
});

export const createCalendarType = command(
	vObj({
		name: vStr({ min: 1 }),
		isActive: vBool(true),
		allowMutipleBookings: vBool(false),
		bookingsLimit: vNum({ min: 1, integer: true }),
		forAdminOnly: vBool(false)
	}),
	async (input) => {
		requireAdmin();
		return facityFetch('/api/Calenders/CreateCalenderType', {
			method: 'POST',
			body: {
				Name: input.name,
				IsActive: input.isActive,
				AllowMutipleBookings: input.allowMutipleBookings,
				BookingsLimit: input.bookingsLimit,
				ForAdminOnly: input.forAdminOnly
			}
		});
	}
);

export const deleteCalendarType = command(vObj({ id: vStr({ min: 1 }) }), async ({ id }) => {
	requireAdmin();
	return facityFetch('/api/Calenders/DeleteCalenderType', { method: 'POST', body: { Id: id } });
});

export const deleteCalendarEvent = command(vObj({ id: vStr({ min: 1 }) }), async ({ id }) => {
	requireAdmin();
	return facityFetch('/api/Calenders/DeleteCalenderEvent', { method: 'POST', body: { Id: id } });
});

// === Learning & Assessments (Career, Mentoring, MockTest, Survey) ===

export const getLearningOverview = query(
	vObj({
		kind: vEnum(['assessment', 'mentoring', 'mockTest', 'survey']),
		keyword: vOpt(vStr()),
		page: vOpt(vNum({ min: 1, integer: true })),
		pageSize: vOpt(vNum({ min: 1, max: 100, integer: true }))
	}),
	async ({ kind, keyword, page, pageSize }) => {
		requireAdmin();
		const q = { keyword, page: Math.max(0, (page ?? 1) - 1), pageSize: pageSize ?? 25 };
		const listMap = {
			assessment: '/api/Assessment/GetAdminCareerAssessments',
			mentoring: '/api/Mentoring/GetAdminMentoringAssessments',
			mockTest: '/api/MockTest/GetAdminMockTests',
			survey: '/api/Survey/GetAdminSurveys'
		} as const;
		const ansMap = {
			assessment: '/api/Assessment/GetAnsweredCareerAssessments',
			mentoring: '/api/Mentoring/GetAnsweredMentoringAssessments',
			mockTest: '/api/MockTest/GetAnsweredMockTests',
			survey: '/api/Survey/GetAnsweredSurveys'
		} as const;

		const [itemsRes, answeredRes, mentorReqRes, sectorsRes] = await Promise.allSettled([
			facityFetch<unknown>(listMap[kind], { query: q }),
			facityFetch<unknown>(ansMap[kind], { query: q }),
			kind === 'mentoring'
				? facityFetch<unknown>('/api/Mentoring/GetMentoringRequests', { query: q })
				: Promise.resolve([]),
			facityFetch<unknown>('/api/Account/GetSectors')
		]);

		return {
			items: itemsRes.status === 'fulfilled' ? extractList(itemsRes.value) : [],
			answered: answeredRes.status === 'fulfilled' ? extractList(answeredRes.value) : [],
			mentoringRequests: mentorReqRes.status === 'fulfilled' ? extractList(mentorReqRes.value) : [],
			sectors: sectorsRes.status === 'fulfilled' ? extractList(sectorsRes.value) : []
		};
	}
);

export const learningLifecycleAction = command(
	vObj({
		kind: vEnum(['assessment', 'mentoring', 'mockTest', 'survey']),
		id: vStr({ min: 1 }),
		action: vEnum(['activate', 'suspend', 'delete'])
	}),
	async ({ kind, id, action }) => {
		requireAdmin();
		const routes: Record<typeof kind, Record<typeof action, string>> = {
			assessment: {
				activate: '/api/Assessment/ActivateCareerAssessment',
				suspend: '/api/Assessment/SuspendCareerAssessment',
				delete: '/api/Assessment/DeleteCareerAssessment'
			},
			mentoring: {
				activate: '/api/Mentoring/ActivateMentoringAssessment',
				suspend: '/api/Mentoring/SuspendMentoringAssessment',
				delete: '/api/Mentoring/DeleteMentoringAssessment'
			},
			mockTest: {
				activate: '/api/MockTest/ActivateMockTest',
				suspend: '/api/MockTest/SuspendMockTest',
				delete: '/api/MockTest/DeleteMockTest'
			},
			survey: {
				activate: '/api/Survey/ActivateSurvey',
				suspend: '/api/Survey/SuspendSurvey',
				delete: '/api/Survey/DeleteSurvey'
			}
		};
		return facityFetch(routes[kind][action], { method: 'POST', body: { Id: id } });
	}
);

export const createAssessmentItem = command(
	vObj({
		kind: vEnum(['assessment', 'mentoring', 'mockTest', 'survey']),
		name: vStr({ min: 1, label: 'Title' }),
		description: vStr({ min: 1, label: 'Description' }),
		sector: vNum({ min: 0, integer: true })
	}),
	async ({ kind, name, description, sector }) => {
		requireAdmin();
		const routes = {
			assessment: '/api/Assessment/CreateCareerAssessment',
			mentoring: '/api/Mentoring/CreateMentoringAssessment',
			mockTest: '/api/MockTest/CreateMockTest',
			survey: '/api/Survey/CreateSurvey'
		} as const;
		return facityFetch(routes[kind], {
			method: 'POST',
			body: {
				Name: name,
				Description: description,
				Sector: sector,
				Questions: []
			}
		});
	}
);

export const respondToStudentAssessment = command(
	vObj({
		kind: vEnum(['assessment', 'mentoring']),
		studentAssessmentId: vStr({ min: 1 }),
		feedback: vStr({ min: 2 })
	}),
	async ({ kind, studentAssessmentId, feedback }) => {
		requireAdmin();
		const path =
			kind === 'assessment'
				? '/api/Assessment/RespondToStudentCareerAssessment'
				: '/api/Mentoring/RespondToStudentMentoringAssessment';
		return facityFetch(path, {
			method: 'POST',
			body: { StudentAssessmentId: studentAssessmentId, Feedback: feedback }
		});
	}
);

// === Blogs & Community ===

export const getContentOverview = query(
	vObj({
		keyword: vOpt(vStr()),
		page: vOpt(vNum({ min: 1, integer: true })),
		pageSize: vOpt(vNum({ min: 1, max: 100, integer: true }))
	}),
	async ({ keyword, page, pageSize }) => {
		requireAdmin();
		const zeroPage = Math.max(0, (page ?? 1) - 1);
		const [blogsRes, pageTypesRes, groupsRes, discussionsRes] = await Promise.allSettled([
			facityFetch<unknown>('/api/Blogs/GetBlogs', {
				query: { keyword, page: zeroPage, pageSize: pageSize ?? 25 }
			}),
			facityFetch<unknown>('/api/Blogs/GetPageTypes'),
			facityFetch<unknown>('/api/Community/GetGroups', {
				query: { keyword, page: zeroPage, pageSize: 25 }
			}),
			facityFetch<unknown>('/api/Community/GetPublicDiscussions', {
				query: { keyword, page: zeroPage, pageSize: 25 }
			})
		]);

		return {
			blogs: blogsRes.status === 'fulfilled' ? extractList(blogsRes.value) : [],
			pageTypes: pageTypesRes.status === 'fulfilled' ? extractList(pageTypesRes.value) : [],
			groups: groupsRes.status === 'fulfilled' ? extractList(groupsRes.value) : [],
			discussions: discussionsRes.status === 'fulfilled' ? extractList(discussionsRes.value) : []
		};
	}
);

export const createBlogPost = command(
	vObj({
		name: vStr({ min: 1, label: 'Title' }),
		summary: vOpt(vStr()),
		content: vStr({ min: 1, label: 'Content' }),
		tags: vOpt(vStr()),
		pageType: vNum({ min: 0, integer: true })
	}),
	async ({ name, summary, content, tags, pageType }) => {
		requireAdmin();
		return facityFetch('/api/Blogs/CreateBlog', {
			method: 'POST',
			body: {
				Name: name,
				Summary: summary ?? '',
				ContentsJson: JSON.stringify({ html: content }),
				Tags: tags ?? '',
				PageType: pageType,
				ArticleDate: new Date().toISOString()
			}
		});
	}
);

export const blogLifecycleAction = command(
	vObj({
		id: vNum({ min: 1, integer: true }),
		action: vEnum(['publish', 'unpublish', 'delete'])
	}),
	async ({ id, action }) => {
		requireAdmin();
		const map = {
			publish: '/api/Blogs/PublishBlog',
			unpublish: '/api/Blogs/UnpublishBlog',
			delete: '/api/Blogs/DeleteBlog'
		} as const;
		return facityFetch(map[action], { method: 'POST', body: { Id: id } });
	}
);

export const createCommunityGroup = command(
	vObj({
		name: vStr({ min: 1 }),
		description: vStr({ min: 1 }),
		isPrivate: vBool(false)
	}),
	async ({ name, description, isPrivate }) => {
		requireAdmin();
		return facityFetch('/api/Community/CreateAGroup', {
			method: 'POST',
			body: { Name: name, Description: description, IsPrivate: isPrivate }
		});
	}
);

export const deleteCommunityGroup = command(vObj({ id: vStr({ min: 1 }) }), async ({ id }) => {
	requireAdmin();
	return facityFetch('/api/Community/DeleteAGroup', { method: 'POST', body: { Id: id } });
});
