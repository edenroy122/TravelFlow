const mongoose = require('mongoose');
const Expense = require('../models/expense.model');
const Booking = require('../models/travelBooking.model');
const Policy = require('../models/policyTier.model');
const User = require('../models/user.model');
const withOpenTrip = require('../utils/travelTransaction');
const { logAudit } = require('../utils/auditLogger');
const { fail, money, dateOnly, isFutureDate, respondError } = require('../utils/validation');
const { companyMethods, commitment } = require('../utils/bookingRules');

const checkId = id => { if (!mongoose.isValidObjectId(id)) fail('Invalid expense or travel request ID'); };
const categories = ['Flight', 'Hotel', 'Food', 'Local Transport', 'Other'];
const fundingTypes = ['Direct Company Payment', 'Prepaid Arrangement', 'Company Advance'];
const populate = query => query.populate('submittedBy', 'name email department').populate('recordedBy', 'name email')
    .populate({path:'travelRequest',select:'source destination startDate endDate reservedAmount billingType reportingManager reconciled financeOwner',populate:{path:'financeOwner',select:'name status'}})
    .populate('booking', 'bookingType bookingReference provider').populate('reviewedBy', 'name email');

async function validateExpense(data, trip, session) {
    if (trip.billingType !== 'Company') fail('Historical Employee Paid expenses are read-only', 409);
    if (!categories.includes(data.expenseCategory)) fail('Invalid expense category');
    const amount = money(data.amount);
    if (amount <= 0) fail('Expense amount must be greater than zero');
    const expenseDate = dateOnly(data.expenseDate);
    if (isFutureDate(expenseDate)) fail('Expense date cannot be in the future');
    if (!data.description?.trim()) fail('Description is required');
    const instrument = data.paymentInstrument || data.paymentMethod;
    if (!companyMethods.includes(instrument)) fail('Choose an authorized company payment method');
    if (instrument === 'Other' && !data.paymentArrangement?.trim()) fail('Describe the authorized company payment arrangement');
    const fundingType = data.fundingType || 'Direct Company Payment';
    if (!fundingTypes.includes(fundingType)) fail('Choose a company funding type');
    if (fundingType !== 'Direct Company Payment' && !data.fundingReference?.trim()) fail('Company advance or prepaid arrangement reference is required');
    let booking = null;
    if (data.booking) {
        checkId(data.booking);
        booking = await Booking.findOne({ _id: data.booking, travelRequest: trip._id, status: 'Confirmed' }).session(session);
        if (!booking || booking.bookingType !== data.expenseCategory) fail('Select the matching confirmed company booking');
        if (amount > booking.bookingAmount) fail('Expense exceeds the recorded booking amount');
        if (expenseDate.toISOString().slice(0,10) < booking.bookingDate.toISOString().slice(0,10)) fail('Expense evidence cannot predate the booking');
        if (await Expense.exists({ booking: booking._id, status: { $in: ['Submitted', 'Approved'] }, ...(data._id ? { _id: { $ne: data._id } } : {}) }).session(session)) fail('This booking already has active expense evidence', 409);
    }
    if (['Flight', 'Hotel'].includes(data.expenseCategory) && !booking) fail('Flight and Hotel expenses require their confirmed company booking');
    if (['Food', 'Local Transport'].includes(data.expenseCategory) && (expenseDate < trip.startDate || expenseDate > trip.endDate)) fail('Expense date must fall within approved travel dates');
    return { expenseCategory: data.expenseCategory, expenseDate, amount, description: data.description.trim(), booking: booking?._id || null,
        paymentMethod: 'Company Paid', paymentInstrument: instrument, paymentArrangement: data.paymentArrangement?.trim() || '', fundingType, fundingReference: data.fundingReference?.trim() || '' };
}

async function checkReceipt(trip, hash, id, session) {
    if (hash && await Expense.exists({ submittedBy: trip.requestedBy, receiptHash: hash, status: { $in: ['Submitted', 'Approved'] }, ...(id ? { _id: { $ne: id } } : {}) }).session(session)) fail('This receipt has already been recorded', 409);
}

const createExpense = async (req, res) => {
    try {
        checkId(req.body.travelRequest);
        if (req.user.role !== 'Finance') fail('Only Finance can record company expenses', 403);
        if (!req.file) fail('Upload the company expense receipt');
        const expense = await withOpenTrip(req.body.travelRequest, req.user, async (trip, session) => {
            const values = await validateExpense({ ...req.body, _id: undefined, paymentInstrument: undefined }, trip, session);
            await checkReceipt(trip, req.file.sha256, null, session);
            const [created] = await Expense.create([{ ...values, travelRequest: trip._id, submittedBy: trip.requestedBy, recordedBy: req.user._id,
                workflowVersion: 3, receipt: 'receipts/' + req.file.filename, receiptHash: req.file.sha256, status: 'Submitted' }], { session });
            await logAudit({ actor: req.user._id, action: 'COMPANY_EXPENSE_RECORDED', entityType: 'Expense', entityId: created._id,
                details: { amount: created.amount, fundingType: created.fundingType, travelRequest: trip._id }, req, session });
            return created;
        });
        res.status(201).json({ message: 'Company expense recorded for verification', expense });
    } catch (error) { respondError(res, error); }
};

const getAllExpenses = async (req, res) => {
    try {
        const ids = await require('../models/travelRequest.model').find({ billingType: 'Company' }).distinct('_id');
        const filter = { travelRequest: { $in: ids }, paymentMethod: 'Company Paid' };
        if (req.query.status) filter.status = req.query.status;
        const expenses = await populate(Expense.find(filter)).sort({ createdAt: -1 });
        res.json({ expenses, count: expenses.length });
    } catch (error) { respondError(res, error); }
};
const getMyExpenses = async (req, res) => {
    try { res.json({ expenses: await populate(Expense.find({ submittedBy: req.user._id })).sort({ createdAt: -1 }) }); }
    catch (error) { respondError(res, error); }
};
const getIndividualExpense = async (req, res) => {
    try {
        checkId(req.params.id);
        const expense = await populate(Expense.findById(req.params.id));
        if (!expense) fail('Expense not found', 404);
        const assigned = req.user.role === 'Manager' && await User.exists({ _id: expense.submittedBy?._id, reportingManager: req.user._id });
        if (!['Admin', 'Finance'].includes(req.user.role) && String(expense.submittedBy?._id) !== String(req.user._id) && !assigned) fail('Access denied', 403);
        res.json({ expense });
    } catch (error) { respondError(res, error); }
};

async function validateExpenseApproval(current, trip, session) {
    if (!current.receipt) fail('A receipt is required');
    await validateExpense({ ...current.toObject(), expenseDate: current.expenseDate.toISOString().slice(0,10) }, trip, session);
    const policy = await Policy.findOne({ tier: trip.policyTier, status: 'Active' }).session(session);
    if (!policy) fail('Active travel policy not found');
    const approved = await Expense.find({ travelRequest: trip._id, status: 'Approved', _id: { $ne: current._id } }).session(session);
    const bookings = await Booking.find({ travelRequest: trip._id }).session(session);
    const unlinked = approved.filter(e => !e.booking).reduce((sum, e) => sum + e.amount, current.booking ? 0 : current.amount);
    if (money(bookings.reduce((sum, b) => sum + commitment(b), unlinked)) > trip.reservedAmount) fail('Bookings and company expenses exceed the reserved budget');
    if (approved.some(e => e.expenseCategory === current.expenseCategory && +e.expenseDate === +current.expenseDate && e.amount === current.amount && e.description === current.description)) fail('A matching company expense has already been approved', 409);
    if (current.expenseCategory === 'Food') {
        const perDay = approved.filter(e => e.expenseCategory === 'Food' && +e.expenseDate === +current.expenseDate).reduce((sum, e) => sum + e.amount, current.amount);
        const allFood = approved.filter(e => e.expenseCategory === 'Food').reduce((sum, e) => sum + e.amount, current.amount);
        if (money(perDay) > Math.min(policy.maxFoodPerDay, trip.dailyPerDiem) || money(allFood) > Math.min(policy.maxFoodPerDay, trip.dailyPerDiem) * trip.durationDays) fail('Food cost exceeds the approved company allowance');
    }
}
const reviewExpense = approve => async (req, res) => {
    try {
        checkId(req.params.id);
        if (!approve && !req.body.remarks?.trim()) fail('Rejection remarks are required');
        const existing = await Expense.findById(req.params.id);
        if (!existing) fail('Expense not found', 404);
        const expense = await withOpenTrip(existing.travelRequest, req.user, async (trip, session) => {
            const current = await Expense.findOne({ _id: existing._id, status: { $in: ['Submitted', 'Draft'] } }).session(session);
            if (!current) fail('Expense has already been reviewed', 409);
            if (current.paymentMethod !== 'Company Paid') fail('Historical employee expenses are read-only', 409);
            if (approve) await validateExpenseApproval(current, trip, session);
            current.status = approve ? 'Approved' : 'Rejected'; current.reviewedBy = req.user._id; current.reviewedAt = new Date(); current.remarks = req.body.remarks || '';
            await current.save({ session });
            await logAudit({ actor: req.user._id, action: approve ? 'COMPANY_EXPENSE_VERIFIED' : 'COMPANY_EXPENSE_REJECTED', entityType: 'Expense', entityId: current._id, details: { amount: current.amount }, req, session });
            return current;
        });
        res.json({ message: approve ? 'Company expense verified' : 'Company expense rejected', expense });
    } catch (error) { respondError(res, error); }
};
module.exports = { createExpense, getAllExpenses, getMyExpenses, getIndividualExpense, approveExpense: reviewExpense(true), rejectExpense: reviewExpense(false) };