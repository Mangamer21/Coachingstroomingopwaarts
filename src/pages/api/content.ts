import type { APIRoute } from 'astro';
import { hasAdminSession } from '../../lib/admin-session';
import { isSiteContent, maxServices, readSiteContent, readSiteContentSnapshot, saveSiteContentWithHistory } from '../../lib/site-content';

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
		const snapshot = await readSiteContentSnapshot(DB);
		if (!snapshot) return Response.json({ error: 'Website-inhoud is nog niet ingesteld.' }, { status: 503 });
		const current = snapshot.content;

		let updated: unknown;
		let historySection: string;
		switch (body.section) {
			case 'contact':
				historySection = 'contact';
				if (!isRecord(body.value)) {
					return Response.json({ error: 'Ongeldige contactwijziging.' }, { status: 400 });
				}
				updated = { ...current, contact: { ...current.contact, ...body.value } };
				break;
			case 'photos':
				historySection = 'photos';
				if (!isRecord(body.value)) {
					return Response.json({ error: 'Ongeldige fotowijziging.' }, { status: 400 });
				}
				updated = { ...current, photos: { ...current.photos, ...body.value } };
				break;
			case 'reviews':
				historySection = 'reviews';
				updated = { ...current, reviews: body.value };
				break;
			case 'review':
				historySection = 'reviews';
				if (
					!isRecord(body.value)
					|| typeof body.value.index !== 'number'
					|| !Number.isInteger(body.value.index)
					|| typeof body.value.action !== 'string'
				) {
					return Response.json({ error: 'Ongeldige reviewwijziging.' }, { status: 400 });
				}
				if (body.value.action === 'save' && isRecord(body.value.review)) {
					const index = body.value.index;
					if (index < 0 || index > current.reviews.length || index >= 20) {
						return Response.json({ error: 'Deze review bestaat niet meer.' }, { status: 409 });
					}
					const reviews: unknown[] = [...current.reviews];
					if (index === reviews.length) reviews.push(body.value.review);
					else reviews[index] = body.value.review;
					updated = { ...current, reviews };
				} else if (body.value.action === 'delete') {
					const index = body.value.index;
					if (index < 0 || index >= current.reviews.length) {
						return Response.json({ error: 'Deze review bestaat niet meer.' }, { status: 409 });
					}
					updated = { ...current, reviews: current.reviews.filter((_, reviewIndex) => reviewIndex !== index) };
				} else {
					return Response.json({ error: 'Ongeldige reviewwijziging.' }, { status: 400 });
				}
				break;
			case 'service':
				historySection = 'services';
				if (!isRecord(body.value)) {
					return Response.json({ error: 'Ongeldige dienst.' }, { status: 400 });
				}
				const serviceUpdate = body.value;
				if (serviceUpdate.action === 'add') {
					if (!isRecord(serviceUpdate.service)) {
						return Response.json({ error: 'Ongeldige dienst.' }, { status: 400 });
					}
					if (current.services.length >= maxServices) {
						return Response.json({ error: `Je kunt maximaal ${maxServices} diensten toevoegen.` }, { status: 400 });
					}
					updated = { ...current, services: [...current.services, serviceUpdate.service] };
					break;
				}
				if (serviceUpdate.action === 'reorder') {
					if (!Array.isArray(serviceUpdate.ids)) {
						return Response.json({ error: 'De volgorde van diensten is ongeldig.' }, { status: 400 });
					}
					const ids: unknown[] = serviceUpdate.ids;
					if (
						ids.length !== current.services.length
						|| ids.some((id) => typeof id !== 'string')
						|| new Set(ids).size !== current.services.length
						|| ids.some((id) => !current.services.some((service) => service.id === id))
					) {
						return Response.json({ error: 'De volgorde van diensten is ongeldig.' }, { status: 400 });
					}
					const reordered: typeof current.services = [];
					for (const id of ids) {
						const service = current.services.find((item) => item.id === id);
						if (service) reordered.push(service);
					}
					if (reordered.length !== current.services.length) {
						return Response.json({ error: 'De volgorde van diensten is ongeldig.' }, { status: 400 });
					}
					updated = { ...current, services: reordered };
					break;
				}
				if (typeof serviceUpdate.id !== 'string') {
					return Response.json({ error: 'Ongeldige dienst.' }, { status: 400 });
				}
				if (serviceUpdate.action === 'delete') {
					if (current.services.length <= 1) {
						return Response.json({ error: 'Er moet minstens één dienst op de website blijven.' }, { status: 400 });
					}
					if (!current.services.some((service) => service.id === serviceUpdate.id)) {
						return Response.json({ error: 'Onbekende dienst.' }, { status: 404 });
					}
					updated = { ...current, services: current.services.filter((service) => service.id !== serviceUpdate.id) };
					break;
				}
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

		const saved = await saveSiteContentWithHistory(
			DB,
			snapshot.document,
			updated,
			historySection,
		);
		if (!saved) {
			return Response.json({ error: 'De website is ondertussen gewijzigd. Vernieuw de pagina en probeer opnieuw.' }, { status: 409 });
		}
		return Response.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } });
	} catch (error) {
		console.error('Unable to update website content', error);
		return Response.json({ error: 'Opslaan is mislukt. Probeer het later opnieuw.' }, { status: 500 });
	}
};
