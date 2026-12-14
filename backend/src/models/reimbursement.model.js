const mongoose = require("mongoose");

const reimbursementSchema = new mongoose.Schema(
    {
        employee: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },
        travelRequest: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "TravelRequest",
            required: true
        },
        expenses: [
            {
                type: mongoose.Schema.Types.ObjectId,
                ref: "Expense",
                required: true
            }
        ],
        directSubmission: { type: Boolean, default: false },
        claimedAmount: {
            type: Number,
            required: true,
            min: 0
        },
        approvedAmount: {
            type: Number,
            default: 0,
            min: 0
        },
        status: {
            type: String,
            enum: ["Pending", "Approved", "Rejected", "Paid"],
            default: "Pending"
        },
        reviewedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null
        },
        reviewedAt: {
            type: Date,
            default: null
        },
        remarks: {
            type: String,
            default: ""
        },
        paymentDate: {
            type: Date,
            default: null
        },
        paymentReference: {
            type: String,
            default: ""
        },
        paidBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null
        }
    },
    { timestamps: true }
);

reimbursementSchema.index({ employee: 1, createdAt: -1 });
reimbursementSchema.index({ status: 1, createdAt: -1 });

module.exports = mongoose.model("Reimbursement", reimbursementSchema);
