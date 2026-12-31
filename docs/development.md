# Developing Shortless YouTube

`CLAUDE.md` covers the architecture and the rules; this page covers the commands.

## Prerequisites

| Tool                   | Version                                     | Why                                                                                            |
| ---------------------- | ------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Node                   | 22 (`.node-version`; `engine-strict` is on) | the app and the extension                                                                      |
| Docker                 | 24+                                         | Redis in `dev/`, and the image test (both optional)                                            |
| A Google Cloud project |                                             | a YouTube Data API v3 key, and an OAuth client for sign-in (not for the invented videos below) |

## Setup

```bash
git clone https://github.com/prabhask5/shortless-yt && cd shortless-yt
git config core.hooksPath .githooks   # the pre-push checks (skip if your global git config sets it)
npm ci
npm run dev:pretend                   # http://localhost:5173, on invented videos: no key and no internet
```

**With the real YouTube** you need a key, and an OAuth client to sign in:

```bash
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
npm run dev            # http://localhost:5173, asks the real YouTube
npm run dev:pretend    # the same on invented videos (dev/seed.ts), the same ones each time
PRETEND=quota npm run dev:pretend   # and when YouTube fails: quota, broken, half or slow
npm run build && node build   # the production server on :3000
```

On invented videos everything works but what is Google's own: nobody can sign in, and the player, which is YouTube's, says that there is no such video.

What the pages show there is as JSON too: `curl localhost:5173/api/openapi.json` says what can be asked for, for example `curl 'localhost:5173/api/videos?source=search&q=valley'`.

The browser extension is separate:

```bash
cd extension && npm ci && npm run build   # dist-chrome/ and dist-firefox/, load them unpacked
```

## Tests

```bash
npm test               # Vitest unit tests in tests/unit/ (Redis is faked and YouTube pretended; no API key needed)
standards run image    # the production image starts, is healthy and runs as non-root (needs Docker)
npm run validate       # svelte-check, ESLint and knip
```

Every test lives in `tests/` and is found and run by itself; nothing lists it. With [`standards`](https://github.com/prabhask5/standards#on-your-computer) installed, `standards suites` shows what is run, and `standards check` runs the format, the lint and the tests your change can affect, as the pre-push hook does before every push (skip it once with `git push --no-verify`).

`npm run format` fixes formatting.

## CI and deploys

Pull requests are tested by [prabhask5/standards](https://github.com/prabhask5/standards), which finds this repository's tests: format, lint, types, unused code, the unit tests, the extension and the image. `ci / required` must pass before merging. The app deploys as a container, rebuilt from the `Dockerfile` (or `docker-compose.yml`, with its Redis) after every merge to `main`. The extension is released to the stores with `extension/release.js`.
