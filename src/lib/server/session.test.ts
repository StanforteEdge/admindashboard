import { describe, expect, it } from 'vitest';
import { decryptSession, encryptSession, type StoredSession } from './session.js';

const SECRET = 'unit-test-secret-32-chars-minimum-key';

function makeSession(overrides?: Partial<StoredSession['admin']>): StoredSession {
	return {
		v: 1,
		token: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.payload.sig',
		admin: {
			id: 'admin-1',
			email: 'admin@facity.app',
			firstName: 'Ada',
			surname: 'Admin',
			roles: ['Admin'],
			isAdmin: true,
			expiresAt: new Date(Date.now() + 3600_000).toISOString(),
			...overrides
		}
	};
}

describe('server AES-256-GCM session', () => {
	it('encrypts and decrypts a valid admin session', async () => {
		const sealed = await encryptSession(makeSession(), SECRET);
		const decrypted = await decryptSession(sealed, SECRET);
		expect(decrypted).not.toBeNull();
		expect(decrypted?.admin.email).toBe('admin@facity.app');
		expect(decrypted?.admin.isAdmin).toBe(true);
	});

	it('rejects tampered ciphertext or wrong secret', async () => {
		const sealed = await encryptSession(makeSession(), SECRET);
		const tampered = sealed.slice(0, -4) + 'AAAA';
		expect(await decryptSession(tampered, SECRET)).toBeNull();
		expect(await decryptSession(sealed, 'different-secret-key')).toBeNull();
	});

	it('rejects expired admin sessions', async () => {
		const expired = makeSession({ expiresAt: new Date(Date.now() - 10_000).toISOString() });
		const sealed = await encryptSession(expired, SECRET);
		expect(await decryptSession(sealed, SECRET)).toBeNull();
	});

	it('rejects non-admin payloads', async () => {
		const payload = makeSession();
		(payload.admin as unknown as { isAdmin: boolean }).isAdmin = false;
		const sealed = await encryptSession(payload, SECRET);
		expect(await decryptSession(sealed, SECRET)).toBeNull();
	});
});
