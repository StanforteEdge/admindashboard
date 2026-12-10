import { redirect } from '@sveltejs/kit';
import type { Handle } from '@sveltejs/kit/hooks';
import { decryptSession, SESSION_COOKIE_NAME } from '#lib/server/session.js';

const PUBLIC_PATHS = new Set(['/login', '/api/health-live', '/api/auth/logout']);

function isPublicPath(pathname: string): boolean {
	if (PUBLIC_PATHS.has(pathname)) return true;
	if (pathname.startsWith('/_app/')) return true;
	if (pathname.startsWith('/favicon')) return true;
	return false;
}

function applySecurityHeaders(
	response: Response,
	pathname: string,
	isAuthenticated: boolean
): Response {
	response.headers.set('X-Frame-Options', 'DENY');
	response.headers.set('X-Content-Type-Options', 'nosniff');
	response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
	response.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');

	if (isAuthenticated || pathname.startsWith('/_app/remote') || pathname.startsWith('/api/')) {
		response.headers.set('Cache-Control', 'no-store');
	}
	return response;
}

export const handle: Handle = async ({ event, resolve }) => {
	const rawCookie = event.cookies.get(SESSION_COOKIE_NAME);
	const session = await decryptSession(rawCookie);

	event.locals.admin = session ? session.admin : null;
	event.locals.token = session ? session.token : null;

	const { pathname, search } = event.url;

	if (pathname === '/login' && event.locals.admin) {
		const next = event.url.searchParams.get('next');
		const safeNext = next && next.startsWith('/') && !next.startsWith('//') ? next : '/';
		throw redirect(303, safeNext);
	}

	if (!isPublicPath(pathname) && !event.locals.admin) {
		if (pathname.startsWith('/api/')) {
			return applySecurityHeaders(
				new Response(JSON.stringify({ message: 'Authentication required' }), {
					status: 401,
					headers: { 'Content-Type': 'application/json' }
				}),
				pathname,
				false
			);
		}
		const nextTarget = `${pathname}${search}`;
		const redirectTo =
			nextTarget && nextTarget !== '/' ? `/login?next=${encodeURIComponent(nextTarget)}` : '/login';
		throw redirect(303, redirectTo);
	}

	const response = await resolve(event);
	return applySecurityHeaders(response, pathname, Boolean(event.locals.admin));
};
