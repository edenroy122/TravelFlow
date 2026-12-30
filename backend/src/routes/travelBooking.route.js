const express = require("express");
const router = express.Router();

const {
    createBooking,
    getAllBookings,
    getMyBookings,
    getIndividualBooking,
    updateBooking,
    cancelBooking,
    getFinanceBookingQueue,
    verifyCompanyPayment,
    reconcileCancellation
} = require("../controllers/travelBooking.controller");

const authMiddleware = require("../middlewares/auth.middleware");
const roleMiddleware = require("../middlewares/role.middleware");
const { uploadConfirmation, verifyUpload } = require("../middlewares/upload.middleware");
const retiredProposals = (req,res)=>res.status(410).json({ message:'Employee booking proposals are retired. Only Finance arranges company-paid bookings.' });
const bookingFiles = uploadConfirmation.fields([{ name: 'confirmationDocument', maxCount: 1 }, { name: 'paymentReceipt', maxCount: 1 }]);

router.use('/proposals', authMiddleware, retiredProposals);

router.post(
    "/create",
    authMiddleware,
    roleMiddleware("Finance"),
    bookingFiles,
    verifyUpload,
    createBooking
);

router.get(
    "/all",
    authMiddleware,
    roleMiddleware("Admin", "Finance"),
    getAllBookings
);

router.get(
    "/my",
    authMiddleware,
    roleMiddleware("Employee"),
    getMyBookings
);

router.get('/finance/queue', authMiddleware, roleMiddleware('Finance'), getFinanceBookingQueue);
router.patch('/:id/payment', authMiddleware, roleMiddleware('Finance'), verifyCompanyPayment);
router.patch('/:id/cancellation-reconcile', authMiddleware, roleMiddleware('Finance'), uploadConfirmation.single('cancellationDocument'), verifyUpload, reconcileCancellation);

router.get(
    "/:id",
    authMiddleware,
    getIndividualBooking
);

router.put(
    "/:id",
    authMiddleware,
    roleMiddleware("Finance"),
    bookingFiles,
    verifyUpload,
    updateBooking
);

router.patch(
    "/:id/cancel",
    authMiddleware,
    roleMiddleware("Finance"),
    uploadConfirmation.single("cancellationDocument"),
    verifyUpload,
    cancelBooking
);

module.exports = router;
