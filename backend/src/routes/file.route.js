const express = require("express");
const path = require("path");
const fs = require("fs");
<<<<<<< HEAD
=======
const { Readable } = require('node:stream');
const { pipeline } = require('node:stream/promises');
const storage = require('../utils/documentStorage');
>>>>>>> 0ff9c8a (updated)
const router = express.Router();
const authMiddleware = require("../middlewares/auth.middleware");
const { UPLOAD_ROOT } = require("../middlewares/upload.middleware");
const Expense = require("../models/expense.model");
const TravelBooking = require("../models/travelBooking.model");
const TravelRequest = require('../models/travelRequest.model');

router.get("/:folder/:filename", authMiddleware, async (req, res) => {
    try {
        const { folder, filename } = req.params;

        if (!["receipts", "confirmations"].includes(folder)) {
            return res.status(400).json({ message: "Invalid file folder" });
        }

        // Prevent path traversal
        const safeFilename = path.basename(filename);
        if (safeFilename !== filename || ['.', '..'].includes(filename)) {
            return res.status(400).json({ message: "Invalid filename" });
        }

        const relativePath = `${folder}/${safeFilename}`;

        // Authorization check: Admin and Finance can view any; Employee can view their own
        if (!["Admin", "Finance"].includes(req.user.role)) {
            if (folder === "receipts") {
                const ownedExpense = await Expense.findOne({
                    receipt: relativePath,
                    submittedBy: req.user._id
                });
                if (!ownedExpense) {
                    return res.status(403).json({ message: "Access denied" });
                }
            } else {
                const ownedBooking = await TravelBooking.findOne({
                    $or: [{ confirmationDocument: relativePath }, { cancellationDocument: relativePath }, { paymentReceipt: relativePath }],
                    travelRequest: { $in: await TravelRequest.find({ requestedBy: req.user._id }).distinct('_id') }
                });
                if (!ownedBooking) {
                    return res.status(403).json({ message: "Access denied" });
                }
            }
        }

<<<<<<< HEAD
=======
        res.set('X-Content-Type-Options', 'nosniff');
        res.set('Cache-Control', 'private, no-store');
        if (storage.isRemote(relativePath)) {
            const object = await storage.download(relativePath);
            res.attachment(safeFilename);
            await pipeline(Readable.fromWeb(object.body), res);
            return;
        }
>>>>>>> 0ff9c8a (updated)
        const filePath = path.join(UPLOAD_ROOT, folder, safeFilename);
        if (!fs.existsSync(filePath)) {
            return res.status(404).json({ message: "File not found" });
        }

        res.set('X-Content-Type-Options', 'nosniff');
        res.set('Cache-Control', 'private, no-store');
        return res.download(filePath, safeFilename);
    } catch (err) {
<<<<<<< HEAD
        return res.status(500).json({ message: "Failed to retrieve file" });
=======
        if (res.headersSent) return res.destroy();
        return res.status(err.status || 500).json({ message: err.status ? err.message : "Failed to retrieve file" });
>>>>>>> 0ff9c8a (updated)
    }
});

module.exports = router;
