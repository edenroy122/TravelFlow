const { test, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const connectdb = require('../src/db/db');

let previousUri;
beforeEach(() => {
    previousUri = process.env.MONGO_URI;
    process.env.MONGO_URI = 'mongodb://test-user:private-password@db.invalid/travelflow_test';
});
afterEach(() => {
    if (previousUri === undefined) delete process.env.MONGO_URI;
    else process.env.MONGO_URI = previousUri;
});

test('connects using the trimmed configured URI and a bounded selection timeout', async (t) => {
    const uri = process.env.MONGO_URI;
    process.env.MONGO_URI = ` ${uri} `;
    const connect = t.mock.method(mongoose, 'connect', async () => {});
    t.mock.method(console, 'log', () => {});
    await connectdb();
    assert.deepEqual(connect.mock.calls[0].arguments, [uri, { serverSelectionTimeoutMS: 10000 }]);
});

test('rejects missing and invalid URI schemes before contacting MongoDB', async (t) => {
    const connect = t.mock.method(mongoose, 'connect', async () => {});
    for (const uri of ['', '  ', 'https://db.invalid']) {
        process.env.MONGO_URI = uri;
        await assert.rejects(connectdb(), /MONGO_URI/);
    }
    assert.equal(connect.mock.callCount(), 0);
});

test('authentication and URI parsing errors fail immediately without exposing secrets', async (t) => {
    let failure;
    const connect = t.mock.method(mongoose, 'connect', async () => { throw failure; });
    for (const [error, expected] of [
        [Object.assign(new Error('bad auth ' + process.env.MONGO_URI), { code: 18 }), /Authentication failed/],
        [Object.assign(new Error('Cannot parse ' + process.env.MONGO_URI), { name: 'MongoParseError' }), /Invalid MONGO_URI/]
    ]) {
        failure = error;
        await assert.rejects(connectdb(), (caught) => {
            assert.match(caught.message, expected);
            assert.ok(!caught.message.includes('private-password'));
            assert.equal(caught.cause, error);
            return true;
        });
    }
    assert.equal(connect.mock.callCount(), 2);
});

test('retries a temporary DNS failure and recovers', async (t) => {
    let attempts = 0;
    const connect = t.mock.method(mongoose, 'connect', async () => {
        if (++attempts === 1) throw new Error('querySrv ECONNREFUSED db.invalid');
    });
    const warning = t.mock.method(console, 'warn', () => {});
    t.mock.method(console, 'log', () => {});
    await connectdb();
    assert.equal(connect.mock.callCount(), 2);
    assert.match(warning.mock.calls[0].arguments[0], /DNS lookup/);
});

test('stops after three unavailable-server attempts with safe actionable diagnostics', async (t) => {
    const failure = Object.assign(new Error('Cannot connect to ' + process.env.MONGO_URI), { name: 'MongooseServerSelectionError' });
    const connect = t.mock.method(mongoose, 'connect', async () => { throw failure; });
    const warning = t.mock.method(console, 'warn', () => {});
    await assert.rejects(connectdb(), (caught) => {
        assert.match(caught.message, /Atlas.*Network Access/);
        assert.ok(!caught.message.includes('private-password'));
        return true;
    });
    assert.equal(connect.mock.callCount(), 3);
    assert.equal(warning.mock.callCount(), 2);
    assert.ok(warning.mock.calls.every(call => !call.arguments[0].includes('private-password')));
});
