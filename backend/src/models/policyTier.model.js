const mongoose = require("mongoose");

const travelPolicySchema = new mongoose.Schema({

    tier: {
        type: String,
        enum: ["Tier 1", "Tier 2", "Tier 3"],
        required: true,
        unique: true
    },

    flightClass: {
        type: String,
        enum: ["Economy", "Premium Economy", "Business"],
        required: true
    },

    maxFlightAmount: {
        type: Number,
        required: true,
        min: 0
    },

    maxHotelPerNight: {
        type: Number,
        required: true,
        min: 0
    },

    maxFoodPerDay: {
        type: Number,
        required: true,
        min: 0
    },

    status: {
        type: String,
        enum: ["Active", "Inactive"],
        default: "Active"
    }

}, { timestamps: true });

module.exports = mongoose.model("TravelPolicy", travelPolicySchema);