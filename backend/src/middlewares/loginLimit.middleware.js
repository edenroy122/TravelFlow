const attempts = new Map();
const interval = 15 * 60 * 1000;
module.exports = (req, res, next) => {
    const now = Date.now();
    const key = req.ip;
    let entry = attempts.get(key);
    if (!entry || now > entry.until) entry = { count: 0, until: now + interval };
    entry.count++;
    attempts.set(key, entry);
    if (attempts.size > 10000) {
        for (const [ip, value] of attempts) if (now > value.until) attempts.delete(ip);
        if (attempts.size > 10000) attempts.delete(attempts.keys().next().value);
    }
    if (entry.count > 30) {
        res.set('Retry-After', String(Math.ceil((entry.until - now) / 1000)));
        return res.status(429).json({ message: 'Too many authentication attempts. Try again later.' });
    }
    next();
};
