import express from "express";
import pool from "../config/db.js";
import { authenticateToken, requireRole } from "../middleware/auth.js";

const router = express.Router();

const allowedRoles = ["SUPER_ADMIN", "HR_MANAGER", "FINANCE_OFFICER"];

router.use(authenticateToken, requireRole(...allowedRoles));

function isValidDate(value) {
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    !Number.isNaN(Date.parse(`${value}T00:00:00Z`))
  );
}

function getDateFilters(req, res) {
  const { start_date, end_date } = req.query;

  if (start_date && !isValidDate(start_date)) {
    res.status(400).json({
      status: "error",
      message: "Invalid start date. Use YYYY-MM-DD.",
    });
    return null;
  }

  if (end_date && !isValidDate(end_date)) {
    res.status(400).json({
      status: "error",
      message: "Invalid end date. Use YYYY-MM-DD.",
    });
    return null;
  }

  if (start_date && end_date && start_date > end_date) {
    res.status(400).json({
      status: "error",
      message: "Start date cannot be after end date.",
    });
    return null;
  }

  return { start_date, end_date };
}

// Workforce report
router.get("/workforce", async (req, res) => {
  try {
    const summary = await pool.query(`
      SELECT
        COUNT(*)::int AS total_employees,
        COUNT(*) FILTER (
          WHERE employment_status = 'ACTIVE'
        )::int AS active_employees,
        COUNT(*) FILTER (
          WHERE employment_status <> 'ACTIVE'
        )::int AS inactive_employees
      FROM employees
    `);

    const departments = await pool.query(`
      SELECT
        d.department_name,
        COUNT(e.id)::int AS employee_count
      FROM departments d
      LEFT JOIN employees e ON e.department_id = d.id
      GROUP BY d.id, d.department_name
      ORDER BY d.department_name
    `);

    const employmentTypes = await pool.query(`
      SELECT
        employment_type,
        COUNT(*)::int AS employee_count
      FROM employees
      GROUP BY employment_type
      ORDER BY employment_type
    `);

    return res.json({
      status: "success",
      summary: summary.rows[0],
      departments: departments.rows,
      employment_types: employmentTypes.rows,
    });
  } catch (error) {
    console.error("Workforce report error:", error);
    return res.status(500).json({
      status: "error",
      message: "Unable to generate workforce report.",
    });
  }
});

// Attendance report
router.get("/attendance", async (req, res) => {
  try {
    const filters = getDateFilters(req, res);
    if (!filters) return;

    const conditions = [];
    const values = [];

    if (filters.start_date) {
      values.push(filters.start_date);
      conditions.push(`a.attendance_date >= $${values.length}`);
    }

    if (filters.end_date) {
      values.push(filters.end_date);
      conditions.push(`a.attendance_date <= $${values.length}`);
    }

    const whereClause = conditions.length
      ? `WHERE ${conditions.join(" AND ")}`
      : "";

    const summary = await pool.query(
      `SELECT
         COUNT(*)::int AS total_records,
         COUNT(*) FILTER (
           WHERE UPPER(a.attendance_status) = 'PRESENT'
         )::int AS present,
         COUNT(*) FILTER (
           WHERE UPPER(a.attendance_status) = 'ABSENT'
         )::int AS absent,
         COUNT(*) FILTER (
           WHERE UPPER(a.attendance_status) = 'LATE'
         )::int AS late,
         COALESCE(SUM(a.hours_worked), 0)::numeric AS total_hours
       FROM attendance a
       ${whereClause}`,
      values,
    );

    const records = await pool.query(
      `SELECT
         a.id,
         a.attendance_date,
         a.clock_in,
         a.clock_out,
         a.attendance_status,
         a.hours_worked,
         a.remarks,
         e.employee_number,
         e.first_name,
         e.last_name,
         d.department_name
       FROM attendance a
       JOIN employees e ON e.id = a.employee_id
       LEFT JOIN departments d ON d.id = e.department_id
       ${whereClause}
       ORDER BY a.attendance_date DESC, e.first_name`,
      values,
    );

    return res.json({
      status: "success",
      summary: summary.rows[0],
      records: records.rows,
    });
  } catch (error) {
    console.error("Attendance report error:", error);
    return res.status(500).json({
      status: "error",
      message: "Unable to generate attendance report.",
    });
  }
});

// Payroll report
router.get("/payroll", async (req, res) => {
  try {
    const filters = getDateFilters(req, res);
    if (!filters) return;

    const conditions = [];
    const values = [];

    if (filters.start_date) {
      values.push(filters.start_date);
      conditions.push(`pp.start_date >= $${values.length}`);
    }

    if (filters.end_date) {
      values.push(filters.end_date);
      conditions.push(`pp.end_date <= $${values.length}`);
    }

    const whereClause = conditions.length
      ? `WHERE ${conditions.join(" AND ")}`
      : "";

    const summary = await pool.query(
      `SELECT
         COUNT(pr.id)::int AS total_records,
         COALESCE(SUM(pr.gross_salary), 0)::numeric AS total_gross,
         COALESCE(SUM(pr.total_deductions), 0)::numeric AS total_deductions,
         COALESCE(SUM(pr.net_salary), 0)::numeric AS total_net,
         COUNT(pr.id) FILTER (
           WHERE UPPER(pr.payment_status) = 'PAID'
         )::int AS paid_records,
         COUNT(pr.id) FILTER (
           WHERE UPPER(pr.payment_status) <> 'PAID'
         )::int AS unpaid_records
       FROM payroll_records pr
       JOIN payroll_periods pp ON pp.id = pr.payroll_period_id
       ${whereClause}`,
      values,
    );

    const records = await pool.query(
      `SELECT
         pr.id,
         pp.period_name,
         pp.start_date,
         pp.end_date,
         pr.basic_salary,
         pr.gross_salary,
         pr.total_earnings,
         pr.total_deductions,
         pr.net_salary,
         pr.payment_status,
         pr.payment_reference,
         pr.payment_date,
         e.employee_number,
         e.first_name,
         e.last_name,
         d.department_name
       FROM payroll_records pr
       JOIN payroll_periods pp ON pp.id = pr.payroll_period_id
       JOIN employees e ON e.id = pr.employee_id
       LEFT JOIN departments d ON d.id = e.department_id
       ${whereClause}
       ORDER BY pp.start_date DESC, e.first_name`,
      values,
    );

    return res.json({
      status: "success",
      summary: summary.rows[0],
      records: records.rows,
    });
  } catch (error) {
    console.error("Payroll report error:", error);
    return res.status(500).json({
      status: "error",
      message: "Unable to generate payroll report.",
    });
  }
});

export default router;
