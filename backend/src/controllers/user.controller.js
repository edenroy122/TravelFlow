const User = require("../models/user.model");
const TravelRequest = require("../models/travelRequest.model");
const CostCenter = require("../models/costCenter.model");
const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");
const crypto = require("crypto");
const { logAudit } = require("../utils/auditLogger");
const { isStrongPassword, passwordMessage } = require('../utils/passwordRules');
const sendCredentialEmail = require('../utils/credentialEmail');
const { fail, respondError } = require('../utils/validation');

const generatePassword = () => {
    const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
    const numbers = "0123456789";
    const special = "@#$!%&*";
    const all = letters + numbers + special;

    const password = [
        letters[crypto.randomInt(26)],
        letters[26 + crypto.randomInt(26)],
        numbers[crypto.randomInt(numbers.length)],
        special[crypto.randomInt(special.length)]
    ];

    while (password.length < 10) {
        password.push(all[crypto.randomInt(all.length)]);
    }

    return password.join("");
};

const createUser = async (req, res) => {
    try {
        const {
            name,
            email,
            password: providedPassword,
            role,
            department,
            policyTier,
            reportingManager,
            status
        } = req.body;

        if (!name || !email || !department) {
            return res.status(400).json({
                message: "Name, email, and department are required"
            });
        }

        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(email)) {
            return res.status(400).json({
                message: "Please enter a valid email address"
            });
        }

        const normalizedEmail = email.trim().toLowerCase();
        const userExist = await User.findOne({ email: normalizedEmail, deletedAt: null });

        if (userExist) {
            return res.status(409).json({
                message: "User already exists"
            });
        }

        const allowedRoles = ["Employee", "Manager", "Finance"];
        const finalRole = role || "Employee";

        if (!allowedRoles.includes(finalRole)) {
            return res.status(400).json({
                message: "Invalid role. Allowed roles: Employee, Manager, Finance"
            });
        }

        if (status && !["Active", "Inactive"].includes(status)) {
            return res.status(400).json({
                message: "Invalid status"
            });
        }

        let finalReportingManager = null;

        if (finalRole === "Employee") {
            if (!reportingManager) {
                return res.status(400).json({
                    message: "Please provide Reporting Manager ID for Employee"
                });
            }

            if (!mongoose.isValidObjectId(reportingManager)) {
                return res.status(400).json({
                    message: "Invalid Reporting Manager ID"
                });
            }

            const reportingManagerExist = await User.findOne({
                _id: reportingManager,
                role: "Manager",
                status: "Active"
            });

            if (!reportingManagerExist) {
                return res.status(400).json({
                    message: "Valid active Reporting Manager not found"
                });
            }

            finalReportingManager = reportingManagerExist._id;
        }

        let rawPassword;
        let mustChangePassword = true;

        if (providedPassword) {
            if (!isStrongPassword(providedPassword)) {
                return res.status(400).json({
                    message:
                        passwordMessage
                });
            }
            rawPassword = providedPassword;
        } else {
            rawPassword = generatePassword();
            mustChangePassword = true;
        }

        const hashedPassword = await bcrypt.hash(rawPassword, 10);

        const user = await User.create({
            name: name.trim(),
            email: normalizedEmail,
            password: hashedPassword,
            role: finalRole,
            department,
            policyTier: policyTier || "Tier 3",
            reportingManager: finalReportingManager,
            status: status || "Active",
            mustChangePassword
        });

        await logAudit({
            actor: req.user._id,
            action: "USER_CREATED",
            entityType: "User",
            entityId: user._id,
            details: { role: user.role, department: user.department, policyTier: user.policyTier },
            req
        });

        let credentialsEmailed = false;
        try {
            await sendCredentialEmail(user, rawPassword);
            credentialsEmailed = true;
        } catch (error) {
            // Never log SMTP credentials, recipients, or the temporary password.
            // Account creation still succeeds if the mail provider rejects delivery.
            console.warn('Credential email delivery failed; administrator notified in response', {
                code: /^[A-Z_]+$/.test(error.code || '') ? error.code : 'EMAIL_DELIVERY_FAILED',
                responseCode: Number.isInteger(error.responseCode) ? error.responseCode : undefined,
                command: /^(CONN|EHLO|HELO|STARTTLS|DATA|QUIT|AUTH(?: [A-Z0-9_-]+)?|MAIL FROM|RCPT TO)$/.test(error.command || '') ? error.command : undefined
            });
        }

        const response = {
            credentialsEmailed,
            ...(!credentialsEmailed ? { warning: 'Account created, but credentials could not be emailed. Check SMTP settings and share the temporary password securely.' } : {}),
            message: "User created successfully",
            user: {
                id: user._id,
                _id: user._id,
                name: user.name,
                email: user.email,
                role: user.role,
                department: user.department,
                policyTier: user.policyTier,
                reportingManager: user.reportingManager,
                status: user.status,
                mustChangePassword: user.mustChangePassword
            }
        };

        if (!providedPassword || !credentialsEmailed) {
            response.temporaryPassword = rawPassword;
        }

        return res.status(201).json(response);
    } catch (error) {
        if (error.code === 11000) return res.status(409).json({ message: 'Email already exists', errors: { email: 'This email is already registered.' } });
        if (error.name === "ValidationError") {
            return res.status(400).json({
                message: error.message
            });
        }
        console.error("Create User Error:", error.message);
        return res.status(500).json({
            message: "Failed to create user"
        });
    }
};

const getAllUser = async (req, res) => {
    try {
        const allUsers = await User.find({ deletedAt: null })
            .populate("reportingManager", "name email department")
            .sort({ createdAt: -1 });

        return res.status(200).json({
            message: "All Users Fetched Successfully",
            count: allUsers.length,
            users: allUsers,
            user: allUsers
        });
    } catch (err) {
        return res.status(500).json({
            message: "Failed to fetch users"
        });
    }
};

const getUser = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                message: "Invalid User ID"
            });
        }

        const user = await User.findOne({ _id: id, deletedAt: null }).populate(
            "reportingManager",
            "name email department"
        );

        if (!user) {
            return res.status(404).json({
                message: "User Not Found"
            });
        }

        return res.status(200).json({
            message: "User Fetched Successfully",
            user
        });
    } catch (err) {
        return res.status(500).json({
            message: "Failed to Fetch User"
        });
    }
};

const updateUser = async (req, res) => {
    try {
        const { id } = req.params;

        const {
            name,
            email,
            role,
            department,
            policyTier,
            reportingManager,
            status
        } = req.body;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                message: "Invalid User ID"
            });
        }

        const user = await User.findOne({ _id: id, deletedAt: null });

        if (!user) {
            return res.status(404).json({
                message: "User Not Found"
            });
        }

        if (user.role === "Admin" && role && role !== "Admin") {
            return res.status(403).json({
                message: "Cannot change Admin role"
            });
        }

        if (role === "Admin" && user.role !== "Admin") {
            return res.status(403).json({
                message: "Cannot assign Admin role"
            });
        }

        if (user.role === "Admin" && status === "Inactive") {
            return res.status(403).json({
                message: "Cannot deactivate Admin"
            });
        }

        if (status && !["Active", "Inactive"].includes(status)) {
            return res.status(400).json({
                message: "Invalid status"
            });
        }

        const finalRole = role || user.role;
        if (!['Admin', 'Employee', 'Manager', 'Finance'].includes(finalRole)) {
            return res.status(400).json({ message: 'Invalid role' });
        }
        if (user.role === 'Manager' && (finalRole !== 'Manager' || status === 'Inactive') &&
            await User.exists({ reportingManager: user._id, deletedAt: null })) {
            return res.status(409).json({ message: 'Reassign all employees before changing this manager' });
        }

        if (reportingManager !== undefined && reportingManager !== null && reportingManager !== "") {
            if (!mongoose.isValidObjectId(reportingManager)) {
                return res.status(400).json({
                    message: "Invalid Reporting Manager ID"
                });
            }

            if (reportingManager.toString() === user._id.toString()) {
                return res.status(400).json({
                    message: "A user cannot be their own Reporting Manager"
                });
            }

            const manager = await User.findOne({
                _id: reportingManager,
                role: "Manager",
                status: "Active"
            });

            if (!manager) {
                return res.status(400).json({
                    message: "Valid active Manager not found"
                });
            }
        }

        if (finalRole === "Employee") {
            const effectiveManager =
                reportingManager !== undefined ? reportingManager : user.reportingManager;

            if (!effectiveManager) {
                return res.status(400).json({
                    message: "Employee must have an assigned Reporting Manager"
                });
            }
            const activeManager = await User.findOne({ _id: effectiveManager, role: 'Manager', status: 'Active' });
            if (!activeManager || String(effectiveManager) === String(user._id)) {
                return res.status(400).json({ message: 'Employee must have a valid active Reporting Manager' });
            }
        }

        if (name !== undefined) user.name = name.trim();
        if (email !== undefined) {
            if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ message: 'Enter a valid email address' });
            user.email = email.trim().toLowerCase();
        }
        if (role !== undefined) user.role = role;
        if (department !== undefined) user.department = department;
        if (policyTier !== undefined) user.policyTier = policyTier;
        if (status !== undefined) user.status = status;

        if (finalRole === "Finance" || finalRole === "Admin" || finalRole === "Manager") {
            user.reportingManager = null;
        } else if (reportingManager !== undefined) {
            user.reportingManager = reportingManager;
        }

        const session = await mongoose.startSession();
        try {
            await session.withTransaction(async () => {
                await User.updateOne({ _id: user._id, deletedAt: null }, {
                    $set: { name: user.name, email: user.email, role: user.role, department: user.department,
                        policyTier: user.policyTier, reportingManager: user.reportingManager, status: user.status },
                    ...(status === 'Inactive' ? { $inc: { tokenVersion: 1 } } : {})
                }, { session, runValidators: true });
                if (user.role === 'Employee') {
                    await TravelRequest.updateMany({ requestedBy: user._id, billingType: 'Company', status: 'Pending', managerStatus: 'Pending', financeStatus: 'Pending' },
                        { $set: { reportingManager: user.reportingManager } }, { session });
                }
            });
        } finally { await session.endSession(); }

        await logAudit({
            actor: req.user._id,
            action: "USER_UPDATED",
            entityType: "User",
            entityId: user._id,
            details: { role: user.role, status: user.status, policyTier: user.policyTier },
            req
        });

        const updatedUser = await User.findById(user._id).populate(
            "reportingManager",
            "name email department"
        );

        return res.status(200).json({
            message: "User Updated Successfully",
            user: updatedUser
        });
    } catch (err) {
        if (err.code === 11000) return res.status(409).json({ message: 'Email already exists' });
        if (err.name === "ValidationError") {
            return res.status(400).json({
                message: err.message
            });
        }

        return res.status(500).json({
            message: "Failed to Update User"
        });
    }
};

const deactivateUser = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                message: "Invalid User ID"
            });
        }

        const user = await User.findOne({ _id: id, deletedAt: null });

        if (!user) {
            return res.status(404).json({
                message: "User Not Found"
            });
        }

        if (user.role === "Admin") {
            return res.status(403).json({
                message: "Admin cannot be deactivated"
            });
        }

        const nextStatus = req.body?.status || (user.status === "Active" ? "Inactive" : "Active");
        if (user.role === 'Manager' && nextStatus === 'Inactive' && await User.exists({ reportingManager: id, deletedAt: null })) {
            return res.status(409).json({ message: 'Reassign all employees before deactivating this manager' });
        }
        if (!["Active", "Inactive"].includes(nextStatus)) {
            return res.status(400).json({
                message: "Invalid status"
            });
        }

        user.status = nextStatus;
        await User.updateOne({ _id: user._id, deletedAt: null }, { $set: { status: nextStatus },
            ...(nextStatus === 'Inactive' ? { $inc: { tokenVersion: 1 } } : {}) }, { runValidators: true });

        await logAudit({
            actor: req.user._id,
            action: nextStatus === "Inactive" ? "USER_DEACTIVATED" : "USER_ACTIVATED",
            entityType: "User",
            entityId: user._id,
            details: { status: nextStatus },
            req
        });

        return res.status(200).json({
            message: `User ${nextStatus === "Inactive" ? "Deactivated" : "Activated"} Successfully`,
            user
        });
    } catch (err) {
        return res.status(500).json({
            message: "Failed to update user status"
        });
    }
};

// Archive the account so travel, financial and audit references remain readable.
const deleteUser = async (req, res) => {
    try {
        const { id } = req.params;
        if (!mongoose.isValidObjectId(id)) fail('Invalid User ID', 400);
        await mongoose.connection.transaction(async session => {
            const user = await User.findOne({ _id: id, deletedAt: null }).session(session);
            if (!user) fail('User Not Found', 404);
            if (user.role === 'Admin' || String(user._id) === String(req.user._id)) fail('Admin cannot be deleted', 403);
            if (await User.exists({ reportingManager: id, deletedAt: null }).session(session)) {
                fail('Reassign all employees before deleting this manager', 409);
            }
            await User.updateOne({ _id: id, deletedAt: null }, {
                $set: { deletedAt: new Date(), status: 'Inactive', reportingManager: null,
                    resetPasswordToken: null, resetPasswordExpires: null },
                $inc: { tokenVersion: 1 }
            }, { session, runValidators: true });
            await logAudit({ actor: req.user._id, action: 'USER_DELETED', entityType: 'User', entityId: user._id,
                details: { name: user.name, email: user.email, role: user.role, historyPreserved: true }, req, session });
        });
        return res.json({ message: 'User deleted successfully. Historical records are preserved.' });
    } catch (err) { return respondError(res, err); }
};

const getActiveManagers = async (req, res) => {
    try {
        const managers = await User.find({
            role: "Manager",
            status: "Active"
        })
            .select("name email department policyTier")
            .sort({ name: 1 });

        return res.status(200).json({
            message: "Active Managers Fetched Successfully",
            managers
        });
    } catch (err) {
        return res.status(500).json({
            message: "Failed to fetch active managers"
        });
    }
};

const getAssignedManager = async (req, res) => {
    try {
        const user = await User.findById(req.user._id).populate(
            "reportingManager",
            "name email department status"
        );

        if (!user) {
            return res.status(404).json({
                message: "User not found"
            });
        }

        return res.status(200).json({
            reportingManager: user.reportingManager || null
        });
    } catch (err) {
        return res.status(500).json({
            message: "Failed to fetch assigned manager"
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
            user
        });
    } catch (err) {
        return res.status(500).json({
            message: "Failed to fetch profile"
        });
    }
};

module.exports = {
    createUser,
    getAllUser,
    getUser,
    updateUser,
    deactivateUser,
    deleteUser,
    getActiveManagers,
    getAssignedManager,
    getMyProfile
};
