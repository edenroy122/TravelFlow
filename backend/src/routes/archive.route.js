const router = require('express').Router();
const mongoose = require('mongoose');
const Claim = require('../models/reimbursement.model');
const Proposal = require('../models/bookingProposal.model');
const Expense = require('../models/expense.model');
const { fail, respondError } = require('../utils/validation');
router.use(require('../middlewares/auth.middleware'), require('../middlewares/role.middleware')('Admin', 'Finance'));

const list = (Model, fields) => async (req,res) => {
    try {
        let query = Model.find();
        for (const [path,select] of fields) query = query.populate(path,select);
        res.json({ records: await query.sort({createdAt:-1}), readOnly:true });
    } catch(error) { respondError(res,error); }
};
router.get('/reimbursements', list(Claim, [['employee','name email'],['travelRequest','source destination billingType'],['expenses','expenseCategory amount receipt'],['paidBy','name']]));
router.get('/proposals', list(Proposal, [['submittedBy','name email'],['travelRequest','source destination billingType'],['reviewedBy','name']]));
router.get('/reimbursements/:id', async (req,res) => {
    try {
        if(!mongoose.isValidObjectId(req.params.id)) fail('Invalid archived reimbursement ID');
        const record = await Claim.findById(req.params.id).populate('employee','name email').populate('expenses').populate('paidBy','name');
        if(!record) fail('Archived record not found',404);
        res.json({record,readOnly:true});
    } catch(error) { respondError(res,error); }
});
router.get('/expenses', async (req,res) => {
    try { res.json({ records:await Expense.find({paymentMethod:'Employee Paid'}).sort({createdAt:-1}), readOnly:true }); }
    catch(error) { respondError(res,error); }
});
router.use((req,res)=>res.status(405).json({message:'Historical records are read-only.'}));
module.exports = router;
