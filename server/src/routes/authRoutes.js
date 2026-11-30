import dotenv from "dotenv";

dotenv.config();

import crypto from "crypto";
import express from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import rateLimit from "express-rate-limit";
import pool from "../config/db.js";
import { sendVerificationEmail } from "../config/email.js";

const router = express.Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    status: "error",
    message: "Too many login attempts. Please try again later.",
  },
});

const resendVerificationLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 3,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    status: "error",
    message: "Too many verification requests. Please try again later.",
  },
});

// Limit repeated activation attempts
const activationLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    status: "error",
    message: "Too many activation attempts. Please try again later.",
  },
});

const patientRegistrationLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    status: "error",
    message: "Too many registration attempts. Please try again later.",
  },
});

router.post("/register", patientRegistrationLimiter, async (req, res) => {
  const { full_name, email, phone, password } = req.body;

  if (
    typeof full_name !== "string" ||
    typeof email !== "string" ||
    typeof phone !== "string" ||
    typeof password !== "string" ||
    !full_name.trim() ||
    !email.trim() ||
    !phone.trim() ||
    !password
  ) {
    return res.status(400).json({
      status: "error",
      message: "All registration fields are required.",
    });
  }

  const name = full_name.trim();
  const normalizedEmail = email.trim().toLowerCase();
  const normalizedPhone = phone.trim();

  if (
    name.length > 150 ||
    normalizedEmail.length > 254 ||
    normalizedPhone.length > 30 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)
  ) {
    return res.status(400).json({
      status: "error",
      message: "Please provide valid registration details.",
    });
  }

  if (password.length < 12) {
    return res.status(400).json({
      status: "error",
      message: "Password must contain at least 12 characters.",
    });
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const existingUser = await client.query(
      `SELECT id FROM users
       WHERE LOWER(email) = LOWER($1)
       LIMIT 1`,
      [normalizedEmail],
    );

    if (existingUser.rows.length > 0) {
      await client.query("ROLLBACK");
      return res.status(409).json({
        status: "error",
        message: "An account with this email already exists.",
      });
    }

    const roleResult = await client.query(
      `SELECT id FROM roles WHERE role_name = 'PATIENT'`,
    );

    if (roleResult.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(500).json({
        status: "error",
        message: "Patient registration is currently unavailable.",
      });
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const verificationToken = crypto.randomBytes(32).toString("hex");

    const verificationTokenHash = crypto
      .createHash("sha256")
      .update(verificationToken)
      .digest("hex");

    const verificationExpiry = new Date(Date.now() + 24 * 60 * 60 * 1000);

    const userResult = await client.query(
      `INSERT INTO users
        (full_name, email, phone, password_hash,
         account_type, is_active, email_verified)
       VALUES ($1, $2, $3, $4, 'PATIENT', TRUE, FALSE)
       RETURNING id, full_name, email, account_type`,
      [name, normalizedEmail, normalizedPhone, passwordHash],
    );

    const user = userResult.rows[0];

    await client.query(
      `INSERT INTO user_roles (user_id, role_id)
       VALUES ($1, $2)`,
      [user.id, roleResult.rows[0].id],
    );

    await client.query(
      `INSERT INTO patient_clients
    (user_id, full_name, email, phone)
   VALUES ($1, $2, $3, $4)`,
      [user.id, user.full_name, user.email, normalizedPhone],
    );

    await client.query(
      `INSERT INTO patient_email_verification_tokens
    (user_id, token_hash, expires_at)
   VALUES ($1, $2, $3)`,
      [user.id, verificationTokenHash, verificationExpiry],
    );

    await client.query("COMMIT");

    // Send the verification email after the account is saved.
    let emailSent = false;

    try {
      await sendVerificationEmail(user.email, verificationToken);
      emailSent = true;
    } catch (emailError) {
      console.error("Verification email sending failed:", emailError);
    }

    return res.status(201).json({
      status: "success",
      message: emailSent
        ? "Patient account created. Please check your email to verify your account before logging in."
        : "Patient account created, but the verification email could not be sent. Please try again later.",
      user: {
        id: user.id,
        fullName: user.full_name,
        email: user.email,
        accountType: user.account_type,
      },
    });
  } catch (error) {
    await client.query("ROLLBACK");

    if (error.code === "23505") {
      return res.status(409).json({
        status: "error",
        message: "An account with this email already exists.",
      });
    }

    console.error("Patient registration error:", error);

    return res.status(500).json({
      status: "error",
      message: "Patient registration failed. Please try again.",
    });
  } finally {
    client.release();
  }
});

router.post("/login", loginLimiter, async (req, res) => {
  try {
    const { email, password } = req.body;

    if (
      typeof email !== "string" ||
      typeof password !== "string" ||
      !email.trim() ||
      !password
    ) {
      return res.status(400).json({
        status: "error",
        message: "Email and password are required.",
      });
    }

    const result = await pool.query(
      `SELECT
          u.id,
        u.full_name,
u.email,
u.phone,
u.password_hash,
u.account_type,
u.is_active,
u.email_verified,
          e.id AS employee_id,
          COALESCE(
            ARRAY_AGG(DISTINCT r.role_name)
              FILTER (WHERE r.role_name IS NOT NULL),
            ARRAY[]::VARCHAR[]
          ) AS roles
       FROM users u
       LEFT JOIN user_roles ur ON ur.user_id = u.id
       LEFT JOIN roles r ON r.id = ur.role_id
       LEFT JOIN employees e ON e.user_id = u.id
       WHERE LOWER(u.email) = LOWER($1)
       GROUP BY u.id, e.id`,
      [email.trim()],
    );

    const user = result.rows[0];

    if (!user || !user.is_active) {
      return res.status(401).json({
        status: "error",
        message: "Invalid email or password.",
      });
    }

    const passwordMatches = await bcrypt.compare(password, user.password_hash);

    if (!passwordMatches) {
      return res.status(401).json({
        status: "error",
        message: "Invalid email or password.",
      });
    }

    if (user.account_type === "PATIENT" && !user.email_verified) {
      return res.status(403).json({
        status: "error",
        message:
          "Please verify your email address before logging in. Check your inbox.",
      });
    }

    if (!user.roles.length) {
      return res.status(403).json({
        status: "error",
        message: "No access role has been assigned to this account.",
      });
    }

    const token = jwt.sign(
      {
        userId: user.id,
        accountType: user.account_type,
        roles: user.roles,
        employeeId: user.employee_id,
      },
      process.env.JWT_SECRET,
      {
        expiresIn: process.env.JWT_EXPIRES_IN || "8h",
      },
    );

    await pool.query(
      "UPDATE users SET last_login = CURRENT_TIMESTAMP WHERE id = $1",
      [user.id],
    );

    return res.json({
      status: "success",
      message: "Login successful.",
      token,
      user: {
        id: user.id,
        fullName: user.full_name,
        email: user.email,
        phone: user.phone,
        accountType: user.account_type,
        roles: user.roles,
        employeeId: user.employee_id,
      },
    });
  } catch (error) {
    console.error("Login error:", error);

    return res.status(500).json({
      status: "error",
      message: "An unexpected error occurred during login.",
    });
  }
});

// Activate an employee account and set its password
router.post("/activate-account", activationLimiter, async (req, res) => {
  const { token, password } = req.body;

  if (!token || !password) {
    return res.status(400).json({
      status: "error",
      message: "Activation token and password are required.",
    });
  }

  if (typeof password !== "string" || password.length < 12) {
    return res.status(400).json({
      status: "error",
      message: "Password must contain at least 12 characters.",
    });
  }

  const tokenHash = crypto.createHash("sha256").update(token).digest("hex");

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    // Lock the activation token while processing it
    const tokenResult = await client.query(
      `SELECT id, user_id, expires_at, used_at
       FROM account_activation_tokens
       WHERE token_hash = $1
       FOR UPDATE`,
      [tokenHash],
    );

    if (tokenResult.rows.length === 0) {
      await client.query("ROLLBACK");

      return res.status(400).json({
        status: "error",
        message: "Invalid activation link.",
      });
    }

    const activation = tokenResult.rows[0];

    if (activation.used_at) {
      await client.query("ROLLBACK");

      return res.status(400).json({
        status: "error",
        message: "This activation link has already been used.",
      });
    }

    if (new Date(activation.expires_at) <= new Date()) {
      await client.query("ROLLBACK");

      return res.status(400).json({
        status: "error",
        message: "This activation link has expired. Request a new one.",
      });
    }

    // Confirm that the account belongs to an inactive employee
    const userResult = await client.query(
      `SELECT id, account_type, is_active
       FROM users
       WHERE id = $1
       FOR UPDATE`,
      [activation.user_id],
    );

    if (
      userResult.rows.length === 0 ||
      userResult.rows[0].account_type !== "EMPLOYEE"
    ) {
      await client.query("ROLLBACK");

      return res.status(400).json({
        status: "error",
        message: "Employee account could not be verified.",
      });
    }

    if (userResult.rows[0].is_active) {
      await client.query("ROLLBACK");

      return res.status(400).json({
        status: "error",
        message: "This employee account is already active.",
      });
    }

    // Hash the employee's new password
    const passwordHash = await bcrypt.hash(password, 12);

    // Activate account and mark email as verified
    await client.query(
      `UPDATE users
       SET password_hash = $1,
           is_active = TRUE,
           email_verified = TRUE,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $2`,
      [passwordHash, activation.user_id],
    );

    // Mark this activation token as used
    await client.query(
      `UPDATE account_activation_tokens
       SET used_at = CURRENT_TIMESTAMP
       WHERE id = $1`,
      [activation.id],
    );

    // Revoke any other outstanding activation tokens
    await client.query(
      `DELETE FROM account_activation_tokens
       WHERE user_id = $1 AND id <> $2`,
      [activation.user_id, activation.id],
    );

    await client.query("COMMIT");

    return res.status(200).json({
      status: "success",
      message:
        "Your account has been activated successfully. You can now log in.",
    });
  } catch (error) {
    await client.query("ROLLBACK");

    console.error("Account activation error:", error);

    return res.status(500).json({
      status: "error",
      message: "Account activation failed. Please try again.",
    });
  } finally {
    client.release();
  }
});

router.post("/verify-email", async (req, res) => {
  const { token } = req.body;

  if (!token) {
    return res.status(400).json({
      status: "error",
      message: "Verification token is required.",
    });
  }

  try {
    const tokenHash = crypto.createHash("sha256").update(token).digest("hex");

    const result = await pool.query(
      `UPDATE users
       SET email_verified = TRUE
       WHERE id = (
         SELECT user_id
         FROM patient_email_verification_tokens
         WHERE token_hash = $1
           AND expires_at > NOW()
       )
       RETURNING id`,
      [tokenHash],
    );

    if (result.rowCount === 0) {
      return res.status(400).json({
        status: "error",
        message: "Verification link is invalid or has expired.",
      });
    }

    await pool.query(
      `DELETE FROM patient_email_verification_tokens
       WHERE token_hash = $1`,
      [tokenHash],
    );

    return res.json({
      status: "success",
      message:
        "Your email address has been verified successfully. You can now log in.",
    });
  } catch (error) {
    console.error("Email verification error:", error);

    return res.status(500).json({
      status: "error",
      message: "Email verification failed. Please try again.",
    });
  }
});

router.post(
  "/resend-verification",
  resendVerificationLimiter,
  async (req, res) => {
    const email = req.body.email?.trim();

    if (!email) {
      return res.status(400).json({
        status: "error",
        message: "Email address is required.",
      });
    }

    try {
      const userResult = await pool.query(
        `SELECT id, email, email_verified
         FROM users
         WHERE LOWER(email) = LOWER($1)
           AND account_type = 'PATIENT'
         LIMIT 1`,
        [email],
      );

      const user = userResult.rows[0];

      if (user && !user.email_verified) {
        const verificationToken = crypto.randomBytes(32).toString("hex");

        const verificationTokenHash = crypto
          .createHash("sha256")
          .update(verificationToken)
          .digest("hex");

        const verificationExpiry = new Date(Date.now() + 24 * 60 * 60 * 1000);

        await pool.query(
          `INSERT INTO patient_email_verification_tokens
             (user_id, token_hash, expires_at)
           VALUES ($1, $2, $3)
           ON CONFLICT (user_id)
           DO UPDATE SET
             token_hash = EXCLUDED.token_hash,
             expires_at = EXCLUDED.expires_at,
             created_at = CURRENT_TIMESTAMP`,
          [user.id, verificationTokenHash, verificationExpiry],
        );

        try {
          await sendVerificationEmail(user.email, verificationToken);
        } catch (emailError) {
          console.error("Resend verification email failed:", emailError);
        }
      }

      return res.json({
        status: "success",
        message:
          "If an unverified patient account exists for that email, a new verification link will be sent.",
      });
    } catch (error) {
      console.error("Resend verification error:", error);

      return res.status(500).json({
        status: "error",
        message: "Unable to process your request. Please try again later.",
      });
    }
  },
);

export default router;
