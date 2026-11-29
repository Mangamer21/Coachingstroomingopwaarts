import type { APIRoute } from 'astro';
import { hasAdminSession } from '../../../lib/admin-session';
import { isSiteContent, readSiteContentSnapshot, saveSiteContentWithHistory } from '../../../lib/site-content';

export const prerender = false;

const maxPhotoBytes = 8 * 1024 * 1024;
const photoTypes = {
	'image/jpeg': { extension: 'jpg', matches: (bytes: Uint8Array) => bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff },
	'image/png': { extension: 'png', matches: (bytes: Uint8Array) => bytes.slice(0, 8).join(',') === '137,80,78,71,13,10,26,10' },
	'image/webp': {
		extension: 'webp',
		matches: (bytes: Uint8Array) =>
			String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF'
			&& String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP',
	},
} as const;

export const POST: APIRoute = async ({ request, locals }) => {
	const { ADMIN_SESSION_SECRET, DB, SITE_MEDIA } = locals.runtime.env;
	if (!ADMIN_SESSION_SECRET || !await hasAdminSession(request, ADMIN_SESSION_SECRET)) {
		return Response.json({ error: 'Je sessie is verlopen. Log opnieuw in.' }, { status: 401 });
	}
	if (!request.headers.get('content-type')?.toLowerCase().startsWith('multipart/form-data')) {
		return Response.json({ error: 'Verwacht een afbeeldingsbestand.' }, { status: 415 });
	}

	const contentLength = request.headers.get('content-length');
	if (contentLength && Number(contentLength) > maxPhotoBytes + 64_000) {
		return Response.json({ error: 'De foto is te groot. Kies een foto van maximaal 8 MB.' }, { status: 413 });
	}

	let formData: FormData;
	try {
		formData = await request.formData();
	} catch (error) {
		console.error('Unable to read uploaded photo form', error);
		return Response.json({ error: 'De foto kon niet worden gelezen.' }, { status: 400 });
	}

	const field = formData.get('field');
	const file = formData.get('file');
	if ((field !== 'standing' && field !== 'teaching') || typeof file === 'string' || !file) {
		return Response.json({ error: 'Kies een geldige portret- of lesfoto.' }, { status: 400 });
	}
	if (file.size === 0 || file.size > maxPhotoBytes) {
		return Response.json({ error: 'Kies een foto van maximaal 8 MB.' }, { status: 413 });
	}

	const type = photoTypes[file.type as keyof typeof photoTypes];
	if (!type) {
		return Response.json({ error: 'Gebruik een JPG-, PNG- of WebP-afbeelding.' }, { status: 415 });
	}
	const header = new Uint8Array(await file.slice(0, 12).arrayBuffer());
	if (!type.matches(header)) {
		return Response.json({ error: 'Dit bestand is geen geldige afbeelding van het gekozen type.' }, { status: 415 });
	}

	try {
		const current = await readSiteContentSnapshot(DB);
		if (!current) return Response.json({ error: 'Website-inhoud is nog niet ingesteld.' }, { status: 503 });

		const key = `photos/${crypto.randomUUID()}.${type.extension}`;
		const url = `/media/${key}`;
		const updated = { ...current.content, photos: { ...current.content.photos, [field]: url } };
		if (!isSiteContent(updated)) {
			return Response.json({ error: 'De foto kan niet aan de website-inhoud worden toegevoegd.' }, { status: 400 });
		}

		await SITE_MEDIA.put(key, file.stream(), { httpMetadata: { contentType: file.type } });
		try {
			const saved = await saveSiteContentWithHistory(DB, current.document, updated, 'photos');
			if (!saved) {
				try {
					await SITE_MEDIA.delete(key);
				} catch (cleanupError) {
					console.error('Unable to remove uploaded photo after a concurrent content update', cleanupError);
				}
				return Response.json({ error: 'De website is ondertussen gewijzigd. Vernieuw de pagina en probeer opnieuw.' }, { status: 409 });
			}
		} catch (error) {
			console.error('Unable to save uploaded photo in website content', error);
			try {
				await SITE_MEDIA.delete(key);
			} catch (cleanupError) {
				console.error('Unable to remove uploaded photo after a failed save', cleanupError);
			}
			return Response.json({ error: 'De foto is geüpload, maar de website kon niet worden bijgewerkt.' }, { status: 500 });
		}

		return Response.json({ ok: true, url }, { headers: { 'Cache-Control': 'no-store' } });
	} catch (error) {
		console.error('Unable to upload website photo', error);
		return Response.json({ error: 'De foto kon niet worden geüpload.' }, { status: 500 });
	}
};
