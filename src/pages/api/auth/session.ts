import type { APIRoute } from 'astro';
import { hasAdminSession } from '../../../lib/admin-session';

export const prerender = false;

export const GET: APIRoute = async ({ request, locals }) => {
	const secret = locals.runtime.env.ADMIN_SESSION_SECRET;
	const authenticated = Boolean(secret) && await hasAdminSession(request, secret);
	return Response.json(
		{ authenticated },
		{ headers: { 'Cache-Control': 'no-store' } },
	);
};
