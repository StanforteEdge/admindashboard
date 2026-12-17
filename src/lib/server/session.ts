import type { Cookies } from '@sveltejs/kit';
import { dev } from '$app/env';
import { SESSION_SECRET } from '$app/env/private';
import type { AdminSessionUser } from '#lib/types.js';

export const SESSION_COOKIE_NAME = 'facity_admin_session';

export interface StoredSession {
	v: 1;
	token: string;
	admin: AdminSessionUser;
}

const DEV_FALLBACK_SECRET = 'facity-admin-dev-session-secret-change-in-production';
const encoder = new TextEncoder();
const decoder = new TextDecoder();
let warnedFallback = false;

function toBase64Url(bytes: Uint8Array): string {
	let bin = '';
	for (let i = 0; i < bytes.length; i++) {
		bin += String.fromCharCode(bytes[i]);
	}
	return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(str: string): Uint8Array | null {
	try {
		const norm = str.replace(/-/g, '+').replace(/_/g, '/');
		const padded = norm + '='.repeat((4 - (norm.length % 4)) % 4);
		const bin = atob(padded);
		const out = new Uint8Array(bin.length);
		for (let i = 0; i < bin.length; i++) {
			out[i] = bin.charCodeAt(i);
		}
		return out;
	} catch {
		return null;
	}
}

async function deriveCryptoKey(secretOverride?: string): Promise<CryptoKey> {
	let secret =
		secretOverride ?? (SESSION_SECRET || process.env.SESSION_SECRET?.trim() || undefined);
	if (!secret) {
		if (!dev && !secretOverride) {
			throw new Error('SESSION_SECRET environment variable must be configured in production.');
		}
		if (!warnedFallback && !secretOverride) {
			warnedFallback = true;
			console.warn(
				'[security] SESSION_SECRET is not set; using development-only fallback key. Set SESSION_SECRET in production.'
			);
		}
		secret = DEV_FALLBACK_SECRET;
	}
	const digest = await globalThis.crypto.subtle.digest('SHA-256', encoder.encode(secret));
	return globalThis.crypto.subtle.importKey('raw', digest, { name: 'AES-GCM' }, false, [
		'encrypt',
		'decrypt'
	]);
}

export async function encryptSession(
	payload: StoredSession,
	secretOverride?: string
): Promise<string> {
	const key = await deriveCryptoKey(secretOverride);
	const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
	const plaintext = encoder.encode(JSON.stringify(payload));
	const cipherBuf = await globalThis.crypto.subtle.encrypt(
		{ name: 'AES-GCM', iv, tagLength: 128 },
		key,
		plaintext
	);
	const cipherBytes = new Uint8Array(cipherBuf);
	return `${toBase64Url(iv)}.${toBase64Url(cipherBytes)}`;
}

export async function decryptSession(
	raw: string | undefined,
	secretOverride?: string
): Promise<StoredSession | null> {
	if (!raw) return null;
	const parts = raw.split('.');
	if (parts.length !== 2) return null;
	const [ivB64, cipherB64] = parts;
	if (!ivB64 || !cipherB64) return null;

	const iv = fromBase64Url(ivB64);
	const cipherBytes = fromBase64Url(cipherB64);
	if (!iv || !cipherBytes || iv.length !== 12 || cipherBytes.length <= 16) return null;

	try {
		const key = await deriveCryptoKey(secretOverride);
		const plainBuf = await globalThis.crypto.subtle.decrypt(
			{
				name: 'AES-GCM',
				iv: iv as BufferSource,
				tagLength: 128
			},
			key,
			cipherBytes as BufferSource
		);
		const parsed = JSON.parse(decoder.decode(plainBuf)) as Partial<StoredSession>;

		if (
			parsed?.v !== 1 ||
			typeof parsed.token !== 'string' ||
			parsed.token.length < 10 ||
			!parsed.admin ||
			parsed.admin.isAdmin !== true ||
			typeof parsed.admin.email !== 'string' ||
			typeof parsed.admin.expiresAt !== 'string'
		) {
			return null;
		}

		const expMs = Date.parse(parsed.admin.expiresAt);
		if (!Number.isFinite(expMs) || expMs <= Date.now()) {
			return null;
		}

		return parsed as StoredSession;
	} catch {
		return null;
	}
}

function isSecureCookie(url: URL): boolean {
	return (
		url.protocol === 'https:' &&
		!dev &&
		url.hostname !== 'localhost' &&
		url.hostname !== '127.0.0.1'
	);
}

export async function setSessionCookie(
	cookies: Cookies,
	url: URL,
	payload: StoredSession
): Promise<void> {
	const sealed = await encryptSession(payload);
	const expMs = Date.parse(payload.admin.expiresAt);
	const secondsLeft = Number.isFinite(expMs)
		? Math.floor((expMs - Date.now()) / 1000)
		: 60 * 60 * 12;
	const maxAge = Math.max(60, Math.min(secondsLeft, 60 * 60 * 24 * 7));

	cookies.set(SESSION_COOKIE_NAME, sealed, {
		path: '/',
		httpOnly: true,
		sameSite: 'lax',
		secure: isSecureCookie(url),
		maxAge
	});
}

export function clearSessionCookie(cookies: Cookies, url: URL): void {
	cookies.delete(SESSION_COOKIE_NAME, {
		path: '/',
		httpOnly: true,
		sameSite: 'lax',
		secure: isSecureCookie(url)
	});
}
