
const jwt = require("jsonwebtoken");
const User = require("../models/user.model");

const authMiddleware = async (req, res, next) => {
    try {
        const token = /^Bearer (\S+)$/.exec(req.headers.authorization || '')?.[1];

        if (!token) {
            return res.status(401).json({
                message: "Login is required"
            });
        }

        const decoded = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });

        const user = await User.findById(decoded.id).select('+tokenVersion');

        if (!user || user.deletedAt || user.status !== "Active" || (decoded.version || 0) !== (user.tokenVersion || 0)) {
            return res.status(401).json({
                message: "Invalid user or inactive account"
            });
        }

        req.user = user;

        const allowed = ['/api/auth/me', '/api/auth/logout', '/api/auth/change-password', '/api/user/profile'];
        if (user.mustChangePassword && !allowed.includes(req.originalUrl.split('?')[0])) {
            return res.status(403).json({ message: 'Change your initial password before continuing' });
        }

        next();

    } catch (error) {
        return res.status(401).json({
            message: "Invalid or expired token"
        });
    }
};

module.exports = authMiddleware;
