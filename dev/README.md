# dev/

- `pretend-youtube.ts` answers what the app asks of YouTube, from the invented channels, videos, playlists and comments of `seed.ts`: `npm run dev:pretend`. The unit tests use both.
- `compose.yml` is for Redis:

`compose.yml` starts what local development can use besides the app itself: Redis, for the L2 cache, on `127.0.0.1:6379` (data is not kept between restarts).

```bash
docker compose -f dev/compose.yml up -d
echo 'REDIS_URL=redis://127.0.0.1:6379/0' >> .env
docker compose -f dev/compose.yml down
```
