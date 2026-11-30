import type { APIRoute } from 'astro';
import { hasAdminSession } from '../../../lib/admin-session';
import { createSiteMediaPruneStatement, isSiteContent, maxContentHistory, readSiteContentSnapshot, type SiteContentSnapshot } from '../../../lib/site-content';

export const prerender = false;

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isAuthorized(request: Request, secret: string | undefined): Promise<boolean> {
	return secret ? hasAdminSession(request, secret) : Promise.resolve(false);
}

export const GET: APIRoute = async ({ request, locals }) => {
	const { ADMIN_SESSION_SECRET, DB } = locals.runtime.env;
	if (!await isAuthorized(request, ADMIN_SESSION_SECRET)) {
		return Response.json({ error: 'Je sessie is verlopen. Log opnieuw in.' }, { status: 401 });
	}

	try {
		const { results } = await DB.prepare(
			'SELECT id, section, created_at FROM site_content_history ORDER BY id DESC LIMIT ?',
		).bind(maxContentHistory).all<SiteContentSnapshot>();
		return Response.json(results, { headers: { 'Cache-Control': 'no-store' } });
	} catch (error) {
		console.error('Unable to read website content history', error);
		return Response.json({ error: 'De wijzigingsgeschiedenis kon niet worden geladen.' }, { status: 500 });
	}
};

export const POST: APIRoute = async ({ request, locals }) => {
	const { ADMIN_SESSION_SECRET, DB } = locals.runtime.env;
	if (!await isAuthorized(request, ADMIN_SESSION_SECRET)) {
		return Response.json({ error: 'Je sessie is verlopen. Log opnieuw in.' }, { status: 401 });
	}
	if (request.headers.get('content-type')?.split(';')[0] !== 'application/json') {
		return Response.json({ error: 'Verwacht JSON-inhoud.' }, { status: 415 });
	}

	let body: unknown;
	try {
		body = await request.json();
	} catch {
		return Response.json({ error: 'Ongeldige JSON-inhoud.' }, { status: 400 });
	}
	if (!isRecord(body) || typeof body.id !== 'number' || !Number.isSafeInteger(body.id) || body.id < 1) {
		return Response.json({ error: 'Ongeldige versie.' }, { status: 400 });
	}

	try {
		const [version, current] = await Promise.all([
			DB.prepare('SELECT document FROM site_content_history WHERE id = ?').bind(body.id).first<{ document: string }>(),
			readSiteContentSnapshot(DB),
		]);
		if (!version) return Response.json({ error: 'Deze versie is niet meer beschikbaar.' }, { status: 404 });
		if (!current) return Response.json({ error: 'Website-inhoud is nog niet ingesteld.' }, { status: 503 });

		const restoredContent: unknown = JSON.parse(version.document);
		if (!isSiteContent(restoredContent)) {
			console.error('Unable to restore website content: stored history is invalid', body.id);
			return Response.json({ error: 'Deze versie bevat ongeldige website-inhoud.' }, { status: 500 });
		}

		const restoredDocument = JSON.stringify(restoredContent);
		const results = await DB.batch([
			DB.prepare(
				'UPDATE site_content SET document = ?, updated_at = CURRENT_TIMESTAMP WHERE id = 1 AND document = ? AND EXISTS (SELECT 1 FROM site_content_history WHERE id = ?)',
			).bind(restoredDocument, current.document, body.id),
			DB.prepare(
				'DELETE FROM site_content_history WHERE id >= ? AND EXISTS (SELECT 1 FROM site_content_history WHERE id = ?) AND EXISTS (SELECT 1 FROM site_content WHERE id = 1 AND document = ?)',
			).bind(body.id, body.id, restoredDocument),
			createSiteMediaPruneStatement(DB, restoredDocument),
		]);
		if (results[0].meta.changes !== 1) {
			return Response.json({ error: 'De website is ondertussen gewijzigd. Vernieuw de pagina en probeer opnieuw.' }, { status: 409 });
		}
		return Response.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } });
	} catch (error) {
		console.error('Unable to restore website content', error);
		return Response.json({ error: 'De vorige versie kon niet worden teruggezet.' }, { status: 500 });
	}
};
