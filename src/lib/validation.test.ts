import { describe, expect, it } from 'vitest';
import { vBool, vEmail, vNum, vObj, vOpt, vStr } from './validation.js';

describe('Standard Schema V1 validation helpers', () => {
	it('validates and trims structured objects', async () => {
		const schema = vObj({
			email: vEmail(),
			name: vStr({ min: 2 }),
			amount: vNum({ min: 1 }),
			flag: vBool(false),
			note: vOpt(vStr())
		});

		const ok = await schema['~standard'].validate({
			email: ' admin@facity.app ',
			name: '  Facity  ',
			amount: '2500',
			flag: undefined,
			note: ''
		});

		expect(ok.issues).toBeUndefined();
		if (!ok.issues) {
			expect(ok.value).toEqual({
				email: 'admin@facity.app',
				name: 'Facity',
				amount: 2500,
				flag: false,
				note: undefined
			});
		}
	});

	it('returns field-level issues for invalid values', async () => {
		const schema = vObj({
			email: vEmail(),
			amount: vNum({ min: 10 })
		});

		const bad = await schema['~standard'].validate({
			email: 'not-an-email',
			amount: 2
		});

		expect(bad.issues?.length).toBe(2);
	});
});
