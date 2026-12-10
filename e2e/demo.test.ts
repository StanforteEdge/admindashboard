import { expect, test } from '@playwright/test';

test('unauthenticated root redirects to /login with hardened headers', async ({
	page,
	request
}) => {
	await page.goto('/');
	await expect(page).toHaveURL(/\/login/);
	await expect(
		page.getByRole('heading', { level: 2, name: /Administrator Sign In/i })
	).toBeVisible();
	await expect(page.getByLabel('Administrator Email')).toBeVisible();
	await expect(page.getByLabel('Password')).toBeVisible();

	const res = await request.get('/login');
	expect(res.headers()['x-frame-options']).toBe('DENY');
	expect(res.headers()['x-content-type-options']).toBe('nosniff');

	const exportRes = await request.get('/api/export/students');
	expect(exportRes.status()).toBe(401);
});
