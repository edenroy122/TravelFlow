const mongoose = require('mongoose');
const Trip = require('../models/travelRequest.model');
const User = require('../models/user.model');
const { fail, respondError } = require('../utils/validation');
const { logAudit } = require('../utils/auditLogger');
const { notify } = require('../utils/notifications');

const eligible = { billingType: 'Company', managerStatus: 'Approved', reconciled: { $ne: true },
    $or: [{ status: 'Pending', financeStatus: 'Pending' }, { status: 'Approved', financeStatus: 'Approved' }] };

const assignFinance = reassign => async (req, res) => {
    let session;
    try {
        if (!mongoose.isValidObjectId(req.params.id)) fail('Invalid Travel Request ID');
        const target = reassign ? req.body.financeUserId : String(req.user._id);
        if (typeof target !== 'string' || !/^[a-f\d]{24}$/i.test(target)) fail('Select an active Finance user');
        if (reassign && (typeof req.body.expectedOwner !== 'string' || req.body.expectedOwner && !/^[a-f\d]{24}$/i.test(req.body.expectedOwner))) fail('Refresh the request before reassigning it');
        if (reassign && !req.body.reason?.trim()) fail('Reassignment reason is required');
        session = await mongoose.startSession();
        let result;
        await session.withTransaction(async () => {
            if (!await User.exists({ _id: target, role: 'Finance', status: 'Active' }).session(session)) fail('Select an active Finance user');
            const previousOwner = reassign ? req.body.expectedOwner || null : null;
            result = await Trip.findOneAndUpdate({ _id: req.params.id, ...eligible, financeOwner: previousOwner }, {
                $set: { financeOwner: target, financeClaimedAt: new Date(), financeAssignedBy: req.user._id },
                $inc: { financialVersion: 1 }
            }, { returnDocument: 'after', session });
            if (!result) {
                const existing = await Trip.findOne({ _id: req.params.id, ...eligible }).session(session);
                if (!reassign && existing && String(existing.financeOwner) === target) { result = existing; return; }
                fail('Request is already claimed, has changed, or is not eligible. Refresh the page.', 409);
            }
            await logAudit({ actor: req.user._id, action: reassign ? 'FINANCE_REQUEST_REASSIGNED' : 'FINANCE_REQUEST_CLAIMED',
                entityType: 'TravelRequest', entityId: result._id,
                details: { previousOwner, financeOwner: target, reason: req.body.reason || '' }, req, session });
            if (reassign) await notify(target, 'Travel request assigned to you', 'An Admin assigned a travel request to you.', '/requests/' + result._id, session);
        });
        await result.populate('financeOwner', 'name status');
        res.json({ message: reassign ? 'Finance owner updated' : 'Request claimed', travelRequest: result });
    } catch (error) { respondError(res, error); }
    finally { if (session) await session.endSession(); }
};

module.exports = { claimFinance: assignFinance(false), reassignFinance: assignFinance(true) };
