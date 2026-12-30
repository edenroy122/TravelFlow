require('dotenv').config();
const { MongoMemoryReplSet } = require('mongodb-memory-server');
const mongoose = require('mongoose');
const crypto = require('crypto');
const seedDemo = require('./seed-demo');

(async () => {
    let replica;
    try {
        if (process.env.NODE_ENV === 'production') throw new Error('The demo server is for development only');
        process.env.NODE_ENV = 'development';
        process.env.JWT_SECRET = crypto.randomBytes(48).toString('hex');
        replica = await MongoMemoryReplSet.create({ replSet: { count: 1 }, binary: { version: '8.0.17' } });
        await mongoose.connect(replica.getUri('travelflow_demo'));
        await seedDemo(process.env.DEMO_PASSWORD, process.env.ADMIN_PASSWORD || process.env.DEMO_PASSWORD);
        const app = require('../src/app');
        const server = app.listen(Number(process.env.DEMO_PORT || 3001), '127.0.0.1', () => console.log('Disposable demo API ready on http://localhost:' + (process.env.DEMO_PORT || 3001) + '. Accounts: admin@demo.example, manager1@demo.example, employee1@demo.example, finance1@demo.example. Use your configured passwords.'));
        const stop = async () => { server.close(); await mongoose.disconnect(); await replica.stop(); process.exit(0); };
        process.on('SIGINT', stop); process.on('SIGTERM', stop);
    } catch (error) { console.error(error.message); await mongoose.disconnect(); if (replica) await replica.stop(); process.exitCode = 1; }
})();
