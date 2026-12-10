import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = ({ locals }) => {
	if (!locals.admin) {
		return { admin: null };
	}
	return {
		admin: {
			id: locals.admin.id,
			email: locals.admin.email,
			firstName: locals.admin.firstName,
			surname: locals.admin.surname,
			phoneNumber: locals.admin.phoneNumber,
			roles: locals.admin.roles
		}
	};
};
