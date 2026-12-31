/**
 * @fileoverview The signed-in user's own playlists: the library page.
 */
import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getMyPlaylists } from '#lib/server/youtube.js';

export const GET: RequestHandler = async ({ locals }) => {
	if (!locals.session) throw error(401, 'Authentication required');
	try {
		const result = await getMyPlaylists(locals.session.accessToken, locals.session.channelId);
		return json({ playlists: result }, { headers: { 'Cache-Control': 'private, max-age=60' } });
	} catch (err) {
		console.error('[API PLAYLISTS] getMyPlaylists FAILED:', err);
		throw error(502, 'YouTube did not answer. Try again in a moment.');
	}
};
