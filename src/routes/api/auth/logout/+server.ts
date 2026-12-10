import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { clearSessionCookie } from '#lib/server/session.js';

export const POST: RequestHandler = async ({ cookies, url }) => {
	clearSessionCookie(cookies, url);
	return json({ ok: true });
};
