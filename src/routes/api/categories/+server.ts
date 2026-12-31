/**
 * @fileoverview The categories trending videos can be narrowed to: the chips on the home page.
 */
import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getVideoCategories } from '#lib/server/youtube.js';

export const GET: RequestHandler = async () => {
	try {
		return json(await getVideoCategories(), {
			headers: { 'Cache-Control': 'public, max-age=300' }
		});
	} catch (err) {
		console.error('[API CATEGORIES] getVideoCategories FAILED:', err);
		throw error(502, 'YouTube did not answer. Try again in a moment.');
	}
};
