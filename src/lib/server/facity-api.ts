import { error, type RequestEvent } from '@sveltejs/kit';
import { getRequestEvent } from '$app/server';
import { FACITY_API_BASE_URL } from '$app/env/private';
import { clearSessionCookie } from './session.js';
import type { AdminSessionUser } from '#lib/types.js';

export class FacityApiError extends Error {
	readonly status: number;
	readonly details?: unknown;

	constructor(status: number, message: string, details?: unknown) {
		super(message);
		this.name = 'FacityApiError';
		this.status = status;
		this.details = details;
	}
}

export function getApiBaseUrl(): string {
	return (
		FACITY_API_BASE_URL ||
		process.env.FACITY_API_BASE_URL?.trim() ||
		'https://testapi.facity.app'
	).replace(/\/+$/, '');
}

export function requireAdmin(): { admin: AdminSessionUser; token: string; event: RequestEvent } {
	const event = getRequestEvent();
	const { admin, token } = event.locals;
	if (!admin || !token) {
		throw error(401, 'Authentication required');
	}
	if (!admin.isAdmin) {
		throw error(403, 'Administrator privileges required');
	}
	return { admin, token, event };
}

export interface FacityRequestOptions {
	method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
	query?: Record<string, string | number | boolean | undefined | null>;
	body?: unknown;
	formData?: FormData;
	timeoutMs?: number;
	tokenOverride?: string;
}

function buildUrl(path: string, query?: FacityRequestOptions['query']): string {
	const cleanPath = path.startsWith('/') ? path : `/${path}`;
	const url = new URL(`${getApiBaseUrl()}${cleanPath}`);
	if (query) {
		for (const [k, v] of Object.entries(query)) {
			if (v !== undefined && v !== null && v !== '') {
				url.searchParams.set(k, String(v));
			}
		}
	}
	return url.toString();
}

function extractErrorMessage(payload: unknown, fallback: string): string {
	if (!payload) return fallback;
	if (typeof payload === 'string') {
		const trimmed = payload.trim();
		if (trimmed && !trimmed.startsWith('<!doctype') && !trimmed.startsWith('<html')) {
			return trimmed.slice(0, 300);
		}
		return fallback;
	}
	if (typeof payload === 'object') {
		const obj = payload as Record<string, unknown>;
		for (const key of ['message', 'Message', 'error', 'Error', 'detail', 'Detail', 'title']) {
			if (typeof obj[key] === 'string' && obj[key]) {
				return obj[key] as string;
			}
		}
		if (Array.isArray(obj.errors) && obj.errors.length > 0) {
			return obj.errors.map(String).join('; ');
		}
		if (obj.errors && typeof obj.errors === 'object') {
			const msgs = Object.values(obj.errors as Record<string, unknown>)
				.flat()
				.filter((x) => typeof x === 'string');
			if (msgs.length > 0) return msgs.join('; ');
		}
	}
	return fallback;
}

async function performRequest<T>(
	path: string,
	options: FacityRequestOptions,
	token?: string,
	onUnauthorized?: () => void
): Promise<T> {
	const method = options.method ?? 'GET';
	const url = buildUrl(path, options.query);
	const headers: Record<string, string> = {
		Accept: 'application/json'
	};
	if (token) {
		headers.Authorization = `Bearer ${token}`;
	}

	let body: BodyInit | undefined;
	if (options.formData) {
		body = options.formData;
	} else if (options.body !== undefined) {
		headers['Content-Type'] = 'application/json';
		body = JSON.stringify(options.body);
	}

	let response: Response;
	try {
		response = await fetch(url, {
			method,
			headers,
			body,
			signal: AbortSignal.timeout(options.timeoutMs ?? 45000)
		});
	} catch (err) {
		console.error('[facity-api] request failed:', method, url, err);
		const isTimeout =
			err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError');
		const msg = isTimeout
			? 'Facity API request timed out (server may be cold-starting — please retry)'
			: 'Unable to reach Facity API service';
		throw new FacityApiError(504, msg);
	}

	const contentType = response.headers.get('content-type') ?? '';
	const rawText = await response.text();
	let parsed: unknown = rawText;
	if (
		rawText &&
		(contentType.includes('json') ||
			rawText.trim().startsWith('{') ||
			rawText.trim().startsWith('['))
	) {
		try {
			parsed = JSON.parse(rawText);
		} catch {
			parsed = rawText;
		}
	}

	if (response.status === 401) {
		onUnauthorized?.();
		throw new FacityApiError(401, 'Session expired or unauthorized. Please sign in again.', parsed);
	}

	if (!response.ok) {
		const msg = extractErrorMessage(parsed, `Request failed with status ${response.status}`);
		throw new FacityApiError(response.status, msg, parsed);
	}

	return rawText === '' ? (null as T) : (parsed as T);
}

export async function facityFetch<T = unknown>(
	path: string,
	options: FacityRequestOptions = {}
): Promise<T> {
	const { token, event } = requireAdmin();
	return performRequest<T>(path, options, options.tokenOverride ?? token, () => {
		clearSessionCookie(event.cookies, event.url);
	});
}

export async function facityPublicFetch<T = unknown>(
	path: string,
	options: FacityRequestOptions = {}
): Promise<T> {
	return performRequest<T>(path, options, options.tokenOverride);
}

// Case-insensitive helpers for mixed PascalCase / camelCase Facity API responses
export function pick<T = unknown>(obj: unknown, ...keys: string[]): T | undefined {
	if (!obj || typeof obj !== 'object') return undefined;
	const rec = obj as Record<string, unknown>;
	for (const k of keys) {
		if (rec[k] !== undefined && rec[k] !== null) return rec[k] as T;
		const lower = k[0].toLowerCase() + k.slice(1);
		if (rec[lower] !== undefined && rec[lower] !== null) return rec[lower] as T;
		const upper = k[0].toUpperCase() + k.slice(1);
		if (rec[upper] !== undefined && rec[upper] !== null) return rec[upper] as T;
	}
	return undefined;
}

export function pickStr(obj: unknown, ...keys: string[]): string {
	const v = pick<unknown>(obj, ...keys);
	if (v === undefined || v === null) return '';
	return String(v);
}

export function pickNum(obj: unknown, ...keys: string[]): number {
	const v = pick<unknown>(obj, ...keys);
	if (typeof v === 'number' && Number.isFinite(v)) return v;
	if (typeof v === 'string' && v.trim() !== '') {
		const n = Number(v);
		if (Number.isFinite(n)) return n;
	}
	return 0;
}

export function pickBool(obj: unknown, ...keys: string[]): boolean {
	const v = pick<unknown>(obj, ...keys);
	return Boolean(v);
}

export function extractList<T = Record<string, unknown>>(res: unknown): T[] {
	if (Array.isArray(res)) return res as T[];
	if (!res || typeof res !== 'object') return [];
	const rec = res as Record<string, unknown>;
	for (const k of [
		'data',
		'Data',
		'items',
		'Items',
		'results',
		'Results',
		'records',
		'Records',
		'wallets',
		'Wallets',
		'entries',
		'Entries',
		'vendors',
		'Vendors',
		'cards',
		'Cards',
		'terminals',
		'Terminals',
		'outlets',
		'Outlets'
	]) {
		if (Array.isArray(rec[k])) return rec[k] as T[];
	}
	return [];
}
