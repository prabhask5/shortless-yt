// Unit tests for the server code, outside SvelteKit: its virtual modules ($lib, $env) are
// mapped to the source and to stubs that read process.env.
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const here = (p: string) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
	resolve: {
		alias: [
			{ find: '$lib', replacement: here('../src/lib') },
			{ find: '$env/dynamic/private', replacement: here('./stubs/env.ts') },
			{ find: '$env/dynamic/public', replacement: here('./stubs/env.ts') }
		]
	},
	test: {
		include: ['tests/unit/**/*.test.ts'],
		root: here('..'),
		environment: 'node',
		restoreMocks: true
	}
});
