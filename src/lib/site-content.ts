export interface ServiceContent {
	id: string;
	title: string;
	description: string;
	price: string;
}

export interface ReviewContent {
	name: string;
	subtitle: string;
	text: string;
	rating: number;
}

export interface SiteContent {
	contact: {
		email: string;
		phone: string;
		availability: string;
	};
	services: ServiceContent[];
	photos: {
		standing: string;
		teaching: string;
	};
	reviews: ReviewContent[];
}

export interface SiteContentSnapshot {
	id: number;
	section: string;
	created_at: string;
}

export interface SiteMediaUpload {
	id: string;
	contentType: 'image/jpeg' | 'image/webp';
	data: Uint8Array;
}

export const maxServices = 12;
export const maxContentHistory = 20;
const maxFieldLength = 1000;

function pruneUnreferencedSiteMedia(db: D1Database, expectedDocument?: string): D1PreparedStatement {
	const mediaUrl = `'/media/photos/' || site_media.id || CASE site_media.content_type WHEN 'image/jpeg' THEN '.jpg' ELSE '.webp' END`;
	const sql = `
		DELETE FROM site_media
		WHERE NOT EXISTS (
			SELECT 1 FROM site_content
			WHERE json_extract(site_content.document, '$.photos.standing') = ${mediaUrl}
				OR json_extract(site_content.document, '$.photos.teaching') = ${mediaUrl}
		)
		AND NOT EXISTS (
			SELECT 1 FROM site_content_history
			WHERE json_extract(site_content_history.document, '$.photos.standing') = ${mediaUrl}
				OR json_extract(site_content_history.document, '$.photos.teaching') = ${mediaUrl}
		)${expectedDocument === undefined ? '' : `
		AND EXISTS (SELECT 1 FROM site_content WHERE id = 1 AND document = ?)`}`;
	const statement = db.prepare(sql);
	return expectedDocument === undefined ? statement : statement.bind(expectedDocument);
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isText(value: unknown, maxLength = maxFieldLength): value is string {
	return typeof value === 'string' && value.trim().length > 0 && value.length <= maxLength;
}

function isImageSource(value: unknown): value is string {
	if (!isText(value, 2048)) return false;
	if (value.startsWith('/') && !value.startsWith('//')) return true;
	try {
		return new URL(value).protocol === 'https:';
	} catch {
		return false;
	}
}

export function isSiteContent(value: unknown): value is SiteContent {
	if (!isRecord(value) || !isRecord(value.contact) || !isRecord(value.photos)) return false;
	if (!isText(value.contact.email, 254) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.contact.email)) return false;
	if (!isText(value.contact.phone, 40) || !isText(value.contact.availability, 120)) return false;
	if (!isImageSource(value.photos.standing) || !isImageSource(value.photos.teaching)) return false;
	if (!Array.isArray(value.services) || value.services.length < 1 || value.services.length > maxServices) return false;
	if (!Array.isArray(value.reviews) || value.reviews.length > 20) return false;

	const services: unknown[] = value.services;
	const serviceIds = new Set<string>();
	const servicesValid = services.every((service) => {
		if (!isRecord(service)
			|| !isText(service.id, 48)
			|| !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(service.id)
			|| serviceIds.has(service.id)
			|| !isText(service.title, 100)
			|| !isText(service.description)
			|| !isText(service.price, 80)
		) return false;
		serviceIds.add(service.id);
		return true;
	});

	const reviewsValid = value.reviews.every((review: unknown) =>
		isRecord(review)
		&& isText(review.name, 80)
		&& isText(review.subtitle, 120)
		&& isText(review.text, 500)
		&& typeof review.rating === 'number'
		&& Number.isInteger(review.rating)
		&& review.rating >= 1
		&& review.rating <= 5,
	);

	return servicesValid && reviewsValid;
}

export async function readSiteContentSnapshot(db: D1Database): Promise<{ document: string; content: SiteContent } | null> {
	const row = await db.prepare('SELECT document FROM site_content WHERE id = 1').first<{ document: string }>();
	if (!row) return null;
	const content: unknown = JSON.parse(row.document);
	if (!isSiteContent(content)) throw new Error('Stored site content is invalid');
	return { document: row.document, content };
}

export async function readSiteContent(db: D1Database): Promise<SiteContent | null> {
	const snapshot = await readSiteContentSnapshot(db);
	return snapshot?.content ?? null;
}

export async function saveSiteContentWithHistory(
	db: D1Database,
	previousDocument: string,
	content: SiteContent,
	section: string,
	media?: SiteMediaUpload,
): Promise<boolean> {
	const nextDocument = JSON.stringify(content);
	if (nextDocument === previousDocument) return true;

	const statements = [
		...(media ? [
			db.prepare(
				'INSERT INTO site_media (id, content_type, data) VALUES (?, ?, ?)',
			).bind(media.id, media.contentType, media.data),
		] : []),
		db.prepare(
			'INSERT INTO site_content_history (document, section) SELECT document, ? FROM site_content WHERE id = 1 AND document = ?',
		).bind(section, previousDocument),
		db.prepare(
			'UPDATE site_content SET document = ?, updated_at = CURRENT_TIMESTAMP WHERE id = 1 AND document = ?',
		).bind(nextDocument, previousDocument),
		db.prepare(
			'DELETE FROM site_content_history WHERE id NOT IN (SELECT id FROM site_content_history ORDER BY id DESC LIMIT ?)',
		).bind(maxContentHistory),
		pruneUnreferencedSiteMedia(db),
	];
	const results = await db.batch(statements);

	return results[media ? 2 : 1].meta.changes === 1;
}

export function createSiteMediaPruneStatement(db: D1Database, expectedDocument: string): D1PreparedStatement {
	return pruneUnreferencedSiteMedia(db, expectedDocument);
}
