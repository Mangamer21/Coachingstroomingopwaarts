const cookieName = 'admin_session';
const sessionDurationSeconds = 8 * 60 * 60;

function toBase64Url(bytes: Uint8Array): string {
	let binary = '';
	for (const byte of bytes) binary += String.fromCharCode(byte);
	return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}

function fromBase64Url(value: string): Uint8Array {
	const binary = atob(value.replaceAll('-', '+').replaceAll('_', '/'));
	return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
	const buffer = new ArrayBuffer(bytes.byteLength);
	new Uint8Array(buffer).set(bytes);
	return buffer;
}

async function signature(expires: string, secret: string): Promise<string> {
	const key = await crypto.subtle.importKey(
		'raw',
		new TextEncoder().encode(secret),
		{ name: 'HMAC', hash: 'SHA-256' },
		false,
		['sign'],
	);
	const bytes = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(expires));
	return toBase64Url(new Uint8Array(bytes));
}

export async function createSession(secret: string): Promise<string> {
	const expires = String(Math.floor(Date.now() / 1000) + sessionDurationSeconds);
	return `${expires}.${await signature(expires, secret)}`;
}

export async function hasAdminSession(request: Request, secret: string): Promise<boolean> {
	const cookie = request.headers.get('Cookie') ?? '';
	const token = cookie.split(';').map((part) => part.trim()).find((part) => part.startsWith(`${cookieName}=`))?.slice(cookieName.length + 1);
	if (!token) return false;

	const [expires, providedSignature, ...extra] = token.split('.');
	if (!expires || !providedSignature || extra.length || !/^\d+$/.test(expires)) return false;
	if (Number(expires) <= Math.floor(Date.now() / 1000)) return false;

	try {
		const key = await crypto.subtle.importKey(
			'raw',
			new TextEncoder().encode(secret),
			{ name: 'HMAC', hash: 'SHA-256' },
			false,
			['verify'],
		);
		return crypto.subtle.verify('HMAC', key, toArrayBuffer(fromBase64Url(providedSignature)), new TextEncoder().encode(expires));
	} catch {
		return false;
	}
}

export function sessionCookie(value: string): string {
	return `${cookieName}=${value}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=${sessionDurationSeconds}`;
}

export function clearSessionCookie(): string {
	return `${cookieName}=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0`;
}
