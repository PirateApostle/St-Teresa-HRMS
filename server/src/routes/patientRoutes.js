import express from "express";
import pool from "../config/db.js";
import { authenticateToken, requireRole } from "../middleware/auth.js";

const router = express.Router();

router.use(authenticateToken, requireRole("PATIENT"));

const allowedServices = [
  "General consultation",
  "Dental consultation",
  "Maternity services",
  "Laboratory services",
  "Pharmacy",
];

// Get appointments belonging to the logged-in patient
router.get("/appointments", async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT
         id,
         service,
         TO_CHAR(appointment_date, 'DD Mon YYYY') AS date,
         'To be confirmed' AS time,
         INITCAP(status) AS status
       FROM appointments
       WHERE patient_user_id = $1
       ORDER BY appointment_date DESC, created_at DESC`,
      [req.user.userId],
    );

    return res.json({
      status: "success",
      appointments: result.rows,
    });
  } catch (error) {
    console.error("Load patient appointments error:", error);
    return res.status(500).json({
      status: "error",
      message: "Could not load appointments.",
    });
  }
});

// Submit a new appointment request
router.post("/appointments", async (req, res) => {
  try {
    const { full_name, phone, service, appointment_date } = req.body;

    if (
      typeof full_name !== "string" ||
      typeof phone !== "string" ||
      typeof service !== "string" ||
      typeof appointment_date !== "string"
    ) {
      return res.status(400).json({
        status: "error",
        message: "Please provide all appointment details.",
      });
    }

    const patientName = full_name.trim();
    const patientPhone = phone.trim();

    if (
      !patientName ||
      patientName.length > 150 ||
      !patientPhone ||
      patientPhone.length > 30 ||
      !allowedServices.includes(service) ||
      !/^\d{4}-\d{2}-\d{2}$/.test(appointment_date)
    ) {
      return res.status(400).json({
        status: "error",
        message: "Please provide valid appointment details.",
      });
    }

    const result = await pool.query(
      `INSERT INTO appointments (
         patient_user_id,
         patient_name,
         phone,
         service,
         appointment_date
       )
       VALUES ($1, $2, $3, $4, $5::date)
       RETURNING
         id,
         service,
         TO_CHAR(appointment_date, 'DD Mon YYYY') AS date,
         'To be confirmed' AS time,
         INITCAP(status) AS status`,
      [req.user.userId, patientName, patientPhone, service, appointment_date],
    );

    return res.status(201).json({
      status: "success",
      message: "Appointment request submitted successfully.",
      appointment: result.rows[0],
    });
  } catch (error) {
    console.error("Create patient appointment error:", error);

    if (error.code === "22008" || error.code === "22007") {
      return res.status(400).json({
        status: "error",
        message: "Please provide a valid appointment date.",
      });
    }

    if (error.code === "23514") {
      return res.status(400).json({
        status: "error",
        message: "Appointment date must be valid and available for requests.",
      });
    }

    return res.status(500).json({
      status: "error",
      message: "Could not submit appointment request.",
    });
  }
});

// Get enquiries submitted by the logged-in patient
router.get("/enquiries", async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT
         pe.id,
         pe.subject,
         pe.message,
         pe.enquiry_status,
         pe.created_at
       FROM patient_enquiries pe
       INNER JOIN patient_clients pc
         ON pc.id = pe.patient_id
       WHERE pc.user_id = $1
       ORDER BY pe.created_at DESC`,
      [req.user.userId],
    );

    return res.json({
      status: "success",
      enquiries: result.rows,
    });
  } catch (error) {
    console.error("Load patient enquiries error:", error);

    return res.status(500).json({
      status: "error",
      message: "Could not load your enquiries.",
    });
  }
});

router.post("/enquiries", async (req, res) => {
  try {
    const { full_name, email, phone, subject, message } = req.body;

    if (!full_name?.trim() || !subject?.trim() || !message?.trim()) {
      return res.status(400).json({
        status: "error",
        message: "Full name, subject and message are required.",
      });
    }

    if (
      full_name.trim().length > 150 ||
      subject.trim().length > 200 ||
      message.trim().length > 5000 ||
      (email && email.length > 254) ||
      (phone && phone.length > 30)
    ) {
      return res.status(400).json({
        status: "error",
        message: "One or more fields exceed the allowed length.",
      });
    }

    const patientResult = await pool.query(
      `SELECT id FROM patient_clients WHERE user_id = $1`,
      [req.user.userId],
    );

    if (!patientResult.rows.length) {
      return res.status(404).json({
        status: "error",
        message: "Patient profile not found. Please contact the hospital.",
      });
    }

    const result = await pool.query(
      `INSERT INTO patient_enquiries
        (patient_id, full_name, email, phone, subject, message)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, subject, enquiry_status, created_at`,
      [
        patientResult.rows[0].id,
        full_name.trim(),
        email?.trim() || null,
        phone?.trim() || null,
        subject.trim(),
        message.trim(),
      ],
    );

    return res.status(201).json({
      status: "success",
      message: "Your enquiry has been submitted successfully.",
      enquiry: result.rows[0],
    });
  } catch (error) {
    console.error("Patient enquiry submission error:", error);
    return res.status(500).json({
      status: "error",
      message: "Unable to submit your enquiry.",
    });
  }
});

export default router;
