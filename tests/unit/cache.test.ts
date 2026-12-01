import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const redis = vi.hoisted(() => ({ store: new Map<string, unknown>(), set: vi.fn() }));
vi.mock('$lib/server/redis.js', () => ({
	redisGet: async (k: string) => redis.store.get(k),
	redisSet: redis.set,
	redisMGet: async (keys: string[]) =>
		new Map(keys.filter((k) => redis.store.has(k)).map((k) => [k, redis.store.get(k)]))
}));

const MIN = 60_000;
let cache: Awaited<typeof import('$lib/server/cache.js')>['publicCache'];

beforeEach(async () => {
	vi.useFakeTimers();
	vi.setSystemTime(new Date('2026-06-01T00:00:00Z'));
	redis.store.clear();
	redis.set.mockReset();
	vi.resetModules();
	cache = (await import('$lib/server/cache.js')).publicCache;
});
afterEach(() => {
	cache.destroy();
	vi.useRealTimers();
});

describe('TTLCache', () => {
	it('is fresh for the TTL, then stale but served, then gone at three times the TTL', () => {
		cache.set('k', 'v', 10 * MIN);
		expect(cache.get('k')).toBe('v');
		expect(cache.isFresh('k')).toBe(true);

		vi.advanceTimersByTime(10 * MIN + 1);
		expect(cache.get('k')).toBe('v');
		expect(cache.isFresh('k')).toBe(false);

		vi.advanceTimersByTime(20 * MIN);
		expect(cache.get('k')).toBeUndefined();
	});

	it('writes through to Redis, namespaced, for twice the TTL', () => {
		cache.set('k', { a: 1 }, 10 * MIN);
		expect(redis.set).toHaveBeenCalledWith('pub:k', { a: 1 }, 20 * MIN);
	});

	it('refresh makes stale data fresh again without changing it', () => {
		cache.set('k', 'v', 10 * MIN);
		vi.advanceTimersByTime(15 * MIN);
		cache.refresh('k', 10 * MIN);
		expect(cache.isFresh('k')).toBe(true);
		expect(cache.get('k')).toBe('v');
	});

	it('falls back to Redis and promotes the value to memory', async () => {
		redis.store.set('pub:k', 'from-redis');
		expect(await cache.getWithRedis('k', MIN)).toBe('from-redis');
		redis.store.clear();
		expect(cache.get('k')).toBe('from-redis');
		expect(cache.isFresh('k')).toBe(true);
	});

	it('batch-warms only the keys memory does not have', async () => {
		cache.set('a', 1, MIN);
		redis.store.set('pub:b', 2);
		const got = await cache.warmBatchFromRedis([
			{ key: 'a', ttlMs: MIN },
			{ key: 'b', ttlMs: MIN },
			{ key: 'c', ttlMs: MIN }
		]);
		expect(Object.fromEntries(got)).toEqual({ a: 1, b: 2 });
		expect(cache.get('b')).toBe(2);
	});

	it('misses in both layers', async () => {
		expect(await cache.getWithRedis('none', MIN)).toBeUndefined();
	});
});
