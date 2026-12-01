import { createCipheriv, randomBytes } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import type { UserSession } from '#lib/types.js';

beforeAll(() => {
	process.env.AUTH_SECRET = 'FAKE-secret-for-tests';
	process.env.GOOGLE_CLIENT_ID = 'FAKE-client.apps.googleusercontent.com';
	process.env.PUBLIC_APP_URL = 'https://shortless.example.com';
});

const auth = () => import('#lib/server/auth.js');

const session = {
	accessToken: 'FAKE-access',
	refreshToken: 'FAKE-refresh',
	expiresAt: 1_900_000_000_000,
	userId: 'u1'
} as unknown as UserSession;

describe('session cookies', () => {
	it('round-trip', async () => {
		const { encryptSession, decryptSession } = await auth();
		expect(decryptSession(encryptSession(session))).toEqual(session);
	});

	it('are opaque and differ every time (random IV)', async () => {
		const { encryptSession } = await auth();
		const a = encryptSession(session);
		expect(a).not.toContain('FAKE-access');
		expect(a).not.toBe(encryptSession(session));
		expect(a.split('.')).toHaveLength(3);
	});

	it('are refused when tampered with', async () => {
		const { encryptSession, decryptSession } = await auth();
		const [iv, tag, data] = encryptSession(session).split('.');
		const flipped = Buffer.from(data, 'base64url');
		flipped[0] ^= 1;
		expect(decryptSession(`${iv}.${tag}.${flipped.toString('base64url')}`)).toBeNull();
		expect(decryptSession(`${iv}.${Buffer.alloc(16).toString('base64url')}.${data}`)).toBeNull();
	});

	it('are refused when made with another key', async () => {
		const { decryptSession } = await auth();
		const iv = randomBytes(12);
		const c = createCipheriv('aes-256-gcm', randomBytes(32), iv);
		const enc = Buffer.concat([c.update(JSON.stringify(session)), c.final()]);
		const cookie = [iv, c.getAuthTag(), enc].map((b) => b.toString('base64url')).join('.');
		expect(decryptSession(cookie)).toBeNull();
	});

	it.each(['', 'a.b', 'a.b.c.d', 'not-a-cookie', 'legacy.payload.hmacsig'])(
		'refuse %j',
		async (c) => {
			const { decryptSession } = await auth();
			expect(decryptSession(c)).toBeNull();
		}
	);

	it('are refused without tokens', async () => {
		const { encryptSession, decryptSession } = await auth();
		const partial = { ...session, refreshToken: '' } as UserSession;
		expect(decryptSession(encryptSession(partial))).toBeNull();
	});
});

describe('OAuth', () => {
	it('asks Google for read-only YouTube access, offline, with the state', async () => {
		const { getGoogleAuthUrl } = await auth();
		const url = new URL(getGoogleAuthUrl('STATE123'));
		expect(url.origin + url.pathname).toBe('https://accounts.google.com/o/oauth2/v2/auth');
		expect(Object.fromEntries(url.searchParams)).toEqual({
			client_id: 'FAKE-client.apps.googleusercontent.com',
			redirect_uri: 'https://shortless.example.com/api/auth/callback',
			response_type: 'code',
			scope: 'https://www.googleapis.com/auth/youtube.readonly',
			access_type: 'offline',
			prompt: 'consent',
			state: 'STATE123'
		});
	});

	it('makes unguessable states', async () => {
		const { generateOAuthState } = await auth();
		const states = new Set(Array.from({ length: 100 }, generateOAuthState));
		expect(states.size).toBe(100);
		expect([...states][0]).toMatch(/^[A-Za-z0-9_-]{43}$/);
	});
});
