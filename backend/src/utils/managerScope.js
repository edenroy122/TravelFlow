const User = require('../models/user.model');
module.exports = async managerId => {
    const employees = await User.find({ role: 'Employee', reportingManager: managerId }).select('_id').lean();
    return { requestedBy: { $in: employees.map(employee => employee._id) } };
};
