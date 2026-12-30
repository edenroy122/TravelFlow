const fs = require('node:fs/promises');
const path = require('node:path');
const UPLOAD_ROOT = process.env.UPLOAD_DIR ? path.resolve(process.env.UPLOAD_DIR) : path.resolve(__dirname, '../../uploads');
const storageError = message => Object.assign(new Error(message), { status: 503 });
const provider = () => process.env.UPLOAD_STORAGE || (process.env.NODE_ENV === 'test' ? 'local' : 'supabase');
const isRemote = key => key.split('/').at(-1).startsWith('sb-');
const safeKey = key => {
    if (!/^(confirmations|receipts)\/[a-zA-Z0-9_-]+\.(pdf|png|jpe?g|webp)$/.test(key)) throw Object.assign(new Error('Invalid document path'), { status: 400 });
    return key;
};
function config() {
    const url = process.env.SUPABASE_URL?.trim().replace(/\/+$/, '');
    const key = process.env.SUPABASE_SECRET_KEY?.trim() || process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
    const bucket = process.env.SUPABASE_STORAGE_BUCKET?.trim() || 'booking-documents';
    if (!url || !key) throw storageError('Document storage is not configured. Set SUPABASE_URL and SUPABASE_SECRET_KEY on the backend.');
    let parsed;
    try { parsed = new URL(url); } catch { throw storageError('Invalid SUPABASE_URL'); }
    if (parsed.protocol !== 'https:' || parsed.pathname !== '/' || parsed.username || parsed.password || parsed.search || parsed.hash) throw storageError('SUPABASE_URL must be an HTTPS project origin');
    if (!/^[a-zA-Z0-9_-]+$/.test(bucket)) throw storageError('Invalid SUPABASE_STORAGE_BUCKET');
    if (key.startsWith('sb_publishable_')) throw storageError('Storage requires a server secret key, not a publishable key');
    const headers = { apikey: key, ...(!key.startsWith('sb_secret_') ? { Authorization: `Bearer ${key}` } : {}) };
    return { url: `${url}/storage/v1`, bucket, headers };
}
async function storageRequest(endpoint, options = {}) {
    const { url, headers } = config();
    try { return await fetch(url + endpoint, { ...options, headers: { ...headers, ...options.headers }, signal: AbortSignal.timeout(30000) }); }
    catch { throw storageError('Document storage could not be reached. Please try again.'); }
}
async function put(key, buffer, contentType) {
    safeKey(key);
    if (!isRemote(key)) {
        if (provider() !== 'local') throw storageError('Invalid document storage provider');
        await fs.mkdir(path.dirname(path.join(UPLOAD_ROOT, key)), { recursive: true });
        await fs.writeFile(path.join(UPLOAD_ROOT, key), buffer, { flag: 'wx' });
        return;
    }
    const { bucket } = config();
    const response = await storageRequest(`/object/${bucket}/${key}`, { method: 'POST', headers: { 'Content-Type': contentType, 'x-upsert': 'false', 'Cache-Control': 'no-store' }, body: buffer });
    if (!response.ok) throw storageError('Document upload failed. Check the Supabase private bucket and backend storage credentials.');
    await response.arrayBuffer();
}
async function remove(key) {
    safeKey(key);
    if (!isRemote(key)) return fs.unlink(path.join(UPLOAD_ROOT, key)).catch(error => { if (error.code !== 'ENOENT') throw error; });
    const { bucket } = config();
    const response = await storageRequest(`/object/${bucket}`, { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ prefixes: [key] }) });
    if (!response.ok) throw storageError('Document cleanup failed');
    await response.arrayBuffer();
}
async function download(key) {
    safeKey(key);
    const { bucket } = config();
    const response = await storageRequest(`/object/authenticated/${bucket}/${key}`);
    if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        if (response.status === 404 || Number(body.statusCode) === 404 || body.code === 'NoSuchKey') throw Object.assign(new Error('File not found'), { status: 404 });
        throw storageError('Document download failed. Please try again.');
    }
    return response;
}
async function ensureBucket() {
    const { bucket } = config();
    const existing = await storageRequest(`/bucket/${bucket}`);
    if (existing.ok) {
        if ((await existing.json()).public !== false) throw storageError('The document bucket must be private. Disable Public bucket in Supabase Storage.');
        return;
    }
    const error = await existing.json().catch(() => ({}));
    if (existing.status !== 404 && Number(error.statusCode) !== 404 && error.code !== 'NoSuchBucket') throw storageError('Cannot inspect Supabase bucket. Check backend credentials.');
    const created = await storageRequest('/bucket', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: bucket, name: bucket, public: false, file_size_limit: 5 * 1024 * 1024, allowed_mime_types: ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'] }) });
    if (!created.ok) throw storageError('Could not create the private document bucket');
    await created.arrayBuffer();
}
module.exports = { UPLOAD_ROOT, provider, isRemote, put, remove, download, ensureBucket };
