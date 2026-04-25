import nodemailer from "nodemailer";

const buildTransport = () => {
  const { SMTP_HOST, SMTP_PORT, SMTP_SECURE, SMTP_USER, SMTP_PASS } = process.env;

  if (!SMTP_HOST || !SMTP_PORT || !SMTP_USER || !SMTP_PASS) {
    const error = new Error("SMTP configuration is incomplete.");
    error.statusCode = 500;
    throw error;
  }

  return nodemailer.createTransport({
    host: SMTP_HOST,
    port: Number(SMTP_PORT),
    secure: String(SMTP_SECURE).toLowerCase() === "true",
    auth: { user: SMTP_USER, pass: SMTP_PASS }
  });
};

const sendOtpMail = async ({ email, name, otpCode, subject, introLine }) => {
  if (process.env.NODE_ENV === "test") return;

  const transport = buildTransport();
  const fromName = process.env.EMAIL_FROM || "Smart Study Planner";

  await transport.sendMail({
    from: `"${fromName}" <${process.env.SMTP_USER}>`,
    to: email,
    subject,
    text: `Hello ${name}, ${introLine} ${otpCode}. It expires in 10 minutes.`,
    html: `
      <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #10203e;">
        <h2>Smart Study Planner</h2>
        <p>Hello ${name},</p>
        <p>${introLine}</p>
        <div style="font-size: 32px; font-weight: 700; letter-spacing: 8px; margin: 16px 0;">${otpCode}</div>
        <p>This OTP expires in 10 minutes.</p>
      </div>
    `
  });
};

export const sendRegistrationOtp = ({ email, name, otpCode }) =>
  sendOtpMail({
    email,
    name,
    otpCode,
    subject: "Your Smart Study Planner OTP",
    introLine: "Your registration OTP is:"
  });

export const sendPasswordResetOtp = ({ email, name, otpCode }) =>
  sendOtpMail({
    email,
    name,
    otpCode,
    subject: "Reset your Smart Study Planner password",
    introLine: "Your password reset OTP is:"
  });
