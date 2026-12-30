const express = require("express");
const router = express.Router();

const {
    createCostCenter,
    getAllCostCenters,
    getAuthorizedCostCenters,
    getCostCenterById,
    getCostCenterBudgetHistory,
    updateCostCenter,
    updateCostCenterBudget
} = require("../controllers/costCenter.controller");

const authMiddleware = require("../middlewares/auth.middleware");
const roleMiddleware = require("../middlewares/role.middleware");

router.post(
    "/createCostCenter",
    authMiddleware,
    roleMiddleware("Admin"),
    createCostCenter
);

router.get(
    "/authorized",
    authMiddleware,
    getAuthorizedCostCenters
);

router.get(
    "/getallCostCenter",
    authMiddleware,
    roleMiddleware("Admin", "Finance"),
    getAllCostCenters
);

router.get(
    "/getCostCenter/:id",
    authMiddleware,
    roleMiddleware("Admin", "Finance"),
    getCostCenterById
);

router.get(
    "/:id/history",
    authMiddleware,
    roleMiddleware("Admin", "Finance"),
    getCostCenterBudgetHistory
);

router.patch(
    "/updateCostCenter/:id",
    authMiddleware,
    roleMiddleware("Admin"),
    updateCostCenter
);

router.patch(
    "/updateCostCenterBudget/:id",
    authMiddleware,
    roleMiddleware("Admin"),
    updateCostCenterBudget
);

module.exports = router;
