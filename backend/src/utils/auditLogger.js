const AuditLog = require("../models/auditLog.model");

const logAudit = async ({
    actor = null,
    action,
    entityType,
    entityId = null,
    details = {},
    req = null,
    session = null
}) => {
    try {
        const ipAddress = req
            ? req.ip || req.socket?.remoteAddress || ""
            : "";

        const doc = {
            actor,
            action,
            entityType,
            entityId,
            details,
            ipAddress
        };

        if (session) {
            await AuditLog.create([doc], { session });
        } else {
            await AuditLog.create(doc);
        }
    } catch (err) {
        if (session) throw err;
        console.error("Audit Log Error:", err.message);
    }
};

module.exports = { logAudit };
