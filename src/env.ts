// The environment variables the server reads, for SvelteKit to expose from `$app/env/private`.
// Every one is read when the app starts and may be missing then: the image must start without
// secrets. `#lib/server/env.ts` fails loudly when a missing one is first needed.
import { defineEnvVars } from '@sveltejs/kit/env';

const optional = (value: string | undefined) => value || undefined;

export const variables = defineEnvVars({
	YOUTUBE_API_KEY: { schema: optional, description: 'YouTube Data API v3 key' },
	GOOGLE_CLIENT_ID: { schema: optional, description: 'Google OAuth client ID' },
	GOOGLE_CLIENT_SECRET: { schema: optional, description: 'Google OAuth client secret' },
	AUTH_SECRET: { schema: optional, description: 'Secret that signs and encrypts session cookies' },
	PUBLIC_APP_URL: {
		schema: optional,
		description: 'The public URL of the app, for OAuth redirects'
	}
});
