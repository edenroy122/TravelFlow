const Center = require('../models/costCenter.model');
const { money, fail } = require('./validation');
const { logAudit } = require('./auditLogger');

// Finance records the actual price. Reserve only any extra needed, never the full cost twice.
async function reserveBookingBudget(trip, requiredAmount, user, req, session) {
    const extra = money(Math.max(0, money(requiredAmount) - trip.reservedAmount));
    if (!extra) return 0;
    if (user.role !== 'Finance' || trip.billingType !== 'Company') fail('Only Finance can reserve additional company booking funds', 403);
    const center = await Center.findOneAndUpdate({ _id: trip.costCenter, status: 'Active', availableBudget: { $gte: extra } }, {
        $inc: { availableBudget: -extra },
        $push: { budgetHistory: { type: 'Reservation', amount: extra,
            reason: 'Additional reservation for actual booking costs on Travel Request ' + trip._id, updatedBy: user._id } }
    }, { returnDocument: 'after', session });
    if (!center) fail('Insufficient available Department Cost Center budget for the actual booking cost');
    center.availableBudget = money(center.availableBudget);
    await center.save({ session });
    const previousReserved = trip.reservedAmount;
    trip.reservedAmount = money(trip.reservedAmount + extra);
    await trip.save({ session });
    await logAudit({ actor: user._id, action: 'TRAVEL_REQUEST_BUDGET_INCREASED', entityType: 'TravelRequest', entityId: trip._id,
        details: { previousReserved, reservedAmount: trip.reservedAmount, additionalReservedAmount: extra }, req, session });
    return extra;
}

module.exports = reserveBookingBudget;
