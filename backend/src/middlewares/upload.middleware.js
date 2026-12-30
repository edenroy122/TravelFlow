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
            const valid = ext === '.pdf' ? bytes.subarray(0, 5).toString() === '%PDF-' :
                ['.jpg', '.jpeg'].includes(ext) ? bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff :
                ext === '.png' ? bytes.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10])) :
                ext === '.webp' && bytes.subarray(0,4).toString() === 'RIFF' && bytes.subarray(8,12).toString() === 'WEBP';
            if (!valid) return res.status(400).json({ message: 'File content does not match its allowed type' });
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
