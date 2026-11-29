import express from "express";
import path from "path";
import crypto from "crypto";
import multer from "multer";
import rateLimit from "express-rate-limit";
import pool from "../config/db.js";
import { unlink } from "fs/promises";

const router = express.Router();

const resumeStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, path.resolve("uploads/resumes"));
  },

  filename: (req, file, cb) => {
    const extension = path.extname(file.originalname).toLowerCase();
    cb(null, `${crypto.randomUUID()}${extension}`);
  },
});

const uploadResume = multer({
  storage: resumeStorage,
  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 1,
  },
  fileFilter: (req, file, cb) => {
    const allowedExtensions = [".pdf", ".doc", ".docx"];

    const allowedMimeTypes = [
      "application/pdf",
      "application/msword",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ];

    const extension = path.extname(file.originalname).toLowerCase();

    if (
      allowedExtensions.includes(extension) &&
      allowedMimeTypes.includes(file.mimetype)
    ) {
      return cb(null, true);
    }

    cb(new Error("Only PDF, DOC and DOCX files are accepted."));
  },
});

const applicationLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    status: "error",
    message: "Too many application attempts. Please try again later.",
  },
});

// Publicly display currently open vacancies.
// No login or authentication token is required.
router.get("/vacancies", async (req, res) => {
  try {
    const result = await pool.query(
      `
      SELECT
        jo.id,
        jo.job_title,
        jo.job_description,
        jo.employment_type,
        jo.vacancies,
        jo.application_deadline,
        d.department_name,
        p.position_title
      FROM job_openings jo
      LEFT JOIN departments d ON jo.department_id = d.id
      LEFT JOIN positions p ON jo.position_id = p.id
      WHERE jo.job_status = 'OPEN'
        AND (
          jo.application_deadline IS NULL
          OR jo.application_deadline >= CURRENT_DATE
        )
      ORDER BY jo.created_at DESC
      `,
    );

    return res.json({
      status: "success",
      vacancies: result.rows,
    });
  } catch (error) {
    console.error("Public vacancies error:", error);

    return res.status(500).json({
      status: "error",
      message: "Unable to load available vacancies.",
    });
  }
});

router.post(
  "/applications",
  applicationLimiter,
  (req, res, next) => {
    uploadResume.single("resume")(req, res, (error) => {
      if (error) {
        return res.status(400).json({
          status: "error",
          message: error.message || "Invalid CV upload.",
        });
      }

      next();
    });
  },
  async (req, res) => {
    let client;
    let keepUploadedFile = false;

    try {
      const { job_opening_id, full_name, email, phone, qualifications } =
        req.body;

      const name = typeof full_name === "string" ? full_name.trim() : "";

      const applicantEmail =
        typeof email === "string" ? email.trim().toLowerCase() : "";

      if (
        !job_opening_id ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
          job_opening_id,
        ) ||
        !name ||
        !applicantEmail ||
        !req.file
      ) {
        return res.status(400).json({
          status: "error",
          message: "Vacancy, full name, email and CV are required.",
        });
      }

      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(applicantEmail)) {
        return res.status(400).json({
          status: "error",
          message: "Enter a valid email address.",
        });
      }

      if (
        (phone !== undefined && typeof phone !== "string") ||
        (qualifications !== undefined && typeof qualifications !== "string")
      ) {
        return res.status(400).json({
          status: "error",
          message: "Invalid application details.",
        });
      }

      client = await pool.connect();

      await client.query("BEGIN");

      const vacancy = await client.query(
        `
        SELECT
          id,
          job_status,
          (
            application_deadline IS NULL
            OR application_deadline >= CURRENT_DATE
          ) AS deadline_valid
        FROM job_openings
        WHERE id = $1
        FOR UPDATE
        `,
        [job_opening_id],
      );

      if (vacancy.rows.length === 0) {
        await client.query("ROLLBACK");

        return res.status(404).json({
          status: "error",
          message: "Vacancy not found.",
        });
      }

      const opening = vacancy.rows[0];

      if (opening.job_status !== "OPEN" || !opening.deadline_valid) {
        await client.query("ROLLBACK");

        return res.status(409).json({
          status: "error",
          message: "Applications are not currently open for this vacancy.",
        });
      }

      let applicant = await client.query(
        `
        SELECT id
        FROM applicants
        WHERE LOWER(email) = $1
        ORDER BY created_at ASC
        LIMIT 1
        `,
        [applicantEmail],
      );

      let applicantId;

      const resumeFilename = req.file.filename;

      if (applicant.rows.length > 0) {
        applicantId = applicant.rows[0].id;

        await client.query(
          `
          UPDATE applicants
          SET
            full_name = $1,
            phone = $2,
            qualifications = $3,
            resume_path = $4
          WHERE id = $5
          `,
          [
            name,
            phone?.trim() || null,
            qualifications?.trim() || null,
            resumeFilename,
            applicantId,
          ],
        );
      } else {
        const newApplicant = await client.query(
          `
          INSERT INTO applicants (
            full_name,
            email,
            phone,
            qualifications,
            resume_path
          )
          VALUES ($1, $2, $3, $4, $5)
          RETURNING id
          `,
          [
            name,
            applicantEmail,
            phone?.trim() || null,
            qualifications?.trim() || null,
            resumeFilename,
          ],
        );

        applicantId = newApplicant.rows[0].id;
      }

      const application = await client.query(
        `
        INSERT INTO job_applications (
          applicant_id,
          job_opening_id,
          application_status
        )
        VALUES ($1, $2, 'RECEIVED')
        RETURNING id, applicant_id, job_opening_id, application_status, applied_at
        `,
        [applicantId, job_opening_id],
      );

      await client.query("COMMIT");

      keepUploadedFile = true;

      return res.status(201).json({
        status: "success",
        message: "Your application has been submitted successfully.",
        application: application.rows[0],
      });
    } catch (error) {
      if (client) {
        await client.query("ROLLBACK").catch(() => {});
      }

      if (error.code === "23505") {
        return res.status(409).json({
          status: "error",
          message: "You have already applied for this vacancy.",
        });
      }

      console.error("Public application submission error:", error);

      return res.status(500).json({
        status: "error",
        message: "Could not submit your application.",
      });
    } finally {
      client?.release();

      if (req.file && !keepUploadedFile) {
        await unlink(req.file.path).catch(() => {});
      }
    }
  },
);

export default router;
