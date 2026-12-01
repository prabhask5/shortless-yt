import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('#lib/server/redis.js', () => ({
	redisGet: async () => undefined,
	redisSet: () => {},
	redisMGet: async () => new Map(),
	redisMSet: () => {},
	isRedisAvailable: () => false
}));

const apiVideo = (id: string) => ({
	id,
	snippet: {
		title: `Title ${id}`,
		channelId: 'UC1',
		channelTitle: 'Chan',
		publishedAt: '2026-01-01T00:00:00Z',
		description: 'd',
		liveBroadcastContent: 'none',
		thumbnails: {
			medium: { url: `https://i/${id}/m.jpg` },
			default: { url: `https://i/${id}/d.jpg` }
		}
	},
	contentDetails: { duration: 'PT4M2S' },
	statistics: { viewCount: '12', likeCount: '3' }
});

let calls: URL[];
beforeEach(() => {
	process.env.YOUTUBE_API_KEY = 'FAKE-key';
	calls = [];
	vi.resetModules();
	vi.stubGlobal(
		'fetch',
		vi.fn(async (url: string) => {
			const u = new URL(url);
			calls.push(u);
			const ids = (u.searchParams.get('id') ?? '').split(',').filter(Boolean);
			return Response.json({ items: ids.map(apiVideo) });
		})
	);
});

describe('getVideoDetails', () => {
	it('normalizes the API resource', async () => {
		const { getVideoDetails } = await import('#lib/server/youtube.js');
		expect(await getVideoDetails(['abc'])).toEqual([
			{
				id: 'abc',
				title: 'Title abc',
				thumbnailUrl: 'https://i/abc/m.jpg',
				channelId: 'UC1',
				channelTitle: 'Chan',
				viewCount: '12',
				publishedAt: '2026-01-01T00:00:00Z',
				duration: 'PT4M2S',
				description: 'd',
				likeCount: '3',
				liveBroadcastContent: 'none'
			}
		]);
		expect(calls[0].pathname).toBe('/youtube/v3/videos');
		expect(calls[0].searchParams.get('key')).toBe('FAKE-key');
	});

	it('asks in batches of 50 and only for what is not cached', async () => {
		const { getVideoDetails } = await import('#lib/server/youtube.js');
		const ids = Array.from({ length: 120 }, (_, i) => `v${i}`);
		expect(await getVideoDetails(ids)).toHaveLength(120);
		expect(calls.map((u) => u.searchParams.get('id')!.split(',').length)).toEqual([50, 50, 20]);

		calls = [];
		await getVideoDetails(['v1', 'v2', 'new']);
		expect(calls.map((u) => u.searchParams.get('id'))).toEqual(['new']);
	});

	it('stops calling the API once the daily quota is exhausted', async () => {
		vi.stubGlobal(
			'fetch',
			vi.fn(
				async () =>
					new Response('{"error":{"errors":[{"reason":"quotaExceeded"}]}}', { status: 403 })
			)
		);
		const yt = await import('#lib/server/youtube.js');
		await expect(yt.getVideoDetails(['a'])).rejects.toThrow();
		expect(yt.isQuotaExhausted()).toBe(true);
		await expect(yt.getVideoDetails(['b'])).rejects.toThrow();
		expect(fetch).toHaveBeenCalledTimes(1);
	});
});
