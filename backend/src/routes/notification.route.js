const router = require('express').Router();
const mongoose = require('mongoose');
const Notification = require('../models/notification.model');
const { respondError } = require('../utils/validation');
router.use(require('../middlewares/auth.middleware'));
router.get('/unread-count', async (req,res)=>{
    try { res.json({unreadCount:await Notification.countDocuments({user:req.user._id,read:false})}); }
    catch(error) { respondError(res,error); }
});
router.get('/', async (req, res) => {
    try { res.json({ notifications: await Notification.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(100) }); }
    catch (error) { respondError(res, error); }
});
router.patch('/:id/read', async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid notification ID' });
        const notification = await Notification.findOneAndUpdate({ _id: req.params.id, user: req.user._id }, { $set: { read: true } }, { returnDocument: 'after' });
        if (!notification) return res.status(404).json({ message: 'Notification not found' });
        res.json({ notification });
    } catch (error) { respondError(res, error); }
});
module.exports = router;
