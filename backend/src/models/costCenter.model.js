const mongoose = require("mongoose");

const costCenterSchema = new mongoose.Schema(
    {
        code: {
            type: String,
            required: true,
            unique: true,
            uppercase: true,
            trim: true
        },

        name: {
            type: String,
            required: true,
            trim: true
        },

        department: {
            type: String,
            enum: [
                "IT",
                "HR",
                "Finance",
                "Sales",
                "Marketing",
                "Operations",
                "Accounts",
                "Other",
                "All"
            ],
            default: "All"
        },

        authorizedEmployees: [
            {
                type: mongoose.Schema.Types.ObjectId,
                ref: "User"
            }
        ],

        totalBudget: {
            type: Number,
            required: true,
            min: 0
        },

        availableBudget: {
            type: Number,
            required: true,
            min: 0
        },

        status: {
            type: String,
            enum: ["Active", "Inactive"],
            default: "Active"
        },

        budgetHistory: [
            {
                type: {
                    type: String,
                    enum: ["Increase", "Decrease", "Reservation", "Release", "Settlement"],
                    required: true
                },

                amount: {
                    type: Number,
                    required: true
                },

                reason: {
                    type: String,
                    required: true
                },

                updatedBy: {
                    type: mongoose.Schema.Types.ObjectId,
                    ref: "User",
                    required: true
                },

                updatedAt: {
                    type: Date,
                    default: Date.now
                }
            }
        ]
    },
    {
        timestamps: true
    }
);

module.exports = mongoose.model("CostCenter", costCenterSchema);