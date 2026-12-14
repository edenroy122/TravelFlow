const mongoose = require("mongoose");

const travelBookingSchema = new mongoose.Schema(
    {
        travelRequest: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "TravelRequest",
            required: true
        },
        bookedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },
        bookingType: {
            type: String,
            enum: ["Flight", "Hotel"],
            required: true
        },
        bookingReference: {
            type: String,
            required: true,
            trim: true
        },
        proposal: { type: mongoose.Schema.Types.ObjectId, ref: 'BookingProposal', default: null },
        proposalRevision: { type: Number },
        workflowVersion: { type: Number },
        source: { type: String, trim: true },
        destination: { type: String, trim: true },
        location: { type: String, trim: true },
        paymentReceipt: { type: String, default: '' },
        paymentArrangement: { type: String, trim: true, default: '' },
        provider: {
            type: String,
            required: true,
            trim: true
        },
        bookingDate: {
            type: Date,
            required: true
        },
        travelDate: {
            type: Date,
            default: null
        },
        flightNumber: { type: String, trim: true, required: function () { return this.isNew && this.bookingType === 'Flight'; } },
        flightClass: { type: String, enum: ['Economy', 'Premium Economy', 'Business'], required: function () { return this.isNew && this.bookingType === 'Flight'; } },
        departureDate: { type: Date, required: function () { return this.isNew && this.bookingType === 'Flight'; } },
        arrivalDate: { type: Date, required: function () { return this.isNew && this.bookingType === 'Flight'; } },
        checkInDate: {
            type: Date,
            required: function () { return this.bookingType === 'Hotel'; },
            default: null
        },
        checkOutDate: {
            type: Date,
            required: function () { return this.bookingType === 'Hotel'; },
            default: null
        },
        bookingAmount: {
            type: Number,
            required: true,
            min: 0
        },
        paymentMethod: {
            type: String,
            // Legacy labels remain readable; new writes use the actual payment instrument.
            enum: ['Corporate Card', 'Central Billing', 'Personal Card', 'UPI', 'Net Banking', 'Other', 'Company Paid', 'Employee Paid'],
            required: true
        },
        status: {
            type: String,
            enum: ["Confirmed", "Cancelled"],
            default: "Confirmed"
        },
        bookingStatus: { type: String, enum: ['Confirmed', 'Cancelled'], default: 'Confirmed' },
        paymentStatus: { type: String, enum: ['Pending', 'Paid', 'Refunded'], default: 'Pending' },
        paymentReference: { type: String, default: '' },
        paymentDate: { type: Date, default: null },
        paymentVerifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
        cancellationReason: { type: String, default: '' },
        cancellationDocument: { type: String, default: '' },
        cancelledBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
        cancelledAt: { type: Date, default: null },
        cancellationReconciled: { type: Boolean, default: false },
        retainedAmount: { type: Number, min: 0, default: 0 },
        refundAmount: { type: Number, min: 0, default: 0 },
        refundReference: { type: String, default: '' },
        refundDate: { type: Date, default: null },
        remarks: { type: String, default: '' },
        confirmationDocument: {
            type: String,
            default: ""
        },
        history: [{ action: String, updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }, details: mongoose.Schema.Types.Mixed, date: { type: Date, default: Date.now } }],
        notes: {
            type: String,
            default: ""
        }
    },
    { timestamps: true, optimisticConcurrency: true }
);

travelBookingSchema.index({ travelRequest: 1, bookingReference: 1 }, { unique: true });
travelBookingSchema.index({ bookedBy: 1, createdAt: -1 });
travelBookingSchema.index({ travelRequest: 1, status: 1 });

travelBookingSchema.pre('validate', function () {
    this.bookingStatus = this.status;
});

module.exports = mongoose.model("TravelBooking", travelBookingSchema);
