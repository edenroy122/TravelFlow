const router = require('express').Router();
router.use(require('../middlewares/auth.middleware'));
router.use((req,res)=>res.status(410).json({ message:'Employee Paid reimbursements are retired. Historical records remain available to Admin and Finance through /api/archive/reimbursements.' }));
module.exports = router;