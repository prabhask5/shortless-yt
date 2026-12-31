// YouTube, pretended: `npm run dev:pretend` loads this before the app, and whatever the app would ask of YouTube is
// answered from dev/seed.ts. No key, no Google project and no internet. It answers as the real one was seen to
// (CLAUDE.md § Outside programs), and fails on request:
//
//   PRETEND=quota npm run dev:pretend     # the day's quota is used up
//   PRETEND=broken | half | slow          # an error of its own, an answer cut off, three seconds for each
import { categories, channels, comments, playlists, videos } from './seed.ts';

const real = globalThis.fetch;
const answer = (body: unknown, status = 200) =>
	new Response(typeof body === 'string' ? body : JSON.stringify(body), { status });
const refusal = (status: number, reason: string) =>
	answer({ error: { code: status, message: reason, errors: [{ reason }] } }, status);

/** How it fails, or '' when it is well. */
let trouble = process.env.PRETEND ?? '';
export const fail = (how: string) => void (trouble = how);

/** The page of a list that was asked for, with the token of the next. */
function page<T>(all: T[], q: URLSearchParams, most = 50) {
	const from = Number(q.get('pageToken')?.slice(1) ?? 0);
	const n = Math.min(most, Number(q.get('maxResults') ?? 5));
	return {
		items: all.slice(from, from + n),
		pageInfo: { totalResults: all.length, resultsPerPage: n },
		...(from + n < all.length ? { nextPageToken: `p${from + n}` } : {})
	};
}
const byId = <T extends { id: string }>(all: T[], q: URLSearchParams) => {
	const ids = (q.get('id') ?? '').split(',');
	return ids.flatMap((id) => all.find((x) => x.id === id) ?? []);
};
/** What a search finds: any of the three. */
type Found = { id: string; snippet: { title: string; channelTitle?: string } };
const listed = (p: (typeof playlists)[number]) => ({
	...p,
	contentDetails: { itemCount: p.videos.length }
});

const asks: Record<string, (q: URLSearchParams) => object> = {
	videos: (q) => {
		if (q.has('id')) return page(byId(videos, q), q);
		if (q.get('myRating') === 'like')
			return page(
				videos.filter((_, i) => i % 5 === 0),
				q
			);
		const kind = q.get('videoCategoryId');
		const all = videos.filter((v) => !kind || v.category === kind);
		return page(
			all.toSorted((a, b) => Number(b.statistics.viewCount) - Number(a.statistics.viewCount)),
			q
		);
	},
	channels: (q) => {
		const all = q.get('mine') ? channels.slice(0, 1) : byId(channels, q);
		const whole = (c: (typeof channels)[number]) => ({
			...c,
			contentDetails: { relatedPlaylists: { uploads: c.uploads } }
		});
		return page(all.map(whole), q);
	},
	playlists: (q) => page((q.get('mine') ? playlists : byId(playlists, q)).map(listed), q),
	playlistItems: (q) => {
		const id = q.get('playlistId');
		const list = playlists.find((p) => p.id === id);
		const all = list
			? byId(videos, new URLSearchParams({ id: list.videos.join() }))
			: videos.filter((v) => v.uploads === id);
		if (!all.length) return refusal(404, 'playlistNotFound');
		const item = (v: (typeof videos)[number]) => ({
			snippet: { ...v.snippet, resourceId: { videoId: v.id } }
		});
		return page(all.map(item), q);
	},
	search: (q) => {
		const kinds = (q.get('type') ?? 'video').split(',');
		const words = (q.get('q') ?? '').toLowerCase().split(/\s+/).filter(Boolean);
		const has = (x: Found) =>
			words.some((w) =>
				`${x.snippet.title} ${x.snippet.channelTitle ?? ''}`.toLowerCase().includes(w)
			);
		const found = (kind: string, all: Found[]) =>
			kinds.includes(kind)
				? all.filter(has).map(({ id, snippet }) => ({
						id: { kind: `youtube#${kind}`, [`${kind}Id`]: id },
						snippet
					}))
				: [];
		const of = q.get('channelId');
		return page(
			[
				...found('channel', channels),
				...found('playlist', playlists),
				...found(
					'video',
					videos.filter((v) => !of || v.snippet.channelId === of)
				)
			],
			q
		);
	},
	videoCategories: () => ({ items: categories }),
	commentThreads: (q) => {
		const id = q.get('videoId') ?? '';
		const at = videos.findIndex((v) => v.id === id);
		if (at < 0) return refusal(404, 'videoNotFound');
		if (at % 11 === 10) return refusal(403, 'commentsDisabled');
		const thread = (c: object & { id: string }, i: number) => ({
			id: c.id,
			snippet: { topLevelComment: c, totalReplyCount: i % 4 === 0 ? 3 : 0 }
		});
		return page(comments(id, 130).map(thread), q, 100);
	},
	comments: (q) => page(comments(q.get('parentId') ?? '', 3), q, 100),
	subscriptions: (q) => {
		const of = q.get('forChannelId');
		const all = channels.filter((c) => !of || c.id === of);
		const one = (c: (typeof channels)[number]) => ({
			snippet: { ...c.snippet, resourceId: { channelId: c.id } }
		});
		return page(all.map(one), q);
	}
};

/** Answers as YouTube, or as nobody: whatever else is asked for goes out as ever. */
export async function pretend(input: string | URL | Request, init?: RequestInit) {
	const url = new URL(input instanceof Request ? input.url : input);
	const { hostname, pathname, searchParams: q } = url;
	const shorts = hostname === 'www.youtube.com' ? /^\/shorts\/(.+)/.exec(pathname) : null;
	const suggests = hostname === 'suggestqueries-clients6.youtube.com';
	const api = hostname === 'www.googleapis.com' ? /^\/youtube\/v3\/(\w+)$/.exec(pathname) : null;
	if (!shorts && !suggests && !api) return real(input, init);
	if (trouble === 'slow') await new Promise((go) => setTimeout(go, 3000));
	if (trouble === 'broken') return refusal(500, 'backendError');
	if (trouble === 'half') return answer('{"items": [{"id": "pret');
	if (shorts) {
		const is = videos.find((v) => v.id === shorts[1])?.short;
		return new Response(
			null,
			is ? { status: 200 } : { status: 303, headers: { location: '/watch' } }
		);
	}
	if (suggests) {
		const begin = (q.get('q') ?? '').toLowerCase();
		const all = [...new Set(videos.map((v) => v.snippet.title.split(',')[0].toLowerCase()))];
		const some = all.filter((t) => t.includes(begin)).map((t) => [t, 0]);
		return answer(`window.google.ac.h(${JSON.stringify([begin, some, {}])})`);
	}
	if (trouble === 'quota') return refusal(403, 'quotaExceeded');
	const ask = asks[api![1]!];
	const said = ask ? ask(q) : refusal(404, 'notFound');
	return said instanceof Response ? said : answer(said);
}

globalThis.fetch = pretend;
// What .env has otherwise. Signing in needs Google itself, so nobody is signed in here.
process.env.YOUTUBE_API_KEY ||= 'FAKE-pretend';
process.env.AUTH_SECRET ||= 'FAKE-pretend-secret-of-thirty-two-characters';
process.env.PUBLIC_APP_URL ||= 'http://localhost:5173';
