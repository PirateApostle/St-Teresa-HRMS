import express from "express";
import { authenticateToken } from "../middleware/auth.js";
import pool from "../config/db.js";

const router = express.Router();

router.get("/me", authenticateToken, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT
         id,
         full_name,
         email,
         phone,
         account_type
       FROM users
       WHERE id = $1`,
      [req.user.userId],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        status: "error",
        message: "Account not found.",
      });
    }

    const account = result.rows[0];

    return res.json({
      status: "success",
      message: "Authenticated account retrieved.",
      user: {
        id: account.id,
        fullName: account.full_name,
        email: account.email,
        phone: account.phone,
        accountType: account.account_type,
        roles: req.user.roles,
        employeeId: req.user.employeeId,
      },
    });
  } catch (error) {
    console.error("Retrieve authenticated account error:", error);

    return res.status(500).json({
      status: "error",
      message: "Unable to retrieve authenticated account.",
    });
  }
});

export default router;
