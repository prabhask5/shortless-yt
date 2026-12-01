import { describe, expect, it, vi } from 'vitest';

vi.mock('#lib/server/redis.js', () => ({ isRedisAvailable: () => false }));

describe('GET /api/health', () => {
	it('is ok and uncached, and says whether Redis is connected', async () => {
		const { GET } = await import('../../src/routes/api/health/+server.js');
		const res = await (GET as unknown as () => Response)();
		expect(res.status).toBe(200);
		expect(res.headers.get('cache-control')).toBe('no-store');
		expect(await res.json()).toEqual({ status: 'ok', redis: false });
	});
});
