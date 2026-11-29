import express from "express";
import pool from "../config/db.js";
import { authenticateToken, requireRole } from "../middleware/auth.js";

const router = express.Router();

// Only Super Admins can manage roles and permissions.
router.use(authenticateToken, requireRole("SUPER_ADMIN"));

// GET /api/roles
// Retrieve all roles and their assigned permissions.
router.get("/", async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        r.id,
        r.role_name,
        r.description,
        r.created_at,
        COALESCE(
          json_agg(
            json_build_object(
              'id', p.id,
              'permission_name', p.permission_name,
              'description', p.description
            )
          ) FILTER (WHERE p.id IS NOT NULL),
          '[]'::json
        ) AS permissions
      FROM roles r
      LEFT JOIN role_permissions rp ON rp.role_id = r.id
      LEFT JOIN permissions p ON p.id = rp.permission_id
      GROUP BY r.id
      ORDER BY r.role_name;
    `);

    res.json({
      status: "success",
      roles: result.rows,
    });
  } catch (error) {
    console.error("Load roles error:", error);

    res.status(500).json({
      status: "error",
      message: "Failed to retrieve roles.",
    });
  }
});

// GET /api/roles/permissions
// Retrieve all available system permissions.
router.get("/permissions", async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT id, permission_name, description
      FROM permissions
      ORDER BY permission_name;
    `);

    res.json({
      status: "success",
      permissions: result.rows,
    });
  } catch (error) {
    console.error("Load permissions error:", error);

    res.status(500).json({
      status: "error",
      message: "Failed to retrieve permissions.",
    });
  }
});

// PUT /api/roles/:id/permissions
// Replace the permissions assigned to a role.
router.put("/:id/permissions", async (req, res) => {
  const { id } = req.params;
  const { permission_ids } = req.body;

  if (!Array.isArray(permission_ids)) {
    return res.status(400).json({
      status: "error",
      message: "permission_ids must be an array.",
    });
  }

  const uniqueIds = [...new Set(permission_ids)];

  if (
    uniqueIds.some(
      (permissionId) =>
        typeof permissionId !== "string" ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
          permissionId,
        ),
    )
  ) {
    return res.status(400).json({
      status: "error",
      message: "One or more permission IDs are invalid.",
    });
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const roleResult = await client.query(
      "SELECT id, role_name FROM roles WHERE id = $1 FOR UPDATE",
      [id],
    );

    if (roleResult.rows.length === 0) {
      await client.query("ROLLBACK");

      return res.status(404).json({
        status: "error",
        message: "Role not found.",
      });
    }

    const role = roleResult.rows[0];

    if (role.role_name === "SUPER_ADMIN") {
      await client.query("ROLLBACK");

      return res.status(403).json({
        status: "error",
        message:
          "Super Admin permissions cannot be modified through this endpoint.",
      });
    }

    if (uniqueIds.length > 0) {
      const permissionResult = await client.query(
        `SELECT id FROM permissions WHERE id = ANY($1::uuid[])`,
        [uniqueIds],
      );

      if (permissionResult.rows.length !== uniqueIds.length) {
        await client.query("ROLLBACK");

        return res.status(400).json({
          status: "error",
          message: "One or more permissions do not exist.",
        });
      }
    }

    await client.query("DELETE FROM role_permissions WHERE role_id = $1", [id]);

    for (const permissionId of uniqueIds) {
      await client.query(
        `INSERT INTO role_permissions (role_id, permission_id)
         VALUES ($1, $2)`,
        [id, permissionId],
      );
    }

    await client.query("COMMIT");

    res.json({
      status: "success",
      message: "Role permissions updated successfully.",
      role_id: id,
      permission_count: uniqueIds.length,
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Update role permissions error:", error);

    res.status(500).json({
      status: "error",
      message: "Failed to update role permissions.",
    });
  } finally {
    client.release();
  }
});

function isValidUUID(value) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
    value,
  );
}

// POST /api/roles/users/:userId
// Assign a role to a user.
router.post("/users/:userId", async (req, res) => {
  const { userId } = req.params;
  const { role_id } = req.body;

  if (!isValidUUID(userId) || !isValidUUID(role_id)) {
    return res.status(400).json({
      status: "error",
      message: "Invalid user or role ID.",
    });
  }

  try {
    const userResult = await pool.query("SELECT id FROM users WHERE id = $1", [
      userId,
    ]);

    if (userResult.rows.length === 0) {
      return res.status(404).json({
        status: "error",
        message: "User not found.",
      });
    }

    const roleResult = await pool.query(
      "SELECT id, role_name FROM roles WHERE id = $1",
      [role_id],
    );

    if (roleResult.rows.length === 0) {
      return res.status(404).json({
        status: "error",
        message: "Role not found.",
      });
    }

    await pool.query(
      `INSERT INTO user_roles (user_id, role_id)
       VALUES ($1, $2)
       ON CONFLICT DO NOTHING`,
      [userId, role_id],
    );

    res.json({
      status: "success",
      message: "Role assigned successfully.",
      user_id: userId,
      role: roleResult.rows[0].role_name,
    });
  } catch (error) {
    console.error("Assign user role error:", error);

    res.status(500).json({
      status: "error",
      message: "Failed to assign role.",
    });
  }
});

// DELETE /api/roles/users/:userId/:roleId
// Remove a role from a user.
router.delete("/users/:userId/:roleId", async (req, res) => {
  const { userId, roleId } = req.params;
  const client = await pool.connect();

  if (!isValidUUID(userId) || !isValidUUID(roleId)) {
    client.release();

    return res.status(400).json({
      status: "error",
      message: "Invalid user or role ID.",
    });
  }

  try {
    await client.query("BEGIN");

    const roleResult = await client.query(
      "SELECT id, role_name FROM roles WHERE id = $1",
      [roleId],
    );

    if (roleResult.rows.length === 0) {
      await client.query("ROLLBACK");

      return res.status(404).json({
        status: "error",
        message: "Role not found.",
      });
    }

    if (roleResult.rows[0].role_name === "SUPER_ADMIN") {
      // Serialize Super Admin removals to prevent concurrent lockout.
      await client.query("SELECT pg_advisory_xact_lock($1)", [741852963]);

      const adminCount = await client.query(`
        SELECT COUNT(DISTINCT u.id)::int AS total
        FROM users u
        JOIN user_roles ur ON ur.user_id = u.id
        JOIN roles r ON r.id = ur.role_id
        WHERE r.role_name = 'SUPER_ADMIN'
          AND u.is_active = TRUE;
      `);

      const targetIsActiveAdmin = await client.query(
        `SELECT u.id
         FROM users u
         JOIN user_roles ur ON ur.user_id = u.id
         WHERE u.id = $1
           AND ur.role_id = $2
           AND u.is_active = TRUE`,
        [userId, roleId],
      );

      if (
        targetIsActiveAdmin.rows.length > 0 &&
        adminCount.rows[0].total <= 1
      ) {
        await client.query("ROLLBACK");

        return res.status(409).json({
          status: "error",
          message: "Cannot remove the last active Super Admin.",
        });
      }
    }

    const result = await client.query(
      `DELETE FROM user_roles
       WHERE user_id = $1 AND role_id = $2
       RETURNING user_id`,
      [userId, roleId],
    );

    await client.query("COMMIT");

    res.json({
      status: "success",
      message: result.rowCount
        ? "Role removed successfully."
        : "User did not have this role.",
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Remove user role error:", error);

    res.status(500).json({
      status: "error",
      message: "Failed to remove role.",
    });
  } finally {
    client.release();
  }
});

// GET /api/roles/users
// Retrieve users and their assigned roles for Super Admin.
router.get("/users", async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        u.id,
        u.full_name,
        u.email,
        u.account_type,
        u.is_active,
        COALESCE(
          json_agg(
            json_build_object(
              'id', r.id,
              'role_name', r.role_name
            )
          ) FILTER (WHERE r.id IS NOT NULL),
          '[]'::json
        ) AS roles
      FROM users u
      LEFT JOIN user_roles ur ON ur.user_id = u.id
      LEFT JOIN roles r ON r.id = ur.role_id
      GROUP BY u.id
      ORDER BY u.full_name;
    `);

    res.json({
      status: "success",
      users: result.rows,
    });
  } catch (error) {
    console.error("Load role users error:", error);

    res.status(500).json({
      status: "error",
      message: "Failed to retrieve users.",
    });
  }
});

export default router;
