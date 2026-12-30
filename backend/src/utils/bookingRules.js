const Booking = require('../models/travelBooking.model');
const Policy = require('../models/policyTier.model');
const Expense = require('../models/expense.model');
const User = require('../models/user.model');
const { fail, money, dateOnly, isFutureDate } = require('./validation');
const { hotelUnits, hotelOverlap } = require('./hotelStay');

const companyMethods = ['Corporate Card', 'Central Billing', 'Other'];
const classes = ['Economy', 'Premium Economy', 'Business'];
const isCompanyMethod = method => [...companyMethods, 'Company Paid'].includes(method);
const commitment = booking => booking.status !== 'Cancelled' ? booking.bookingAmount :
    booking.cancellationReconciled ? booking.retainedAmount : booking.paymentStatus === 'Paid' ? booking.bookingAmount : 0;

function authorizeBooking(user, trip) {
    if (user.role !== 'Finance') fail('Only Finance can manage company bookings', 403);
    if (trip.billingType !== 'Company') fail('Historical Employee Paid bookings are read-only', 409);
    if (trip.status !== 'Approved' || trip.managerStatus !== 'Approved' || trip.financeStatus !== 'Approved') fail('Bookings require a fully approved travel request');
}

function timestamp(value) {
    if (value instanceof Date && Number.isFinite(+value)) return value;
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})$/.test(value)) fail('Flight dates require ISO date and time with a timezone');
    dateOnly(value.slice(0, 10));
    const [hour, minute, second = '0'] = value.slice(11).split(/[:Z+-]/);
    if (Number(hour) > 23 || Number(minute) > 59 || Number(second) >= 60) fail('Invalid flight time');
    const date = new Date(value);
    if (!Number.isFinite(+date)) fail('Invalid flight date');
    return date;
}

<<<<<<< HEAD
=======
const travelDay = date => new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
}).format(date);

>>>>>>> 0ff9c8a (updated)
async function validateBooking(booking, trip, session) {
    if (trip.billingType !== 'Company') fail('Only Company Paid requests can be booked');
    if (!await User.exists({ _id: trip.requestedBy, role: 'Employee', status: 'Active' }).session(session)) fail('An active employee is required for booking');
    const policy = await Policy.findOne({ tier: trip.policyTier, status: 'Active' }).session(session);
    if (!policy) fail('Active travel policy not found');
    const policyFail = message => { const error = new Error(message); error.status = 400; error.code = 'OUT_OF_POLICY'; throw error; };
    const amount = money(booking.bookingAmount);
    if (amount <= 0) fail('Booking amount must be greater than zero');
    if (!companyMethods.includes(booking.paymentMethod)) fail('Choose an authorized company payment method');
    if (booking.paymentMethod === 'Other' && !booking.paymentArrangement?.trim()) fail('Describe the authorized company payment arrangement');
    if (!['Flight', 'Hotel'].includes(booking.bookingType)) fail('Booking type must be Flight or Hotel');
    if (!booking.provider?.trim() || !booking.bookingReference?.trim()) fail('Provider and booking reference are required');
    const bookingDate = booking.bookingDate instanceof Date ? booking.bookingDate : dateOnly(booking.bookingDate);
    if (!bookingDate || !Number.isFinite(+bookingDate) || isFutureDate(bookingDate)) fail('Booking date must be valid and cannot be in the future');
    const bookingDay = dateOnly(bookingDate.toISOString().slice(0,10));
<<<<<<< HEAD
    const inTrip = date => date >= trip.startDate && date < new Date(+trip.endDate + 86400000);
    if (booking.bookingType === 'Flight') {
        const source = (booking.source || trip.source).trim().toUpperCase();
        const destination = (booking.destination || trip.destination).trim().toUpperCase();
        if (!/^[A-Z]{3}$/.test(source) || !/^[A-Z]{3}$/.test(destination) || source === destination ||
            ![trip.source, trip.destination].includes(source) || ![trip.source, trip.destination].includes(destination)) fail('Flight route must be an outbound or return segment of the approved trip');
=======
    const startDay = trip.startDate.toISOString().slice(0,10);
    const endDay = trip.endDate.toISOString().slice(0,10);
    const inTrip = date => travelDay(date) >= startDay && travelDay(date) <= endDay;
    const approvedSource = trip.source.trim().toUpperCase();
    const approvedDestination = trip.destination.trim().toUpperCase();
    const others = await Booking.find({ travelRequest: trip._id, ...(booking._id ? { _id: { $ne: booking._id } } : {}) }).session(session);
    const active = others.filter(b => b.status === 'Confirmed');
    if (booking.bookingType === 'Flight') {
        const source = (booking.source || approvedSource).trim().toUpperCase();
        const destination = (booking.destination || approvedDestination).trim().toUpperCase();
        if (!/^[A-Z]{3}$/.test(source) || !/^[A-Z]{3}$/.test(destination) || source === destination ||
            !((source === approvedSource && destination === approvedDestination) || (source === approvedDestination && destination === approvedSource))) fail(`Flight route must match the approved trip: ${approvedSource} → ${approvedDestination} (outbound) or ${approvedDestination} → ${approvedSource} (return)`);
>>>>>>> 0ff9c8a (updated)
        booking.source = source; booking.destination = destination;
        if (!booking.flightNumber?.trim()) fail('Flight number is required');
        const rank = classes.indexOf(booking.flightClass);
        if (rank < 0 || rank > classes.indexOf(policy.flightClass) || rank > classes.indexOf(trip.flightClass)) policyFail('Flight class exceeds the approved policy');
        booking.departureDate = timestamp(booking.departureDate);
        booking.arrivalDate = timestamp(booking.arrivalDate);
<<<<<<< HEAD
        if (!inTrip(booking.departureDate) || !inTrip(booking.arrivalDate) || booking.arrivalDate <= booking.departureDate) fail('Flight times must be ordered and within approved travel dates');
        if (bookingDay > booking.departureDate) fail('Booking date cannot be after flight departure');
=======
        if (booking.arrivalDate <= booking.departureDate) fail('Flight arrival must be after departure');
        const outbound = source === approvedSource;
        const legDay = outbound ? startDay : endDay;
        if (travelDay(booking.departureDate) !== legDay || travelDay(booking.arrivalDate) !== legDay) {
            fail(`${outbound ? 'Outbound' : 'Return'} flight departure and arrival must be on the approved trip ${outbound ? 'start' : 'end'} date`);
        }
        if (!inTrip(booking.departureDate) || !inTrip(booking.arrivalDate)) fail('Flight times must be within approved travel dates');
        if (travelDay(bookingDate) > travelDay(booking.departureDate)) fail('Booking date cannot be after flight departure');
>>>>>>> 0ff9c8a (updated)
        booking.travelDate = booking.departureDate;
    } else {
        for (const field of ['checkInDate', 'checkOutDate']) {
            booking[field] = booking[field] instanceof Date ? booking[field] : dateOnly(booking[field]);
            if (!booking[field] || !inTrip(booking[field])) fail('Hotel dates must fall within approved travel dates');
        }
        const nights = (+booking.checkOutDate - +booking.checkInDate) / 86400000;
        if (nights < 0 || !Number.isInteger(nights)) fail('Hotel checkout must be on or after check-in');
        if (bookingDay > booking.checkInDate) fail('Booking date cannot be after hotel check-in');
        if (amount / hotelUnits(booking) > policy.maxHotelPerNight) policyFail('Hotel day-use or nightly rate exceeds the travel policy limit');
    }
<<<<<<< HEAD
    // Also protect edits that omit payment fields but change the booking date of a paid record.
    if (booking.paymentDate && bookingDate.toISOString().slice(0,10) > new Date(booking.paymentDate).toISOString().slice(0,10)) fail('Booking date cannot be after the payment date');
    const others = await Booking.find({ travelRequest: trip._id, ...(booking._id ? { _id: { $ne: booking._id } } : {}) }).session(session);
    const active = others.filter(b => b.status === 'Confirmed');
=======
    const confirmedFlights = active.filter(b => b.bookingType === 'Flight');
    if (booking.bookingType === 'Flight' && booking.status !== 'Cancelled') confirmedFlights.push(booking);
    const hotelBookings = active.filter(b => b.bookingType === 'Hotel');
    if (booking.bookingType === 'Hotel' && booking.status !== 'Cancelled') hotelBookings.push(booking);
    const outboundArrivals = confirmedFlights.filter(b => b.source?.trim().toUpperCase() === approvedSource).map(b => travelDay(b.arrivalDate));
    const returnDepartures = confirmedFlights.filter(b => b.source?.trim().toUpperCase() === approvedDestination).map(b => travelDay(b.departureDate));
    const latestOutboundArrival = outboundArrivals.sort().pop();
    const earliestReturnDeparture = returnDepartures.sort()[0];
    for (const hotel of hotelBookings) {
        if (latestOutboundArrival && travelDay(hotel.checkInDate) < latestOutboundArrival) fail('Hotel check-in must be on or after the outbound flight arrival date');
        if (earliestReturnDeparture && travelDay(hotel.checkOutDate) > earliestReturnDeparture) fail('Hotel check-out must be on or before the return flight departure date');
    }
    // Also protect edits that omit payment fields but change the booking date of a paid record.
    if (booking.paymentDate && bookingDate.toISOString().slice(0,10) > new Date(booking.paymentDate).toISOString().slice(0,10)) fail('Booking date cannot be after the payment date');
    if (booking.bookingType === 'Flight') {
        const otherFlights = active.filter(b => b.bookingType === 'Flight');
        if (booking.source === approvedDestination) {
            const outboundArrivals = otherFlights.filter(b => b.source?.trim().toUpperCase() === approvedSource).map(b => +b.arrivalDate);
            if (outboundArrivals.length && +booking.departureDate <= Math.max(...outboundArrivals)) fail('Return flight must depart after the outbound flight arrives');
        } else {
            const returnDepartures = otherFlights.filter(b => b.source?.trim().toUpperCase() === approvedDestination).map(b => +b.departureDate);
            if (returnDepartures.length && +booking.arrivalDate >= Math.min(...returnDepartures)) fail('Outbound flight must arrive before the return flight departs');
        }
    }
>>>>>>> 0ff9c8a (updated)
    if (active.some(b => booking.bookingType === 'Hotel' && b.bookingType === 'Hotel' && hotelOverlap(b, booking) ||
        booking.bookingType === 'Flight' && b.bookingType === 'Flight' && b.flightNumber === booking.flightNumber && +b.departureDate === +booking.departureDate)) fail('A booking already exists for these flight details or hotel dates', 409);
    const expenses = await Expense.find({ travelRequest: trip._id, booking: null, status: 'Approved' }).session(session);
    const otherCosts = expenses.reduce((sum, e) => sum + e.amount, 0);
    const limit = booking.bookingType === 'Flight' ? policy.maxFlightAmount : policy.maxHotelPerNight * trip.durationDays;
    if (money(others.filter(b => b.bookingType === booking.bookingType).reduce((sum, b) => sum + commitment(b), amount)) > money(limit)) policyFail('Bookings exceed the approved policy allowance for this category');

    // Keep forecasts for unbooked travel and meals; replace completed categories with actual costs.
    // Lower prices do not automatically release reserved funds; budget settlement is retired.
    const records = [...others, booking];
    const flights = records.filter(b => b.bookingType === 'Flight');
    const hotels = records.filter(b => b.bookingType === 'Hotel');
    const liveFlights = flights.filter(b => b.status !== 'Cancelled');
    const liveHotels = hotels.filter(b => b.status !== 'Cancelled');
    const expectedFlights = trip.flightEstimate > 0 ? trip.flightSegmentsExpected || 1 : 0;
    const flightForecast = flights.reduce((sum,b) => sum + commitment(b), 0) + (liveFlights.length < expectedFlights ?
        Math.max(0, trip.flightEstimate - liveFlights.reduce((sum,b) => sum + Number(b.bookingAmount), 0)) : 0);
    const bookedNights = liveHotels.reduce((sum,b) => sum + hotelUnits(b), 0);
    const hotelForecast = hotels.reduce((sum,b) => sum + commitment(b), 0) + Math.max(0, Math.max(1, trip.durationNights) - bookedNights) * trip.hotelNightlyRate;
    const foodCosts = expenses.filter(e => e.expenseCategory === 'Food').reduce((sum,e) => sum + e.amount, 0);
    const remainingCosts = otherCosts - foodCosts;
    return money(Math.max(records.reduce((sum,b) => sum + commitment(b), otherCosts),
        flightForecast + hotelForecast + Math.max(foodCosts, trip.dailyPerDiem * trip.durationDays) + remainingCosts));
}

module.exports = { companyMethods, isCompanyMethod, commitment, authorizeBooking, validateBooking, timestamp };
