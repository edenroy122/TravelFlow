const nodemailer = require('nodemailer');

module.exports = async (user, password) => {
    if (!process.env.SMTP_HOST || !process.env.SMTP_FROM) throw new Error('Credential email is not configured');
    const transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT || 587),
        secure: process.env.SMTP_SECURE === 'true',
        auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD } : undefined,
        connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 15000
    });
    const base = (process.env.FRONTEND_URL || 'http://localhost:5173').split(',')[0].trim().replace(/\/$/, '');
    const result = await transporter.sendMail({
        from: process.env.SMTP_FROM, to: user.email,
        subject: 'Your TravelFlow account credentials',
        text: `Hello ${user.name},\n\nYour administrator has created your TravelFlow account.\n\nSign in: ${base}/login\nEmail: ${user.email}\nTemporary password: ${password}\n\nYou must change this password when you first sign in.\n`
    });
    if (!result.accepted?.length) throw new Error('Credential email was not accepted');
};
