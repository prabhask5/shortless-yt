/**
 * @fileoverview One video by its ID: what the watch page shows of it.
 */
import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getVideoDetails } from '#lib/server/youtube.js';

export const GET: RequestHandler = async ({ url }) => {
	const id = url.searchParams.get('id');
	if (!id) throw error(400, 'Missing id parameter');
	if (id.length > 20) throw error(400, 'id too long');

	let video;
	try {
		video = (await getVideoDetails([id]))[0];
	} catch (err) {
		console.error('[API VIDEO] getVideoDetails FAILED for', id, ':', err);
		throw error(502, 'YouTube did not answer. Try again in a moment.');
	}
	if (!video) throw error(404, 'Video not found');
	return json(video, { headers: { 'Cache-Control': 'public, max-age=300' } });
};
