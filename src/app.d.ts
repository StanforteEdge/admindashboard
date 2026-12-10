import type { AdminSessionUser } from '#lib/types.js';

declare global {
	namespace App {
		interface Locals {
			admin: AdminSessionUser | null;
			token: string | null;
		}
	}
}

export {};
