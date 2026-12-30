const mongoose = require('mongoose');
const TravelRequest = require('../models/travelRequest.model');
const { fail } = require('./validation');
const { assertFinanceOwner } = require('./financeOwnership');

// Writing the parent serializes booking/expense changes and preserves historical closure locks.
module.exports = async (id, financeUser, work) => {
    const session = await mongoose.startSession();
    let result;
    try {
        await session.withTransaction(async () => {
            const trip = await TravelRequest.findOneAndUpdate({
                _id: id, billingType: 'Company', status: 'Approved', managerStatus: 'Approved', financeStatus: 'Approved',
                reconciled: { $ne: true }
            }, { $inc: { financialVersion: 1 } }, { returnDocument: 'after', session });
            if (!trip) fail('An open, fully approved Company Paid travel request is required. Historical Employee Paid records are read-only.', 409);
            assertFinanceOwner(trip, financeUser);
            result = await work(trip, session);
        });
        return result;
    } finally { await session.endSession(); }
};
