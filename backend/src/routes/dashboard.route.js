const express = require("express");
const router = express.Router();
const { getDashboardData, getReports } = require("../controllers/dashboard.controller");
const authMiddleware = require("../middlewares/auth.middleware");
const roleMiddleware = require("../middlewares/role.middleware");

router.get("/", authMiddleware, getDashboardData);
router.get(
    "/reports",
    authMiddleware,
    roleMiddleware("Admin", "Manager", "Finance"),
    getReports
);

module.exports = router;
