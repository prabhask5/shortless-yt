// Unit tests for the server code, outside SvelteKit: $app/env/private is
// mapped to a stub that reads process.env.
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const here = (p: string) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
	resolve: {
		alias: [{ find: '$app/env/private', replacement: here('./stubs/env.ts') }]
	},
	test: {
		include: ['tests/unit/**/*.test.ts'],
		root: here('..'),
		environment: 'node',
		restoreMocks: true
	}
});
