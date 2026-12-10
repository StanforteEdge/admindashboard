import { page } from 'vitest/browser';
import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import KpiCard from '#lib/components/admin/KpiCard.svelte';

describe('KpiCard component', () => {
	it('renders title, value, and badge', async () => {
		render(KpiCard, {
			title: 'Ledger Credits',
			value: '₦1,250,000',
			badge: 'Healthy',
			tone: 'success'
		});

		await expect.element(page.getByText('Ledger Credits')).toBeInTheDocument();
		await expect.element(page.getByText('₦1,250,000')).toBeInTheDocument();
		await expect.element(page.getByText('Healthy')).toBeInTheDocument();
	});
});
