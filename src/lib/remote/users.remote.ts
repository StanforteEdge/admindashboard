import { command, query } from '$app/server';
import { extractList, facityFetch, pickNum, requireAdmin } from '#lib/server/facity-api.js';
import { vBool, vEmail, vEnum, vNum, vObj, vOpt, vStr } from '#lib/validation.js';

const roleEndpoints = {
	admins: '/api/Account/GetAdmins',
	students: '/api/Account/GetStudents',
	parents: '/api/Account/GetParents',
	vendors: '/api/Account/GetVendors',
	verifiedVendors: '/api/Account/GetVerifiedVendors',
	mentors: '/api/Account/GetMentors',
	schools: '/api/Account/GetSchoolsAccounts'
} as const;

export const getAccountsDirectory = query(
	vObj({
		role: vEnum([
			'admins',
			'students',
			'parents',
			'vendors',
			'verifiedVendors',
			'mentors',
			'schools'
		]),
		keyword: vOpt(vStr()),
		from: vOpt(vStr()),
		to: vOpt(vStr()),
		page: vOpt(vNum({ min: 1, integer: true })),
		pageSize: vOpt(vNum({ min: 1, max: 100, integer: true }))
	}),
	async ({ role, keyword, from, to, page, pageSize }) => {
		requireAdmin();
		const endpoint = roleEndpoints[role];

		const [listRes, ratioRes, schoolsRes, sexesRes, sectorsRes] = await Promise.allSettled([
			facityFetch<unknown>(endpoint, {
				query: {
					keyword,
					from: role === 'verifiedVendors' ? undefined : from,
					to: role === 'verifiedVendors' ? undefined : to,
					page: Math.max(0, (page ?? 1) - 1),
					pageSize: pageSize ?? 20
				}
			}),
			facityFetch<Record<string, unknown>>('/api/Account/GetVendorWithStudentAccountCount'),
			facityFetch<unknown>('/api/School/GetLiteSchools'),
			facityFetch<unknown>('/api/Account/GetSexes'),
			facityFetch<unknown>('/api/Account/GetSectors')
		]);

		const ratio = ratioRes.status === 'fulfilled' ? ratioRes.value : {};
		return {
			users: listRes.status === 'fulfilled' ? extractList(listRes.value) : [],
			vendorRatio: {
				withStudent: pickNum(ratio, 'VendorWithStudentAccountCount'),
				withoutStudent: pickNum(ratio, 'VendorWithOutStudentAccountCount')
			},
			schools: schoolsRes.status === 'fulfilled' ? extractList(schoolsRes.value) : [],
			sexes: sexesRes.status === 'fulfilled' ? extractList(sexesRes.value) : [],
			sectors: sectorsRes.status === 'fulfilled' ? extractList(sectorsRes.value) : []
		};
	}
);

export const getUserById = query(vObj({ id: vStr({ min: 1 }) }), async ({ id }) => {
	requireAdmin();
	return facityFetch<Record<string, unknown>>('/api/Account/GetUserById', {
		query: { id }
	});
});

export const createUserAccount = command(
	vObj({
		emailAddress: vEmail(),
		phoneNumber: vStr({ min: 5, label: 'Phone number' }),
		surname: vStr({ min: 1, label: 'Surname' }),
		firstname: vStr({ min: 1, label: 'First name' }),
		middleName: vOpt(vStr()),
		password: vStr({ min: 6, trim: false, label: 'Password' }),
		schoolId: vOpt(vNum({ integer: true })),
		sex: vOpt(vNum({ integer: true })),
		address: vOpt(vStr()),
		isAdmin: vBool(false),
		isVendor: vBool(false),
		isParent: vBool(false),
		isStudent: vBool(false),
		isMentor: vBool(false)
	}),
	async (input) => {
		requireAdmin();
		return facityFetch('/api/Account/CreateUserAccount', {
			method: 'POST',
			body: {
				EmailAddress: input.emailAddress,
				PhoneNumber: input.phoneNumber,
				Surname: input.surname,
				Firstname: input.firstname,
				MiddleName: input.middleName,
				Password: input.password,
				SchoolId: input.schoolId,
				Sex: input.sex,
				Address: input.address,
				IsAdmin: input.isAdmin,
				IsVendor: input.isVendor,
				IsParent: input.isParent,
				IsStudent: input.isStudent,
				IsMentor: input.isMentor
			}
		});
	}
);

export const updateUserAccount = command(
	vObj({
		id: vStr({ min: 1 }),
		phoneNumber: vOpt(vStr()),
		surname: vOpt(vStr()),
		firstname: vOpt(vStr()),
		middleName: vOpt(vStr()),
		address: vOpt(vStr()),
		schoolId: vOpt(vNum({ integer: true })),
		isAdmin: vBool(false),
		isVendor: vBool(false),
		isParent: vBool(false),
		isStudent: vBool(false),
		isMentor: vBool(false)
	}),
	async (input) => {
		requireAdmin();
		return facityFetch('/api/Account/UpdateUserAccount', {
			method: 'POST',
			body: {
				Id: input.id,
				PhoneNumber: input.phoneNumber,
				Surname: input.surname,
				Firstname: input.firstname,
				MiddleName: input.middleName,
				Address: input.address,
				SchoolId: input.schoolId,
				IsAdmin: input.isAdmin,
				IsVendor: input.isVendor,
				IsParent: input.isParent,
				IsStudent: input.isStudent,
				IsMentor: input.isMentor
			}
		});
	}
);

export const accountLifecycleAction = command(
	vObj({
		id: vStr({ min: 1 }),
		action: vEnum([
			'suspend',
			'activate',
			'suspendVendor',
			'activateVendor',
			'addAdmin',
			'removeAdmin',
			'resetPassword',
			'delete'
		])
	}),
	async ({ id, action }) => {
		requireAdmin();
		const map: Record<typeof action, string> = {
			suspend: '/api/Account/SuspendUserAccount',
			activate: '/api/Account/ActivateUserAccount',
			suspendVendor: '/api/Account/SuspendUserVendorAccess',
			activateVendor: '/api/Account/ActivateUserVendorAccess',
			addAdmin: '/api/Account/AddUserToAdminRole',
			removeAdmin: '/api/Account/RemoveUserFromAdminRole',
			resetPassword: '/api/Account/AdminResetPassword',
			delete: '/api/Account/DeleteUserAccount'
		};
		return facityFetch(map[action], {
			method: 'POST',
			body: { Id: id }
		});
	}
);

// === Smart Card Requests ===

export const getSmartCardRequests = query(
	vObj({
		keyword: vOpt(vStr()),
		page: vOpt(vNum({ min: 1, integer: true })),
		pageSize: vOpt(vNum({ min: 1, max: 100, integer: true }))
	}),
	async ({ keyword, page, pageSize }) => {
		requireAdmin();
		const [cardsRes, countRes] = await Promise.allSettled([
			facityFetch<unknown>('/api/Account/GetUserSmartCards', {
				query: { keyword, page: Math.max(0, (page ?? 1) - 1), pageSize: pageSize ?? 25 }
			}),
			facityFetch<Record<string, unknown>>('/api/Account/GetPendingUserSmartCardsCount')
		]);
		return {
			cards: cardsRes.status === 'fulfilled' ? extractList(cardsRes.value) : [],
			pendingCount: countRes.status === 'fulfilled' ? pickNum(countRes.value, 'Count', 'count') : 0
		};
	}
);

export const processSmartCardAction = command(
	vObj({
		id: vNum({ integer: true }),
		action: vEnum(['inProcess', 'pickup'])
	}),
	async ({ id, action }) => {
		requireAdmin();
		const path =
			action === 'inProcess'
				? '/api/Account/MarkSmartCardInProcess'
				: '/api/Account/CallForSmartCardPickUp';
		return facityFetch(path, {
			method: 'POST',
			body: { Id: id }
		});
	}
);
