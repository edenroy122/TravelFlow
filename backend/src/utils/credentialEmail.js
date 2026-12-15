const nodemailer = require('nodemailer');
const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, character => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[character]));

module.exports = async (user, password) => {
    if (!process.env.SMTP_HOST || !process.env.SMTP_FROM) throw new Error('Credential email is not configured');
    const transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT || 587),
        secure: process.env.SMTP_SECURE === 'true',
        auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD } : undefined,
        connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 15000
    });
    const result = await transporter.sendMail({
        from: process.env.SMTP_FROM, to: user.email,
        subject: 'Welcome to TravelFlow \u2013 Your Login Credentials',
        text: `Dear ${user.name || ''},\n\nYour account has been successfully created in TravelFlow.\n\nPlease use the following credentials to access your account:\n\nEmail: ${user.email}\nTemporary Password: ${password}\nRole: ${user.role || ''}\n\nFor security reasons, please change your password immediately after your first login.\n\nThis is an automated email. Please do not reply.`,
        html: `<div style="font-family:Arial,sans-serif;font-size:14px;line-height:1.7;color:#334155;max-width:600px;">
            <p>Dear ${escapeHtml(user.name)},</p>
            <p>Your account has been successfully created in TravelFlow.</p>
            <p>Please use the following credentials to access your account:</p>
            <p><strong>Email:</strong> ${escapeHtml(user.email)}<br>
            <strong>Temporary Password:</strong> ${escapeHtml(password)}<br>
            <strong>Role:</strong> ${escapeHtml(user.role)}</p>
            <p>For security reasons, please change your password immediately after your first login.</p>
            <p><em>This is an automated email. Please do not reply.</em></p>
        </div>`
    });
    if (!result.accepted?.length) throw new Error('Credential email was not accepted');
};
