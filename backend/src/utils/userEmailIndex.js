const User = require('../models/user.model');

// Build the replacement constraint before removing the legacy global one.
// This preserves duplicate protection for every non-deleted account.
module.exports = async function ensureUserEmailIndex() {
    await User.collection.createIndex({ email: 1 }, {
        name: 'unique_live_user_email', unique: true,
        partialFilterExpression: { deletedAt: null }
    });
    const indexes = await User.collection.indexes();
    for (const index of indexes) {
        if (index.unique && !index.partialFilterExpression &&
            Object.keys(index.key).length === 1 && index.key.email === 1) {
            try { await User.collection.dropIndex(index.name); }
            catch (error) { if (error.code !== 27) throw error; }
        }
    }
};
