const nodemailer = require('nodemailer');

module.exports = async (email, token) => {
    if (!process.env.SMTP_HOST) {
        if (process.env.NODE_ENV === 'production') throw new Error('SMTP is not configured');
        return;
    }
    const transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT || 587),
        secure: process.env.SMTP_SECURE === 'true',
        auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD } : undefined
    });
    const base = (process.env.FRONTEND_URL || 'http://localhost:5173').split(',')[0];
    await transporter.sendMail({
        from: process.env.SMTP_FROM,
        to: email,
        subject: 'Reset your TravelFlow password',
        text: `Open ${base}/reset-password?token=${token} to reset your password. This link expires in 15 minutes. If you did not request this, ignore this email.`
    });
};
