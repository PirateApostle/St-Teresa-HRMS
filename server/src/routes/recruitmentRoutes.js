import express from "express";
import pool from "../config/db.js";
import { authenticateToken, requireRole } from "../middleware/auth.js";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const resumesDirectory = path.resolve(__dirname, "../../uploads/resumes");

const router = express.Router();

const allowedRoles = ["SUPER_ADMIN", "HR_MANAGER"];

const isValidUUID = (value) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value,
  );

const vacancyStatuses = ["DRAFT", "OPEN", "CLOSED", "CANCELLED"];

const applicationStatuses = [
  "RECEIVED",
  "SHORTLISTED",
  "INTERVIEW",
  "SELECTED",
  "REJECTED",
  "WITHDRAWN",
];

const validDate = (value) => !value || /^\d{4}-\d{2}-\d{2}$/.test(value);

const validDateTime = (value) => !value || !Number.isNaN(Date.parse(value));

const authorize = [authenticateToken, requireRole(...allowedRoles)];

// All recruitment routes require an authorized administrator.
router.use(...authorize);

// --------------------------------------------------
// GET ALL VACANCIES
// GET /api/recruitment/vacancies
// --------------------------------------------------

router.get("/vacancies", async (req, res) => {
  try {
    const { status } = req.query;

    if (status && !vacancyStatuses.includes(status.toUpperCase())) {
      return res.status(400).json({
        status: "error",
        message: "Invalid vacancy status.",
      });
    }

    const result = await pool.query(
      `
      SELECT
        jo.id,
        jo.job_title,
        jo.job_description,
        jo.employment_type,
        jo.vacancies,
        jo.application_deadline,
        jo.job_status,
        jo.created_at,
        d.department_name,
        p.position_title,
        COUNT(ja.id)::int AS application_count
      FROM job_openings jo
      LEFT JOIN departments d ON jo.department_id = d.id
      LEFT JOIN positions p ON jo.position_id = p.id
      LEFT JOIN job_applications ja ON ja.job_opening_id = jo.id
      WHERE ($1::varchar IS NULL OR jo.job_status = $1)
      GROUP BY jo.id, d.department_name, p.position_title
      ORDER BY jo.created_at DESC
      `,
      [status ? status.toUpperCase() : null],
    );

    return res.json({
      status: "success",
      vacancies: result.rows,
    });
  } catch (error) {
    console.error("Load vacancies error:", error);

    return res.status(500).json({
      status: "error",
      message: "Could not load vacancies.",
    });
  }
});

// --------------------------------------------------
// CREATE VACANCY
// POST /api/recruitment/vacancies
// --------------------------------------------------

router.post("/vacancies", async (req, res) => {
  try {
    const {
      department_id,
      position_id,
      job_title,
      job_description,
      employment_type,
      vacancies,
      application_deadline,
      job_status,
    } = req.body;

    const title = job_title?.trim();
    const description = job_description?.trim();
    const status = (job_status || "DRAFT").toUpperCase();
    const vacancyCount = Number(vacancies ?? 1);

    if (!title || !description) {
      return res.status(400).json({
        status: "error",
        message: "Job title and description are required.",
      });
    }

    if (!Number.isInteger(vacancyCount) || vacancyCount < 1) {
      return res.status(400).json({
        status: "error",
        message: "Vacancies must be a positive whole number.",
      });
    }

    if (!vacancyStatuses.includes(status)) {
      return res.status(400).json({
        status: "error",
        message: "Invalid vacancy status.",
      });
    }

    if (!validDate(application_deadline)) {
      return res.status(400).json({
        status: "error",
        message: "Application deadline must use YYYY-MM-DD format.",
      });
    }

    if (department_id && !isValidUUID(department_id)) {
      return res.status(400).json({
        status: "error",
        message: "Invalid department.",
      });
    }

    if (position_id && !isValidUUID(position_id)) {
      return res.status(400).json({
        status: "error",
        message: "Invalid position.",
      });
    }

    if (position_id) {
      const position = await pool.query(
        `
        SELECT id, department_id
        FROM positions
        WHERE id = $1
        `,
        [position_id],
      );

      if (position.rows.length === 0) {
        return res.status(404).json({
          status: "error",
          message: "Selected position was not found.",
        });
      }

      if (department_id && position.rows[0].department_id !== department_id) {
        return res.status(400).json({
          status: "error",
          message: "The selected position does not belong to that department.",
        });
      }
    }

    const result = await pool.query(
      `
      INSERT INTO job_openings (
        department_id,
        position_id,
        job_title,
        job_description,
        employment_type,
        vacancies,
        application_deadline,
        job_status,
        created_by
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      RETURNING *
      `,
      [
        department_id || null,
        position_id || null,
        title,
        description,
        employment_type?.trim() || null,
        vacancyCount,
        application_deadline || null,
        status,
        req.user.userId,
      ],
    );

    return res.status(201).json({
      status: "success",
      message: "Vacancy created successfully.",
      vacancy: result.rows[0],
    });
  } catch (error) {
    console.error("Create vacancy error:", error);

    return res.status(500).json({
      status: "error",
      message: "Could not create vacancy.",
    });
  }
});

// --------------------------------------------------
// UPDATE VACANCY
// PUT /api/recruitment/vacancies/:id
// --------------------------------------------------

router.put("/vacancies/:id", async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidUUID(id)) {
      return res.status(400).json({
        status: "error",
        message: "Invalid vacancy ID.",
      });
    }

    const {
      department_id,
      position_id,
      job_title,
      job_description,
      employment_type,
      vacancies,
      application_deadline,
      job_status,
    } = req.body;

    const title = job_title?.trim();
    const description = job_description?.trim();
    const status = (job_status || "").toUpperCase();
    const vacancyCount = Number(vacancies);

    if (!title || !description) {
      return res.status(400).json({
        status: "error",
        message: "Job title and description are required.",
      });
    }

    if (!Number.isInteger(vacancyCount) || vacancyCount < 1) {
      return res.status(400).json({
        status: "error",
        message: "Vacancies must be a positive whole number.",
      });
    }

    if (!vacancyStatuses.includes(status)) {
      return res.status(400).json({
        status: "error",
        message: "Invalid vacancy status.",
      });
    }

    if (!validDate(application_deadline)) {
      return res.status(400).json({
        status: "error",
        message: "Application deadline must use YYYY-MM-DD format.",
      });
    }

    if (department_id && !isValidUUID(department_id)) {
      return res.status(400).json({
        status: "error",
        message: "Invalid department.",
      });
    }

    if (position_id && !isValidUUID(position_id)) {
      return res.status(400).json({
        status: "error",
        message: "Invalid position.",
      });
    }

    if (position_id) {
      const position = await pool.query(
        `
        SELECT id, department_id
        FROM positions
        WHERE id = $1
        `,
        [position_id],
      );

      if (position.rows.length === 0) {
        return res.status(404).json({
          status: "error",
          message: "Selected position was not found.",
        });
      }

      if (department_id && position.rows[0].department_id !== department_id) {
        return res.status(400).json({
          status: "error",
          message: "The selected position does not belong to that department.",
        });
      }
    }

    const result = await pool.query(
      `
      UPDATE job_openings
      SET
        department_id = $1,
        position_id = $2,
        job_title = $3,
        job_description = $4,
        employment_type = $5,
        vacancies = $6,
        application_deadline = $7,
        job_status = $8
      WHERE id = $9
      RETURNING *
      `,
      [
        department_id || null,
        position_id || null,
        title,
        description,
        employment_type?.trim() || null,
        vacancyCount,
        application_deadline || null,
        status,
        id,
      ],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        status: "error",
        message: "Vacancy not found.",
      });
    }

    return res.json({
      status: "success",
      message: "Vacancy updated successfully.",
      vacancy: result.rows[0],
    });
  } catch (error) {
    console.error("Update vacancy error:", error);

    return res.status(500).json({
      status: "error",
      message: "Could not update vacancy.",
    });
  }
});

// --------------------------------------------------
// DELETE VACANCY
// DELETE /api/recruitment/vacancies/:id
// --------------------------------------------------

router.delete("/vacancies/:id", async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidUUID(id)) {
      return res.status(400).json({
        status: "error",
        message: "Invalid vacancy ID.",
      });
    }

    const applications = await pool.query(
      `
      SELECT id
      FROM job_applications
      WHERE job_opening_id = $1
      LIMIT 1
      `,
      [id],
    );

    if (applications.rows.length > 0) {
      return res.status(409).json({
        status: "error",
        message:
          "This vacancy has applications and cannot be deleted. Close it instead.",
      });
    }

    const result = await pool.query(
      `
      DELETE FROM job_openings
      WHERE id = $1
      RETURNING id
      `,
      [id],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        status: "error",
        message: "Vacancy not found.",
      });
    }

    return res.json({
      status: "success",
      message: "Vacancy deleted successfully.",
    });
  } catch (error) {
    console.error("Delete vacancy error:", error);

    return res.status(500).json({
      status: "error",
      message: "Could not delete vacancy.",
    });
  }
});

// --------------------------------------------------
// GET ALL APPLICATIONS
// GET /api/recruitment/applications
// --------------------------------------------------

router.get("/applications", async (req, res) => {
  try {
    const { status, vacancy_id } = req.query;

    if (status && !applicationStatuses.includes(status.toUpperCase())) {
      return res.status(400).json({
        status: "error",
        message: "Invalid application status.",
      });
    }

    if (vacancy_id && !isValidUUID(vacancy_id)) {
      return res.status(400).json({
        status: "error",
        message: "Invalid vacancy ID.",
      });
    }

    const result = await pool.query(
      `
      SELECT
        ja.id,
        ja.application_status,
        ja.interview_date,
        ja.remarks,
        ja.applied_at,
        a.id AS applicant_id,
        a.full_name,
        a.email,
        a.phone,
        a.qualifications,
        a.resume_path,
        jo.id AS vacancy_id,
        jo.job_title
      FROM job_applications ja
      INNER JOIN applicants a ON ja.applicant_id = a.id
      INNER JOIN job_openings jo ON ja.job_opening_id = jo.id
      WHERE
        ($1::varchar IS NULL OR ja.application_status = $1)
        AND ($2::uuid IS NULL OR jo.id = $2)
      ORDER BY ja.applied_at DESC
      `,
      [status ? status.toUpperCase() : null, vacancy_id || null],
    );

    return res.json({
      status: "success",
      applications: result.rows,
    });
  } catch (error) {
    console.error("Load applications error:", error);

    return res.status(500).json({
      status: "error",
      message: "Could not load applications.",
    });
  }
});

router.get("/applications/:id/resume", async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidUUID(id)) {
      return res.status(400).json({
        status: "error",
        message: "Invalid application ID.",
      });
    }

    const result = await pool.query(
      `
      SELECT a.resume_path
      FROM job_applications ja
      INNER JOIN applicants a ON ja.applicant_id = a.id
      WHERE ja.id = $1
      `,
      [id],
    );

    if (result.rows.length === 0 || !result.rows[0].resume_path) {
      return res.status(404).json({
        status: "error",
        message: "CV not found for this application.",
      });
    }

    const filename = path.basename(result.rows[0].resume_path);
    const filePath = path.join(resumesDirectory, filename);

    return res.download(filePath, filename, (error) => {
      if (error && !res.headersSent) {
        console.error("CV download error:", error);

        return res.status(404).json({
          status: "error",
          message: "CV file could not be found.",
        });
      }
    });
  } catch (error) {
    console.error("CV download route error:", error);

    return res.status(500).json({
      status: "error",
      message: "Could not download CV.",
    });
  }
});

// --------------------------------------------------
// REGISTER APPLICANT AND CREATE APPLICATION
// POST /api/recruitment/applications
// --------------------------------------------------

router.post("/applications", async (req, res) => {
  let client;

  try {
    const {
      job_opening_id,
      full_name,
      email,
      phone,
      qualifications,
      resume_path,
    } = req.body;

    const name = full_name?.trim();
    const applicantEmail = email?.trim().toLowerCase();

    if (
      !job_opening_id ||
      !isValidUUID(job_opening_id) ||
      !name ||
      !applicantEmail
    ) {
      return res.status(400).json({
        status: "error",
        message: "A valid vacancy, applicant name and email are required.",
      });
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(applicantEmail)) {
      return res.status(400).json({
        status: "error",
        message: "Enter a valid email address.",
      });
    }

    client = await pool.connect();

    await client.query("BEGIN");

    const vacancy = await client.query(
      `
      SELECT id, job_status, application_deadline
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

    if (
      opening.job_status !== "OPEN" ||
      (opening.application_deadline &&
        new Date(opening.application_deadline) <
          new Date(new Date().toISOString().slice(0, 10)))
    ) {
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
          resume_path?.trim() || null,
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
          resume_path?.trim() || null,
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
      RETURNING *
      `,
      [applicantId, job_opening_id],
    );

    await client.query("COMMIT");

    return res.status(201).json({
      status: "success",
      message: "Application registered successfully.",
      application: application.rows[0],
    });
  } catch (error) {
    if (client) {
      await client.query("ROLLBACK").catch(() => {});
    }

    if (error.code === "23505") {
      return res.status(409).json({
        status: "error",
        message: "This applicant has already applied for this vacancy.",
      });
    }

    console.error("Create application error:", error);

    return res.status(500).json({
      status: "error",
      message: "Could not register application.",
    });
  } finally {
    client?.release();
  }
});

// --------------------------------------------------
// UPDATE APPLICATION STATUS
// PATCH /api/recruitment/applications/:id/status
// --------------------------------------------------

router.patch("/applications/:id/status", async (req, res) => {
  try {
    const { id } = req.params;
    const status = req.body.application_status?.toUpperCase();
    const remarks =
      typeof req.body.remarks === "string" ? req.body.remarks.trim() : null;

    if (!isValidUUID(id)) {
      return res.status(400).json({
        status: "error",
        message: "Invalid application ID.",
      });
    }

    if (!applicationStatuses.includes(status)) {
      return res.status(400).json({
        status: "error",
        message: "Invalid application status.",
      });
    }

    const result = await pool.query(
      `
      UPDATE job_applications
      SET
        application_status = $1,
        remarks = COALESCE($2, remarks)
      WHERE id = $3
      RETURNING *
      `,
      [status, remarks, id],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        status: "error",
        message: "Application not found.",
      });
    }

    return res.json({
      status: "success",
      message: "Application status and remarks updated successfully.",
      application: result.rows[0],
    });
  } catch (error) {
    console.error("Update application status error:", error);

    return res.status(500).json({
      status: "error",
      message: "Could not update application status.",
    });
  }
});

// --------------------------------------------------
// SCHEDULE OR UPDATE INTERVIEW
// PATCH /api/recruitment/applications/:id/interview
// --------------------------------------------------

router.patch("/applications/:id/interview", async (req, res) => {
  try {
    const { id } = req.params;
    const { interview_date, remarks } = req.body;

    if (!isValidUUID(id)) {
      return res.status(400).json({
        status: "error",
        message: "Invalid application ID.",
      });
    }

    if (!interview_date || !validDateTime(interview_date)) {
      return res.status(400).json({
        status: "error",
        message: "Provide a valid interview date and time.",
      });
    }

    const result = await pool.query(
      `
      UPDATE job_applications
      SET
        interview_date = $1,
        remarks = $2,
        application_status = 'INTERVIEW'
      WHERE id = $3
      RETURNING *
      `,
      [interview_date, remarks?.trim() || null, id],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        status: "error",
        message: "Application not found.",
      });
    }

    return res.json({
      status: "success",
      message: "Interview scheduled successfully.",
      application: result.rows[0],
    });
  } catch (error) {
    console.error("Schedule interview error:", error);

    return res.status(500).json({
      status: "error",
      message: "Could not schedule interview.",
    });
  }
});

export default router;
