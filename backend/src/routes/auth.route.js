const express = require("express");
const {
    login,
    logout,
    getMyProfile,
    changePassword,
    forgotPassword,
    resetPassword
} = require("../controllers/auth.controller");
const authMiddleware = require("../middlewares/auth.middleware");
const limitAttempts = require('../middlewares/loginLimit.middleware');

const router = express.Router();

router.post("/login", limitAttempts, login);
router.post("/logout", authMiddleware, logout);
router.get("/me", authMiddleware, getMyProfile);
router.post("/change-password", authMiddleware, changePassword);
router.post("/forgot-password", limitAttempts, forgotPassword);
router.post("/reset-password", limitAttempts, resetPassword);

module.exports = router;
