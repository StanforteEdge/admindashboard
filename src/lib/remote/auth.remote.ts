import { invalid, redirect } from '@sveltejs/kit';
import { command, form, getRequestEvent, query } from '$app/server';
import {
	facityFetch,
	facityPublicFetch,
	pickBool,
	pickStr,
	requireAdmin
} from '#lib/server/facity-api.js';
import { clearSessionCookie, setSessionCookie } from '#lib/server/session.js';
import { vEmail, vObj, vOpt, vStr } from '#lib/validation.js';

export interface LiveHealthStatus {
	status: string;
	colour: string;
	checkedAt: string;
	checkFailed: boolean;
}

export const getPublicHealthLive = query(async (): Promise<LiveHealthStatus> => {
	try {
		const res = await facityPublicFetch<Record<string, unknown>>('/api/facity/health/live', {
			timeoutMs: 20000
		});
		return {
			status: pickStr(res, 'status') || 'Unknown',
			colour: pickStr(res, 'colour') || '#64748b',
			checkedAt: pickStr(res, 'checkedAt'),
			checkFailed: pickBool(res, 'checkFailed')
		};
	} catch {
		return {
			status: 'Unreachable',
			colour: '#dc2626',
			checkedAt: new Date().toISOString(),
			checkFailed: true
		};
	}
});

const loginSchema = vObj({
	emailAddress: vEmail('Email address'),
	_password: vStr({ min: 1, trim: false, label: 'Password' }),
	next: vOpt(vStr())
});

export const loginAdmin = form(loginSchema, async ({ emailAddress, _password, next }) => {
	const event = getRequestEvent();

	let authRes: Record<string, unknown>;
	try {
		authRes = await facityPublicFetch<Record<string, unknown>>('/api/Account/Authenticate', {
			method: 'POST',
			body: {
				EmailAddress: emailAddress,
				Password: _password
			}
		});
	} catch (err) {
		const message = err instanceof Error ? err.message : 'Invalid email or password.';
		invalid(message);
	}

	const token = pickStr(authRes, 'Token', 'token');
	const hasAdminRole = pickBool(authRes, 'HasAdminRole', 'hasAdminRole');
	if (!token) {
		invalid('Authentication failed: no access token returned by Facity API.');
	}
	if (!hasAdminRole) {
		invalid('Access denied: Administrator privileges are required to use this console.');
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
		invalid('Access denied: Account is not verified as an administrator.');
	}

	const rawRoles = (profile.Roles ?? profile.roles) as unknown;
	const roles = Array.isArray(rawRoles) ? rawRoles.map(String) : ['Admin'];

	const rawExp = pickStr(authRes, 'ExpiringDate', 'expiringDate');
	const parsedExp = rawExp ? Date.parse(rawExp) : NaN;
	const expiresAt = Number.isFinite(parsedExp)
		? new Date(parsedExp).toISOString()
		: new Date(Date.now() + 12 * 60 * 60 * 1000).toISOString();

	await setSessionCookie(event.cookies, event.url, {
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

	const safeNext = next && next.startsWith('/') && !next.startsWith('//') ? next : '/';
	throw redirect(303, safeNext);
});

export const logoutAdmin = command(async () => {
	const event = getRequestEvent();
	clearSessionCookie(event.cookies, event.url);
	return { ok: true };
});

export const getMyAdminDetails = query(async () => {
	const { admin } = requireAdmin();
	const details = await facityFetch<Record<string, unknown>>('/api/Account/GetMyDetails');
	return {
		session: admin,
		details
	};
});

export const changeMyPassword = command(
	vObj({
		password: vStr({ min: 6, trim: false, label: 'New password' })
	}),
	async ({ password }) => {
		requireAdmin();
		await facityFetch('/api/Account/ChangePassword', {
			method: 'POST',
			body: { Password: password }
		});
		return { ok: true };
	}
);
