// Read-only inventory: no documents, indexes or collections are modified.
require('dotenv').config({ path: require('path').join(__dirname, '../.env'), quiet: true });
const mongoose = require('mongoose');

(async () => {
    if (!process.env.MONGO_URI) { console.log('No MONGO_URI configured; no live inventory performed.'); return; }
    try {
        await mongoose.connect(process.env.MONGO_URI.trim(), { autoIndex: false, autoCreate: false, serverSelectionTimeoutMS: 5000 });
        for (const name of ['travelrequests', 'travelbookings', 'expenses', 'reimbursements', 'bookingproposals']) {
            const group = name === 'travelrequests' ? { billingType: '$billingType', status: '$status' } : { status: '$status', paymentStatus: '$paymentStatus' };
            const counts = await mongoose.connection.db.collection(name).aggregate([{ $group: { _id: group, count: { $sum: 1 } } }], { maxTimeMS: 5000 }).toArray();
            console.log(JSON.stringify({ collection: name, counts }));
        }
    } catch (error) {
        console.error('Read-only inventory could not connect (' + error.name + '). No records were changed.');
        process.exitCode = 1;
    } finally { await mongoose.disconnect(); }
})();
