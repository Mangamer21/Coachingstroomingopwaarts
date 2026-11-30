import type { APIRoute } from 'astro';

export const prerender = false;

const allowedPhotoPath = /^photos\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.(jpg|webp)$/i;

export const GET: APIRoute = async ({ params, locals }) => {
	const path = params.path ?? '';
	const match = allowedPhotoPath.exec(path);
	if (!match) return new Response('Not found', { status: 404 });

	try {
		const row = await locals.runtime.env.DB.prepare(
			'SELECT content_type, data FROM site_media WHERE id = ?',
		).bind(match[1]).first<{ content_type: string; data: ArrayBuffer }>();
		if (!row) return new Response('Not found', { status: 404 });
		const expectedExtension = row.content_type === 'image/jpeg' ? 'jpg' : 'webp';
		if (match[2].toLowerCase() !== expectedExtension) return new Response('Not found', { status: 404 });
		const headers = new Headers();
		headers.set('Content-Type', row.content_type);
		headers.set('ETag', `"${match[1]}"`);
		headers.set('Cache-Control', 'public, max-age=31536000, immutable');
		headers.set('X-Content-Type-Options', 'nosniff');
		return new Response(new Uint8Array(row.data), { headers });
	} catch (error) {
		console.error('Unable to read uploaded website photo', error);
		return new Response('Photo unavailable', { status: 503 });
	}
};
