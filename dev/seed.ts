// Invented channels, videos, playlists and comments: the same ones each time, enough of them to page through. Nobody
// in here exists.

const CHANNELS: [title: string, description: string, category: string][] = [
	['Slow Trains', 'Every line, from the front window.', '19'],
	['The Quiet Workshop', 'Making things out of wood, with few words.', '26'],
	['Harbour Kitchen', 'What a small boat brings in, and what to do with it.', '26'],
	['Maps & Margins', 'Old maps, and what was drawn in their corners.', '27'],
	['Night Garden', 'Plants that open after dark.', '15'],
	['Seven Bridges Band', 'Songs from a town with seven bridges.', '10'],
	['Lantern Science', 'Experiments you can do with a lamp and a jar.', '28'],
	['Two Left Boots', 'Long walks with short legs.', '19']
];
const ABOUT = [
	'the long way round',
	'in the rain',
	'explained slowly',
	'from start to finish',
	'what nobody told me',
	'with a borrowed camera',
	'before breakfast',
	'one year later',
	'and what went wrong',
	'without cutting anything'
];
const THINGS = [
	'A valley with one station',
	'The box with no screws',
	'Soup for eleven',
	'An island that moved',
	'The flower that waits',
	'Second song of the morning',
	'Light around a corner',
	'Forty kilometres of hedge',
	'A clock that runs backwards',
	'The smallest harbour'
];
const PEOPLE = ['Ada', 'Bram', 'Cleo', 'Dario', 'Edda', 'Finn', 'Greta', 'Hugo'];
const SAYS = [
	'I watched this twice and will again.',
	'The part with the gate is the best.',
	'Does anyone know where that is?',
	'My grandmother made it just like this.',
	'Thank you for not adding music.'
];
const EACH = 60;
const DAY = 86_400_000;
const LAST = Date.parse('2026-12-01T09:00:00Z');

/** A picture made of the words' own colours, so that nothing is fetched from anywhere. */
const picture = (n: number, words: string, w = 320, h = 180) => {
	const hue = (n * 47) % 360;
	const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="100%" height="100%" fill="hsl(${hue} 45% 35%)"/><circle cx="${w * 0.75}" cy="${h * 0.35}" r="${h * 0.2}" fill="hsl(${(hue + 40) % 360} 60% 65%)"/><text x="12" y="${h - 14}" font-family="sans-serif" font-size="${h / 9}" fill="#fff">${words.replace(/&/g, '&amp;')}</text></svg>`;
	return `data:image/svg+xml,${encodeURIComponent(svg)}`;
};
const pictures = (...of: Parameters<typeof picture>) => ({
	default: { url: picture(...of) },
	medium: { url: picture(...of) }
});

export const channels = CHANNELS.map(([title, description], c) => ({
	id: `UCpretend${String(c).padStart(15, '0')}`,
	uploads: `UUpretend${String(c).padStart(15, '0')}`,
	snippet: {
		title,
		description,
		publishedAt: new Date(LAST - (2000 + c * 100) * DAY).toISOString(),
		thumbnails: pictures(c, title[0], 88, 88)
	},
	statistics: {
		subscriberCount: String(1200 * (c + 1) ** 3),
		videoCount: String(EACH),
		viewCount: String(90_000 * (c + 1) ** 2)
	}
}));

export const videos = channels.flatMap((channel, c) =>
	Array.from({ length: EACH }, (_, i) => {
		const n = c * EACH + i;
		const short = i % 9 === 4; // a Short here and there, for the filter to find
		const gone = i % 40 === 33; // and one that was deleted
		const title = `${THINGS[(i + c) % THINGS.length]}, ${ABOUT[(i * 3 + Math.floor(i / 10) + c) % ABOUT.length]}`;
		return {
			id: `pretend${String(n).padStart(4, '0')}`,
			short,
			uploads: channel.uploads,
			category: CHANNELS[c][2],
			snippet: {
				title: gone ? 'Deleted video' : title,
				channelId: channel.id,
				channelTitle: channel.snippet.title,
				publishedAt: new Date(LAST - (i * 3 + c / 8) * DAY).toISOString(),
				description: `${title}.\n\n0:00 Beginning\n1:30 The middle\n3:10 The end\n\nEverything in this video is invented.`,
				liveBroadcastContent: 'none',
				thumbnails: pictures(n, title.split(',')[0])
			},
			contentDetails: { duration: short ? `PT${20 + (n % 35)}S` : `PT${4 + (n % 40)}M${n % 60}S` },
			statistics: {
				viewCount: String(1000 + ((n * 7919) % 900_000)),
				likeCount: String((n * 613) % 40_000)
			}
		};
	})
);

export const playlists = channels.map((channel, c) => ({
	id: `PLpretend${String(c).padStart(4, '0')}`,
	videos: videos.filter((v, i) => i % channels.length === c).map((v) => v.id),
	snippet: {
		title: `The best of ${channel.snippet.title}`,
		description: 'Picked by hand, in no order.',
		channelTitle: channel.snippet.title,
		channelId: channel.id,
		thumbnails: pictures(c + 90, `Best of ${channel.snippet.title}`)
	}
}));

export const categories = [
	['10', 'Music'],
	['15', 'Pets & Animals'],
	['19', 'Travel & Events'],
	['26', 'Howto & Style'],
	['27', 'Education'],
	['28', 'Science & Technology']
].map(([id, title]) => ({ id, snippet: { title, assignable: true } }));

/** `n` of them under one video or one comment. */
export const comments = (under: string, n: number) =>
	Array.from({ length: n }, (_, i) => ({
		id: `${under}-${i}`,
		snippet: {
			authorDisplayName: `@${PEOPLE[i % PEOPLE.length].toLowerCase()}`,
			authorProfileImageUrl: picture(i, PEOPLE[i % PEOPLE.length][0], 48, 48),
			textOriginal: SAYS[i % SAYS.length],
			likeCount: (i * 37) % 200,
			publishedAt: new Date(LAST - i * 3_600_000).toISOString()
		}
	}));
