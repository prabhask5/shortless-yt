# Shortless YouTube

Context for anyone, person or AI, who works on this code. `README.md` is for users; [`ARCHITECTURE.md`](ARCHITECTURE.md) explains every part of the system in depth (read the section for what you change); `docs/development.md` has the commands. This file holds the rules.

## Layout

| Path                                     | What                                                                                                                                                                                                                                 |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `src/lib/server/`                        | Everything that talks to the outside: `youtube.ts` (API client, caching, revalidation, feeds), `cache.ts` (L1/L2 TTL cache), `redis.ts`, `shorts.ts` (Shorts and broken-video filters), `auth.ts` (OAuth, session cookies), `env.ts` |
| `src/hooks.server.ts`                    | Per-IP rate limit for `/api/*`, session hydration and silent token refresh                                                                                                                                                           |
| `src/routes/`                            | Pages (`+page.server.ts` loads, mostly streamed) and `api/` endpoints                                                                                                                                                                |
| `src/lib/components/`, `src/lib/stores/` | UI                                                                                                                                                                                                                                   |
| `extension/`                             | The browser extension (own `package.json`, built by `extension/build.js`)                                                                                                                                                            |
| `tests/`                                 | Vitest unit tests (`unit/`), the image test, `ci.toml`                                                                                                                                                                               |
| `dev/`                                   | Redis for local development                                                                                                                                                                                                          |

## Rules

- **Quota is the budget.** Every new YouTube call goes through `youtubeApiFetch` (quota exhaustion fails fast for everyone), gets a cache entry with a TTL from the table in ARCHITECTURE.md, and gets a head check if it is a list that can be revalidated cheaply.
- **Shorts detection fails open for the probe, closed for duration.** A failed or rate-limited probe keeps the video and is never cached; anything 60 s or shorter is always removed. Never cache a probe result that is not a 200 or a 303.
- **Redis is optional and best-effort.** Nothing may fail or wait because Redis is down or not configured.
- **Configuration is read lazily** (`env.ts` thunks). Nothing reads the environment at import time: the image must build and start without secrets.
- **Tests live in `tests/`**, and every test file must be matched by a stage in `tests/ci.toml` (the CI sync check fails otherwise). Server logic is tested with Vitest against fakes of Redis and `fetch`; never call YouTube or Google from a test.
- **The extension makes no network requests and stores nothing.** Keep its permissions to `declarativeNetRequest` and `*.youtube.com`.
- Update ARCHITECTURE.md in the same pull request as a change to how something works; it is read by people evaluating the project and must stay true.
- `npm run format:check`, `npm run lint`, `npm run check`, `npx knip` and `npm test` must pass; the pre-push hook runs the first three.

## Outside programs

- **YouTube Data API v3**: `search` returns snippets only, so every search needs a second call for details; `videos.list?myRating=like` needs OAuth; a `403` whose body says `quotaExceeded` means the daily quota (reset at midnight Pacific) is gone.
- **youtube.com**: `HEAD /shorts/<id>` answers 200 for a Short and 303 for a regular video (`redirect: 'manual'`). Rate limiting shows up as 429.
- **YouTube's web app** (for the extension): `yt-navigate-start` / `yt-navigate-finish` events carry the target URL; Polymer components break if their nodes are removed, so the extension hides them instead.
- SvelteKit 3 with adapter-node, Svelte 5, Vite 8, Vitest 5, Node 22, Redis via `redis` 5. SvelteKit 3: config lives in `vite.config.ts` (through `withPwa`), `$lib` is `#lib` (`imports` in `package.json`), env variables are declared in `src/env.ts` and read from `$app/env/private`, and `redirect()` to another origin needs `{ external: [...] }`.
