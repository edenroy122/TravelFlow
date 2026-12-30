const bcrypt = require("bcryptjs");
const User = require("../models/user.model");

const createAdmin = async () => {
    try {
        const adminExists = await User.findOne({ role: 'Admin' });

        if (adminExists) {
            console.log("Admin already exists");
            return;
        }

        if (!process.env.ADMIN_EMAIL || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(process.env.ADMIN_EMAIL) ||
            !/^(?=.*[A-Za-z])(?=.*\d)(?=.*[^A-Za-z0-9\s]).{8,}$/.test(process.env.ADMIN_PASSWORD || '')) {
            throw new Error('Set a valid ADMIN_EMAIL and strong ADMIN_PASSWORD for first startup');
        }
        if (await User.exists({ email: process.env.ADMIN_EMAIL.toLowerCase(), deletedAt: null })) {
            throw new Error('ADMIN_EMAIL already belongs to a non-admin account');
        }

        const hashedPassword = await bcrypt.hash(
            process.env.ADMIN_PASSWORD,
            10
        );

        await User.create({
            name: "Admin",
            email: process.env.ADMIN_EMAIL,
            password: hashedPassword,
            role: "Admin",
            mustChangePassword: true,
            department : "Other",
            status : "Active",
            policyTier: "Tier 2"
            
        });

        console.log("Admin created successfully");

    } catch (error) {
        console.error("Admin creation failed:", error.message);
        throw error;
    }
};

module.exports = createAdmin;
