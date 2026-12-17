import { fail, redirect } from '@sveltejs/kit';
import type { Actions } from './$types';
import { facityPublicFetch, pickBool, pickStr } from '#lib/server/facity-api.js';
import { setSessionCookie } from '#lib/server/session.js';

export const actions: Actions = {
	default: async ({ request, cookies, url }) => {
		const formData = await request.formData();
		const emailAddress = String(formData.get('emailAddress') ?? '').trim();
		const password = String(formData.get('password') ?? '');
		const next = String(formData.get('next') ?? '').trim();

		if (!emailAddress || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailAddress)) {
			return fail(400, {
				emailAddress,
				error: 'Enter a valid administrator email address.'
			});
		}
		if (!password) {
			return fail(400, {
				emailAddress,
				error: 'Password is required.'
			});
		}

		let authRes: Record<string, unknown>;
		try {
			authRes = await facityPublicFetch<Record<string, unknown>>('/api/Account/Authenticate', {
				method: 'POST',
				body: {
					EmailAddress: emailAddress,
					Password: password
				}
			});
		} catch (err) {
			const message = err instanceof Error ? err.message : 'Invalid email or password.';
			return fail(401, { emailAddress, error: message });
		}

		const token = pickStr(authRes, 'Token', 'token');
		const hasAdminRole = pickBool(authRes, 'HasAdminRole', 'hasAdminRole');
		if (!token) {
			return fail(401, {
				emailAddress,
				error: 'Authentication failed: no access token returned by Facity API.'
			});
		}
		if (!hasAdminRole) {
			return fail(403, {
				emailAddress,
				error: 'Access denied: Administrator privileges are required to use this console.'
			});
		}

		let profile: Record<string, unknown> = {};
		try {
			profile = await facityPublicFetch<Record<string, unknown>>('/api/Account/GetMyDetails', {
				tokenOverride: token,
				timeoutMs: 12000
			});
		} catch {
			// Fall back to token response fields if profile fetch fails transiently
		}

		const isAdmin = pickBool(profile, 'IsAdmin', 'isAdmin') || hasAdminRole;
		if (!isAdmin) {
			return fail(403, {
				emailAddress,
				error: 'Access denied: Account is not verified as an administrator.'
			});
		}

		const rawRoles = (profile.Roles ?? profile.roles) as unknown;
		const roles = Array.isArray(rawRoles) ? rawRoles.map(String) : ['Admin'];

		const rawExp = pickStr(authRes, 'ExpiringDate', 'expiringDate');
		const parsedExp = rawExp ? Date.parse(rawExp) : NaN;
		const expiresAt = Number.isFinite(parsedExp)
			? new Date(parsedExp).toISOString()
			: new Date(Date.now() + 12 * 60 * 60 * 1000).toISOString();

		try {
			await setSessionCookie(cookies, url, {
				v: 1,
				token,
				admin: {
					id: pickStr(profile, 'Id', 'id') || emailAddress,
					email: pickStr(profile, 'EmailAddress', 'Email', 'email') || emailAddress,
					firstName: pickStr(profile, 'Firstname', 'firstname') || 'Admin',
					surname: pickStr(profile, 'Surname', 'surname') || '',
					phoneNumber: pickStr(profile, 'PhoneNumber', 'phoneNumber') || undefined,
					roles,
					isAdmin: true,
					expiresAt
				}
			});
		} catch (err) {
			console.error('[login] failed to create session cookie:', err);
			const message =
				err instanceof Error && err.message.includes('SESSION_SECRET')
					? 'Server configuration incomplete: SESSION_SECRET is not set on this deployment. Add it in Vercel Environment Variables and redeploy.'
					: 'Unable to start admin session. Please try again.';
			return fail(500, { emailAddress, error: message });
		}

		const safeNext = next && next.startsWith('/') && !next.startsWith('//') ? next : '/';
		throw redirect(303, safeNext);
	}
};
