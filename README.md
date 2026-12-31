# Shortless YouTube

**YouTube without Shorts.** Two tools, one mission: completely erase YouTube Shorts from your experience.

Check it out at: [shortless.prabhas.io](https://shortless.prabhas.io)

Install the browser extension through the links below (more information about this extension later in the doc):

| Browser | Link                                                                                                            |
| ------- | --------------------------------------------------------------------------------------------------------------- |
| Chrome  | [Chrome Web Store](https://chromewebstore.google.com/detail/shortless-youtube/gbhekjekjjjepnnbbfipfbiobndblpaa) |
| Firefox | [Firefox Add-ons](https://addons.mozilla.org/en-US/firefox/addon/shortless-youtube/)                            |

> **[Read the Architecture Deep Dive →](ARCHITECTURE.md)** — caching strategy, smart revalidation, shorts detection pipeline, auth flow, quota optimizations, and system design decisions.

## Projects

### [PWA App](/) (root)

A standalone YouTube frontend that never shows Shorts by design. Built with SvelteKit, it proxies the YouTube Data API and filters out all short-form content server-side. Install it as a PWA on your phone to replace the YouTube app entirely.

#### What you get

- Trending videos, search, channels, playlists — all completely Shorts-free
- Google OAuth sign-in for a personalized experience
- **My Curated Feed** — signed-in home page showing a weighted-random mix of videos from across your entire subscription history (not just the most recent uploads). Rebuilt monthly, starts at a different random offset on every visit
- **Subscriptions** — chronological k-way merge of all your subscribed channels' recent uploads, with infinite scroll
- **Liked Videos** and **My Playlists** pages
- Dark mode that follows your system preference
- Installable as a PWA on iOS, Android, and desktop
- Channel pages with banner, profile, video grid, and sort options
- Video player with chapters, comments, and channel uploads sidebar
- YouTube-style loading skeletons for instant page transitions

#### Limitations compared to the YouTube app

- **YouTube Data API daily quota**: Google limits API usage to 10,000 units per day across all users. Under heavy usage, the app may hit this limit and show a "Daily Limit Reached" message until the quota resets at midnight Pacific Time. The official YouTube app has no such limit.
- **No notifications**: There are no push notifications for new uploads from subscribed channels.
- **No watch history**: The app does not track what you watch.
- **No live chat or premieres**: Live streams play but live chat is not available.
- **No community posts or stories**: Only videos are shown on channel pages.
- **No casting**: Chromecast and AirPlay are not supported.
- **No offline downloads**: Videos cannot be saved for offline viewing.
- **No picture-in-picture on iOS**: PiP depends on browser support and may not work in the PWA shell on all devices.
- **No ad-free playback**: Videos are embedded via YouTube's standard player, so ads play as normal. The app does not block or skip ads.

#### Why use it anyway

The app exists for one reason: a clean YouTube experience without Shorts. If you find Shorts distracting and want a focused way to browse long-form content — tutorials, podcasts, music, documentaries — this gives you that without needing to fight the algorithm. Signed-in users also get a curated feed that surfaces older videos from their subscriptions that the YouTube algorithm would never resurface. It works as a home screen app on your phone and feels native.

### [Browser Extension](extension/)

A Chrome/Firefox extension that removes all traces of Shorts from youtube.com. CSS injection, DOM cleanup, URL redirects — the full arsenal.

- Zero Shorts on the home page, search, subscriptions, channels, sidebar, notifications
- `/shorts/` URLs redirected to normal `/watch?v=` player
- No data collection, no external requests
- Works on desktop browsers

## Self-hosting

The app is one container (`Dockerfile`, port 3000, health check at `/api/health`); any host that builds a `Dockerfile` or runs a compose file works. `REDIS_URL` is optional but recommended: a cache shared across restarts saves much of the daily API quota. `docker-compose.yml` runs the app with a Redis of its own. The app needs a YouTube Data API key and Google OAuth credentials (`.env.example` lists every variable).

```bash
cp .env.example .env   # fill it in
docker compose up -d --build
```

On a server, put a reverse proxy with HTTPS in front of port 3000 (`APP_PORT=127.0.0.1:3000` keeps it off the network) and set `PUBLIC_APP_URL` to the public address. To use a Redis of your own, set `REDIS_URL` in `.env`; the bundled one is then simply unused. On a platform that builds the `Dockerfile` instead, give it the same variables and, optionally, `REDIS_URL`.

## Development

```bash
npm ci
npm run dev:pretend    # http://localhost:5173, on invented videos: no key, no Google project
```

Everything else is in [docs/development.md](docs/development.md).

## License

[MIT](LICENSE)
