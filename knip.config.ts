import type { KnipConfig } from 'knip';

const config: KnipConfig = {
	entry: ['src/**/*.ts', 'src/**/*.svelte'],
	project: ['src/**/*.ts', 'src/**/*.svelte'],
	ignoreDependencies: ['tailwindcss'],
	// SvelteKit 3's modules ($app/state, $app/env/private, …) and generated route types
	// (./$types) come from its Vite plugin and its parent tsconfig, which knip doesn't read.
	ignoreUnresolved: [/^\$app\//, /\/\$types$/]
};

export default config;
