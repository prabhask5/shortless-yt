// Stands in for SvelteKit's $app/env/private in unit tests: the variables of src/env.ts, read
// from process.env when the module is imported (tests set them first, then import).
export const YOUTUBE_API_KEY = process.env.YOUTUBE_API_KEY;
export const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID;
export const GOOGLE_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET;
export const AUTH_SECRET = process.env.AUTH_SECRET;
export const PUBLIC_APP_URL = process.env.PUBLIC_APP_URL;
