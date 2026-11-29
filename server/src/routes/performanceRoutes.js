import express from "express";
import pool from "../config/db.js";
import { authenticateToken, requireRole } from "../middleware/auth.js";

const router = express.Router();

const allowedRoles = ["SUPER_ADMIN", "HR_MANAGER", "DEPARTMENT_HEAD"];

router.use(authenticateToken, requireRole(...allowedRoles));

const reviewStatuses = ["DRAFT", "SUBMITTED", "ACKNOWLEDGED", "FINALIZED"];

function isValidUUID(value) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value || "",
  );
}

function isHRManager(req) {
  return req.user.roles.some((role) =>
    ["SUPER_ADMIN", "HR_MANAGER"].includes(role),
  );
}

// GET: Load performance reviews
router.get("/reviews", async (req, res) => {
  try {
    const privileged = isHRManager(req);
    const employeeId = req.user.employeeId || null;

    if (!privileged && !isValidUUID(employeeId)) {
      return res.status(403).json({
        status: "error",
        message: "Your account is not linked to an employee record.",
      });
    }

    const result = await pool.query(
      `
      SELECT
        pr.id,
        pr.employee_id,
        pr.reviewer_id,
        pr.review_period_start,
        pr.review_period_end,
        pr.performance_score,
        pr.strengths,
        pr.areas_for_improvement,
        pr.recommendations,
        pr.review_status,
        pr.created_at,
        e.first_name || ' ' || e.last_name AS employee_name,
        r.first_name || ' ' || r.last_name AS reviewer_name
      FROM performance_reviews pr
      INNER JOIN employees e ON pr.employee_id = e.id
      LEFT JOIN employees r ON pr.reviewer_id = r.id
      WHERE
        $1::boolean = TRUE
        OR (
          pr.reviewer_id = $2
          AND EXISTS (
            SELECT 1
            FROM departments d
            WHERE d.head_employee_id = $2
              AND d.id = e.department_id
          )
        )
      ORDER BY pr.created_at DESC
      `,
      [privileged, employeeId],
    );

    return res.json({
      status: "success",
      reviews: result.rows,
    });
  } catch (error) {
    console.error("Load performance reviews error:", error);

    return res.status(500).json({
      status: "error",
      message: "Could not load performance reviews.",
    });
  }
});

// POST: Create a performance review
router.post("/reviews", async (req, res) => {
  try {
    const { employee_id, reviewer_id, review_period_start, review_period_end } =
      req.body;

    const privileged = isHRManager(req);
    const employeeId = req.user.employeeId || null;

    if (
      !isValidUUID(employee_id) ||
      (reviewer_id && !isValidUUID(reviewer_id)) ||
      !review_period_start ||
      !review_period_end
    ) {
      return res.status(400).json({
        status: "error",
        message:
          "Employee, valid review dates and reviewer details are required.",
      });
    }

    if (review_period_end < review_period_start) {
      return res.status(400).json({
        status: "error",
        message: "Review end date cannot be before start date.",
      });
    }

    let assignedReviewer = reviewer_id || null;

    if (!privileged) {
      if (!isValidUUID(employeeId)) {
        return res.status(403).json({
          status: "error",
          message: "Your account is not linked to an employee record.",
        });
      }

      const departmentCheck = await pool.query(
        `
        SELECT e.id
        FROM employees e
        INNER JOIN departments d
          ON d.id = e.department_id
        WHERE e.id = $1
          AND d.head_employee_id = $2
        `,
        [employee_id, employeeId],
      );

      if (departmentCheck.rows.length === 0) {
        return res.status(403).json({
          status: "error",
          message:
            "You can only create reviews for employees in your department.",
        });
      }

      // Department heads can only create reviews assigned to themselves.
      assignedReviewer = employeeId;
    }

    const result = await pool.query(
      `
      INSERT INTO performance_reviews (
        employee_id,
        reviewer_id,
        review_period_start,
        review_period_end,
        review_status
      )
      VALUES ($1, $2, $3, $4, 'DRAFT')
      RETURNING *
      `,
      [employee_id, assignedReviewer, review_period_start, review_period_end],
    );

    return res.status(201).json({
      status: "success",
      message: "Performance review created successfully.",
      review: result.rows[0],
    });
  } catch (error) {
    console.error("Create performance review error:", error);

    return res.status(500).json({
      status: "error",
      message: "Could not create performance review.",
    });
  }
});

// PATCH: Update performance review details and score
router.patch("/reviews/:id", async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidUUID(id)) {
      return res.status(400).json({
        status: "error",
        message: "Invalid performance review ID.",
      });
    }

    const {
      performance_score,
      strengths,
      areas_for_improvement,
      recommendations,
      review_status,
    } = req.body;

    const has = (field) =>
      Object.prototype.hasOwnProperty.call(req.body, field);

    if (
      has("performance_score") &&
      performance_score !== null &&
      (typeof performance_score !== "number" ||
        !Number.isFinite(performance_score) ||
        performance_score < 0 ||
        performance_score > 100)
    ) {
      return res.status(400).json({
        status: "error",
        message: "Performance score must be between 0 and 100.",
      });
    }

    const textFields = [
      "strengths",
      "areas_for_improvement",
      "recommendations",
    ];

    for (const field of textFields) {
      if (
        has(field) &&
        req.body[field] !== null &&
        typeof req.body[field] !== "string"
      ) {
        return res.status(400).json({
          status: "error",
          message: `Invalid value for ${field}.`,
        });
      }
    }

    if (has("review_status") && !reviewStatuses.includes(review_status)) {
      return res.status(400).json({
        status: "error",
        message: "Invalid review status.",
      });
    }

    const privileged = isHRManager(req);
    const employeeId = req.user.employeeId || null;

    if (!privileged && !isValidUUID(employeeId)) {
      return res.status(403).json({
        status: "error",
        message: "Your account is not linked to an employee record.",
      });
    }

    const existing = await pool.query(
      `
      SELECT
        pr.review_status,
        pr.reviewer_id,
        e.department_id,
        EXISTS (
          SELECT 1
          FROM departments d
          WHERE d.head_employee_id = $2
            AND d.id = e.department_id
        ) AS is_department_head
      FROM performance_reviews pr
      INNER JOIN employees e ON e.id = pr.employee_id
      WHERE pr.id = $1
      `,
      [id, employeeId],
    );

    if (existing.rows.length === 0) {
      return res.status(404).json({
        status: "error",
        message: "Performance review not found.",
      });
    }

    const review = existing.rows[0];

    if (!privileged) {
      if (review.reviewer_id !== employeeId || !review.is_department_head) {
        return res.status(403).json({
          status: "error",
          message:
            "You can only update reviews assigned to you in your department.",
        });
      }
    }

    const currentStatus = review.review_status || "DRAFT";

    // Finalized reviews are permanently read-only.
    if (currentStatus === "FINALIZED") {
      return res.status(400).json({
        status: "error",
        message: "Finalized performance reviews cannot be edited.",
      });
    }

    const transitions = {
      DRAFT: ["DRAFT", "SUBMITTED"],
      SUBMITTED: ["SUBMITTED", "ACKNOWLEDGED"],
      ACKNOWLEDGED: ["ACKNOWLEDGED", "FINALIZED"],
      FINALIZED: ["FINALIZED"],
    };

    const newStatus = has("review_status") ? review_status : currentStatus;

    if (!transitions[currentStatus]?.includes(newStatus)) {
      return res.status(400).json({
        status: "error",
        message: "Invalid review status transition.",
      });
    }

    const result = await pool.query(
      `
      UPDATE performance_reviews
      SET
        performance_score = CASE WHEN $2 THEN $3 ELSE performance_score END,
        strengths = CASE WHEN $4 THEN $5 ELSE strengths END,
        areas_for_improvement = CASE WHEN $6 THEN $7 ELSE areas_for_improvement END,
        recommendations = CASE WHEN $8 THEN $9 ELSE recommendations END,
        review_status = $10
      WHERE id = $1
        AND review_status <> 'FINALIZED'
      RETURNING *
      `,
      [
        id,
        has("performance_score"),
        performance_score ?? null,
        has("strengths"),
        strengths ?? null,
        has("areas_for_improvement"),
        areas_for_improvement ?? null,
        has("recommendations"),
        recommendations ?? null,
        newStatus,
      ],
    );

    if (result.rows.length === 0) {
      return res.status(400).json({
        status: "error",
        message: "Finalized performance reviews cannot be edited.",
      });
    }

    return res.json({
      status: "success",
      message: "Performance review updated successfully.",
      review: result.rows[0],
    });
  } catch (error) {
    console.error("Update performance review error:", error);

    return res.status(500).json({
      status: "error",
      message: "Could not update performance review.",
    });
  }
});

export default router;
