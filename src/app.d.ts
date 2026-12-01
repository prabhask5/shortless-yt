/// <reference types="@unplugin-pwa/core/vanillajs" />

declare global {
	namespace App {
		interface Locals {
			session: {
				accessToken: string;
				refreshToken: string;
				expiresAt: number;
				channelId: string;
			} | null;
		}
	}
}

export {};
