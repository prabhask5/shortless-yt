/**
 * @fileoverview One playlist by its ID: the head of the playlist page. Its videos are `/api/videos?source=playlist`.
 */
import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getPlaylist } from '#lib/server/youtube.js';

export const GET: RequestHandler = async ({ url }) => {
	const id = url.searchParams.get('id');
	if (!id) throw error(400, 'Missing id parameter');
	if (id.length > 50) throw error(400, 'id too long');

	let playlist;
	try {
		playlist = await getPlaylist(id);
	} catch (err) {
		console.error('[API PLAYLIST] getPlaylist FAILED for', id, ':', err);
		throw error(502, 'YouTube did not answer. Try again in a moment.');
	}
	if (!playlist) throw error(404, 'Playlist not found');
	return json(playlist, { headers: { 'Cache-Control': 'public, max-age=300' } });
};
