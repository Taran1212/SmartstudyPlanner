import bcrypt from "bcryptjs";
import User from "../models/User.js";
import { generateToken } from "../utils/generateToken.js";
import PendingRegistration from "../models/PendingRegistration.js";
import PasswordResetRequest from "../models/PasswordResetRequest.js";
import { compareOtp, generateOtpCode, hashOtp } from "../utils/otp.js";
import { sendPasswordResetOtp, sendRegistrationOtp } from "../utils/email.js";

const MAX_OTP_ATTEMPTS = Number(process.env.MAX_OTP_ATTEMPTS || 5);

export const signup = async (req, res) => {
  const { name, email, password, dailyAvailableHours, username } = req.body;

  if (!name || !email || !password || !username) {
    return res.status(400).json({ message: "Name, email, password, and username are required" });
  }

  const existingEmail = await User.findOne({ email: email.toLowerCase() });
  if (existingEmail) {
    return res.status(400).json({ message: "Email already exists" });
  }

  const existingUsername = await User.findOne({ username: username.toLowerCase() });
  if (existingUsername) {
    return res.status(400).json({ message: "Username already taken" });
  }

  const salt = await bcrypt.genSalt(10);
  const hashedPassword = await bcrypt.hash(password, salt);

  const user = await User.create({
    name,
    username: username.toLowerCase(),
    email: email.toLowerCase(),
    password: hashedPassword,
    dailyAvailableHours: Number(dailyAvailableHours) > 0 ? Number(dailyAvailableHours) : 2
  });

  return res.status(201).json({
    message: "Signup successful",
    token: generateToken(user._id),
    user: {
      id: user._id,
      name: user.name,
      username: user.username,
      email: user.email,
      dailyAvailableHours: user.dailyAvailableHours
    }
  });
};

export const requestRegisterOtp = async (req, res) => {
  const { name, email, password, dailyAvailableHours, username } = req.body;
  const normalizedEmail = String(email || "").toLowerCase().trim();
  const normalizedUsername = String(username || normalizedEmail.split("@")[0]).toLowerCase().trim();

  if (!name || !normalizedEmail || !password || !normalizedUsername) {
    return res.status(400).json({ message: "Name, email, password, and username are required" });
  }

  const existingEmail = await User.findOne({ email: normalizedEmail });
  if (existingEmail) {
    return res.status(400).json({ message: "Email already exists" });
  }

  const existingUsername = await User.findOne({ username: normalizedUsername });
  if (existingUsername) {
    return res.status(400).json({ message: "Username already taken" });
  }

  const otpCode = generateOtpCode();
  const otpExpiresAt = new Date(Date.now() + 10 * 60 * 1000);
  const salt = await bcrypt.genSalt(10);
  const passwordHash = await bcrypt.hash(password, salt);

  await PendingRegistration.findOneAndUpdate(
    { email: normalizedEmail },
    {
      name: String(name).trim(),
      username: normalizedUsername,
      email: normalizedEmail,
      passwordHash,
      dailyAvailableHours: Number(dailyAvailableHours) > 0 ? Number(dailyAvailableHours) : 2,
      otpHash: hashOtp(otpCode),
      otpExpiresAt,
      otpAttempts: 0
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  await sendRegistrationOtp({
    email: normalizedEmail,
    name: String(name).trim(),
    otpCode
  });

  return res.status(201).json({
    message: "OTP sent to your email address. Verify it to complete registration.",
    email: normalizedEmail
  });
};

export const verifyRegisterOtp = async (req, res) => {
  const { email, otp } = req.body;
  const normalizedEmail = String(email || "").toLowerCase().trim();

  const pending = await PendingRegistration.findOne({ email: normalizedEmail });
  if (!pending) {
    return res.status(404).json({ message: "No pending registration found for this email" });
  }

  if (pending.otpExpiresAt < new Date()) {
    await PendingRegistration.deleteOne({ _id: pending._id });
    return res.status(410).json({ message: "OTP expired. Request a new one." });
  }

  if (pending.otpAttempts >= MAX_OTP_ATTEMPTS) {
    await PendingRegistration.deleteOne({ _id: pending._id });
    return res.status(429).json({ message: "Too many OTP attempts. Request a new OTP." });
  }

  if (!compareOtp(String(otp || "").trim(), pending.otpHash)) {
    pending.otpAttempts += 1;
    await pending.save();
    return res.status(400).json({ message: "Invalid OTP" });
  }

  const user = await User.create({
    name: pending.name,
    username: pending.username,
    email: pending.email,
    password: pending.passwordHash,
    dailyAvailableHours: pending.dailyAvailableHours
  });

  await PendingRegistration.deleteOne({ _id: pending._id });

  return res.status(201).json({
    message: "Signup successful",
    token: generateToken(user._id),
    user: {
      id: user._id,
      name: user.name,
      username: user.username,
      email: user.email,
      dailyAvailableHours: user.dailyAvailableHours
    }
  });
};

export const login = async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ message: "Email and password are required" });
  }

  const user = await User.findOne({ email: email.toLowerCase() });

  if (!user) {
    return res.status(401).json({ message: "Invalid email or password" });
  }

  const isMatch = await bcrypt.compare(password, user.password);

  if (!isMatch) {
    return res.status(401).json({ message: "Invalid email or password" });
  }

  return res.json({
    message: "Login successful",
    token: generateToken(user._id),
    user: {
      id: user._id,
      name: user.name,
      username: user.username || user.email.split("@")[0],
      email: user.email,
      dailyAvailableHours: user.dailyAvailableHours
    }
  });
};

export const requestPasswordResetOtp = async (req, res) => {
  const normalizedEmail = String(req.body.email || "").toLowerCase().trim();
  if (!normalizedEmail) {
    return res.status(400).json({ message: "Email is required" });
  }

  const user = await User.findOne({ email: normalizedEmail });
  if (!user) {
    return res.status(404).json({ message: "No account found for this email" });
  }

  const otpCode = generateOtpCode();
  const otpExpiresAt = new Date(Date.now() + 10 * 60 * 1000);

  await PasswordResetRequest.findOneAndUpdate(
    { email: normalizedEmail },
    {
      email: normalizedEmail,
      otpHash: hashOtp(otpCode),
      otpExpiresAt,
      otpAttempts: 0
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  await sendPasswordResetOtp({
    email: normalizedEmail,
    name: user.name || user.username || "Student",
    otpCode
  });

  return res.status(200).json({
    message: "Password reset OTP sent to your email address.",
    email: normalizedEmail
  });
};

export const resetPasswordWithOtp = async (req, res) => {
  const { email, otp, newPassword } = req.body;
  const normalizedEmail = String(email || "").toLowerCase().trim();

  if (!normalizedEmail || !otp || !newPassword) {
    return res.status(400).json({ message: "Email, otp, and newPassword are required" });
  }

  const resetRequest = await PasswordResetRequest.findOne({ email: normalizedEmail });
  if (!resetRequest) {
    return res.status(404).json({ message: "No password reset request found for this email" });
  }

  if (resetRequest.otpExpiresAt < new Date()) {
    await PasswordResetRequest.deleteOne({ _id: resetRequest._id });
    return res.status(410).json({ message: "OTP expired. Request a new one." });
  }

  if (resetRequest.otpAttempts >= MAX_OTP_ATTEMPTS) {
    await PasswordResetRequest.deleteOne({ _id: resetRequest._id });
    return res.status(429).json({ message: "Too many OTP attempts. Request a new OTP." });
  }

  if (!compareOtp(String(otp).trim(), resetRequest.otpHash)) {
    resetRequest.otpAttempts += 1;
    await resetRequest.save();
    return res.status(400).json({ message: "Invalid OTP" });
  }

  const user = await User.findOne({ email: normalizedEmail });
  if (!user) {
    await PasswordResetRequest.deleteOne({ _id: resetRequest._id });
    return res.status(404).json({ message: "No account found for this email" });
  }

  const salt = await bcrypt.genSalt(10);
  user.password = await bcrypt.hash(newPassword, salt);
  await user.save();
  await PasswordResetRequest.deleteOne({ _id: resetRequest._id });

  return res.status(200).json({
    message: "Password reset successful. You can now log in with your new password."
  });
};

export const getProfile = async (req, res) => {
  res.json({
    id: req.user._id,
    name: req.user.name,
    username: req.user.username || req.user.email.split("@")[0],
    email: req.user.email,
    dailyAvailableHours: req.user.dailyAvailableHours,
    points: req.user.points || 0,
    weeklyPoints: req.user.weeklyPoints || 0,
    friendRequests: req.user.friendRequests || []
  });
};

export const updateDailyAvailability = async (req, res) => {
  const dailyAvailableHours =
    req.body.dailyAvailableHours ?? req.body?.studyPreferences?.availableDailyHours;

  if (!dailyAvailableHours || Number(dailyAvailableHours) <= 0) {
    return res.status(400).json({ message: "dailyAvailableHours must be greater than 0" });
  }

  const updatedUser = await User.findByIdAndUpdate(
    req.user._id,
    { dailyAvailableHours: Number(dailyAvailableHours) },
    { new: true }
  );

  res.json({
    message: "Daily availability updated",
    user: {
      id: updatedUser._id,
      name: updatedUser.name,
      email: updatedUser.email,
      dailyAvailableHours: updatedUser.dailyAvailableHours
    }
  });
};

export const logout = async (req, res) => {
  res.json({ message: "Logout successful. Discard the JWT token on the client side." });
};

export const updateProfile = async (req, res) => updateDailyAvailability(req, res);

export const deleteProfile = async (req, res) => {
  await User.findByIdAndDelete(req.user._id);
  await PendingRegistration.deleteMany({ email: req.user.email });
  await PasswordResetRequest.deleteMany({ email: req.user.email });
  res.json({ message: "Account deleted successfully" });
};
