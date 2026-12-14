const mongoose = require('mongoose');
const { setTimeout: delay } = require('node:timers/promises');

const diagnose = (error) => {
    const message = error.message || '';
    if (error.code === 18 || /authentication failed|bad auth|auth failed/i.test(message)) {
        return { retry: false, hint: 'Authentication failed. Check the database username/password in MONGO_URI and URL-encode special characters in the password.' };
    }
    if (error.name === 'MongoParseError' || error.name === 'MongoInvalidArgumentError') {
        return { retry: false, hint: 'Invalid MONGO_URI. Use a valid mongodb:// or mongodb+srv:// connection string, with URL-encoded credentials.' };
    }
    if (/ENOTFOUND|EAI_AGAIN|ECONNREFUSED|querySrv|queryTxt/i.test(message)) {
        return { retry: true, hint: 'MongoDB DNS lookup or network connection failed. Check the hostname, DNS/network access, and that MongoDB is running. For Atlas, check cluster availability and Network Access for your current IP.' };
    }
    if (error.name === 'MongooseServerSelectionError' || error.name === 'MongoServerSelectionError' || error.name === 'MongoNetworkError' || error.name === 'MongoNetworkTimeoutError') {
        return { retry: true, hint: 'MongoDB could not be reached. Check network/firewall access and replica-set configuration. For Atlas, check cluster availability and Network Access for your current IP.' };
    }
    return { retry: false, hint: 'Check MONGO_URI, database permissions, TLS settings, and network access.' };
};

const connectdb = async () => {
    const uri = process.env.MONGO_URI?.trim();
    if (!uri) throw new Error('MONGO_URI is missing. Set it in backend/.env before starting the server.');
    if (!/^mongodb(?:\+srv)?:\/\//.test(uri)) {
        throw new Error('MONGO_URI must start with mongodb:// or mongodb+srv://.');
    }

    const attempts = 3;
    for (let attempt = 1; attempt <= attempts; attempt++) {
        try {
            await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
            console.log('Database Connected');
            return;
        } catch (error) {
            const { retry, hint } = diagnose(error);
            if (!retry || attempt === attempts) {
                throw new Error(`Database connection failed: ${hint}`, { cause: error });
            }
            console.warn(`Database connection attempt ${attempt}/${attempts} failed. ${hint} Retrying...`);
            await delay(attempt * 1000);
        }
    }
};

module.exports = connectdb;
