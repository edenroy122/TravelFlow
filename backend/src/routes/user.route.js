const express = require("express");
const {
    createUser,
    getAllUser,
    getUser,
    updateUser,
    deactivateUser,
    deleteUser,
    getActiveManagers,
    getAssignedManager,
    getMyProfile
} = require("../controllers/user.controller");
const authMiddleware = require("../middlewares/auth.middleware");
const roleMiddleware = require("../middlewares/role.middleware");

const router = express.Router();

router.get("/profile", authMiddleware, getMyProfile);
router.get("/my-manager", authMiddleware, getAssignedManager);
router.get("/managers", authMiddleware, roleMiddleware("Admin", "Employee", "Manager", "Finance"), getActiveManagers);

router.post("/createUser", authMiddleware, roleMiddleware("Admin"), createUser);
router.get("/getAllUser", authMiddleware, roleMiddleware("Admin"), getAllUser);
router.get("/getUser/:id", authMiddleware, roleMiddleware("Admin"), getUser);

router.patch("/updateuser/:id", authMiddleware, roleMiddleware("Admin"), updateUser);
router.patch("/deactivate/:id", authMiddleware, roleMiddleware("Admin"), deactivateUser);
router.patch("/status/:id", authMiddleware, roleMiddleware("Admin"), deactivateUser);
router.patch("/deleteUser/:id", authMiddleware, roleMiddleware("Admin"), deleteUser);

module.exports = router;
