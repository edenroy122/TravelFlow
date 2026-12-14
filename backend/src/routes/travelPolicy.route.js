const express = require("express");
const router = express.Router();

const {
    createPolicy,
    getAllPolicies,
    getPolicyById,
    updatePolicy,
    updatePolicyStatus,
    getMyPolicy
} = require("../controllers/travelPolicy.controller");

const authMiddleware = require("../middlewares/auth.middleware");
const roleMiddleware = require("../middlewares/role.middleware");

router.post(
    "/create",
    authMiddleware,
    roleMiddleware("Admin"),
    createPolicy
);

router.get(
    "/my",
    authMiddleware,
    getMyPolicy
);

router.get(
    "/",
    authMiddleware,
    roleMiddleware("Admin", "Manager", "Finance"),
    getAllPolicies
);

router.get(
    "/:id",
    authMiddleware,
    roleMiddleware("Admin", "Manager", "Finance"),
    getPolicyById
);

router.put(
    "/:id",
    authMiddleware,
    roleMiddleware("Admin"),
    updatePolicy
);

router.patch(
    "/:id/status",
    authMiddleware,
    roleMiddleware("Admin"),
    updatePolicyStatus
);

module.exports = router;
