const User = require("../models/user.model");
const bcrypt = require("bcryptjs");
const crypto = require("crypto");
const generateToken = require("../utils/generatetoken");
const { logAudit } = require("../utils/auditLogger");
const sendResetEmail = require('../utils/resetEmail');
const { isStrongPassword, passwordMessage } = require('../utils/passwordRules');

const login = async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                message: "Email and password are required"
            });
        }

        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (typeof email !== 'string' || !emailRegex.test(email)) {
            return res.status(400).json({
                message: "Please enter a valid email address"
            });
        }

        if (typeof password !== "string" || !password.length) {
            return res.status(400).json({
                message: "Password is required"
            });
        }

        const user = await User.findOne({
            email: email.trim().toLowerCase(), deletedAt: null
        })
            .select("+password +tokenVersion")
            .populate("reportingManager", "name email department");

        if (!user) {
            return res.status(401).json({
                message: "Invalid email or password"
            });
        }

        if (user.status !== "Active") {
            return res.status(403).json({
                message: "Your account is inactive"
            });
        }

        const isMatch = await bcrypt.compare(password, user.password);

        if (!isMatch) {
            return res.status(401).json({
                message: "Invalid email or password"
            });
        }

        const token = generateToken(user);

        await logAudit({
            actor: user._id,
            action: "USER_LOGIN",
            entityType: "Auth",
            entityId: user._id,
            details: { role: user.role },
            req
        });

        return res.status(200).json({
            message: "Login successful",
            token,
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                role: user.role,
                department: user.department,
                policyTier: user.policyTier,
                reportingManager: user.reportingManager,
                status: user.status,
                mustChangePassword: user.mustChangePassword
            }
        });
    } catch (error) {
        console.error("Login Error:", error);
        return res.status(500).json({
            message: "Failed to login"
        });
    }
};

const logout = async (req, res) => {
    try {
        await User.updateOne({ _id: req.user._id }, { $inc: { tokenVersion: 1 } });
        await logAudit({
            actor: req.user._id,
            action: "USER_LOGOUT",
            entityType: "Auth",
            entityId: req.user._id,
            req
        });

        return res.status(200).json({
            message: "Logout Successful"
        });
    } catch (err) {
        return res.status(500).json({
            message: "Logout Failed"
        });
    }
};

const getMyProfile = async (req, res) => {
    try {
        const user = await User.findById(req.user._id).populate(
            "reportingManager",
            "name email department"
        );

        if (!user) {
            return res.status(404).json({
                message: "User not found"
            });
        }

        return res.status(200).json({
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                role: user.role,
                department: user.department,
                policyTier: user.policyTier,
                reportingManager: user.reportingManager,
                status: user.status,
                mustChangePassword: user.mustChangePassword,
                createdAt: user.createdAt
            }
        });
    } catch (err) {
        return res.status(500).json({
            message: "Failed to fetch profile"
        });
    }
};

const changePassword = async (req, res) => {
    try {
        const { oldPassword, newPassword } = req.body;

        if (typeof oldPassword !== 'string' || !oldPassword || typeof newPassword !== 'string' || !newPassword) {
            return res.status(400).json({
                message: "All fields are required"
            });
        }


        if (!isStrongPassword(newPassword)) {
            return res.status(400).json({
                message:
                    passwordMessage
            });
        }

        const user = await User.findById(req.user._id).select("+password +tokenVersion");

        if (!user) {
            return res.status(404).json({
                message: "User not found"
            });
        }

        const isMatch = await bcrypt.compare(oldPassword, user.password);

        if (!isMatch) {
            return res.status(400).json({
                message: "Old password is incorrect"
            });
        }

        if (oldPassword === newPassword) {
            return res.status(400).json({
                message: "New password must be different from old password"
            });
        }

        const hashedPassword = await bcrypt.hash(newPassword, 10);

        user.password = hashedPassword;
        user.mustChangePassword = false;
        user.tokenVersion = (user.tokenVersion || 0) + 1;
        user.resetPasswordToken = null;
        user.resetPasswordExpires = null;

        await user.save();

        await logAudit({
            actor: user._id,
            action: "PASSWORD_CHANGED",
            entityType: "Auth",
            entityId: user._id,
            req
        });

        return res.status(200).json({
            message: "Password Changed Successfully",
            token: generateToken(user)
        });
    } catch (err) {
        return res.status(500).json({
            message: "Failed to change password"
        });
    }
};

const forgotPassword = async (req, res) => {
    try {
        const { email } = req.body;

        if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            return res.status(400).json({
                message: "Email is required"
            });
        }

        const user = await User.findOne({
            email: email.trim().toLowerCase(), deletedAt: null,
            status: "Active"
        });

        if (!user) {
            return res.status(200).json({
                message:
                    "If an active account exists with that email, a password reset token has been generated."
            });
        }

        const rawToken = crypto.randomBytes(32).toString("hex");
        const hashedToken = crypto
            .createHash("sha256")
            .update(rawToken)
            .digest("hex");

        user.resetPasswordToken = hashedToken;
        user.resetPasswordExpires = new Date(Date.now() + 15 * 60 * 1000);
        await user.save();
        await sendResetEmail(user.email, rawToken);

        await logAudit({
            actor: user._id,
            action: "FORGOT_PASSWORD_REQUESTED",
            entityType: "Auth",
            entityId: user._id,
            req
        });

        const responsePayload = {
            message:
                "If an active account exists with that email, a password reset token has been generated."
        };

        if (process.env.NODE_ENV === 'test' || (process.env.NODE_ENV === 'development' && process.env.ALLOW_DEV_RESET_TOKEN === 'true')) {
            responsePayload.resetToken = rawToken;
        }

        return res.status(200).json(responsePayload);
    } catch (err) {
        return res.status(500).json({
            message: "Failed to process forgot password request"
        });
    }
};

const resetPassword = async (req, res) => {
    try {
        const { token, newPassword } = req.body;

        if (typeof token !== 'string' || typeof newPassword !== 'string') {
            return res.status(400).json({
                message: "Reset token and new password are required"
            });
        }


        if (!isStrongPassword(newPassword)) {
            return res.status(400).json({
                message:
                    passwordMessage
            });
        }

        const hashedToken = crypto
            .createHash("sha256")
            .update(token.trim())
            .digest("hex");

        const user = await User.findOne({
            resetPasswordToken: hashedToken,
            resetPasswordExpires: { $gt: new Date() },
            status: "Active"
        }).select("+password +resetPasswordToken +resetPasswordExpires");

        if (!user) {
            return res.status(400).json({
                message: "Invalid or expired reset token"
            });
        }

        const reset = await User.findOneAndUpdate({
            _id: user._id, resetPasswordToken: hashedToken,
            resetPasswordExpires: { $gt: new Date() }, status: 'Active'
        }, { $set: {
            password: await bcrypt.hash(newPassword, 10),
            resetPasswordToken: null, resetPasswordExpires: null, mustChangePassword: false
        }, $inc: { tokenVersion: 1 } });
        if (!reset) return res.status(400).json({ message: 'Invalid or expired reset token' });

        await logAudit({
            actor: user._id,
            action: "PASSWORD_RESET",
            entityType: "Auth",
            entityId: user._id,
            req
        });

        return res.status(200).json({
            message: "Password reset successfully"
        });
    } catch (err) {
        return res.status(500).json({
            message: "Failed to reset password"
        });
    }
};

module.exports = {
    login,
    logout,
    getMyProfile,
    changePassword,
    forgotPassword,
    resetPassword
};
