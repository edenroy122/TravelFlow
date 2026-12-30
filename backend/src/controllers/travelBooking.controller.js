const mongoose = require('mongoose');
const Booking = require('../models/travelBooking.model');
const Trip = require('../models/travelRequest.model');
const Expense = require('../models/expense.model');
const User = require('../models/user.model');
const withOpenTrip = require('../utils/travelTransaction');
const { logAudit } = require('../utils/auditLogger');
const { fail, money, dateOnly, respondError, isFutureDate } = require('../utils/validation');
const { authorizeBooking, validateBooking } = require('../utils/bookingRules');
const { notify } = require('../utils/notifications');
const { bookingProgress } = require('../utils/companyFinance');
const reserveBookingBudget = require('../utils/bookingBudget');
const uploaded = (req, field) => req.files?.[field]?.[0] ? 'confirmations/' + req.files[field][0].filename : '';

const checkId = id => { if (!mongoose.isValidObjectId(id)) fail('Invalid Booking or Travel Request ID'); };
const populate = query => query.populate('bookedBy', 'name email department')
    .populate({ path: 'travelRequest', populate: [{ path: 'requestedBy', select: 'name email department' }, { path: 'costCenter', select: 'code name' }, { path: 'financeOwner', select: 'name status' }] })
    .populate('paymentVerifiedBy', 'name email').populate('history.updatedBy','name');
const writable = ['provider', 'bookingReference', 'bookingDate', 'source', 'destination', 'location', 'flightNumber', 'flightClass', 'departureDate', 'arrivalDate', 'checkInDate', 'checkOutDate', 'bookingAmount', 'paymentMethod', 'paymentArrangement', 'remarks', 'notes'];
const rejectFinancialFields = body => {
    if (['paymentStatus', 'paymentVerifiedBy', 'bookedBy', 'policyTier', 'bookingStatus', 'status', 'refundAmount', 'retainedAmount', 'cardNumber', 'cvv', 'proposal', 'proposalRevision'].some(key => body[key] !== undefined)) fail('Financial credentials, identity, proposal and status fields cannot be changed through the booking form');
};

// Older API clients may omit payment details; the booking form collects them in the same save.
function includePayment(booking, body, user) {
    if (body.paymentReference === undefined && body.paymentDate === undefined) return false;
    if (typeof body.paymentReference !== 'string' || !body.paymentReference.trim()) fail('Payment reference is required');
    const paymentDate = dateOnly(body.paymentDate);
    if (isFutureDate(paymentDate)) fail('Payment date cannot be in the future');
    if (paymentDate.toISOString().slice(0, 10) < new Date(booking.bookingDate).toISOString().slice(0, 10)) fail('Payment date cannot be before the booking date');
    const paymentReference = body.paymentReference.trim();
    if (booking.paymentStatus && booking.paymentStatus !== 'Pending') {
        if (booking.paymentReference !== paymentReference || +booking.paymentDate !== +paymentDate) fail('Recorded payment details cannot be changed');
        return false;
    }
    booking.paymentStatus = 'Paid';
    booking.paymentReference = paymentReference;
    booking.paymentDate = paymentDate;
    booking.paymentVerifiedBy = user._id;
    booking.history ||= [];
    booking.history.push({ action: 'Payment verified', updatedBy: user._id, details: { paymentDate, paymentReference } });
    return true;
}

const auditPayment = (booking, req, session) => logAudit({ actor: req.user._id, action: 'COMPANY_PAYMENT_VERIFIED',
    entityType: 'TravelBooking', entityId: booking._id,
    details: { amount: booking.bookingAmount, paymentReference: booking.paymentReference }, req, session });

const createBooking = async (req, res) => {
    try {
        checkId(req.body.travelRequest);
        const trip = await Trip.findById(req.body.travelRequest);
        if (!trip) fail('Travel Request not found', 404);
        authorizeBooking(req.user, trip);
        rejectFinancialFields(req.body);
        const result = await withOpenTrip(trip._id, req.user, async (current, session) => {
            authorizeBooking(req.user, current);
            const data = { travelRequest: current._id, bookedBy: req.user._id, bookingType: req.body.bookingType,
                workflowVersion: 3,
                bookingDate: req.body.bookingDate || new Date(), confirmationDocument: uploaded(req, 'confirmationDocument'), paymentReceipt: uploaded(req, 'paymentReceipt') };
            for (const key of writable) if (req.body[key] !== undefined) data[key] = req.body[key];
            data.bookingAmount = money(data.bookingAmount);
            const requiredBudget = await validateBooking(data, current, session);
            if (!data.confirmationDocument) fail('Upload a ticket or hotel confirmation before confirming the booking');
            const paymentRecorded = includePayment(data, req.body, req.user);
            const additionalReservedAmount = await reserveBookingBudget(current, requiredBudget, req.user, req, session);
            const [created] = await Booking.create([data], { session });
            await logAudit({ actor: req.user._id, action: 'BOOKING_CREATED', entityType: 'TravelBooking', entityId: created._id,
                details: { travelRequest: current._id, bookingAmount: created.bookingAmount, billingType: current.billingType }, req, session });
            if (paymentRecorded) await auditPayment(created, req, session);
            if (current.billingType === 'Company') await notify(current.requestedBy, 'Company booking confirmed', 'Finance recorded your ' + created.bookingType.toLowerCase() + ' booking' + (created.confirmationDocument ? ' and uploaded its confirmation.' : '.'), '/bookings', session);
            return { booking: created, additionalReservedAmount };
        });
        res.status(201).json({ message: 'Booking recorded', ...result });
    } catch (error) { respondError(res, error); }
};

const getAllBookings = async (req, res) => {
    try { const bookings = await populate(Booking.find()).sort({ createdAt: -1 }); res.json({ count: bookings.length, bookings }); }
    catch (error) { respondError(res, error); }
};
const getMyBookings = async (req, res) => {
    try {
        const trips = await Trip.find({ requestedBy: req.user._id }).select('_id');
        const bookings = await populate(Booking.find({ travelRequest: { $in: trips.map(t => t._id) } })).sort({ createdAt: -1 });
        res.json({ count: bookings.length, bookings });
    } catch (error) { respondError(res, error); }
};
const getIndividualBooking = async (req, res) => {
    try {
        checkId(req.params.id);
        const booking = await populate(Booking.findById(req.params.id));
        if (!booking) fail('Booking not found', 404);
        const employee = booking.travelRequest?.requestedBy?._id;
        const assigned = req.user.role === 'Manager' && await User.exists({ _id: employee, role: 'Employee', reportingManager: req.user._id });
        if (!['Admin', 'Finance'].includes(req.user.role) && String(employee) !== String(req.user._id) && !assigned) fail('Access denied', 403);
        res.json({ booking });
    } catch (error) { respondError(res, error); }
};

const getFinanceBookingQueue = async (req, res) => {
    try {
        const trips = await Trip.find({ billingType: 'Company', status: 'Approved', managerStatus: 'Approved', financeStatus: 'Approved', reconciled: { $ne: true } })
            .populate('requestedBy', 'name email department').populate('reportingManager', 'name email').populate('costCenter', 'code name availableBudget').populate('financeOwner', 'name status');
        const bookings = await Booking.find({ travelRequest: { $in: trips.map(t => t._id) } });
        const travelRequests = trips.map(trip => ({...trip.toObject(),...bookingProgress(trip,bookings)}))
            .filter(t => t.missingBookings.length || t.pendingConfirmations || t.pendingPayments);
        res.json({ count: travelRequests.length, travelRequests });
    } catch (error) { respondError(res, error); }
};

const mutateBooking = action => async (req, res) => {
    try {
        checkId(req.params.id);
        const existing = await Booking.findById(req.params.id);
        if (!existing) fail('Booking not found', 404);
        const result = await withOpenTrip(existing.travelRequest, req.user, async (trip, session) => {
            authorizeBooking(req.user, trip);
            let additionalReservedAmount = 0;
            let paymentRecorded = false;
            const current = await Booking.findById(existing._id).session(session);
            if (current.status === 'Cancelled') fail('Booking is already cancelled');
            if (action !== 'cancel' && await Expense.exists({ booking: current._id, status: { $in: ['Submitted', 'Approved'] } }).session(session)) fail('Review associated expenses before changing this booking');
            const previous = Object.fromEntries([...writable, 'confirmationDocument', 'status'].map(key => [key, current[key]]));
            if (action === 'cancel') {
                if (typeof req.body.reason !== 'string' || !req.body.reason.trim()) fail('Cancellation reason is required');
                current.status = current.bookingStatus = 'Cancelled';
                current.cancellationReason = req.body.reason.trim();
                current.cancelledBy = req.user._id;
                current.cancelledAt = new Date();
                current.cancellationDocument = req.file ? 'confirmations/' + req.file.filename : '';
            } else {
                rejectFinancialFields(req.body);
                if (req.body.travelRequest && String(req.body.travelRequest) !== String(trip._id) || req.body.bookingType && req.body.bookingType !== current.bookingType) fail('Travel request and booking type cannot be changed');
                if (current.paymentStatus !== 'Pending' && ['bookingAmount', 'paymentMethod'].some(key => req.body[key] !== undefined && String(req.body[key]) !== String(current[key]))) fail('Verified payment amounts and methods cannot be edited');
                for (const key of writable) if (req.body[key] !== undefined) current[key] = req.body[key];
                if (uploaded(req, 'confirmationDocument')) current.confirmationDocument = uploaded(req, 'confirmationDocument');
                if (uploaded(req, 'paymentReceipt')) current.paymentReceipt = uploaded(req, 'paymentReceipt');
                const requiredBudget = await validateBooking(current, trip, session);
                if (!current.confirmationDocument) fail('Upload booking confirmation evidence');
                paymentRecorded = includePayment(current, req.body, req.user);
                additionalReservedAmount = await reserveBookingBudget(trip, requiredBudget, req.user, req, session);
                if (uploaded(req, 'confirmationDocument') && trip.billingType === 'Company') await notify(trip.requestedBy, 'Booking confirmation uploaded', 'Your ticket or hotel confirmation is available to download.', '/bookings', session);
            }
            current.history.push({ action: action === 'cancel' ? 'Cancelled' : 'Updated', updatedBy: req.user._id, details: { previous } });
            await current.save({ session });
            if (paymentRecorded) await auditPayment(current, req, session);
            await logAudit({ actor: req.user._id, action: action === 'cancel' ? 'BOOKING_CANCELLED' : 'BOOKING_UPDATED', entityType: 'TravelBooking', entityId: current._id, req, session });
            return { booking: current, additionalReservedAmount };
        });
        res.json({ message: action === 'cancel' ? 'Booking cancelled; refund and reconciliation remain separate' : 'Booking updated', ...result });
    } catch (error) { respondError(res, error); }
};

const verifyCompanyPayment = async (req, res) => {
    try {
        checkId(req.params.id);
        const existing = await Booking.findById(req.params.id);
        if (!existing) fail('Booking not found', 404);
        const booking = await withOpenTrip(existing.travelRequest, req.user, async (trip, session) => {
            if (trip.billingType !== 'Company' || req.user.role !== 'Finance') fail('Only Finance can verify Company Paid payments', 403);
            const current = await Booking.findById(existing._id).session(session);
            if (current.status !== 'Confirmed' || current.paymentStatus !== 'Pending') fail('Only a confirmed booking with pending payment can be paid', 409);
            const paymentDate = dateOnly(req.body.paymentDate);
            if (isFutureDate(paymentDate)) fail('Payment date cannot be in the future');
            if (typeof req.body.paymentReference !== 'string' || !req.body.paymentReference.trim()) fail('Payment reference is required');
            current.paymentStatus = 'Paid';
            current.paymentReference = req.body.paymentReference.trim();
            current.paymentDate = paymentDate;
            current.paymentVerifiedBy = req.user._id;
            current.history.push({ action: 'Payment verified', updatedBy: req.user._id, details: { paymentDate, paymentReference: current.paymentReference } });
            await current.save({ session });
            await logAudit({ actor: req.user._id, action: 'COMPANY_PAYMENT_VERIFIED', entityType: 'TravelBooking', entityId: current._id, details: { amount: current.bookingAmount, paymentReference: current.paymentReference }, req, session });
            return current;
        });
        res.json({ message: 'Company payment recorded', booking });
    } catch (error) { respondError(res, error); }
};

const reconcileCancellation = async (req, res) => {
    try {
        checkId(req.params.id);
        const existing = await Booking.findById(req.params.id);
        if (!existing) fail('Booking not found', 404);
        const booking = await withOpenTrip(existing.travelRequest, req.user, async (trip, session) => {
            authorizeBooking(req.user, trip);
            const current = await Booking.findById(existing._id).session(session);
            if (current.status !== 'Cancelled' || current.cancellationReconciled) fail('An unreconciled cancellation is required', 409);
            if (!current.cancellationDocument && !req.file) fail('Upload supporting cancellation evidence');
            if (typeof req.body.remarks !== 'string' || !req.body.remarks.trim()) fail('Reconciliation remarks are required');
            const retained = money(req.body.retainedAmount);
            if (retained > current.bookingAmount) fail('Retained amount cannot exceed the booking');
            if (trip.billingType === 'Company' && current.paymentStatus === 'Pending' && retained > 0) fail('Record any company payment before cancelling a booking with a retained charge');
            const refunded = current.paymentStatus === 'Paid' ? money(current.bookingAmount - retained) : 0;
            if (refunded > 0) {
                const refundDate = dateOnly(req.body.refundDate);
                if (isFutureDate(refundDate) || refundDate.toISOString().slice(0, 10) < current.paymentDate.toISOString().slice(0, 10)) fail('Refund date must follow payment and cannot be in the future');
                if (!req.body.refundReference?.trim()) fail('Refund reference is required');
                current.refundReference = req.body.refundReference.trim();
                current.refundDate = refundDate;
                current.paymentStatus = 'Refunded';
            }
            current.refundAmount = refunded;
            current.retainedAmount = retained;
            current.cancellationReconciled = true;
            if (req.file) current.cancellationDocument = 'confirmations/' + req.file.filename;
            current.history.push({ action: 'Cancellation reconciled', updatedBy: req.user._id, details: { retainedAmount: retained, refundAmount: refunded, remarks: req.body.remarks } });
            await current.save({ session });
            await logAudit({ actor: req.user._id, action: 'BOOKING_CANCELLATION_RECONCILED', entityType: 'TravelBooking', entityId: current._id, details: { retainedAmount: retained, refundAmount: refunded }, req, session });
            return current;
        });
        res.json({ message: 'Cancellation reconciled', booking });
    } catch (error) { respondError(res, error); }
};

module.exports = { createBooking, getAllBookings, getMyBookings, getIndividualBooking, getFinanceBookingQueue,
    updateBooking: mutateBooking('update'), cancelBooking: mutateBooking('cancel'), verifyCompanyPayment, reconcileCancellation };
