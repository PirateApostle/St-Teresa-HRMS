import dotenv from "dotenv";

dotenv.config();

import employeeRoutes from "./routes/employeeRoutes.js";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import pool from "./config/db.js";
import authRoutes from "./routes/authRoutes.js";
import userRoutes from "./routes/userRoutes.js";
import roleRoutes from "./routes/roleRoutes.js";
import departmentRoutes from "./routes/departmentRoutes.js";
import positionRoutes from "./routes/positionRoutes.js";
import recruitmentRoutes from "./routes/recruitmentRoutes.js";
import publicRecruitmentRoutes from "./routes/publicRecruitmentRoutes.js";
import performanceRoutes from "./routes/performanceRoutes.js";
import reportRoutes from "./routes/reportRoutes.js";
import patientRoutes from "./routes/patientRoutes.js";
import patientEnquiryRoutes from "./routes/patientEnquiryRoutes.js";

import payrollRoutes from "./routes/payrollRoutes.js";

dotenv.config();

const app = express();

app.use(helmet());

app.use(
  cors({
    origin: process.env.CLIENT_URL,
  }),
);

app.use(express.json());
app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/roles", roleRoutes);
app.use("/api/employees", employeeRoutes);
app.use("/api/payroll", payrollRoutes);
app.use("/api/departments", departmentRoutes);
app.use("/api/positions", positionRoutes);
app.use("/api/recruitment", recruitmentRoutes);
app.use("/api/public/recruitment", publicRecruitmentRoutes);
app.use("/api/performance", performanceRoutes);
app.use("/api/reports", reportRoutes);
app.use("/api/patient", patientRoutes);
app.use("/api/patient-enquiries", patientEnquiryRoutes);

// API welcome route
app.get("/", (req, res) => {
  res.json({
    message: "St Teresa Hospital HRMS API is running",
  });
});

// Database connection test
app.get("/api/health", async (req, res) => {
  try {
    const result = await pool.query("SELECT NOW() AS database_time");

    res.json({
      status: "success",
      message: "Backend connected to PostgreSQL",
      databaseTime: result.rows[0].database_time,
    });
  } catch (error) {
    console.error("Database connection failed:", error);

    res.status(500).json({
      status: "error",
      message: "Database connection failed",
    });
  }
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`St Teresa HRMS API running on port ${PORT}`);
});
