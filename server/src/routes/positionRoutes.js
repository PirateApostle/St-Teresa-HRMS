import express from "express";
import pool from "../config/db.js";
import { authenticateToken, requireRole } from "../middleware/auth.js";

const router = express.Router();

const allowedRoles = ["SUPER_ADMIN", "HR_MANAGER"];

const isValidUUID = (value) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value,
  );

// GET /api/positions
// List positions with their departments and employee counts.
router.get(
  "/",
  authenticateToken,
  requireRole(...allowedRoles),
  async (req, res) => {
    try {
      const result = await pool.query(`
        SELECT
          p.id,
          p.department_id,
          p.position_title,
          p.description,
          p.created_at,
          d.department_name,
          COUNT(DISTINCT e.id)::INTEGER AS employee_count
        FROM positions p
        JOIN departments d ON d.id = p.department_id
        LEFT JOIN employees e ON e.position_id = p.id
        GROUP BY p.id, d.id
        ORDER BY d.department_name, p.position_title
      `);

      return res.json({
        status: "success",
        count: result.rowCount,
        positions: result.rows,
      });
    } catch (error) {
      console.error("Position listing error:", error);
      return res.status(500).json({
        status: "error",
        message: "Unable to retrieve positions.",
      });
    }
  },
);

// POST /api/positions
// Create a position under an existing department.
router.post(
  "/",
  authenticateToken,
  requireRole(...allowedRoles),
  async (req, res) => {
    try {
      const departmentId = req.body.department_id;
      const positionTitle = String(req.body.position_title || "").trim();
      const description = String(req.body.description || "").trim() || null;

      if (!departmentId || !isValidUUID(departmentId)) {
        return res.status(400).json({
          status: "error",
          message: "A valid department is required.",
        });
      }

      if (!positionTitle) {
        return res.status(400).json({
          status: "error",
          message: "Position title is required.",
        });
      }

      const department = await pool.query(
        "SELECT id FROM departments WHERE id = $1",
        [departmentId],
      );

      if (!department.rowCount) {
        return res.status(404).json({
          status: "error",
          message: "Department not found.",
        });
      }

      const result = await pool.query(
        `INSERT INTO positions
          (department_id, position_title, description)
         VALUES ($1, $2, $3)
         RETURNING *`,
        [departmentId, positionTitle, description],
      );

      return res.status(201).json({
        status: "success",
        message: "Position created successfully.",
        position: result.rows[0],
      });
    } catch (error) {
      if (error.code === "23505") {
        return res.status(409).json({
          status: "error",
          message: "This position already exists in that department.",
        });
      }

      console.error("Position creation error:", error);
      return res.status(500).json({
        status: "error",
        message: "Unable to create position.",
      });
    }
  },
);

// PUT /api/positions/:id
// Update a position or move it to another department.
router.put(
  "/:id",
  authenticateToken,
  requireRole(...allowedRoles),
  async (req, res) => {
    try {
      const { id } = req.params;
      const departmentId = req.body.department_id;
      const positionTitle = String(req.body.position_title || "").trim();
      const description = String(req.body.description || "").trim() || null;

      if (!isValidUUID(id)) {
        return res.status(400).json({
          status: "error",
          message: "Invalid position ID.",
        });
      }

      if (!departmentId || !isValidUUID(departmentId)) {
        return res.status(400).json({
          status: "error",
          message: "A valid department is required.",
        });
      }

      if (!positionTitle) {
        return res.status(400).json({
          status: "error",
          message: "Position title is required.",
        });
      }

      const department = await pool.query(
        "SELECT id FROM departments WHERE id = $1",
        [departmentId],
      );

      if (!department.rowCount) {
        return res.status(404).json({
          status: "error",
          message: "Department not found.",
        });
      }

      const result = await pool.query(
        `UPDATE positions
         SET department_id = $1,
             position_title = $2,
             description = $3
         WHERE id = $4
         RETURNING *`,
        [departmentId, positionTitle, description, id],
      );

      if (!result.rowCount) {
        return res.status(404).json({
          status: "error",
          message: "Position not found.",
        });
      }

      return res.json({
        status: "success",
        message: "Position updated successfully.",
        position: result.rows[0],
      });
    } catch (error) {
      if (error.code === "23505") {
        return res.status(409).json({
          status: "error",
          message: "This position already exists in that department.",
        });
      }

      console.error("Position update error:", error);
      return res.status(500).json({
        status: "error",
        message: "Unable to update position.",
      });
    }
  },
);

// DELETE /api/positions/:id
// Do not delete positions assigned to employees.
router.delete(
  "/:id",
  authenticateToken,
  requireRole(...allowedRoles),
  async (req, res) => {
    const client = await pool.connect();

    try {
      const { id } = req.params;

      if (!isValidUUID(id)) {
        return res.status(400).json({
          status: "error",
          message: "Invalid position ID.",
        });
      }

      await client.query("BEGIN");

      const position = await client.query(
        "SELECT id FROM positions WHERE id = $1 FOR UPDATE",
        [id],
      );

      if (!position.rowCount) {
        await client.query("ROLLBACK");
        return res.status(404).json({
          status: "error",
          message: "Position not found.",
        });
      }

      const employees = await client.query(
        "SELECT EXISTS (SELECT 1 FROM employees WHERE position_id = $1) AS in_use",
        [id],
      );

      if (employees.rows[0].in_use) {
        await client.query("ROLLBACK");
        return res.status(409).json({
          status: "error",
          message:
            "This position cannot be deleted while employees are assigned to it.",
        });
      }

      await client.query("DELETE FROM positions WHERE id = $1", [id]);

      await client.query("COMMIT");

      return res.json({
        status: "success",
        message: "Position deleted successfully.",
      });
    } catch (error) {
      await client.query("ROLLBACK");
      console.error("Position deletion error:", error);

      return res.status(500).json({
        status: "error",
        message: "Unable to delete position.",
      });
    } finally {
      client.release();
    }
  },
);

export default router;
