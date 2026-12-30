const mongoose = require("mongoose");
const costCenterModel = require("../models/costCenter.model");
const { logAudit } = require("../utils/auditLogger");
const { money, fail, respondError } = require('../utils/validation');
const User = require('../models/user.model');
const { loadCompanyFinance, centerTotals } = require('../utils/companyFinance');

const validAssignment = async (department, employees) => {
    if (!Array.isArray(employees) || employees.some(id => !mongoose.isValidObjectId(id))) return false;
    if ((!department || department === 'All') && !employees.length) return false;
    return await User.countDocuments({ _id: { $in: employees }, role: 'Employee' }) === new Set(employees.map(String)).size;
};

const createCostCenter = async (req, res) => {
    try {
        const {
            code,
            name,
            totalBudget,
            status,
            department,
            authorizedEmployees
        } = req.body;

        if (!code || !name || totalBudget === undefined || !status) {
            return res.status(400).json({
                message: "All Fields Are Required"
            });
        }

        if (typeof totalBudget !== "number" || !Number.isFinite(totalBudget) || totalBudget < 0) {
            return res.status(400).json({
                message: "Invalid Budget Amount"
            });
        }

        const existing = await costCenterModel.findOne({
            code: code.trim().toUpperCase()
        });

        if (!await validAssignment(department, authorizedEmployees || [])) {
            return res.status(400).json({ message: 'Assign a department or valid employees to authorize this Department Cost Center' });
        }

        if (existing) {
            return res.status(400).json({
                message: "Department Cost Center Already Exists"
            });
        }

        const initialHistory =
            totalBudget > 0
                ? [
                      {
                          type: "Increase",
                          amount: totalBudget,
                          reason: "Initial budget allocation",
                          updatedBy: req.user._id
                      }
                  ]
                : [];

        const costCenter = await costCenterModel.create({
            code: code.trim().toUpperCase(),
            name: name.trim(),
            department: department || "All",
            authorizedEmployees: Array.isArray(authorizedEmployees)
                ? authorizedEmployees
                : [],
            totalBudget,
            availableBudget: totalBudget,
            status,
            budgetHistory: initialHistory
        });

        await logAudit({
            actor: req.user._id,
            action: "COST_CENTER_CREATED",
            entityType: "CostCenter",
            entityId: costCenter._id,
            details: { code: costCenter.code, totalBudget },
            req
        });

        return res.status(201).json({
            message: "Department Cost Center Created Successfully",
            costCenter
        });
    } catch (err) {
        if (err.code === 11000) return res.status(409).json({ message: 'Department Cost Center Code Already Exists', errors: { code: 'This Department Cost Center code is already in use.' } });
        if (err.name === "ValidationError") {
            return res.status(400).json({ message: err.message });
        }
        return res.status(500).json({
            message: "Failed to Create Department Cost Center"
        });
    }
};

const getAllCostCenters = async (req, res) => {
    try {
        const costCenters = await costCenterModel
            .find()
            .populate("authorizedEmployees", "name email department")
            .populate("budgetHistory.updatedBy", "name email role")
            .sort({ createdAt: -1 });

        const financials = await loadCompanyFinance();
        return res.status(200).json({
            message: "Department Cost Centers Fetched Successfully",
            costCenters: costCenters.map(center=>({...center.toObject(),...centerTotals(center,financials)}))
        });
    } catch (err) {
        return res.status(500).json({
            message: "Failed to Fetch Department Cost Centers"
        });
    }
};

const getAuthorizedCostCenters = async (req, res) => {
    try {
        const user = req.user;
        const costCenters = await costCenterModel
            .find({
                status: "Active",
                $or: [
                    { authorizedEmployees: user._id },
                    { department: user.department, 'authorizedEmployees.0': { $exists: false } }
                ]
            })
            .select("code name department totalBudget availableBudget status")
            .sort({ code: 1 });

        return res.status(200).json({
            message: "Authorized Department Cost Centers Fetched Successfully",
            costCenters
        });
    } catch (err) {
        return res.status(500).json({
            message: "Failed to Fetch Authorized Department Cost Centers"
        });
    }
};

const getCostCenterById = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                message: "Invalid Department Cost Center ID"
            });
        }

        const costCenter = await costCenterModel
            .findById(id)
            .populate("authorizedEmployees", "name email department")
            .populate("budgetHistory.updatedBy", "name email role");

        if (!costCenter) {
            return res.status(404).json({
                message: "Department Cost Center Not Found"
            });
        }

        return res.status(200).json({
            message: "Department Cost Center Fetched Successfully",
            costCenter
        });
    } catch (err) {
        return res.status(500).json({
            message: "Failed to Fetch Department Cost Center"
        });
    }
};

const getCostCenterBudgetHistory = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                message: "Invalid Department Cost Center ID"
            });
        }

        const costCenter = await costCenterModel
            .findById(id)
            .select("code name totalBudget availableBudget budgetHistory")
            .populate("budgetHistory.updatedBy", "name email role");

        if (!costCenter) {
            return res.status(404).json({
                message: "Department Cost Center Not Found"
            });
        }

        return res.status(200).json({
            code: costCenter.code,
            name: costCenter.name,
            totalBudget: costCenter.totalBudget,
            availableBudget: costCenter.availableBudget,
            budgetHistory: [...costCenter.budgetHistory].reverse()
        });
    } catch (err) {
        return res.status(500).json({
            message: "Failed to Fetch Budget History"
        });
    }
};

const updateCostCenter = async (req, res) => {
    try {
        const { id } = req.params;
        const { code, name, status, department, authorizedEmployees } = req.body;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                message: "Invalid Department Cost Center ID"
            });
        }

        const costCenter = await costCenterModel.findById(id);

        if (!costCenter) {
            return res.status(404).json({
                message: "Department Cost Center Not Found"
            });
        }

        if (
            code === undefined &&
            name === undefined &&
            status === undefined &&
            department === undefined &&
            authorizedEmployees === undefined
        ) {
            return res.status(400).json({
                message: "No Fields Provided To Update"
            });
        }

        if (code !== undefined) costCenter.code = code.trim().toUpperCase();
        if (name !== undefined) costCenter.name = name.trim();
        if (status !== undefined) costCenter.status = status;
        if (department !== undefined) costCenter.department = department;
        if (!await validAssignment(department ?? costCenter.department, authorizedEmployees ?? costCenter.authorizedEmployees)) {
            return res.status(400).json({ message: 'Assign a department or valid employees to authorize this Department Cost Center' });
        }
        if (authorizedEmployees !== undefined) {
            costCenter.authorizedEmployees = Array.isArray(authorizedEmployees)
                ? authorizedEmployees
                : [];
        }

        await costCenter.save();

        await logAudit({
            actor: req.user._id,
            action: "COST_CENTER_UPDATED",
            entityType: "CostCenter",
            entityId: costCenter._id,
            details: { code: costCenter.code, status: costCenter.status },
            req
        });

        return res.status(200).json({
            message: "Department Cost Center Updated Successfully",
            costCenter
        });
    } catch (err) {
        if (err.code === 11000) {
            return res.status(409).json({
                message: "Department Cost Center Code Already Exists"
            });
        }

        if (err.name === "ValidationError") {
            return res.status(400).json({
                message: err.message
            });
        }

        return res.status(500).json({
            message: "Failed to Update Department Cost Center"
        });
    }
};

const updateCostCenterBudget = async (req, res) => {
    try {
        const { id } = req.params;
        const { type, amount, reason } = req.body;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                message: "Invalid Department Cost Center ID"
            });
        }

        if (!["Increase", "Decrease"].includes(type)) {
            return res.status(400).json({
                message: "Invalid Budget Type"
            });
        }

        if (
            typeof amount !== "number" ||
            !Number.isFinite(amount) ||
            amount <= 0
        ) {
            return res.status(400).json({
                message: "Invalid Budget Amount"
            });
        }

        if (typeof reason !== "string" || !reason.trim()) {
            return res.status(400).json({
                message: "Reason Is Required"
            });
        }

        const change = type === "Increase" ? amount : -amount;
        const filter = { _id: id };

        if (type === "Decrease") {
            filter.availableBudget = { $gte: amount };
            filter.totalBudget = { $gte: amount };
        }

        let costCenter;
        await mongoose.connection.transaction(async session => {
            costCenter = await costCenterModel.findOneAndUpdate(filter, {
                $inc: { totalBudget: change, availableBudget: change },
                $push: { budgetHistory: { type, amount, reason: reason.trim(), updatedBy: req.user._id } }
            }, { returnDocument: 'after', runValidators: true, session });
            if (!costCenter) fail('Department Cost Center Not Found or Insufficient Budget');
            costCenter.totalBudget = money(costCenter.totalBudget);
            costCenter.availableBudget = money(costCenter.availableBudget);
            await costCenter.save({ session });
            await logAudit({ actor: req.user._id, action: 'COST_CENTER_BUDGET_' + type.toUpperCase(),
                entityType: 'CostCenter', entityId: costCenter._id,
                details: { type, amount, reason: reason.trim() }, req, session });
        });

        return res.status(200).json({
            message: "Budget Updated Successfully",
            costCenter
        });
    } catch (err) {
        return respondError(res, err);
    }
};

module.exports = {
    createCostCenter,
    getAllCostCenters,
    getAuthorizedCostCenters,
    getCostCenterById,
    getCostCenterBudgetHistory,
    updateCostCenter,
    updateCostCenterBudget
};
