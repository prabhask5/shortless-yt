/**
 * @fileoverview The API's description, in OpenAPI. `tests/unit/api.test.ts` holds it to the routes there are and to
 * what they answer.
 */
import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import description from './openapi.json' with { type: 'json' };

export const GET: RequestHandler = () => json(description);
