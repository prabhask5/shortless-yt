// The API as it is described (src/routes/api/openapi.json), asked over a pretended YouTube (dev/pretend-youtube.ts):
// every route is described, nothing else is, and each answers what the description says.
import { readdirSync, readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import description from '../../src/routes/api/openapi.json/openapi.json' with { type: 'json' };

vi.mock('#lib/server/redis.js', () => ({
	redisGet: async () => undefined,
	redisSet: () => {},
	redisMGet: async () => new Map(),
	redisMSet: () => {},
	isRedisAvailable: () => false
}));

type Shape = {
	$ref?: string;
	type?: string;
	const?: unknown;
	enum?: unknown[];
	required?: string[];
	properties?: Record<string, Shape>;
	items?: Shape;
	anyOf?: Shape[];
	oneOf?: Shape[];
};
const shapes = description.components.schemas as Record<string, Shape>;

/** What of an answer is not as its shape says. */
function wrong(is: unknown, shape: Shape, at = '$'): string[] {
	if (shape.$ref) return wrong(is, shapes[shape.$ref.split('/').pop()!]!, at);
	const either = shape.anyOf ?? shape.oneOf;
	if (either) return either.some((s) => !wrong(is, s, at).length) ? [] : [`${at}: none of them`];
	if ('const' in shape) return is === shape.const ? [] : [`${at}: ${is}`];
	if (shape.enum && !shape.enum.includes(is)) return [`${at}: ${is}`];
	if (shape.type === 'array')
		return Array.isArray(is)
			? is.flatMap((x, i) => wrong(x, shape.items!, `${at}[${i}]`))
			: [`${at}: no list`];
	if (shape.type === 'object') {
		if (!is || typeof is !== 'object') return [`${at}: no object`];
		const o = is as Record<string, unknown>;
		const known = shape.properties;
		return [
			...(shape.required ?? []).filter((k) => !(k in o)).map((k) => `${at}.${k}: is missing`),
			...Object.entries(o).flatMap(([k, v]) =>
				!known ? [] : known[k] ? wrong(v, known[k], `${at}.${k}`) : [`${at}.${k}: is not described`]
			)
		];
	}
	const type = Number.isInteger(is) && shape.type === 'integer' ? 'integer' : typeof is;
	return !shape.type || type === shape.type ? [] : [`${at}: ${typeof is}`];
}

let world: typeof import('../../dev/pretend-youtube.ts');
const session = { accessToken: 'FAKE', channelId: 'UCpretend000000000000000' };
beforeEach(async () => {
	vi.resetModules();
	vi.spyOn(console, 'error').mockImplementation(() => {});
	world = await import('../../dev/pretend-youtube.ts');
	world.fail('');
	vi.stubGlobal('fetch', world.pretend);
	process.env.YOUTUBE_API_KEY = 'FAKE';
});

type Route = { GET: (event: object) => Promise<Response> };
const ROUTES = import.meta.glob('../../src/routes/api/**/+server.ts');
/** Asks a route as the server does. */
async function get(address: string, signedIn = false) {
	const url = new URL(address, 'http://localhost');
	const { GET } = (await ROUTES[`../../src/routes${url.pathname}/+server.ts`]!()) as Route;
	try {
		const res: Response = await GET({ url, locals: { session: signedIn ? session : undefined } });
		return { status: res.status, body: await res.json() };
	} catch (e) {
		return { status: (e as { status: number }).status, body: undefined };
	}
}
const said = (path: string) =>
	(
		description.paths as unknown as Record<
			string,
			{ get: { responses: Record<string, { content: Record<string, { schema: Shape }> }> } }
		>
	)[path]!.get.responses['200']!.content['application/json']!.schema;

describe('the API', () => {
	it('is described whole, and nothing is described that is not there', () => {
		const routes = readdirSync('src/routes/api', { recursive: true, encoding: 'utf8' })
			.filter((f) => f.endsWith('+server.ts'))
			.flatMap((f) =>
				[
					...readFileSync(`src/routes/api/${f}`, 'utf8').matchAll(
						/export const (GET|POST|PUT|DELETE)\b/g
					)
				].map(([, method]) => `${method} /api/${f.replace(/\/\+server\.ts$/, '')}`)
			);
		const described = Object.entries(description.paths).flatMap(([path, ops]) =>
			Object.keys(ops).map((m) => `${m.toUpperCase()} ${path}`)
		);
		expect(described.sort()).toEqual(routes.sort());
	});

	const video = 'pretend0001';
	it.each([
		'/api/videos?source=trending',
		'/api/videos?source=trending&categoryId=10',
		'/api/videos?source=search&q=valley',
		'/api/videos?source=channel&channelId=UCpretend000000000000002',
		'/api/videos?source=playlist&playlistId=PLpretend0003',
		`/api/video?id=${video}`,
		'/api/channel?id=UCpretend000000000000002',
		'/api/playlist?id=PLpretend0003',
		'/api/categories',
		`/api/comments?videoId=${video}`,
		`/api/replies?commentId=${video}-0`,
		'/api/suggest?q=val'
	])('%s answers what is described', async (address) => {
		const { status, body } = await get(address);
		expect(status).toBe(200);
		expect(wrong(body, said(address.split('?')[0]!))).toEqual([]);
		const list = Array.isArray(body) ? body : Object.values(body).find(Array.isArray);
		if (list) expect(list.length).toBeGreaterThan(0);
	});

	it.each(['/api/videos?source=liked', '/api/playlists', '/api/subscriptions'])(
		'%s is for whoever is signed in',
		async (address) => {
			expect((await get(address)).status).toBe(401);
			const { status, body } = await get(address, true);
			expect(status).toBe(200);
			expect(wrong(body, said(address.split('?')[0]!))).toEqual([]);
		}
	);

	it('leaves out Shorts and what was deleted, page after page', async () => {
		const seen: { id: string; title: string }[] = [];
		let token: string | undefined;
		do {
			const more = token ? `&pageToken=${token}` : '';
			const { body } = await get(
				`/api/videos?source=channel&channelId=UCpretend000000000000000${more}`
			);
			seen.push(...body.items);
			token = body.nextPageToken;
		} while (token);
		const { videos } = await import('../../dev/seed.ts');
		const whole = videos.filter((v) => v.uploads === 'UUpretend000000000000000');
		expect(whole.length).toBe(60);
		expect(new Set(seen.map((v) => v.id))).toEqual(
			new Set(whole.filter((v) => !v.short && v.snippet.title !== 'Deleted video').map((v) => v.id))
		);
	});

	it.each(['quota', 'broken', 'half'])('says so when YouTube is %s', async (how) => {
		world.fail(how);
		expect((await get(`/api/video?id=${video}`)).status).toBe(502);
		expect((await get('/api/videos?source=trending')).body.items).toEqual([]);
	});

	it('has none of what is not there', async () => {
		for (const what of ['video', 'channel', 'playlist'])
			expect((await get(`/api/${what}?id=nothing`)).status, what).toBe(404);
	});
});
