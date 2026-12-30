const Trip = require('../models/travelRequest.model');
const Booking = require('../models/travelBooking.model');
const Expense = require('../models/expense.model');
const { money } = require('./validation');
const { hotelUnits } = require('./hotelStay');

const fullyApproved = trip => trip.status === 'Approved' && trip.managerStatus === 'Approved' && trip.financeStatus === 'Approved';
const paidCost = booking => {
    if (booking.status === 'Cancelled' && booking.cancellationReconciled) return booking.retainedAmount || 0;
    return ['Paid','Refunded'].includes(booking.paymentStatus) ? money(booking.bookingAmount - (booking.refundAmount || 0)) : 0;
};
function bookingProgress(trip, bookings) {
    const active = bookings.filter(b => String(b.travelRequest) === String(trip._id) && b.status === 'Confirmed');
    const flightCount = active.filter(b => b.bookingType === 'Flight').length;
    const expectedFlights = trip.flightEstimate > 0 ? trip.flightSegmentsExpected || 1 : 0;
    const hotelNights = active.filter(b => b.bookingType === 'Hotel').reduce((sum,b) => sum + (b.checkOutDate - b.checkInDate)/86400000,0);
    const hotelStayUnits = active.filter(b => b.bookingType === 'Hotel').reduce((sum,b) => sum + hotelUnits(b),0);
    const missingBookings = [];
    if (flightCount < expectedFlights) missingBookings.push('Flight');
    if (trip.hotelNightlyRate > 0 && hotelStayUnits < Math.max(1, trip.durationNights)) missingBookings.push('Hotel');
    return { missingBookings, flightCount, expectedFlights, hotelNights, hotelStayUnits, pendingConfirmations: active.filter(b => !b.confirmationDocument).length,
        pendingPayments: active.filter(b => b.paymentStatus === 'Pending').length };
}
async function loadCompanyFinance() {
    const trips = await Trip.find({billingType:'Company'}).lean();
    const ids = trips.map(t=>t._id);
    const [bookings,expenses] = await Promise.all([Booking.find({travelRequest:{$in:ids}}).lean(), Expense.find({travelRequest:{$in:ids},paymentMethod:'Company Paid',status:'Approved',booking:null}).lean()]);
    const totalSpending = money(bookings.reduce((sum,b)=>sum+paidCost(b),0)+expenses.reduce((sum,e)=>sum+e.amount,0));
    const queue = trips.filter(t=>fullyApproved(t)&&!t.reconciled).map(t=>({...t,...bookingProgress(t,bookings)}))
        .filter(t=>t.missingBookings.length||t.pendingConfirmations||t.pendingPayments);
    const categories = new Map();
    for (const [category,amount] of [...bookings.map(b=>[b.bookingType,paidCost(b)]),...expenses.map(e=>[e.expenseCategory,e.amount])]) {
        if (!amount) continue;
        const group=categories.get(category)||{_id:category,count:0,totalAmount:0}; group.count++; group.totalAmount=money(group.totalAmount+amount); categories.set(category,group);
    }
    return {trips,bookings,expenses,totalSpending,queue,spendingByCategory:[...categories.values()]};
}
function centerTotals(center, data) {
    const trips=data.trips.filter(t=>String(t.costCenter)===String(center._id));
    const ids=new Set(trips.map(t=>String(t._id)));
    return {reservedTravelBudget:money(trips.filter(t=>fullyApproved(t)&&!t.reconciled).reduce((sum,t)=>sum+t.reservedAmount,0)),
        actualTravelSpending:money(data.bookings.filter(b=>ids.has(String(b.travelRequest))).reduce((sum,b)=>sum+paidCost(b),0)+data.expenses.filter(e=>ids.has(String(e.travelRequest))).reduce((sum,e)=>sum+e.amount,0)),
        releasedUnusedBudget:money(trips.reduce((sum,t)=>sum+(t.releasedAmount||0),0))};
}
module.exports={fullyApproved,paidCost,bookingProgress,loadCompanyFinance,centerTotals};
