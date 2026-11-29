import type { APIRoute } from 'astro';

export const prerender = false;

const allowedPhotoPath = /^photos\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$/i;

export const GET: APIRoute = async ({ params, locals }) => {
	const path = params.path ?? '';
	if (!allowedPhotoPath.test(path)) return new Response('Not found', { status: 404 });

	try {
		const object = await locals.runtime.env.SITE_MEDIA.get(path);
		if (!object) return new Response('Not found', { status: 404 });

		const headers = new Headers();
		object.writeHttpMetadata(headers);
		headers.set('ETag', object.httpEtag);
		headers.set('Cache-Control', 'public, max-age=31536000, immutable');
		return new Response(object.body, { headers });
	} catch (error) {
		console.error('Unable to read uploaded website photo', error);
		return new Response('Photo unavailable', { status: 503 });
	}
};
