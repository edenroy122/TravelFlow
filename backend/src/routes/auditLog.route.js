const express = require("express");
const router = express.Router();
const { getAuditLogs } = require("../controllers/auditLog.controller");
const authMiddleware = require("../middlewares/auth.middleware");
const roleMiddleware = require("../middlewares/role.middleware");

router.get("/", authMiddleware, roleMiddleware("Admin"), getAuditLogs);

module.exports = router;
