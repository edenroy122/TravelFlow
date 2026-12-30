<<<<<<< HEAD
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");

const UPLOAD_ROOT = process.env.UPLOAD_DIR ? path.resolve(process.env.UPLOAD_DIR) : path.resolve(__dirname, "../../uploads");

const ensureDir = (dirPath) => {
    if (!fs.existsSync(dirPath)) {
        fs.mkdirSync(dirPath, { recursive: true });
    }
};

const createUploadMiddleware = (subfolder) => {
    const targetDir = path.join(UPLOAD_ROOT, subfolder);
    ensureDir(targetDir);

    const storage = multer.diskStorage({
        destination: (req, file, cb) => {
            ensureDir(targetDir);
            cb(null, targetDir);
        },
        filename: (req, file, cb) => {
            const ext = path.extname(file.originalname).toLowerCase();
            const safeName = `${Date.now()}-${crypto.randomBytes(12).toString("hex")}${ext}`;
            cb(null, safeName);
        }
    });

    const allowedMimeTypes = [
        "image/jpeg",
        "image/jpg",
        "image/png",
        "image/webp",
        "application/pdf"
    ];

    const allowedExtensions = [".jpg", ".jpeg", ".png", ".webp", ".pdf"];

    const fileFilter = (req, file, cb) => {
        const ext = path.extname(file.originalname).toLowerCase();
        const matchingTypes = { '.pdf': ['application/pdf'], '.png': ['image/png'], '.webp': ['image/webp'], '.jpg': ['image/jpeg', 'image/jpg'], '.jpeg': ['image/jpeg', 'image/jpg'] };
        if (allowedMimeTypes.includes(file.mimetype) && allowedExtensions.includes(ext) && matchingTypes[ext].includes(file.mimetype)) {
            cb(null, true);
        } else {
            cb(new Error("Only JPG, PNG, WEBP, and PDF files are allowed"), false);
        }
    };

    return multer({
        storage,
        fileFilter,
        limits: {
            fileSize: 5 * 1024 * 1024 // 5 MB
        }
    });
};

module.exports = {
    UPLOAD_ROOT,
    uploadReceipt: createUploadMiddleware("receipts"),
    uploadConfirmation: createUploadMiddleware("confirmations"),
    verifyUpload: async (req, res, next) => {
        const validateBody = require('./input.middleware');
        const files = req.file ? [req.file] : Array.isArray(req.files) ? req.files : Object.values(req.files || {}).flat();
        if (!files.length) return validateBody(req, res, next);
        res.on('finish', () => {
            if (res.statusCode >= 400) files.forEach(file => fs.promises.unlink(file.path).catch(() => {}));
        });
        try {
          for (const file of files) {
            const handle = await fs.promises.open(file.path, 'r');
            const bytes = Buffer.alloc(12);
            try { await handle.read(bytes, 0, 12, 0); } finally { await handle.close(); }
            const ext = path.extname(file.filename).toLowerCase();
=======
const multer = require('multer');
const path = require('node:path');
const crypto = require('node:crypto');
const storage = require('../utils/documentStorage');

const matchingTypes = { '.pdf': ['application/pdf'], '.png': ['image/png'], '.webp': ['image/webp'], '.jpg': ['image/jpeg', 'image/jpg'], '.jpeg': ['image/jpeg', 'image/jpg'] };
const createUploadMiddleware = folder => multer({
    storage: multer.memoryStorage(),
    fileFilter: (req, file, cb) => {
        if (!matchingTypes[path.extname(file.originalname).toLowerCase()]?.includes(file.mimetype)) return cb(new Error('Only JPG, PNG, WEBP, and PDF files are allowed'));
        file.documentFolder = folder;
        cb(null, true);
    },
    limits: { fileSize: 5 * 1024 * 1024, files: 2, fields: 60, parts: 62 }
});

async function verifyUpload(req, res, next) {
    const files = req.file ? [req.file] : Array.isArray(req.files) ? req.files : Object.values(req.files || {}).flat();
    const uploaded = [];
    let cleanupStarted = false;
    const cleanup = async () => {
        if (cleanupStarted) return;
        cleanupStarted = true;
        const results = await Promise.allSettled(uploaded.map(key => storage.remove(key)));
        if (results.some(result => result.status === 'rejected')) console.error('Document cleanup failed; check storage availability.');
    };
    res.on('finish', () => { if (res.statusCode >= 400) void cleanup(); });
    try {
        let validBody = false;
        require('./input.middleware')(req, res, () => { validBody = true; });
        if (!validBody) return;
        for (const file of files) {
            const bytes = file.buffer;
            const ext = path.extname(file.originalname).toLowerCase();
>>>>>>> 0ff9c8a (updated)
            const valid = ext === '.pdf' ? bytes.subarray(0, 5).toString() === '%PDF-' :
                ['.jpg', '.jpeg'].includes(ext) ? bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff :
                ext === '.png' ? bytes.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10])) :
                ext === '.webp' && bytes.subarray(0,4).toString() === 'RIFF' && bytes.subarray(8,12).toString() === 'WEBP';
            if (!valid) return res.status(400).json({ message: 'File content does not match its allowed type' });
<<<<<<< HEAD
            file.sha256 = crypto.createHash('sha256').update(await fs.promises.readFile(file.path)).digest('hex');
          }
            return validateBody(req, res, next);
        } catch (err) { next(err); }
    }
};
=======
            file.sha256 = crypto.createHash('sha256').update(bytes).digest('hex');
        }
        for (const file of files) {
            const provider = storage.provider();
            if (!['local', 'supabase'].includes(provider) || (provider === 'local' && process.env.NODE_ENV === 'production')) throw Object.assign(new Error('Supabase document storage is required for production uploads'), { status: 503 });
            file.filename = `${provider === 'supabase' ? 'sb-' : ''}${Date.now()}-${crypto.randomBytes(12).toString('hex')}${path.extname(file.originalname).toLowerCase()}`;
            const key = `${file.documentFolder}/${file.filename}`;
            // Include attempted keys to clean up a write that succeeded before a timeout.
            uploaded.push(key);
            await storage.put(key, file.buffer, file.mimetype === 'image/jpg' ? 'image/jpeg' : file.mimetype);
            delete file.buffer;
            if (req.aborted || res.destroyed) { await cleanup(); return; }
        }
        return next();
    } catch (error) {
        await cleanup();
        if (error.status === 503) return res.status(503).json({ message: error.message });
        return next(error);
    }
}
module.exports = { UPLOAD_ROOT: storage.UPLOAD_ROOT, uploadReceipt: createUploadMiddleware('receipts'), uploadConfirmation: createUploadMiddleware('confirmations'), verifyUpload };
>>>>>>> 0ff9c8a (updated)
