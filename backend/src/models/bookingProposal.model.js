const mongoose = require('mongoose');

// One combined itinerary per request. Revisions retain the previous Finance decisions.
const proposalSchema = new mongoose.Schema({
    travelRequest: { type: mongoose.Schema.Types.ObjectId, ref: 'TravelRequest', required: true, unique: true },
    submittedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    flight: { type: mongoose.Schema.Types.Mixed, default: null },
    hotel: { type: mongoose.Schema.Types.Mixed, default: null },
    totalAmount: { type: Number, required: true, min: 0 },
    revision: { type: Number, default: 1 },
    status: { type: String, enum: ['Pending', 'Approved', 'Rejected'], default: 'Pending' },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    reviewedAt: { type: Date, default: null },
    remarks: { type: String, default: '' },
    history: [{ revision: Number, status: String, flight: mongoose.Schema.Types.Mixed, hotel: mongoose.Schema.Types.Mixed,
        remarks: String, reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }, reviewedAt: Date }]
}, { timestamps: true, optimisticConcurrency: true });

module.exports = mongoose.model('BookingProposal', proposalSchema);
