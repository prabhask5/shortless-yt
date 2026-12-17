# Developing Shortless YouTube

`CLAUDE.md` covers the architecture and the rules; this page covers the commands.

## Prerequisites

| Tool                   | Version                                     | Why                                                        |
| ---------------------- | ------------------------------------------- | ---------------------------------------------------------- |
| Node                   | 22 (`.node-version`; `engine-strict` is on) | the app and the extension                                  |
| Docker                 | 24+                                         | Redis in `dev/`, and the image test (both optional)        |
| A Google Cloud project |                                             | a YouTube Data API v3 key, and an OAuth client for sign-in |

## Setup

```bash
git clone https://github.com/prabhask5/shortless-yt && cd shortless-yt
git config core.hooksPath .githooks   # the pre-push checks (skip if your global git config sets it)
npm ci
cp .env.example .env                  # then fill in the key, the OAuth client and AUTH_SECRET
```

For sign-in, add `http://localhost:5173/api/auth/callback` as an authorized redirect URI of the OAuth client.

## Local infrastructure (`dev/`)

Optional: Redis for the L2 cache, so caching behaves as in production.

```bash
docker compose -f dev/compose.yml up -d
echo 'REDIS_URL=redis://127.0.0.1:6379/0' >> .env
```

## Running it

```bash
npm run dev            # http://localhost:5173
npm run build && node build   # the production server on :3000
```

The browser extension is separate:

```bash
cd extension && npm ci && npm run build   # dist-chrome/ and dist-firefox/, load them unpacked
```

## Tests

```bash
npm test               # Vitest unit tests in tests/unit/ (Redis and fetch are faked; no API key needed)
tests/image.test.sh    # the production image starts, is healthy and runs as non-root (needs Docker)
npm run validate       # svelte-check, ESLint and knip
```

Every test lives in `tests/`, and `tests/ci.toml` says which CI stage runs it. A new test file must match a stage's `covers`, or CI fails.

Before every push, `.githooks/pre-push` runs the quick checks from `tests/ci.toml` (`[quick]`): Prettier, ESLint and svelte-check. To skip it once, use `git push --no-verify`. `npm run format` fixes formatting.

## CI and deploys

Pull requests run the shared pipeline from [prabhask5/standards](https://github.com/prabhask5/standards): `static`, `unit`, `build`, `extension` and `image`. `ci / required` must pass before merging. The app deploys as a container, rebuilt from the `Dockerfile` (or `docker-compose.yml`, with its Redis) after every merge to `main`. The extension is released to the stores with `extension/release.js`.
