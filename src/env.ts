import { defineEnvVars } from '@sveltejs/kit/env';

export const variables = defineEnvVars({
	SESSION_SECRET: {
		public: false,
		schema: (value) => value?.trim() || undefined
	},
	FACITY_API_BASE_URL: {
		public: false,
		schema: (value) => value?.trim() || undefined
	}
});
