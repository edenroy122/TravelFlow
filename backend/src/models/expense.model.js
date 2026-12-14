const mongoose = require("mongoose");

const expenseSchema = new mongoose.Schema(
    {
        travelRequest: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "TravelRequest",
            required: true
        },
        booking: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "TravelBooking",
            default: null
        },
        submittedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },
        expenseCategory: {
            type: String,
            enum: ["Flight", "Hotel", "Food", "Local Transport", "Other"],
            required: true
        },
        expenseDate: {
            type: Date,
            required: true
        },
        amount: {
            type: Number,
            required: true,
            min: 0
        },
        description: {
            type: String,
            required: true,
            trim: true
        },
        receipt: {
            type: String,
            default: ""
        },
        receiptHash: { type: String },
        claimEntry: { type: Boolean, default: false },
        workflowVersion: { type: Number },
        recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
        paymentArrangement: { type: String, default: '' },
        fundingType: { type: String, enum: ['Direct Company Payment', 'Prepaid Arrangement', 'Company Advance'] },
        fundingReference: { type: String, default: '' },
        checkInDate: { type: Date },
        checkOutDate: { type: Date },
        paymentMethod: {
            type: String,
            enum: ["Company Paid", "Employee Paid"],
            required: true
        },
        paymentInstrument: { type: String, default: '' },
        status: {
            type: String,
            enum: ["Draft", "Submitted", "Approved", "Rejected"],
            default: "Draft"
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
        reimbursed: {
            type: Boolean,
            default: false
        }
    },
    { timestamps: true }
);

expenseSchema.index({ submittedBy: 1, createdAt: -1 });
expenseSchema.index({ travelRequest: 1, status: 1 });
expenseSchema.index({ submittedBy: 1, receiptHash: 1, expenseCategory: 1 }, {
    unique: true,
    partialFilterExpression: { receiptHash: { $type: 'string' }, status: { $in: ['Submitted', 'Approved'] } }
});

module.exports = mongoose.model("Expense", expenseSchema);
