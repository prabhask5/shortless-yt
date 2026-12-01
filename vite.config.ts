import adapter from '@sveltejs/adapter-node';
import tailwindcss from '@tailwindcss/vite';
import { withPwa } from '@vite-pwa/sveltekit';
import { defineConfig } from 'vite';

export default defineConfig({
	plugins: [
		tailwindcss(),
		// withPwa runs sveltekit() with the first argument (SvelteKit 3 has no svelte.config.js)
		// and adds the service worker with the second.
		...withPwa(
			{
				adapter: adapter(),
				csp: {
					directives: {
						'default-src': ['self'],
						'script-src': ['self'],
						'style-src': ['self', 'unsafe-inline'],
						'img-src': [
							'self',
							'https://*.ytimg.com',
							'https://*.ggpht.com',
							'https://*.googleusercontent.com',
							'data:'
						],
						'frame-src': ['https://www.youtube.com'],
						'connect-src': ['self'],
						'font-src': ['self'],
						'worker-src': ['self'],
						'form-action': ['self'],
						'base-uri': ['self'],
						'object-src': ['none']
					}
				}
			},
			{
				registerType: 'prompt',
				manifest: {
					name: 'Shortless',
					short_name: 'Shortless',
					description: 'Watch videos without Shorts',
					theme_color: '#0f0f0f',
					background_color: '#0f0f0f',
					display: 'standalone',
					orientation: 'portrait',
					scope: '/',
					start_url: '/',
					icons: [
						{
							src: '/icon-192.png',
							sizes: '192x192',
							type: 'image/png'
						},
						{
							src: '/icon-512.png',
							sizes: '512x512',
							type: 'image/png'
						},
						{
							src: '/icon-maskable-512.png',
							sizes: '512x512',
							type: 'image/png',
							purpose: 'maskable'
						}
					]
				},
				generateSW: {
					globPatterns: ['client/**/*.{js,css,ico,png,svg,webp,woff,woff2}'],
					inlineWorkboxRuntime: true,
					// The plugin always adds prerendered/**, and nothing here is prerendered.
					globStrict: false
				}
			}
		)
	]
});
