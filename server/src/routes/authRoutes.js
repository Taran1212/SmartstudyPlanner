import express from "express";
import {
  deleteProfile,
  getProfile,
  login,
  logout,
  requestPasswordResetOtp,
  requestRegisterOtp,
  resetPasswordWithOtp,
  signup,
  updateProfile,
  verifyRegisterOtp,
  updateDailyAvailability
} from "../controllers/authController.js";
import { protect } from "../middleware/authMiddleware.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const router = express.Router();

router.post("/signup", asyncHandler(signup));
router.post("/register/request-otp", asyncHandler(requestRegisterOtp));
router.post("/register/verify-otp", asyncHandler(verifyRegisterOtp));
router.post("/forgot-password/request-otp", asyncHandler(requestPasswordResetOtp));
router.post("/forgot-password/reset", asyncHandler(resetPasswordWithOtp));
router.post("/login", asyncHandler(login));
router.post("/logout", protect, asyncHandler(logout));
router.get("/me", protect, asyncHandler(getProfile));
router.get("/profile", protect, asyncHandler(getProfile));
router.patch("/preferences", protect, asyncHandler(updateDailyAvailability));
router.put("/profile", protect, asyncHandler(updateProfile));
router.delete("/profile", protect, asyncHandler(deleteProfile));

export default router;
