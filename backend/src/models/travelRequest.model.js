
const mongoose = require("mongoose");
const { travelCategories } = require('../utils/travelOptions');

const travelRequestSchema = new mongoose.Schema(
    {
        // Employee Details
        requestedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        reportingManager: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        // Department Cost Center
        costCenter: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "CostCenter",
            required: true
        },

        // Employee Policy Tier
        policyTier: {
            type: String,
            enum: ["Tier 1", "Tier 2", "Tier 3"],
            required: true
        },

        // Project Details
        projectCode: {
            type: String,
            trim: true,
            default: ""
        },

        // Travel Details
        // Optional on historical records; the create API requires a category for new requests.
        travelCategory: { type: String, enum: travelCategories },
        travelType: {
            type: String,
            enum: ["Domestic", "International"],
            required: true
        },

        source: {
            type: String,
            required: true,
            uppercase: true,
            trim: true
        },

        destination: {
            type: String,
            required: true,
            uppercase: true,
            trim: true
        },

        startDate: {
            type: Date,
            required: true
        },

        endDate: {
            type: Date,
            required: true
        },

        durationDays: {
            type: Number,
            required: true,
            min: 1
        },

        durationNights: {
            type: Number,
            required: true,
            min: 0
        },

        purpose: {
            type: String,
            required: true,
            trim: true
        },

        // Flight Details
        flightClass: {
            type: String,
            enum: ["Economy", "Premium Economy", "Business"],
            required: true
        },

        flightSeatPreference: {
            type: String,
            default: ""
        },

        preferredFlightTime: {
            type: String,
            default: ""
        },

        flightEstimate: {
            type: Number,
            required: true,
            min: 0
        },

        // Hotel Details
        preferredHotelChain: {
            type: String,
            default: ""
        },

        hotelNightlyRate: {
            type: Number,
            required: true,
            min: 0
        },

        // Food Allowance
        dailyPerDiem: {
            type: Number,
            required: true,
            min: 0
        },

        // Total Estimated Cost
        flightSegmentsExpected: { type: Number, default: 1, min: 0, max: 20 },
        estimatedCost: {
            type: Number,
            required: true,
            min: 0
        },

        // Payment Method
        billingType: {
            type: String,
            // Employee is retained only so historical documents remain readable.
            enum: ["Company", "Employee"],
            default: "Company",
            required: true
        },

        // Overall Travel Request Status
        status: {
            type: String,
            enum: [
                "Pending",
                "Approved",
                "Rejected",
                "Cancelled"
            ],
            default: "Pending"
        },

        // Manager Approval
        managerStatus: {
            type: String,
            enum: ["Pending", "Approved", "Rejected"],
            default: "Pending"
        },

        managerRemarks: {
            type: String,
            default: ""
        },

        managerReviewedAt: {
            type: Date,
            default: null
        },

        // Finance Approval
        financeOwner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
        financeClaimedAt: { type: Date, default: null },
        financeAssignedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
        financeStatus: {
            type: String,
            enum: [
                "Pending",
                "Approved",
                "Rejected"
            ],
            default: "Pending"
        },

        financeReviewedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null
        },

        financeRemarks: {
            type: String,
            default: ""
        },

        financeReviewedAt: {
            type: Date,
            default: null
        },

        // Budget Reservation & Reconciliation
        financialVersion: { type: Number, default: 0 },
        originalAvailableBudget: { type: Number, default: null, min: 0 },
        actualCompanySpending: { type: Number, default: 0, min: 0 },
        eligibleEmployeeReimbursement: { type: Number, default: 0, min: 0 },
        actualReimbursementPaid: { type: Number, default: 0, min: 0 },
        releasedAmount: { type: Number, default: 0, min: 0 },
        reservedAmount: {
            type: Number,
            default: 0,
            min: 0
        },

        reconciled: {
            type: Boolean,
            default: false
        },

        reconciledAt: {
            type: Date,
            default: null
        },

        finalSettledAmount: {
            type: Number,
            default: 0,
            min: 0
        }
    },
    {
        timestamps: true
    }
);

travelRequestSchema.index({ requestedBy: 1, createdAt: -1 });
travelRequestSchema.index({ reportingManager: 1, managerStatus: 1 });
travelRequestSchema.index({ managerStatus: 1, financeStatus: 1, status: 1 });

module.exports = mongoose.model(
    "TravelRequest",
    travelRequestSchema
);
