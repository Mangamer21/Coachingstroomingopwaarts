import type { APIRoute } from 'astro';
import { createSession, sessionCookie } from '../../../lib/admin-session';

export const prerender = false;

async function matchesSecret(provided: string, expected: string): Promise<boolean> {
	const encoder = new TextEncoder();
	const [providedHash, expectedHash] = await Promise.all([
		crypto.subtle.digest('SHA-256', encoder.encode(provided)),
		crypto.subtle.digest('SHA-256', encoder.encode(expected)),
	]);
	const providedBytes = new Uint8Array(providedHash);
	const expectedBytes = new Uint8Array(expectedHash);
	let difference = 0;
	for (let index = 0; index < expectedBytes.length; index += 1) {
		difference |= providedBytes[index] ^ expectedBytes[index];
	}
	return difference === 0;
}

export const POST: APIRoute = async ({ request, locals }) => {
	const { ADMIN_USERNAME, ADMIN_PASSWORD, ADMIN_SESSION_SECRET } = locals.runtime.env;
	if (!ADMIN_USERNAME || !ADMIN_PASSWORD || !ADMIN_SESSION_SECRET) {
		return Response.json({ error: 'Beheerderslogin is nog niet ingesteld.' }, { status: 503 });
	}
	if (request.headers.get('content-type')?.split(';')[0] !== 'application/json') {
		return Response.json({ error: 'Verwacht JSON-inhoud.' }, { status: 415 });
	}

	let body: unknown;
	try {
		const rawBody = await request.text();
		if (new TextEncoder().encode(rawBody).byteLength > 4096) {
			return Response.json({ error: 'De aanvraag is te groot.' }, { status: 413 });
		}
		body = JSON.parse(rawBody);
	} catch {
		return Response.json({ error: 'Ongeldige aanvraag.' }, { status: 400 });
	}

	if (
		typeof body !== 'object'
		|| body === null
		|| !('username' in body)
		|| !('password' in body)
		|| typeof body.username !== 'string'
		|| typeof body.password !== 'string'
		|| body.username !== ADMIN_USERNAME
		|| !await matchesSecret(body.password, ADMIN_PASSWORD)
	) {
		return Response.json({ error: 'Gebruikersnaam of wachtwoord is onjuist.' }, { status: 401 });
	}

	const token = await createSession(ADMIN_SESSION_SECRET);
	return Response.json(
		{ ok: true },
		{ headers: { 'Set-Cookie': sessionCookie(token), 'Cache-Control': 'no-store' } },
	);
};
