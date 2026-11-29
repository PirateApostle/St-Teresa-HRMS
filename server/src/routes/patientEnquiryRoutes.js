import express from "express";
import pool from "../config/db.js";
import { authenticateToken, requireRole } from "../middleware/auth.js";

const router = express.Router();

router.use(authenticateToken, requireRole("SUPER_ADMIN", "HR_MANAGER"));

// Get all patient enquiries
router.get("/", async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT
          pe.id,
          pe.patient_id,
          pe.full_name,
          pe.email,
          pe.phone,
          pe.subject,
          pe.message,
          pe.enquiry_status,
          pe.created_at,
          pe.handled_by,
          pc.patient_number
       FROM patient_enquiries pe
       LEFT JOIN patient_clients pc ON pc.id = pe.patient_id
       ORDER BY
         CASE pe.enquiry_status
           WHEN 'OPEN' THEN 1
           WHEN 'IN_PROGRESS' THEN 2
           WHEN 'RESOLVED' THEN 3
           WHEN 'CLOSED' THEN 4
         END,
         pe.created_at DESC`,
    );

    return res.json({
      status: "success",
      enquiries: result.rows,
    });
  } catch (error) {
    console.error("Load patient enquiries error:", error);

    return res.status(500).json({
      status: "error",
      message: "Unable to retrieve patient enquiries.",
    });
  }
});

// Update enquiry status
router.patch("/:id/status", async (req, res) => {
  try {
    const { status } = req.body;

    const allowedStatuses = ["OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED"];

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({
        status: "error",
        message: "Invalid enquiry status.",
      });
    }

    const result = await pool.query(
      `UPDATE patient_enquiries
       SET enquiry_status = $1,
           handled_by = $2
       WHERE id = $3
       RETURNING id, enquiry_status, handled_by`,
      [status, req.user.userId, req.params.id],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        status: "error",
        message: "Patient enquiry not found.",
      });
    }

    return res.json({
      status: "success",
      message: "Enquiry status updated successfully.",
      enquiry: result.rows[0],
    });
  } catch (error) {
    console.error("Update patient enquiry error:", error);

    return res.status(500).json({
      status: "error",
      message: "Unable to update enquiry status.",
    });
  }
});

export default router;
