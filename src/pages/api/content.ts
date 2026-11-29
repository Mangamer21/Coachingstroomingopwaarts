import type { APIRoute } from 'astro';
import { hasAdminSession } from '../../lib/admin-session';
import { isSiteContent, readSiteContent } from '../../lib/site-content';

export const prerender = false;

export const GET: APIRoute = async ({ locals }) => {
	try {
		const content = await readSiteContent(locals.runtime.env.DB);
		if (!content) return Response.json({ error: 'Website-inhoud is nog niet ingesteld.' }, { status: 503 });
		return Response.json(content, { headers: { 'Cache-Control': 'no-store' } });
	} catch (error) {
		console.error('Unable to read website content', error);
		return Response.json({ error: 'Website-inhoud kon niet worden geladen.' }, { status: 500 });
	}
};

export const PUT: APIRoute = async ({ request, locals }) => {
	const { ADMIN_SESSION_SECRET, DB } = locals.runtime.env;
	if (!ADMIN_SESSION_SECRET || !await hasAdminSession(request, ADMIN_SESSION_SECRET)) {
		return Response.json({ error: 'Je sessie is verlopen. Log opnieuw in.' }, { status: 401 });
	}
	if (request.headers.get('content-type')?.split(';')[0] !== 'application/json') {
		return Response.json({ error: 'Verwacht JSON-inhoud.' }, { status: 415 });
	}

	let body: unknown;
	try {
		const rawBody = await request.text();
		if (new TextEncoder().encode(rawBody).byteLength > 64_000) {
			return Response.json({ error: 'De inhoud is te groot.' }, { status: 413 });
		}
		body = JSON.parse(rawBody);
	} catch {
		return Response.json({ error: 'Ongeldige JSON-inhoud.' }, { status: 400 });
	}
	if (!isSiteContent(body)) return Response.json({ error: 'Controleer de ingevulde velden.' }, { status: 400 });

	try {
		await DB.prepare(
			'INSERT INTO site_content (id, document, updated_at) VALUES (1, ?, CURRENT_TIMESTAMP) ON CONFLICT(id) DO UPDATE SET document = excluded.document, updated_at = CURRENT_TIMESTAMP',
		).bind(JSON.stringify(body)).run();
		return Response.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } });
	} catch (error) {
		console.error('Unable to save website content', error);
		return Response.json({ error: 'Opslaan is mislukt. Probeer het later opnieuw.' }, { status: 500 });
	}
};
