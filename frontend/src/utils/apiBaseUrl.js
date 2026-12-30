// Accept either the API URL or the public backend root copied from Render.
export function normalizeApiBaseUrl(value) {
 const url = new URL(value.trim());
 if (!['http:', 'https:'].includes(url.protocol)) throw new Error('API URL must use HTTP or HTTPS');
 if (url.pathname === '/') url.pathname = '/api';
 return url.toString().replace(/\/+$/, '');
}
