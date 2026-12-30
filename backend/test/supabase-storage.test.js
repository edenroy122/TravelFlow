const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const h = require('./helpers/company');
const storage = require('../src/utils/documentStorage');
before(() => h.setup('supabase_storage'), { timeout: 600000 });
after(h.cleanup);

test('Supabase booking documents: upload, protected download, validation and rollback', async t => {
    const previous = Object.fromEntries(['UPLOAD_STORAGE', 'SUPABASE_URL', 'SUPABASE_SECRET_KEY', 'SUPABASE_STORAGE_BUCKET'].map(key => [key, process.env[key]]));
    Object.assign(process.env, { UPLOAD_STORAGE: 'supabase', SUPABASE_URL: 'https://storage.example.com', SUPABASE_SECRET_KEY: 'sb_secret_test', SUPABASE_STORAGE_BUCKET: 'booking-documents' });
    t.after(() => { for (const [key, value] of Object.entries(previous)) { if (value === undefined) delete process.env[key]; else process.env[key] = value; } });
    const objects = new Map();
    const calls = [];
    let publicBucket = false;
    t.mock.method(global, 'fetch', async (url, options) => {
        calls.push({ url, options });
        assert.equal(options.headers.apikey, 'sb_secret_test');
        assert.equal(options.headers.Authorization, undefined);
        const endpoint = new URL(url).pathname.replace('/storage/v1', '');
        if (endpoint.startsWith('/bucket/')) return Response.json({ public: publicBucket });
        if (options.method === 'DELETE') {
            for (const key of JSON.parse(options.body).prefixes) objects.delete(key);
            return Response.json([]);
        }
        const key = endpoint.replace(/^\/object\/(authenticated\/)?booking-documents\//, '');
        if (options.method === 'POST') {
            assert.equal(options.headers['x-upsert'], 'false');
            objects.set(key, Buffer.from(options.body));
            return Response.json({ Key: key });
        }
        return objects.has(key) ? new Response(objects.get(key), { headers: { 'Content-Type': 'application/pdf' } }) : Response.json({ statusCode: '404' }, { status: 400 });
    });
    const trip = await h.approve(await h.create());
    let booking;
    await t.test('stores both receipt fields remotely and retains their object keys', async () => {
        const result = await h.api('post', '/booking/create', 'Finance').field(h.bookingData(trip, 'Flight', { paymentReference: 'SUPABASE-PAY', paymentDate: h.day(0) }))
            .attach('confirmationDocument', h.pdf('flight'), 'ticket.pdf').attach('paymentReceipt', h.pdf('payment'), 'payment.pdf');
        assert.equal(result.status, 201, JSON.stringify(result.body));
        booking = result.body.booking;
        assert.match(booking.confirmationDocument, /^confirmations\/sb-/);
        assert.match(booking.paymentReceipt, /^confirmations\/sb-/);
        assert.deepEqual(objects.get(booking.confirmationDocument), h.pdf('flight'));
        assert.deepEqual(objects.get(booking.paymentReceipt), h.pdf('payment'));
    });
    await t.test('owner downloads exact PDF bytes; unrelated employees and guests never reach storage', async () => {
        for (const key of [booking.confirmationDocument, booking.paymentReceipt]) {
            const response = await h.api('get', '/files/' + key);
            assert.equal(response.status, 200);
            assert.deepEqual(response.body, objects.get(key));
            assert.match(response.headers['content-disposition'], /attachment/);
            assert.equal(response.headers['cache-control'], 'private, no-store');
            const count = calls.length;
            assert.equal((await h.api('get', '/files/' + key, 'OtherEmployee')).status, 403);
            assert.equal((await h.api('get', '/files/' + key).set('Authorization', '')).status, 401);
            assert.equal(calls.length, count);
        }
    });
    await t.test('missing remote objects return 404 rather than falling back to disk', async () => {
        assert.equal((await h.api('get', '/files/confirmations/sb-missing.pdf', 'Admin')).status, 404);
    });
    await t.test('spoofed PDF and oversized attachments are rejected before remote upload', async () => {
        const count = calls.length;
        const invalid = await h.api('post', '/booking/create', 'Finance').field(h.bookingData(trip, 'Hotel')).attach('confirmationDocument', Buffer.from('not a PDF'), 'fake.pdf');
        assert.equal(invalid.status, 400);
        const large = await h.api('post', '/booking/create', 'Finance').field(h.bookingData(trip, 'Hotel')).attach('confirmationDocument', Buffer.alloc(5 * 1024 * 1024 + 1), 'large.pdf');
        assert.equal(large.status, 400);
        assert.equal(calls.length, count);
    });
    await t.test('partially failed remote upload removes new objects but keeps existing receipts', async () => {
        const existing = new Set(objects.keys());
        // Fail the second upload of this request, not the first.
        const originalFetch = global.fetch;
        let uploads = 0;
        const mock = t.mock.method(global, 'fetch', async (url, options) => {
            if (options.method === 'POST' && ++uploads === 2) return Response.json({}, { status: 503 });
            return originalFetch(url, options);
        });
        const result = await h.api('post', '/booking/create', 'Finance').field(h.bookingData(trip, 'Hotel'))
            .attach('confirmationDocument', h.pdf('hotel'), 'hotel.pdf').attach('paymentReceipt', h.pdf('hotel-payment'), 'payment.pdf');
        mock.mock.restore();
        assert.equal(result.status, 503);
        assert.deepEqual(new Set(objects.keys()), existing);
        assert.equal(await h.Booking.countDocuments({ travelRequest: trip._id }), 1);
    });
    await t.test('database validation failure rolls back remote upload', async () => {
        const existing = new Set(objects.keys());
        const result = await h.api('post', '/booking/create', 'Finance').field(h.bookingData(trip, 'Hotel', { bookingAmount: '999999' })).attach('confirmationDocument', h.pdf('invalid budget'), 'hotel.pdf');
        assert.equal(result.status, 400);
        // Response-finish cleanup runs asynchronously.
        for (let i = 0; i < 20 && objects.size > existing.size; i++) await new Promise(resolve => setImmediate(resolve));
        assert.deepEqual(new Set(objects.keys()), existing);
    });
    await t.test('bucket setup refuses public buckets', async () => {
        publicBucket = true;
        await assert.rejects(storage.ensureBucket(), /must be private/);
        publicBucket = false;
        await storage.ensureBucket();
    });
    await t.test('image replacement uploads exact PNG bytes and preserves the payment record', async () => {
        const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=', 'base64');
        const result = await h.api('put', '/booking/' + booking._id, 'Finance').attach('paymentReceipt', png, 'receipt.png');
        assert.equal(result.status, 200, JSON.stringify(result.body));
        const saved = await h.Booking.findById(booking._id);
        assert.deepEqual(objects.get(saved.paymentReceipt), png);
        assert.equal(saved.paymentReference, booking.paymentReference);
        assert.equal(saved.paymentDate.toISOString(), booking.paymentDate);
    });
    await t.test('missing credentials fail explicitly without silently writing to local storage', async () => {
        const secret = process.env.SUPABASE_SECRET_KEY;
        const legacy = process.env.SUPABASE_SERVICE_ROLE_KEY;
        delete process.env.SUPABASE_SECRET_KEY;
        delete process.env.SUPABASE_SERVICE_ROLE_KEY;
        const count = calls.length;
        try { await assert.rejects(storage.put('confirmations/sb-config-test.pdf', h.pdf('config'), 'application/pdf'), error => error.status === 503 && /not configured/.test(error.message)); }
        finally {
            process.env.SUPABASE_SECRET_KEY = secret;
            if (legacy !== undefined) process.env.SUPABASE_SERVICE_ROLE_KEY = legacy;
        }
        assert.equal(calls.length, count);
    });
});
