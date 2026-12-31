/**
 * @fileoverview One channel by its ID: the head of the channel page. Its videos are `/api/videos?source=channel`.
 */
import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getChannelDetails } from '#lib/server/youtube.js';

export const GET: RequestHandler = async ({ url }) => {
	const id = url.searchParams.get('id');
	if (!id) throw error(400, 'Missing id parameter');
	if (id.length > 30) throw error(400, 'id too long');

	let channel;
	try {
		channel = (await getChannelDetails([id]))[0];
	} catch (err) {
		console.error('[API CHANNEL] getChannelDetails FAILED for', id, ':', err);
		throw error(502, 'YouTube did not answer. Try again in a moment.');
	}
	if (!channel) throw error(404, 'Channel not found');
	return json(channel, { headers: { 'Cache-Control': 'public, max-age=300' } });
};
