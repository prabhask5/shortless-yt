/**
 * @fileoverview The channels the signed-in user is subscribed to.
 */
import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getSubscriptions } from '#lib/server/youtube.js';

export const GET: RequestHandler = async ({ url, locals }) => {
	if (!locals.session) throw error(401, 'Authentication required');
	const pageToken = url.searchParams.get('pageToken') ?? undefined;
	if (pageToken && pageToken.length > 200) throw error(400, 'pageToken too long');

	try {
		const result = await getSubscriptions(
			locals.session.accessToken,
			locals.session.channelId,
			pageToken
		);
		return json(
			{ channels: result.items, nextPageToken: result.pageInfo.nextPageToken },
			{ headers: { 'Cache-Control': 'private, max-age=60' } }
		);
	} catch (err) {
		console.error('[API SUBSCRIPTIONS] getSubscriptions FAILED:', err);
		throw error(502, 'YouTube did not answer. Try again in a moment.');
	}
};
