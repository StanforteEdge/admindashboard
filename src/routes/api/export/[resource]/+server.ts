import { error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getApiBaseUrl } from '#lib/server/facity-api.js';

const EXPORT_ENDPOINTS: Record<string, { path: string; filename: string }> = {
	students: { path: '/api/Account/ExportStudents', filename: 'facity-students.xlsx' },
	parents: { path: '/api/Account/ExportParents', filename: 'facity-parents.xlsx' },
	vendors: { path: '/api/Account/ExportVendors', filename: 'facity-vendors.xlsx' }
};

export const GET: RequestHandler = async ({ params, url, locals }) => {
	if (!locals.admin || !locals.token) {
		throw error(401, 'Authentication required');
	}
	if (!locals.admin.isAdmin) {
		throw error(403, 'Administrator privileges required');
	}

	const target = EXPORT_ENDPOINTS[params.resource];
	if (!target) {
		throw error(404, 'Unsupported export resource');
	}

	const upstreamUrl = new URL(`${getApiBaseUrl()}${target.path}`);
	for (const key of ['keyword', 'from', 'to']) {
		const val = url.searchParams.get(key);
		if (val) upstreamUrl.searchParams.set(key, val);
	}

	const upstream = await fetch(upstreamUrl, {
		headers: {
			Authorization: `Bearer ${locals.token}`
		},
		signal: AbortSignal.timeout(30000)
	});

	if (!upstream.ok) {
		throw error(upstream.status, 'Failed to export records from Facity API');
	}

	const contentType =
		upstream.headers.get('content-type') ??
		'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
	const disposition =
		upstream.headers.get('content-disposition') ?? `attachment; filename="${target.filename}"`;

	return new Response(upstream.body, {
		status: 200,
		headers: {
			'Content-Type': contentType,
			'Content-Disposition': disposition,
			'Cache-Control': 'no-store'
		}
	});
};
