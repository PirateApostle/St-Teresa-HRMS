import nodemailer from "nodemailer";

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT || 587),
  secure: process.env.SMTP_SECURE === "true",
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

export async function sendVerificationEmail(email, token) {
  const verificationUrl = `${process.env.CLIENT_URL}/verify-email?token=${encodeURIComponent(token)}`;

  return transporter.sendMail({
    from: process.env.SMTP_FROM,
    to: email,
    subject: "Verify your St Teresa Hospital account",
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto;">
        <h2 style="color: #073b83;">St Teresa Hospital</h2>
        <p>Thank you for registering with St Teresa Hospital.</p>
        <p>Please click the button below to verify your email address.</p>
        <a href="${verificationUrl}"
           style="display:inline-block;padding:12px 24px;background:#073b83;color:white;text-decoration:none;border-radius:6px;">
          Verify Email Address
        </a>
        <p>This link expires in 24 hours.</p>
        <p>If you did not create this account, you can ignore this email.</p>
      </div>
    `,
  });
}
