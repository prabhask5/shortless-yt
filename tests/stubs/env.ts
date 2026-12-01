// Stands in for SvelteKit's $env/dynamic/private and $env/dynamic/public in unit tests.
export const env = process.env as Record<string, string | undefined>;
