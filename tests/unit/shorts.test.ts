import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { VideoItem } from '#lib/types.js';

const redis = vi.hoisted(() => ({ store: new Map<string, unknown>(), mset: vi.fn() }));
vi.mock('#lib/server/redis.js', () => ({
	redisMGet: async (keys: string[]) =>
		new Map(keys.filter((k) => redis.store.has(k)).map((k) => [k, redis.store.get(k)])),
	redisMSet: redis.mset
}));

// Fresh module per test: the in-memory cache is module state.
const load = async () => {
	vi.resetModules();
	return import('#lib/server/shorts.js');
};

const video = (id: string, duration: string, extra: Partial<VideoItem> = {}): VideoItem => ({
	id,
	title: `Video ${id}`,
	thumbnailUrl: `https://i.ytimg.com/vi/${id}/mqdefault.jpg`,
	channelId: 'UC1',
	channelTitle: 'Channel',
	viewCount: '1000',
	publishedAt: '2026-01-01T00:00:00Z',
	duration,
	...extra
});

/** fetch answering each /shorts/<id> HEAD with the status in `statuses` (default 303). */
function stubProbe(statuses: Record<string, number>) {
	const fetch = vi.fn(async (url: string) => {
		const id = url.split('/shorts/')[1];
		return new Response(null, { status: statuses[id] ?? 303 });
	});
	vi.stubGlobal('fetch', fetch);
	return fetch;
}

beforeEach(() => {
	redis.store.clear();
	redis.mset.mockReset();
	vi.unstubAllGlobals();
});

describe('parseDurationSeconds', () => {
	it.each([
		['PT45S', 45],
		['PT1M30S', 90],
		['PT1H', 3600],
		['PT1H2M3S', 3723],
		['P0D', 0],
		['', 0],
		['garbage', 0]
	])('%s is %i seconds', async (iso, seconds) => {
		const { parseDurationSeconds } = await load();
		expect(parseDurationSeconds(iso)).toBe(seconds);
	});
});

describe('filterOutShorts', () => {
	it('removes videos of a minute or less without asking YouTube', async () => {
		const fetch = stubProbe({});
		const { filterOutShorts } = await load();
		const out = await filterOutShorts([video('a', 'PT59S'), video('b', 'PT1M')]);
		expect(out).toEqual([]);
		expect(fetch).not.toHaveBeenCalled();
	});

	it('keeps videos over three minutes and live streams without asking', async () => {
		const fetch = stubProbe({});
		const { filterOutShorts } = await load();
		const live = video('live', 'P0D', { viewCount: '50' });
		const out = await filterOutShorts([video('long', 'PT10M'), live]);
		expect(out.map((v) => v.id)).toEqual(['long', 'live']);
		expect(fetch).not.toHaveBeenCalled();
	});

	it('asks YouTube about 61–180 s videos: 200 is a Short, 303 is not', async () => {
		const fetch = stubProbe({ short: 200, regular: 303 });
		const { filterOutShorts } = await load();
		const out = await filterOutShorts([video('short', 'PT2M'), video('regular', 'PT2M')]);
		expect(out.map((v) => v.id)).toEqual(['regular']);
		expect(fetch).toHaveBeenCalledWith(
			'https://www.youtube.com/shorts/short',
			expect.objectContaining({ method: 'HEAD', redirect: 'manual' })
		);
	});

	it('remembers answers, in memory and in Redis', async () => {
		const fetch = stubProbe({ s: 200 });
		const { filterOutShorts } = await load();
		await filterOutShorts([video('s', 'PT2M'), video('r', 'PT2M')]);
		await filterOutShorts([video('s', 'PT2M'), video('r', 'PT2M')]);
		expect(fetch).toHaveBeenCalledTimes(2);
		expect(redis.mset).toHaveBeenCalledWith([
			{ key: 'short:s', value: true, ttlMs: 7 * 24 * 3600 * 1000 },
			{ key: 'short:r', value: false, ttlMs: 7 * 24 * 3600 * 1000 }
		]);
	});

	it('uses Redis answers instead of asking again', async () => {
		redis.store.set('short:s', true);
		redis.store.set('short:r', false);
		const fetch = stubProbe({});
		const { filterOutShorts } = await load();
		const out = await filterOutShorts([video('s', 'PT2M'), video('r', 'PT2M')]);
		expect(out.map((v) => v.id)).toEqual(['r']);
		expect(fetch).not.toHaveBeenCalled();
	});

	it('keeps a video when YouTube rate-limits, and asks again next time', async () => {
		const fetch = stubProbe({ x: 429 });
		const { filterOutShorts } = await load();
		expect((await filterOutShorts([video('x', 'PT2M')])).map((v) => v.id)).toEqual(['x']);
		await filterOutShorts([video('x', 'PT2M')]);
		expect(fetch).toHaveBeenCalledTimes(2);
		expect(redis.mset).not.toHaveBeenCalled();
	});

	it('keeps a video when the probe fails', async () => {
		vi.stubGlobal(
			'fetch',
			vi.fn(async () => Promise.reject(new Error('offline')))
		);
		const { filterOutShorts } = await load();
		expect(await filterOutShorts([video('x', 'PT2M')])).toHaveLength(1);
	});

	it('asks at most ten at a time', async () => {
		let inFlight = 0;
		let most = 0;
		vi.stubGlobal(
			'fetch',
			vi.fn(async () => {
				most = Math.max(most, ++inFlight);
				await new Promise((r) => setTimeout(r, 5));
				inFlight--;
				return new Response(null, { status: 303 });
			})
		);
		const { filterOutShorts } = await load();
		const many = Array.from({ length: 25 }, (_, i) => video(`v${i}`, 'PT2M'));
		expect(await filterOutShorts(many)).toHaveLength(25);
		expect(most).toBe(10);
	});
});

describe('filterOutBrokenVideos', () => {
	it('keeps a normal video', async () => {
		const { filterOutBrokenVideos } = await load();
		expect(filterOutBrokenVideos([video('a', 'PT5M')])).toHaveLength(1);
	});

	it.each([
		['deleted', { title: 'Deleted video' }],
		['private', { title: 'Private video' }],
		['untitled', { title: '' }],
		['no thumbnail', { thumbnailUrl: '' }],
		['upcoming', { liveBroadcastContent: 'upcoming' as const }],
		['no views', { viewCount: '0' }],
		['no duration', { duration: '' }]
	])('drops a %s video', async (_, extra) => {
		const { filterOutBrokenVideos } = await load();
		expect(filterOutBrokenVideos([video('a', 'PT5M', extra)])).toEqual([]);
	});

	it('keeps a live stream with no duration', async () => {
		const { filterOutBrokenVideos } = await load();
		expect(
			filterOutBrokenVideos([video('a', 'P0D', { liveBroadcastContent: 'live' })])
		).toHaveLength(1);
	});
});
