
const mongoose = require("mongoose");
const travelPolicyModel = require("../models/policyTier.model");
const { logAudit } = require("../utils/auditLogger");

const tiers = ["Tier 1", "Tier 2", "Tier 3"];
const flightClasses = ["Economy", "Premium Economy", "Business"];


const validAmount = (amount) => {
    return typeof amount === "number" &&
        Number.isFinite(amount) &&
        amount >= 0;
};

// 1. Create Policy
const createPolicy = async (req, res) => {
    try {
        const {
            tier,
            flightClass,
            maxFlightAmount,
            maxHotelPerNight,
            maxFoodPerDay
        } = req.body;

        if (
            !tier ||
            !flightClass ||
            maxFlightAmount === undefined ||
            maxHotelPerNight === undefined ||
            maxFoodPerDay === undefined
        ) {
            return res.status(400).json({
                message: "All Fields Are Required"
            });
        }

        if (!tiers.includes(tier) ||
            !flightClasses.includes(flightClass)) {
            return res.status(400).json({
                message: "Invalid Tier or Flight Class"
            });
        }

        if (
            !validAmount(maxFlightAmount) ||
            !validAmount(maxHotelPerNight) ||
            !validAmount(maxFoodPerDay)
        ) {
            return res.status(400).json({
                message: "Amounts Must Be Valid Non-Negative Numbers"
            });
        }

        const exists = await travelPolicyModel.findOne({ tier });

        if (exists) {
            return res.status(409).json({
                message: "Policy Already Exists For This Tier"
            });
        }

        const policy = await travelPolicyModel.create({
            tier,
            flightClass,
            maxFlightAmount,
            maxHotelPerNight,
            maxFoodPerDay
        });

        await logAudit({ actor: req.user._id, action: 'POLICY_CREATED', entityType: 'TravelPolicy', entityId: policy._id, req });

        return res.status(201).json({
            message: "Policy Created Successfully",
            policy
        });

    } catch (err) {
        console.log("Create Policy Error:", err);

        if (err.code === 11000) {
            return res.status(409).json({
                message: "Policy Already Exists For This Tier"
            });
        }

        return res.status(500).json({
            message: "Failed To Create Policy"
        });
    }
};

// 2. Get All Policies
const getAllPolicies = async (req, res) => {
    try {
        const policies = await travelPolicyModel.find();

        return res.status(200).json({
            policies
        });

    } catch (err) {
        return res.status(500).json({
            message: "Failed To Fetch Policies"
        });
    }
};

// 3. Get Policy By ID
const getPolicyById = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                message: "Invalid Policy ID"
            });
        }

        const policy = await travelPolicyModel.findById(id);

        if (!policy) {
            return res.status(404).json({
                message: "Policy Not Found"
            });
        }

        return res.status(200).json({
            policy
        });

    } catch (err) {
        return res.status(500).json({
            message: "Failed To Fetch Policy"
        });
    }
};

// 4. Update Policy
const updatePolicy = async (req, res) => {
    try {
        const { id } = req.params;

        const {
            flightClass,
            maxFlightAmount,
            maxHotelPerNight,
            maxFoodPerDay
        } = req.body;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                message: "Invalid Policy ID"
            });
        }

        const updates = {};

        if (flightClass !== undefined) {
            if (!flightClasses.includes(flightClass)) {
                return res.status(400).json({
                    message: "Invalid Flight Class"
                });
            }

            updates.flightClass = flightClass;
        }

        const amounts = {
            maxFlightAmount,
            maxHotelPerNight,
            maxFoodPerDay
        };

        for (const [field, value] of Object.entries(amounts)) {
            if (value !== undefined) {
                if (!validAmount(value)) {
                    return res.status(400).json({
                        message: `Invalid ${field}`
                    });
                }

                updates[field] = value;
            }
        }

        if (Object.keys(updates).length === 0) {
            return res.status(400).json({
                message: "No Valid Fields Provided"
            });
        }

        const policy = await travelPolicyModel.findByIdAndUpdate(
            id,
            { $set: updates },
            { returnDocument: 'after', runValidators: true }
        );

        if (!policy) {
            return res.status(404).json({
                message: "Policy Not Found"
            });
        }

        return res.status(200).json({
            message: "Policy Updated Successfully",
            policy
        });

    } catch (err) {
        console.log("Update Policy Error:", err);

        return res.status(500).json({
            message: "Failed To Update Policy"
        });
    }
};

// 5. Update Policy Status
const updatePolicyStatus = async (req, res) => {
    try {
        const { id } = req.params;
        const { status } = req.body;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                message: "Invalid Policy ID"
            });
        }

        if (!["Active", "Inactive"].includes(status)) {
            return res.status(400).json({
                message: "Invalid Status"
            });
        }

        const policy = await travelPolicyModel.findByIdAndUpdate(
            id,
            { $set: { status } },
            { returnDocument: 'after', runValidators: true }
        );

        if (!policy) {
            return res.status(404).json({
                message: "Policy Not Found"
            });
        }

        return res.status(200).json({
            message: "Policy Status Updated Successfully",
            policy
        });

    } catch (err) {
        return res.status(500).json({
            message: "Failed To Update Policy Status"
        });
    }
};

// 6. Get My Policy
const getMyPolicy = async (req, res) => {
    try {
        const policy = await travelPolicyModel.findOne({
            tier: req.user.policyTier
        });

        if (!policy) {
            return res.status(404).json({
                code: 'POLICY_NOT_CONFIGURED',
                tier: req.user.policyTier,
                message: `No travel policy is configured for ${req.user.policyTier}. Ask your administrator to create it in Travel Policies.`
            });
        }

        if (policy.status !== 'Active') {
            return res.status(409).json({
                code: 'POLICY_INACTIVE',
                tier: req.user.policyTier,
                message: `The travel policy for ${req.user.policyTier} is inactive. Ask your administrator to activate it in Travel Policies.`
            });
        }

        return res.status(200).json({
            policy
        });
    } catch (err) {
        return res.status(500).json({
            message: "Failed To Fetch Your Policy"
        });
    }
};

module.exports = {
    createPolicy,
    getAllPolicies,
    getPolicyById,
    updatePolicy,
    updatePolicyStatus,
    getMyPolicy
};
