const express = require("express");
const router = express.Router();

const {
    createTravelRequest,
    getAllTravelRequests,
    getIndividualTravelRequest,
    getMyTravelRequests,
    getTeamTravelRequests,
    updateTravelRequest,
    cancelTravelRequest,
    reviewTravelRequest,
    getPendingFinanceRequests,
    getFinanceRequests
} = require("../controllers/travelRequest.controller");

const authMiddleware = require("../middlewares/auth.middleware");
const roleMiddleware = require("../middlewares/role.middleware");
const { claimFinance, reassignFinance } = require('../controllers/financeAssignment.controller');
router.patch('/:id/claim', authMiddleware, roleMiddleware('Finance'), claimFinance);
router.patch('/:id/finance-assignment', authMiddleware, roleMiddleware('Admin'), reassignFinance);

// Employee - Create
router.post(
    "/create/:manager_id/:costCenter_id",
    authMiddleware,
    roleMiddleware("Employee"),
    createTravelRequest
);

// Admin - Get All
router.get(
    "/all",
    authMiddleware,
    roleMiddleware("Admin"),
    getAllTravelRequests
);

// Employee - My Requests
router.get(
    "/my",
    authMiddleware,
    roleMiddleware("Employee"),
    getMyTravelRequests
);

// Manager - Team Requests
router.get(
    "/team",
    authMiddleware,
    roleMiddleware("Manager"),
    getTeamTravelRequests
);

// Finance - Pending Approval Queue
router.get(
    "/finance/pending",
    authMiddleware,
    roleMiddleware("Finance"),
    getPendingFinanceRequests
);

// Finance - All Manager-Approved Requests
router.get(
    "/finance/all",
    authMiddleware,
    roleMiddleware("Finance"),
    getFinanceRequests
);

// Get Individual
router.get(
    "/:id",
    authMiddleware,
    getIndividualTravelRequest
);

// Employee - Update
router.put(
    "/:id",
    authMiddleware,
    roleMiddleware("Employee"),
    updateTravelRequest
);

// Employee - Cancel
router.patch(
    "/:id/cancel",
    authMiddleware,
    roleMiddleware("Employee"),
    cancelTravelRequest
);

// Manager / Finance - Review
router.patch(
    "/:id/review",
    authMiddleware,
    roleMiddleware("Manager", "Finance"),
    reviewTravelRequest
);

// Retired: preserve balances and historical settlement records without new mutations.
router.patch(
    "/:id/reconcile",
    authMiddleware,
    roleMiddleware("Finance"),
    (req, res) => res.status(410).json({ message: 'Travel budget reconciliation has been removed. No funds were released or records changed.' })
);

module.exports = router;
