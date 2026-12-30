export const financeOwnerId = trip => trip?.financeOwner?._id || trip?.financeOwner || '';
export const isFinanceOwner = (trip, user) => user?.role === 'Finance' && Boolean(financeOwnerId(trip)) && financeOwnerId(trip) === (user._id || user.id);
export const canAssignFinance = trip => trip?.billingType === 'Company' && !trip.reconciled && trip.managerStatus === 'Approved' &&
 (trip.status === 'Pending' && trip.financeStatus === 'Pending' || trip.status === 'Approved' && trip.financeStatus === 'Approved');
