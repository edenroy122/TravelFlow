const numericFields = new Set(['amount', 'bookingAmount', 'retainedAmount', 'refundAmount', 'approvedAmount', 'totalBudget', 'flightEstimate', 'hotelNightlyRate', 'dailyPerDiem', 'maxFlightAmount', 'maxHotelPerNight', 'maxFoodPerDay']);
const arrayFields = new Set(['expenses', 'authorizedEmployees']);
const { dateOnly, isFutureDate } = require('../utils/validation');
const { travelCategories, flightSeats } = require('../utils/travelOptions');
const dateFields = new Set(['startDate', 'endDate', 'bookingDate', 'expenseDate', 'paymentDate', 'refundDate', 'checkInDate', 'checkOutDate']);
const textLimits = { name: 100, email: 254, code: 50, projectCode: 100, provider: 200, location: 200,
    bookingReference: 100, flightNumber: 30, paymentReference: 100, refundReference: 100, preferredHotelChain: 200, preferredFlightTime: 100,
    paymentArrangement: 200, fundingReference: 100 };
const nonBlank = new Set(['name', 'email', 'code', 'department', 'role', 'policyTier', 'tier', 'status', 'travelType', 'billingType',
    'flightClass', 'purpose', 'provider', 'bookingReference', 'flightNumber', 'description', 'paymentMethod', 'reason', 'paymentReference', 'token', 'action']);
const choices = { role: ['Admin', 'Employee', 'Manager', 'Finance'], tier: ['Tier 1', 'Tier 2', 'Tier 3'], policyTier: ['Tier 1', 'Tier 2', 'Tier 3'],
    department: ['IT', 'HR', 'Finance', 'Sales', 'Marketing', 'Operations', 'Accounts', 'Other', 'All'], travelType: ['Domestic', 'International'],
    billingType: ['Company', 'Employee'], bookingType: ['Flight', 'Hotel'], flightClass: ['Economy', 'Premium Economy', 'Business'],
    expenseCategory: ['Flight', 'Hotel', 'Food', 'Local Transport', 'Other'], flightSeatPreference: ['', ...flightSeats], travelCategory: travelCategories };
const ids = new Set(['travelRequest', 'costCenter', 'reportingManager', 'booking', 'proposal']);
const invalid = (res, field, message) => res.status(400).json({ message, errors: { [field]: message } });

const validateBody = (req, res, next) => {
    req.body ||= {};
    if (typeof req.body !== 'object' || Array.isArray(req.body)) return res.status(400).json({ message: 'Expected a JSON object' });
    for (const [key, value] of Object.entries(req.body)) {
        if (key.includes('$') || key.includes('.')) return res.status(400).json({ message: 'Invalid input field' });
        if (key === 'flightSegmentsExpected') {
            if (!Number.isInteger(value) || value < 0 || value > 20) return invalid(res,key,'Flight segments must be a whole number between 0 and 20');
            continue;
        }
        if (value === undefined || (value === null && ['reportingManager', 'booking'].includes(key))) continue;
        if (arrayFields.has(key)) {
            if (!Array.isArray(value) || value.length > 200 || value.some(v => typeof v !== 'string' || !/^[a-f\d]{24}$/i.test(v)) || new Set(value.map(v => v.toLowerCase())).size !== value.length) return invalid(res, key, 'Choose valid, distinct IDs for ' + key);
        } else if (numericFields.has(key)) {
            if (!['number', 'string'].includes(typeof value) || !/^\d+(?:\.\d{1,2})?$/.test(String(value)) || !Number.isFinite(Number(value))) return invalid(res, key, 'Enter a decimal amount with at most two decimal places: ' + key);
            const amount = Number(value);
            if (amount < 0 || amount > 1e12 || Math.abs(amount * 100 - Math.round(amount * 100)) > 0.000001) return invalid(res, key, 'Amounts must be non-negative, at most 1,000,000,000,000, with at most two decimal places');
        } else if (key === 'submitNow') {
            if (![true, false, 'true', 'false'].includes(value)) return res.status(400).json({ message: 'Invalid submission mode' });
        } else if (typeof value !== 'string' || value.length > (key === 'items' ? 20000 : textLimits[key] || 4000)) {
            return invalid(res, key, 'Invalid or too long text field: ' + key);
        }
        if (typeof value === 'string' && !['password', 'oldPassword', 'newPassword'].includes(key)) req.body[key] = value.trim();
        const normalized = req.body[key];
        if (nonBlank.has(key) && !normalized) return invalid(res, key, key + ' cannot be blank');
        if (choices[key] && !choices[key].includes(normalized)) return invalid(res, key, 'Select a valid ' + key);
        if (ids.has(key) && normalized && !/^[a-f\d]{24}$/i.test(normalized)) return invalid(res, key, 'Select a valid ' + (key === 'costCenter' ? 'Department Cost Center' : key));
        if (['source', 'destination'].includes(key) && normalized && !/^[a-z]{3}$/i.test(normalized)) return invalid(res, key, 'Use a three-letter airport code for ' + key);
        if (key === 'revision' && !/^[1-9]\d*$/.test(normalized)) return invalid(res, key, 'Proposal revision must be a positive integer');
        if (dateFields.has(key) && value !== '') {
            try { dateOnly(value); } catch { return invalid(res, key, 'Invalid date: ' + key + '. Use YYYY-MM-DD.'); }
            if (['bookingDate', 'expenseDate', 'paymentDate', 'refundDate'].includes(key) && isFutureDate(value)) return invalid(res, key, key + ' cannot be in the future');
        }
    }
    for (const [start, end, strict] of [['startDate', 'endDate', false], ['checkInDate', 'checkOutDate', false]]) {
        if (req.body[start] && req.body[end] && (strict ? req.body[end] <= req.body[start] : req.body[end] < req.body[start])) return res.status(400).json({ message: end + ' must follow ' + start });
    }
    if (req.body.email !== undefined && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(req.body.email)) return invalid(res, 'email', 'Enter a valid email address');
    for (const key of ['password', 'oldPassword', 'newPassword']) {
        if (req.body[key] && Buffer.byteLength(req.body[key], 'utf8') > 72) return res.status(400).json({ message: 'Passwords must be at most 72 UTF-8 bytes' });
    }
    return next();
};

module.exports = validateBody;
