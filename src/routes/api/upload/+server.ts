import { error, json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getApiBaseUrl } from '#lib/server/facity-api.js';

export const POST: RequestHandler = async ({ request, locals }) => {
	if (!locals.admin || !locals.token) {
		throw error(401, 'Authentication required');
	}
	if (!locals.admin.isAdmin) {
		throw error(403, 'Administrator privileges required');
	}

	const incoming = await request.formData();
	const kind = String(incoming.get('kind') ?? 'picture');
	const file = incoming.get('File');
	if (!(file instanceof File)) {
		throw error(400, 'File is required');
	}

	const forward = new FormData();
	forward.set('File', file);
	for (const key of ['Folder', 'PreferredFilename']) {
		const v = incoming.get(key);
		if (typeof v === 'string' && v.trim()) forward.set(key, v.trim());
	}

	const targetPath = kind === 'pdf' ? '/api/FileUpload/PDFUpload' : '/api/FileUpload/PictureUpload';

	const upstream = await fetch(`${getApiBaseUrl()}${targetPath}`, {
		method: 'POST',
		headers: { Authorization: `Bearer ${locals.token}` },
		body: forward,
		signal: AbortSignal.timeout(30000)
	});

	const text = await upstream.text();
	if (!upstream.ok) {
		throw error(upstream.status, text || 'Upload failed');
	}

	try {
		return json(JSON.parse(text));
	} catch {
		return json({ url: text });
	}
};
