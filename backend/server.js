require("dotenv").config({ path: require('path').join(__dirname, '.env'), quiet: true });
const app = require("./src/app");
const connectdb = require("./src/db/db");
const createAdmin = require("./src/utils/createAdmin");
const mongoose = require('mongoose');

const PORT = process.env.PORT || 3001;

const startServer = async () => {
    try {
        if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
            throw new Error('JWT_SECRET must contain at least 32 characters');
        }
        if (process.env.NODE_ENV === 'production' && (!process.env.FRONTEND_URL || !process.env.SMTP_HOST || !process.env.SMTP_FROM)) {
            throw new Error('Production requires FRONTEND_URL, SMTP_HOST, and SMTP_FROM');
        }
        await connectdb();
        await Promise.all(mongoose.modelNames().map(name => mongoose.model(name).init()));
        await require('./src/utils/userEmailIndex')();
        await createAdmin();

        const server = app.listen(PORT, () => {
            console.log(`Server running on port ${PORT}`);
        });
        const shutdown = () => server.close(async () => { await mongoose.disconnect(); process.exit(0); });
        process.on('SIGTERM', shutdown);
        process.on('SIGINT', shutdown);
    } catch (err) {
        console.error("Server Startup Failed:", err.message);
        process.exit(1);
    }
};

startServer();
