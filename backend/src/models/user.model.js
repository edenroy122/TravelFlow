const mongoose = require('mongoose')

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true
    },

    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true
    },

    password: {
      type: String,
      required: true,
      select: false
    },

    role: {
      type: String,
      enum: ["Admin", "Employee", "Manager", "Finance"],
      default: "Employee"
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
        "Other"
      ],
      required: true
    },

    policyTier: {
      type: String,
      enum: ["Tier 1", "Tier 2", "Tier 3"],
      default: "Tier 3"
    },

    reportingManager: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null
    },

    status: {
      type: String,
      enum: ["Active", "Inactive"],
      default: "Active"
    },

    mustChangePassword: {
      type: Boolean,
      default: false
    },

    deletedAt: { type: Date, default: null },

    tokenVersion: { type: Number, default: 0, select: false },

    resetPasswordToken: {
      type: String,
      default: null,
      select: false
    },

    resetPasswordExpires: {
      type: Date,
      default: null,
      select: false
    }
  },
  { timestamps: true }
);

// Retained deleted accounts must not reserve a login email.
userSchema.index({ email: 1 }, { unique: true, name: 'unique_live_user_email', partialFilterExpression: { deletedAt: null } });

module.exports = mongoose.model("User", userSchema);
