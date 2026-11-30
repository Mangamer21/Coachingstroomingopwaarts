export type SitePhotoKey = 'standing' | 'teaching';

export function getSitePhotoSource(key: SitePhotoKey, source: string): string {
	const legacySource = `/photo-luca-${key}.png`;
	return source === legacySource ? `/photo-luca-${key}.webp` : source;
}
