import express from "express";
import pool from "../config/db.js";
import { authenticateToken, requireRole } from "../middleware/auth.js";

const router = express.Router();

const allowedRoles = ["SUPER_ADMIN", "HR_MANAGER"];

const isValidUUID = (value) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value,
  );

// GET /api/departments
// List departments, their heads and position counts.
router.get(
  "/",
  authenticateToken,
  requireRole(...allowedRoles),
  async (req, res) => {
    try {
      const result = await pool.query(`
        SELECT
          d.id,
          d.department_name,
          d.description,
          d.head_employee_id,
          d.created_at,
          CASE
            WHEN e.id IS NOT NULL
            THEN e.first_name || ' ' || e.last_name
            ELSE NULL
          END AS department_head,
          COUNT(DISTINCT p.id)::INTEGER AS position_count
        FROM departments d
        LEFT JOIN employees e ON e.id = d.head_employee_id
        LEFT JOIN positions p ON p.department_id = d.id
        GROUP BY d.id, e.id
        ORDER BY d.department_name
      `);

      return res.json({
        status: "success",
        count: result.rowCount,
        departments: result.rows,
      });
    } catch (error) {
      console.error("Department listing error:", error);
      return res.status(500).json({
        status: "error",
        message: "Unable to retrieve departments.",
      });
    }
  },
);

// POST /api/departments
// Create a department.
router.post(
  "/",
  authenticateToken,
  requireRole(...allowedRoles),
  async (req, res) => {
    try {
      const departmentName = String(req.body.department_name || "").trim();
      const description = String(req.body.description || "").trim() || null;
      const headEmployeeId = req.body.head_employee_id || null;

      if (!departmentName) {
        return res.status(400).json({
          status: "error",
          message: "Department name is required.",
        });
      }

      if (headEmployeeId && !isValidUUID(headEmployeeId)) {
        return res.status(400).json({
          status: "error",
          message: "Invalid department head ID.",
        });
      }

      if (headEmployeeId) {
        const employee = await pool.query(
          "SELECT id FROM employees WHERE id = $1",
          [headEmployeeId],
        );

        if (!employee.rowCount) {
          return res.status(400).json({
            status: "error",
            message: "The selected department head does not exist.",
          });
        }
      }

      const result = await pool.query(
        `INSERT INTO departments
          (department_name, description, head_employee_id)
         VALUES ($1, $2, $3)
         RETURNING *`,
        [departmentName, description, headEmployeeId],
      );

      return res.status(201).json({
        status: "success",
        message: "Department created successfully.",
        department: result.rows[0],
      });
    } catch (error) {
      if (error.code === "23505") {
        return res.status(409).json({
          status: "error",
          message: "A department with this name already exists.",
        });
      }

      console.error("Department creation error:", error);
      return res.status(500).json({
        status: "error",
        message: "Unable to create department.",
      });
    }
  },
);

// PUT /api/departments/:id
// Update a department.
router.put(
  "/:id",
  authenticateToken,
  requireRole(...allowedRoles),
  async (req, res) => {
    try {
      const { id } = req.params;

      if (!isValidUUID(id)) {
        return res.status(400).json({
          status: "error",
          message: "Invalid department ID.",
        });
      }

      const departmentName = String(req.body.department_name || "").trim();
      const description = String(req.body.description || "").trim() || null;
      const headEmployeeId = req.body.head_employee_id || null;

      if (!departmentName) {
        return res.status(400).json({
          status: "error",
          message: "Department name is required.",
        });
      }

      if (headEmployeeId && !isValidUUID(headEmployeeId)) {
        return res.status(400).json({
          status: "error",
          message: "Invalid department head ID.",
        });
      }

      if (headEmployeeId) {
        const employee = await pool.query(
          "SELECT id FROM employees WHERE id = $1",
          [headEmployeeId],
        );

        if (!employee.rowCount) {
          return res.status(400).json({
            status: "error",
            message: "The selected department head does not exist.",
          });
        }
      }

      const result = await pool.query(
        `UPDATE departments
         SET department_name = $1,
             description = $2,
             head_employee_id = $3
         WHERE id = $4
         RETURNING *`,
        [departmentName, description, headEmployeeId, id],
      );

      if (!result.rowCount) {
        return res.status(404).json({
          status: "error",
          message: "Department not found.",
        });
      }

      return res.json({
        status: "success",
        message: "Department updated successfully.",
        department: result.rows[0],
      });
    } catch (error) {
      if (error.code === "23505") {
        return res.status(409).json({
          status: "error",
          message: "A department with this name already exists.",
        });
      }

      console.error("Department update error:", error);
      return res.status(500).json({
        status: "error",
        message: "Unable to update department.",
      });
    }
  },
);

// DELETE /api/departments/:id
// Prevent deletion when employees or positions depend on the department.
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
          message: "Invalid department ID.",
        });
      }

      await client.query("BEGIN");

      const department = await client.query(
        "SELECT id FROM departments WHERE id = $1 FOR UPDATE",
        [id],
      );

      if (!department.rowCount) {
        await client.query("ROLLBACK");
        return res.status(404).json({
          status: "error",
          message: "Department not found.",
        });
      }

      const dependencies = await client.query(
        `SELECT
           EXISTS (
             SELECT 1 FROM positions WHERE department_id = $1
           ) AS has_positions,
           EXISTS (
             SELECT 1 FROM employees WHERE department_id = $1
           ) AS has_employees`,
        [id],
      );

      if (
        dependencies.rows[0].has_positions ||
        dependencies.rows[0].has_employees
      ) {
        await client.query("ROLLBACK");
        return res.status(409).json({
          status: "error",
          message:
            "This department cannot be deleted while positions or employees are assigned to it.",
        });
      }

      await client.query("DELETE FROM departments WHERE id = $1", [id]);

      await client.query("COMMIT");

      return res.json({
        status: "success",
        message: "Department deleted successfully.",
      });
    } catch (error) {
      await client.query("ROLLBACK");
      console.error("Department deletion error:", error);

      return res.status(500).json({
        status: "error",
        message: "Unable to delete department.",
      });
    } finally {
      client.release();
    }
  },
);

export default router;
