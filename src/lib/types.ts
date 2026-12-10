export interface AdminSessionUser {
	id: string;
	email: string;
	firstName: string;
	surname: string;
	phoneNumber?: string;
	roles: string[];
	isAdmin: true;
	expiresAt: string;
}
