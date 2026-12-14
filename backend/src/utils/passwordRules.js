const passwordMessage = 'Password must contain at least 8 characters, at least 1 upper character, 1 lower character,1 number and 1 special character';
const isStrongPassword = password => typeof password === 'string' && password.length >= 8 &&
    Buffer.byteLength(password, 'utf8') <= 72 && /[A-Z]/.test(password) && /[a-z]/.test(password) &&
    /[0-9]/.test(password) && /[^A-Za-z0-9\s]/.test(password);

module.exports = { isStrongPassword, passwordMessage };
