const AuditLog = require("../models/auditLog.model");

const getAuditLogs = async (req, res) => {
    try {
        const page = Math.max(1, parseInt(req.query.page, 10) || 1);
        const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 50));
        const filter = {};

        if (req.query.entityType) {
            filter.entityType = req.query.entityType;
        }
        if (req.query.action) {
            const text = req.query.action.trim().slice(0, 100).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            filter.action = new RegExp(text, 'i');
        }

        const [logs, total] = await Promise.all([
            AuditLog.find(filter)
                .populate("actor", "name email role")
                .sort({ createdAt: -1 })
                .skip((page - 1) * limit)
                .limit(limit),
            AuditLog.countDocuments(filter)
        ]);

        return res.status(200).json({
            total,
            page,
            pages: Math.ceil(total / limit),
            logs
        });
    } catch (err) {
        return res.status(500).json({
            message: "Failed to fetch audit logs"
        });
    }
};

module.exports = { getAuditLogs };
