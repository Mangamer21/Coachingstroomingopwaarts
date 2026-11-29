import type { APIRoute } from 'astro';
import { clearSessionCookie } from '../../../lib/admin-session';

export const prerender = false;

export const POST: APIRoute = async () => Response.json(
	{ ok: true },
	{ headers: { 'Set-Cookie': clearSessionCookie(), 'Cache-Control': 'no-store' } },
);
