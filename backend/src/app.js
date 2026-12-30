const express = require("express");
const cors = require("cors");
const multer = require("multer");

const authRoute = require("./routes/auth.route");
const userRoute = require("./routes/user.route");
const costCenterRoute = require("./routes/costCenter.route");
const travelPolicyRoute = require("./routes/travelPolicy.route");
const travelRequestRoute = require("./routes/travelRequest.route");
const travelBookingRoute = require("./routes/travelBooking.route");
const expenseRoute = require("./routes/expense.route");
const reimbursementRoute = require("./routes/reimbursement.route");
const dashboardRoute = require("./routes/dashboard.route");
const auditLogRoute = require("./routes/auditLog.route");
const fileRoute = require("./routes/file.route");

const app = express();
if (process.env.NODE_ENV === 'production') app.set('trust proxy', 1);
app.disable('x-powered-by');

const allowedOrigins = (process.env.FRONTEND_URL || "http://localhost:5173,http://localhost:3000")
    .split(",")
    .map((o) => {
        const value = o.trim();
        // CORS compares origins, not login pages or trailing-slash URLs.
        try { return new URL(value).origin; }
        catch { return value; }
    })
    .filter(Boolean);

app.use(
    cors({
        origin: (origin, callback) => {
            if (!origin || allowedOrigins.includes(origin) || (process.env.NODE_ENV !== 'production' && allowedOrigins.includes("*"))) {
                return callback(null, true);
            }
            return callback(new Error("Not allowed by CORS"));
        },
        credentials: true
    })
);

app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: false, limit: '100kb' }));
app.use(require('./middlewares/input.middleware'));
app.use((req, res, next) => {
    res.set('X-Content-Type-Options', 'nosniff');
    res.set('Referrer-Policy', 'same-origin');
    if (Object.values(req.query).some(value => typeof value !== 'string')) return res.status(400).json({ message: 'Invalid query parameters' });
    next();
});

app.get("/api/health", (req, res) => {
    const ready = require('mongoose').connection.readyState === 1;
    res.status(ready ? 200 : 503).json({ status: ready ? 'ok' : 'unavailable', service: "TravelFlow CTMS API" });
});

app.use("/api/auth", authRoute);
app.use("/api/user", userRoute);
app.use("/api/costCenter", costCenterRoute);
app.use("/api/travelPolicy", travelPolicyRoute);
app.use("/api/travelRequest", travelRequestRoute);
app.use("/api/booking", travelBookingRoute);
app.use("/api/expense", expenseRoute);
app.use("/api/reimbursement", reimbursementRoute);
app.use('/api/archive', require('./routes/archive.route'));
app.use("/api/dashboard", dashboardRoute);
app.use("/api/audit-logs", auditLogRoute);
app.use("/api/files", fileRoute);
app.use('/api/notifications', require('./routes/notification.route'));

app.use((req, res) => res.status(404).json({ message: 'API route not found' }));

// Global error handler (including Multer upload errors)
app.use((err, req, res, next) => {
    if (err.type === 'entity.parse.failed') return res.status(400).json({ message: 'Invalid JSON body' });
    if (err.type === 'entity.too.large') return res.status(413).json({ message: 'Request body too large' });
    if (err instanceof multer.MulterError) {
        if (err.code === "LIMIT_FILE_SIZE") {
            return res.status(400).json({
                message: "File too large. Maximum allowed size is 5MB"
            });
        }
        return res.status(400).json({
            message: err.message
        });
    }

    if (err && err.message && err.message.includes("Only JPG, PNG, WEBP, and PDF")) {
        return res.status(400).json({
            message: err.message
        });
    }

    if (err && err.message === "Not allowed by CORS") {
        return res.status(403).json({
            message: "CORS origin not allowed"
        });
    }

    console.error("Unhandled Error:", err);
    return res.status(500).json({
        message: "Internal Server Error"
    });
});

module.exports = app;
