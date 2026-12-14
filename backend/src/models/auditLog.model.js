const mongoose = require("mongoose");

const auditLogSchema = new mongoose.Schema(
    {
        actor: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null
        },
        action: {
            type: String,
            required: true,
            trim: true
        },
        entityType: {
            type: String,
            enum: [
                "Auth",
                "User",
                "CostCenter",
                "TravelPolicy",
                "TravelRequest",
                "TravelBooking",
                "BookingProposal",
                "Expense",
                "Reimbursement"
            ],
            required: true
        },
        entityId: {
            type: mongoose.Schema.Types.ObjectId,
            default: null
        },
        details: {
            type: mongoose.Schema.Types.Mixed,
            default: {}
        },
        ipAddress: {
            type: String,
            default: ""
        }
    },
    { timestamps: true }
);

auditLogSchema.index({ entityType: 1, createdAt: -1 });
auditLogSchema.index({ actor: 1, createdAt: -1 });

module.exports = mongoose.model("AuditLog", auditLogSchema);
