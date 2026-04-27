import type { Handle } from '@sveltejs/kit';
import { randomBytes } from 'crypto';

export const handle: Handle = async ({ event, resolve }) => {
	// Generate a unique nonce for this request
	const nonce = randomBytes(16).toString('base64');
	
	// Store nonce in locals so it can be used in templates if needed
	event.locals.cspNonce = nonce;

	// Pass the nonce to SvelteKit so it adds it to inline scripts
	const response = await resolve(event, {
		transformPageChunk: ({ html }) => {
			// Add nonce to any inline scripts in the HTML
			return html.replace(/<script/g, `<script nonce="${nonce}"`);
		}
	});

	// Strict Content Security Policy to prevent DOM-based XSS (CWE-79)
	// Uses nonce for legitimate inline scripts, blocks injected scripts
	response.headers.set(
		'Content-Security-Policy',
		[
			"default-src 'self'",
			`script-src 'self' 'nonce-${nonce}' https://cdn.jsdelivr.net https://unpkg.com`,
			"style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
			"font-src 'self' https://fonts.gstatic.com data:",
			"img-src 'self' data: https:",
			"connect-src 'self' wss: https:",
			"frame-ancestors 'none'",
			"base-uri 'self'",
			"form-action 'self'",
			"object-src 'none'"
		].join('; ')
	);

	// Additional security headers
	response.headers.set('X-Content-Type-Options', 'nosniff');
	response.headers.set('X-Frame-Options', 'DENY');
	response.headers.set('X-XSS-Protection', '1; mode=block');
	response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');

	return response;
};
