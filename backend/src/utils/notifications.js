const Notification = require('../models/notification.model');
const User = require('../models/user.model');
const notify = (user, title, message, link, session) => Notification.create([{ user, title, message, link }], { session });
const notifyFinance = async (title, message, link, session) => {
    const users = await User.find({ role: 'Finance', status: 'Active' }).select('_id').session(session || null);
    if (users.length) await Notification.insertMany(users.map(user => ({ user: user._id, title, message, link })), { session });
};
module.exports = { notify, notifyFinance };
