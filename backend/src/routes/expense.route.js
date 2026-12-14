const router = require('express').Router();
const auth = require('../middlewares/auth.middleware');
const role = require('../middlewares/role.middleware');
const controller = require('../controllers/expense.controller');
const { uploadReceipt, verifyUpload } = require('../middlewares/upload.middleware');
router.use(auth);
router.get('/all', role('Admin', 'Finance'), controller.getAllExpenses);
router.get('/my', role('Employee'), controller.getMyExpenses);
router.post('/create', role('Finance'), uploadReceipt.single('receipt'), verifyUpload, controller.createExpense);
router.get('/:id', controller.getIndividualExpense);
router.patch('/:id/approve', role('Finance'), controller.approveExpense);
router.patch('/:id/reject', role('Finance'), controller.rejectExpense);
// Personal expense drafts and submission endpoints are retired; no stored records are removed.
router.use((req,res)=>res.status(410).json({ message:'Personal expense draft/submission workflows are retired. Finance records company-funded costs.' }));
module.exports = router;