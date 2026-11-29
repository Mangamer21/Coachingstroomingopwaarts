import type { APIRoute } from 'astro';
import { hasAdminSession } from '../../lib/admin-session';
import { isSiteContent, readSiteContent } from '../../lib/site-content';

export const prerender = false;

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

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

export const PATCH: APIRoute = async ({ request, locals }) => {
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
	if (typeof body !== 'object' || body === null || !('section' in body) || !('value' in body)) {
		return Response.json({ error: 'Ongeldige wijziging.' }, { status: 400 });
	}

	try {
		const current = await readSiteContent(DB);
		if (!current) return Response.json({ error: 'Website-inhoud is nog niet ingesteld.' }, { status: 503 });

		let updated: unknown;
		switch (body.section) {
			case 'contact':
				if (!isRecord(body.value)) {
					return Response.json({ error: 'Ongeldige contactwijziging.' }, { status: 400 });
				}
				updated = { ...current, contact: { ...current.contact, ...body.value } };
				break;
			case 'photos':
				if (!isRecord(body.value)) {
					return Response.json({ error: 'Ongeldige fotowijziging.' }, { status: 400 });
				}
				updated = { ...current, photos: { ...current.photos, ...body.value } };
				break;
			case 'reviews':
				updated = { ...current, reviews: body.value };
				break;
			case 'service':
				if (!isRecord(body.value) || typeof body.value.id !== 'string') {
					return Response.json({ error: 'Ongeldige dienst.' }, { status: 400 });
				}
				const serviceUpdate = body.value;
				if (!current.services.some((service) => service.id === serviceUpdate.id)) {
					return Response.json({ error: 'Onbekende dienst.' }, { status: 400 });
				}
				const serviceField = (['title', 'description', 'price'] as const).find((field) => field in serviceUpdate);
				if (!serviceField || typeof serviceUpdate[serviceField] !== 'string') {
					return Response.json({ error: 'Ongeldige dienstwijziging.' }, { status: 400 });
				}
				updated = {
					...current,
					services: current.services.map((service) =>
						service.id === serviceUpdate.id ? { ...service, [serviceField]: serviceUpdate[serviceField] } : service,
					),
				};
				break;
			default:
				return Response.json({ error: 'Onbekend onderdeel.' }, { status: 400 });
		}

		if (!isSiteContent(updated)) {
			return Response.json({ error: 'Controleer de ingevulde velden.' }, { status: 400 });
		}

		const result = await DB.prepare(
			'UPDATE site_content SET document = ? WHERE id = 1',
		).bind(JSON.stringify(updated)).run();
		if (result.meta.changes !== 1) {
			console.error('Unable to update website content: expected one site_content row', result.meta);
			return Response.json({ error: 'Website-inhoud kon niet worden opgeslagen. Vernieuw de pagina en probeer opnieuw.' }, { status: 503 });
		}
		return Response.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } });
	} catch (error) {
		console.error('Unable to update website content', error);
		return Response.json({ error: 'Opslaan is mislukt. Probeer het later opnieuw.' }, { status: 500 });
	}
};
