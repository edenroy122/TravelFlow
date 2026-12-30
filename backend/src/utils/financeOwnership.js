const { fail } = require('./validation');
const assertFinanceOwner = (trip, user) => {
    if (user?.role !== 'Finance') fail('Only the assigned Finance user can change this request', 403);
    if (!trip.financeOwner) fail('Claim this request before working on it', 409);
    if (String(trip.financeOwner._id || trip.financeOwner) !== String(user._id)) fail('This request is being handled by another Finance user', 403);
};
module.exports = { assertFinanceOwner };
