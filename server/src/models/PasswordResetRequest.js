import mongoose from "mongoose";

const passwordResetRequestSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, trim: true, lowercase: true, index: true },
    otpHash: { type: String, required: true },
    otpExpiresAt: { type: Date, required: true },
    otpAttempts: { type: Number, default: 0, min: 0 }
  },
  { timestamps: true }
);

passwordResetRequestSchema.index({ otpExpiresAt: 1 }, { expireAfterSeconds: 0 });

const PasswordResetRequest = mongoose.model("PasswordResetRequest", passwordResetRequestSchema);

export default PasswordResetRequest;
