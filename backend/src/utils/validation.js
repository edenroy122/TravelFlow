const fail = (message, status = 400) => {
    const error = new Error(message);
    error.status = status;
    throw error;
};
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const isFutureDate = value => (value instanceof Date ? value.toISOString().slice(0, 10) : value) > today();

const money = (value) => {
    const number = Number(value);
    if (!['number', 'string'].includes(typeof value) || typeof value === 'string' && !/^\d+(?:\.\d{1,2})?$/.test(value) || !Number.isFinite(number) || number < 0 || number > 1e12 || Math.abs(number * 100 - Math.round(number * 100)) > 0.000001) {
        fail('Enter a valid non-negative amount');
    }
    return Math.round((number + Number.EPSILON) * 100) / 100;
};

const dateOnly = (value) => {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value < '0001-01-01') fail('Use a valid YYYY-MM-DD date');
    const date = new Date(`${value}T00:00:00Z`);
    if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) fail('Invalid date');
    return date;
};

const authorizedCenter = (center, user) => {
    const employees = center.authorizedEmployees || [];
    const listed = employees.some(id => String(id._id || id) === String(user._id));
    // An explicit employee list takes precedence over department access.
    if (employees.length) return listed;
    return center.department !== 'All' && Boolean(center.department) && center.department === user.department;
};

const respondError = (res, error) => {
    const validation = ['ValidationError', 'CastError'].includes(error.name);
    const conflict = error.code === 11000 || error.name === 'VersionError';
    const status = error.status || (validation ? 400 : conflict ? 409 : 500);
    return res.status(status).json({ message: status === 500 ? 'Unable to complete this operation' : error.code === 11000 ? 'A duplicate record or receipt already exists' : error.message,
        ...(error.code === 'OUT_OF_POLICY' ? { code: error.code, outOfPolicy: true } : {}) });
};

module.exports = { fail, money, dateOnly, authorizedCenter, respondError, today, isFutureDate };
