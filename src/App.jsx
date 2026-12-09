import ActivateAccount from "./pages/ActivateAccount";
import VerifyEmail from "./pages/VerifyEmail";
import CandidatePortal from "./pages/CandidatePortal";
import React, { useEffect, useMemo, useState } from "react";
import {
  Activity,
  Bell,
  CalendarDays,
  Check,
  ChevronDown,
  Clock3,
  CreditCard,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  Search,
  Settings,
  ShieldCheck,
  Stethoscope,
  Users,
  UserRound,
  UserPlus,
  BriefcaseBusiness,
  ClipboardList,
  CalendarCheck,
  MessageSquare,
  Building2,
  TrendingUp,
  Wallet,
  X,
  Plus,
  ArrowUpRight,
  CircleHelp,
  Filter,
  Download,
  MoreHorizontal,
  HeartPulse,
  TrendingDown,
  Banknote,
  Mail,
  LockKeyhole,
  Eye,
  EyeOff,
  ArrowRight,
  CheckCircle,
} from "lucide-react";

const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";
const AUTH_TOKEN_KEY = "st_teresa_hrms_token";

const ROLE_PORTAL_MAP = {
  SUPER_ADMIN: "Administrator",
  HR_MANAGER: "Administrator",
  FINANCE_OFFICER: "Administrator",
  DEPARTMENT_HEAD: "Administrator",
  EMPLOYEE: "Employee",
  PATIENT: "Patient / Client",
};

function getAllowedPortals(user) {
  const roles = Array.isArray(user?.roles) ? user.roles : [];
  const portals = [
    ...new Set(
      roles
        .map((role) => ROLE_PORTAL_MAP[String(role).toUpperCase()])
        .filter(Boolean),
    ),
  ];

  // Account type is a fallback for accounts whose token does not contain roles.
  const accountType = String(
    user?.accountType || user?.account_type || "",
  ).toUpperCase();
  if (!portals.length) {
    if (["ADMIN", "ADMINISTRATOR"].includes(accountType))
      portals.push("Administrator");
    if (accountType === "EMPLOYEE") portals.push("Employee");
    if (["PATIENT", "CLIENT"].includes(accountType))
      portals.push("Patient / Client");
  }
  return portals;
}

function getDisplayName(user) {
  return (
    user?.name || user?.full_name || user?.fullName || user?.email || "Account"
  );
}

function getInitials(user) {
  const name = getDisplayName(user);
  return (
    name
      .split(/[\s@._-]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0].toUpperCase())
      .join("") || "U"
  );
}

function exportCurrentPage(page, notify) {
  const tables = Array.from(document.querySelectorAll(".page-content table"));
  if (!tables.length) {
    notify("There are no tabular records on this page to export.");
    return;
  }

  const escapeCsv = (value) => {
    const clean = String(value ?? "").replace(/\s+/g, " ").trim();
    return `"${clean.replace(/"/g, '""')}"`;
  };
  const rows = [];
  tables.forEach((table, index) => {
    if (index) rows.push([]);
    const heading = table.closest(".panel")?.querySelector(".panel-heading h2")?.textContent?.trim();
    if (heading) rows.push([heading]);
    table.querySelectorAll("tr").forEach((tr) => {
      const cells = Array.from(tr.querySelectorAll("th, td")).map((cell) =>
        cell.innerText.replace(/\s+/g, " ").trim(),
      );
      if (cells.some(Boolean)) rows.push(cells);
    });
  });

  const csv = "\uFEFF" + rows.map((row) => row.map(escapeCsv).join(",")).join("\r\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  const safePage = String(page || "report").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  link.href = url;
  link.download = `st-teresa-${safePage || "report"}-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  notify("Your page data has been exported to CSV.");
}

function LoginScreen({ onLogin }) {
  const [mode, setMode] = useState("login");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleResendVerification() {
    setError("");
    setSuccess("");

    if (!email.trim()) {
      setError("Please enter your email address first.");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/auth/resend-verification`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            email: email.trim(),
          }),
        },
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to resend verification email.");
      }

      setSuccess(data.message);
    } catch (err) {
      setError(err.message || "Unable to resend verification email.");
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setSuccess("");
    setLoading(true);

    try {
      if (mode === "register") {
        if (password.length < 12) {
          throw new Error("Password must contain at least 12 characters.");
        }

        if (password !== confirmPassword) {
          throw new Error("Passwords do not match.");
        }

        const response = await fetch(`${API_BASE_URL}/api/auth/register`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            full_name: fullName.trim(),
            email: email.trim(),
            phone: phone.trim(),
            password,
          }),
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || "Registration failed.");
        }

        setSuccess(data.message);

        setMode("login");
        setFullName("");
        setPhone("");
        setPassword("");
        setConfirmPassword("");
      } else {
        await onLogin(email.trim(), password);
      }
    } catch (err) {
      setError(err.message || "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  function switchMode(nextMode) {
    setMode(nextMode);
    setError("");
    setSuccess("");
    setPassword("");
    setConfirmPassword("");
  }

  return (
    <main className="auth-page">
      <div className="auth-background-decoration auth-decoration-one" />
      <div className="auth-background-decoration auth-decoration-two" />

      <section className="auth-card">
        <div className="auth-card-accent" />

        <div className="auth-brand">
          <img src="/st-teresa-logo.png" alt="St Teresa Hospital" />
        </div>

        <div className="auth-divider" />

        <div className="auth-heading">
          <h1>{mode === "login" ? "Welcome Back" : "Patient Registration"}</h1>
          <p>
            {mode === "login"
              ? "Log in to access your HRMS account"
              : "Create your St Teresa Hospital patient account"}
          </p>
        </div>

        <form className="auth-form" onSubmit={handleSubmit}>
          {mode === "register" && (
            <>
              <label className="auth-input-wrapper">
                <input
                  type="text"
                  required
                  maxLength={150}
                  value={fullName}
                  onChange={(event) => setFullName(event.target.value)}
                  placeholder="Full Name"
                  aria-label="Full name"
                  autoComplete="name"
                />
              </label>

              <label className="auth-input-wrapper">
                <input
                  type="tel"
                  required
                  maxLength={30}
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                  placeholder="Phone Number"
                  aria-label="Phone number"
                  autoComplete="tel"
                />
              </label>
            </>
          )}

          <label className="auth-input-wrapper">
            <span className="auth-input-icon">
              <Mail size={21} />
            </span>

            <input
              type="email"
              required
              autoComplete="username"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="Email Address"
              aria-label="Email address"
            />
          </label>

          <label className="auth-input-wrapper">
            <span className="auth-input-icon">
              <LockKeyhole size={21} />
            </span>

            <input
              type={showPassword ? "text" : "password"}
              autoComplete={
                mode === "login" ? "current-password" : "new-password"
              }
              required
              minLength={mode === "register" ? 12 : undefined}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Password"
              aria-label="Password"
            />

            <button
              type="button"
              className="auth-password-toggle"
              onClick={() => setShowPassword((value) => !value)}
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
            </button>
          </label>

          {mode === "register" && (
            <label className="auth-input-wrapper">
              <span className="auth-input-icon">
                <LockKeyhole size={21} />
              </span>

              <input
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                required
                minLength={12}
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                placeholder="Confirm Password"
                aria-label="Confirm password"
              />
            </label>
          )}

          {error && (
            <div className="auth-error" role="alert">
              {error}
            </div>
          )}

          {mode === "login" &&
            error.toLowerCase().includes("verify your email") && (
              <button
                type="button"
                className="auth-submit"
                onClick={handleResendVerification}
                disabled={loading}
              >
                {loading ? "Sending..." : "Resend Verification Email"}
              </button>
            )}

          {success && (
            <div className="auth-success" role="status">
              {success}
            </div>
          )}

          <button className="auth-submit" type="submit" disabled={loading}>
            {loading
              ? mode === "login"
                ? "Signing in..."
                : "Creating account..."
              : mode === "login"
                ? "Log In"
                : "Create Patient Account"}

            {!loading && <ArrowRight size={21} />}
          </button>
        </form>

        <div className="auth-help">
          <ShieldCheck size={19} />
          <span>
            {mode === "login"
              ? "Need help? Contact Hospital HR"
              : "Patient accounts are separate from employee HR records."}
          </span>
        </div>

        <div className="auth-register-link">
          {mode === "login" ? (
            <p>
              Are you a patient?{" "}
              <button type="button" onClick={() => switchMode("register")}>
                Create an account
              </button>
            </p>
          ) : (
            <p>
              Already have an account?{" "}
              <button type="button" onClick={() => switchMode("login")}>
                Log in
              </button>
            </p>
          )}
        </div>
      </section>

      <footer className="auth-footer">
        <div className="auth-footer-line" />
        <div>
          <strong>St Teresa Hospital HRMS</strong>
          <span>Care • Serve • Excel</span>
        </div>
        <div className="auth-footer-line" />
      </footer>
    </main>
  );
}

const menus = {
  Administrator: [
    ["Overview", LayoutDashboard],
    ["Employees", Users],
    ["Departments", Building2],
    ["Positions", BriefcaseBusiness],
    ["Attendance", Clock3],
    ["Shift Management", CalendarDays],
    ["Leave Management", CalendarCheck],
    ["Payroll", Wallet],
    ["Recruitment", BriefcaseBusiness],
    ["Patient Enquiries", MessageSquare],
    ["Performance", TrendingUp],
    ["Reports", FileText],
    ["Settings", Settings],
  ],

  Employee: [
    ["My Dashboard", LayoutDashboard],
    ["My Profile", UserRound],
    ["My Attendance", Clock3],
    ["My Shifts", CalendarDays],
    ["Apply for Leave", CalendarCheck],
    ["My Payslips", Wallet],
    ["Notifications", Bell],
  ],
  "Patient / Client": [
    ["Patient Dashboard", LayoutDashboard],
    ["Book Appointment", CalendarDays],
    ["My Appointments", ClipboardList],
    ["My Profile", UserRound],
    ["Enquiries & Feedback", MessageSquare],
    ["Hospital Information", HeartPulse],
  ],
};

const attendance = [
  ["Mon, 09 Nov 2026", "07:02 AM", "07:08 PM", "12h 06m", "Present"],
  ["Tue, 10 Nov 2026", "06:56 AM", "07:01 PM", "12h 05m", "Present"],
  ["Wed, 11 Nov 2026", "07:18 AM", "07:00 PM", "11h 42m", "Late"],
  ["Thu, 12 Nov 2026", "07:00 AM", "07:04 PM", "12h 04m", "Present"],
  ["Fri, 13 Nov 2026", "—", "—", "—", "Scheduled"],
];

function App() {
  const isActivationPage = window.location.pathname === "/activate-account";

  const isVerificationPage = window.location.pathname === "/verify-email";

  const isCandidatePage = window.location.pathname === "/careers";

  if (isActivationPage) {
    return <ActivateAccount />;
  }

  if (isVerificationPage) {
    return <VerifyEmail />;
  }

  if (isCandidatePage) {
    return <CandidatePortal />;
  }

  const [token, setToken] = useState(
    () => sessionStorage.getItem(AUTH_TOKEN_KEY) || "",
  );
  const [authenticatedUser, setAuthenticatedUser] = useState(null);
  const [checkingSession, setCheckingSession] = useState(
    Boolean(sessionStorage.getItem(AUTH_TOKEN_KEY)),
  );

  useEffect(() => {
    let active = true;
    async function restoreSession() {
      if (!token) {
        setCheckingSession(false);
        return;
      }
      try {
        const response = await fetch(`${API_BASE_URL}/api/users/me`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.message || "Session expired.");
        if (active) setAuthenticatedUser(data.user || data);
      } catch {
        sessionStorage.removeItem(AUTH_TOKEN_KEY);
        if (active) {
          setToken("");
          setAuthenticatedUser(null);
        }
      } finally {
        if (active) setCheckingSession(false);
      }
    }
    restoreSession();
    return () => {
      active = false;
    };
  }, [token]);

  async function handleLogin(email, password) {
    const response = await fetch(`${API_BASE_URL}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok)
      throw new Error(data.message || "Invalid email or password.");
    if (!data.token)
      throw new Error("The server did not return an authentication token.");

    const user = data.user || data.account || {};
    const allowed = getAllowedPortals(user);
    if (!allowed.length)
      throw new Error(
        "Your account has no portal role assigned. Contact the hospital administrator.",
      );

    sessionStorage.setItem(AUTH_TOKEN_KEY, data.token);
    setToken(data.token);
    setAuthenticatedUser(user);
  }

  function handleLogout() {
    sessionStorage.removeItem(AUTH_TOKEN_KEY);
    setToken("");
    setAuthenticatedUser(null);
  }

  if (checkingSession) {
    return (
      <div className="auth-loading">
        <div className="auth-spinner" />
        <span>Verifying your session...</span>
      </div>
    );
  }
  if (!authenticatedUser) return <LoginScreen onLogin={handleLogin} />;

  const allowedPortals = getAllowedPortals(authenticatedUser);
  if (!allowedPortals.length) {
    handleLogout();
    return <LoginScreen onLogin={handleLogin} />;
  }

  return (
    <HospitalApp
      user={authenticatedUser}
      token={token}
      allowedPortals={allowedPortals}
      onLogout={handleLogout}
    />
  );
}

function getNavigationFromUrl(allowedPortals) {
  const params = new URLSearchParams(window.location.search);
  const requestedPortal = params.get("portal");
  const requestedPage = params.get("page");
  const portal = allowedPortals.includes(requestedPortal)
    ? requestedPortal
    : allowedPortals[0];
  const pageExists = menus[portal]?.some(([label]) => label === requestedPage);

  return {
    portal,
    page: pageExists ? requestedPage : menus[portal][0][0],
  };
}

function HospitalApp({ user, token, allowedPortals, onLogout }) {
  const [initialNavigation] = useState(() => getNavigationFromUrl(allowedPortals));
  const [portal, setPortal] = useState(initialNavigation.portal);
  const [page, setPage] = useState(initialNavigation.page);
  const [helpDismissed, setHelpDismissed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  function updateNavigation(nextPortal, nextPage, { replace = false } = {}) {
    const params = new URLSearchParams(window.location.search);
    params.set("portal", nextPortal);
    params.set("page", nextPage);
    const nextUrl = `${window.location.pathname}?${params.toString()}${window.location.hash}`;
    if (replace) window.history.replaceState({}, "", nextUrl);
    else window.history.pushState({}, "", nextUrl);
    setPortal(nextPortal);
    setPage(nextPage);
  }

  useEffect(() => {
    const handlePopState = () => {
      const navigation = getNavigationFromUrl(allowedPortals);
      setPortal(navigation.portal);
      setPage(navigation.page);
      setMobileOpen(false);
    };
    window.addEventListener("popstate", handlePopState);
    if (!new URLSearchParams(window.location.search).has("page")) {
      updateNavigation(initialNavigation.portal, initialNavigation.page, { replace: true });
    }
    return () => window.removeEventListener("popstate", handlePopState);
  }, [allowedPortals, initialNavigation.portal, initialNavigation.page]);
  const [search, setSearch] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [toast, setToast] = useState("");
  const [employeeProfile, setEmployeeProfile] = useState(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState("");

  const [adminLeaveData, setAdminLeaveData] = useState(null);
  const [adminLeaveLoading, setAdminLeaveLoading] = useState(false);
  const [adminLeaveError, setAdminLeaveError] = useState("");
  const [leaveDecisionRemarks, setLeaveDecisionRemarks] = useState({});
  const [processingLeaveId, setProcessingLeaveId] = useState(null);

  // Administrator Attendance State
  const [adminAttendanceData, setAdminAttendanceData] = useState(null);
  const [adminAttendanceLoading, setAdminAttendanceLoading] = useState(false);
  const [adminAttendanceError, setAdminAttendanceError] = useState("");

  const [adminAttendanceDate, setAdminAttendanceDate] = useState("");
  const [adminAttendanceSearch, setAdminAttendanceSearch] = useState("");
  const [adminAttendanceDepartment, setAdminAttendanceDepartment] =
    useState("");

  // Shift Management
  const [adminShiftData, setAdminShiftData] = useState(null);
  const [adminShiftLoading, setAdminShiftLoading] = useState(false);
  const [adminShiftError, setAdminShiftError] = useState("");

  const [adminShiftDate, setAdminShiftDate] = useState(
    new Date().toLocaleDateString("en-CA", {
      timeZone: "Africa/Nairobi",
    }),
  );

  const [shiftEmployeeId, setShiftEmployeeId] = useState("");
  const [shiftId, setShiftId] = useState("");
  const [shiftSubmitting, setShiftSubmitting] = useState(false);
  const [shiftMessage, setShiftMessage] = useState("");

  // Reports Management
  const [selectedReport, setSelectedReport] = useState("");
  const [reportData, setReportData] = useState(null);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportError, setReportError] = useState("");
  const [reportStartDate, setReportStartDate] = useState("");
  const [reportEndDate, setReportEndDate] = useState("");

  // Load Reports from the Backend
  async function loadReport(reportType) {
    setSelectedReport(reportType);
    setReportLoading(true);
    setReportError("");
    setReportData(null);

    try {
      const params = new URLSearchParams();

      if (reportType !== "workforce") {
        if (reportStartDate) {
          params.append("start_date", reportStartDate);
        }

        if (reportEndDate) {
          params.append("end_date", reportEndDate);
        }
      }

      const queryString = params.toString();
      const endpoint = `${API_BASE_URL}/api/reports/${reportType}${
        queryString ? `?${queryString}` : ""
      }`;

      const response = await fetch(endpoint, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.message || "Unable to load the selected report.");
      }

      setReportData(data);
    } catch (error) {
      console.error("Report loading error:", error);
      setReportError(error.message);
    } finally {
      setReportLoading(false);
    }
  }

  // Export Report as CSV
  function exportReportCSV() {
    if (!reportData) return;

    let rows = [];

    if (selectedReport === "workforce") {
      rows = reportData.departments || [];
    } else if (selectedReport === "attendance") {
      rows = reportData.records || [];
    } else if (selectedReport === "payroll") {
      rows = reportData.records || [];
    }

    if (!rows.length) {
      setReportError("There are no records available to export.");
      return;
    }

    const headers = Object.keys(rows[0]);

    const escapeCSV = (value) => {
      const text = value == null ? "" : String(value);
      return `"${text.replace(/"/g, '""')}"`;
    };

    const csv = [
      headers.map(escapeCSV).join(","),
      ...rows.map((row) =>
        headers.map((header) => escapeCSV(row[header])).join(","),
      ),
    ].join("\n");

    const blob = new Blob(["\uFEFF" + csv], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = `${selectedReport}-report.csv`;
    link.click();

    URL.revokeObjectURL(url);
  }

  // Administrator Payroll State
  const [adminPayrollPeriods, setAdminPayrollPeriods] = useState([]);
  const [payrollPeriodName, setPayrollPeriodName] = useState("");
  const [payrollPeriodStartDate, setPayrollPeriodStartDate] = useState("");
  const [payrollPeriodEndDate, setPayrollPeriodEndDate] = useState("");
  const [payrollPeriodPaymentDate, setPayrollPeriodPaymentDate] = useState("");
  const [adminPayrollEmployees, setAdminPayrollEmployees] = useState([]);
  const [adminPayrollEmployeesLoading, setAdminPayrollEmployeesLoading] =
    useState(false);
  const [adminPayrollEmployeesError, setAdminPayrollEmployeesError] =
    useState("");
  const [selectedPayrollEmployee, setSelectedPayrollEmployee] = useState("");
  const [payrollGenerating, setPayrollGenerating] = useState(false);
  const [payrollPeriodCreating, setPayrollPeriodCreating] = useState(false);
  const [payrollCalculating, setPayrollCalculating] = useState(false);
  const [payrollItemSubmitting, setPayrollItemSubmitting] = useState(false);
  const [payrollItemDeleting, setPayrollItemDeleting] = useState(false);
  const [payrollApproving, setPayrollApproving] = useState(false);
  const [payrollPeriodApproving, setPayrollPeriodApproving] = useState(false);
  const [payrollPaymentReference, setPayrollPaymentReference] = useState("");
  const [payrollPaymentDate, setPayrollPaymentDate] = useState("");
  const [payrollPaymentSubmitting, setPayrollPaymentSubmitting] =
    useState(false);
  const [payrollPeriodClosing, setPayrollPeriodClosing] = useState(false);
  const [adminPayrollLoading, setAdminPayrollLoading] = useState(false);
  const [adminPayrollError, setAdminPayrollError] = useState("");
  const [selectedPayrollPeriod, setSelectedPayrollPeriod] = useState("");
  const [adminPayrollRecords, setAdminPayrollRecords] = useState([]);
  const [adminPayrollSummary, setAdminPayrollSummary] = useState(null);
  const [adminPayrollPeriodDetails, setAdminPayrollPeriodDetails] =
    useState(null);
  const [adminPayrollRecordsLoading, setAdminPayrollRecordsLoading] =
    useState(false);
  const [adminPayrollRecordsError, setAdminPayrollRecordsError] = useState("");

  async function loadEmployeeProfile() {
    if (!token) return;

    setProfileLoading(true);
    setProfileError("");

    try {
      const response = await fetch(`${API_BASE_URL}/api/employees/me`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          data.message || "Unable to retrieve your employee profile.",
        );
      }

      setEmployeeProfile(data.employee);
    } catch (error) {
      setProfileError(error.message);
    } finally {
      setProfileLoading(false);
    }
  }

  async function loadPatientAppointments() {
    if (!token) return;

    try {
      const response = await fetch(`${API_BASE_URL}/api/patient/appointments`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          data.message || "Unable to retrieve your appointments.",
        );
      }

      setAppointments(data.appointments || []);
    } catch (error) {
      notify(error.message);
    }
  }

  async function createAdminPayrollPeriod() {
    if (!token || payrollPeriodCreating) return;

    if (
      !payrollPeriodName.trim() ||
      !payrollPeriodStartDate ||
      !payrollPeriodEndDate
    ) {
      notify("Please provide a period name, start date and end date.");
      return;
    }

    if (payrollPeriodEndDate < payrollPeriodStartDate) {
      notify("The end date cannot be before the start date.");
      return;
    }

    if (
      payrollPeriodPaymentDate &&
      payrollPeriodPaymentDate < payrollPeriodEndDate
    ) {
      notify("The payment date cannot be before the period end date.");
      return;
    }

    setPayrollPeriodCreating(true);

    try {
      console.log("Payroll period dates being submitted:", {
        start_date: payrollPeriodStartDate,
        end_date: payrollPeriodEndDate,
      });
      const response = await fetch(`${API_BASE_URL}/api/payroll/periods`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          period_name: payrollPeriodName.trim(),
          start_date: payrollPeriodStartDate,
          end_date: payrollPeriodEndDate,
          payment_date: payrollPeriodPaymentDate || null,
        }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.message || "Unable to create payroll period.");
      }

      notify(data.message || "Payroll period created successfully.");

      setPayrollPeriodName("");
      setPayrollPeriodStartDate("");
      setPayrollPeriodEndDate("");
      setPayrollPeriodPaymentDate("");

      await loadAdminPayrollPeriods();

      if (data.period?.id) {
        setSelectedPayrollPeriod(data.period.id);
      }
    } catch (error) {
      notify(error.message);
    } finally {
      setPayrollPeriodCreating(false);
    }
  }

  async function loadAdminPayrollPeriods() {
    if (!token) return;

    setAdminPayrollLoading(true);
    setAdminPayrollError("");

    try {
      const response = await fetch(`${API_BASE_URL}/api/payroll/periods`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.message || "Unable to retrieve payroll periods.");
      }

      setAdminPayrollPeriods(data.periods || []);
    } catch (error) {
      setAdminPayrollPeriods([]);
      setAdminPayrollError(error.message);
    } finally {
      setAdminPayrollLoading(false);
    }
  }

  async function loadAdminPayrollEmployees() {
    if (!token) return;

    setAdminPayrollEmployeesLoading(true);
    setAdminPayrollEmployeesError("");

    try {
      const response = await fetch(`${API_BASE_URL}/api/payroll/employees`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          data.message || "Unable to retrieve payroll employees.",
        );
      }

      setAdminPayrollEmployees(data.employees || []);
    } catch (error) {
      setAdminPayrollEmployees([]);
      setAdminPayrollEmployeesError(error.message);
    } finally {
      setAdminPayrollEmployeesLoading(false);
    }
  }

  async function generatePayrollRecord() {
    if (payrollGenerating) return;
    if (!selectedPayrollEmployee || !selectedPayrollPeriod) {
      notify("Please select an employee and payroll period.");
      return;
    }

    const employee = adminPayrollEmployees.find(
      (item) => item.id === selectedPayrollEmployee,
    );

    if (!employee) {
      notify("Selected employee could not be found.");
      return;
    }

    const confirmed = window.confirm(
      `Generate payroll for ${employee.first_name} ${employee.last_name} (${employee.employee_number})?`,
    );

    if (!confirmed) return;

    setPayrollGenerating(true);

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/payroll/records/generate`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            employee_id: selectedPayrollEmployee,
            payroll_period_id: selectedPayrollPeriod,
          }),
        },
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.message || "Unable to generate payroll record.");
      }

      notify(data.message || "Payroll record generated successfully.");

      setSelectedPayrollEmployee("");

      await loadAdminPayrollRecords(selectedPayrollPeriod);
      await loadAdminPayrollPeriods();
    } catch (error) {
      notify(error.message);
    } finally {
      setPayrollGenerating(false);
    }
  }

  async function calculatePayrollRecord(recordId) {
    if (!token || !recordId) return;

    const confirmed = window.confirm(
      "Are you sure you want to calculate this employee's payroll?",
    );

    if (!confirmed) return;

    setPayrollCalculating(true);

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/payroll/records/${encodeURIComponent(recordId)}/calculate`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.message || "Unable to calculate payroll.");
      }

      notify(data.message || "Payroll calculated successfully.");

      await loadAdminPayrollRecords(selectedPayrollPeriod);
      await loadAdminPayrollPeriods();
    } catch (error) {
      notify(error.message);
    } finally {
      setPayrollCalculating(false);
    }
  }

  async function addPayrollItem(recordId, item) {
    if (!token || !recordId) return false;

    setPayrollItemSubmitting(true);

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/payroll/records/${encodeURIComponent(recordId)}/items`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(item),
        },
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.message || "Unable to add payroll item.");
      }

      notify(data.message || "Payroll item added successfully.");

      await loadAdminPayrollRecords(selectedPayrollPeriod);
      return true;
    } catch (error) {
      notify(error.message);
      return false;
    } finally {
      setPayrollItemSubmitting(false);
    }
  }

  async function deletePayrollItem(recordId, itemId) {
    if (!token || !recordId || !itemId) return;

    const confirmed = window.confirm(
      "Are you sure you want to remove this payroll adjustment?",
    );

    if (!confirmed) return;

    setPayrollItemDeleting(true);

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/payroll/records/${encodeURIComponent(recordId)}/items/${encodeURIComponent(itemId)}`,
        {
          method: "DELETE",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.message || "Unable to remove payroll adjustment.");
      }

      notify(data.message || "Payroll adjustment removed successfully.");

      await loadAdminPayrollRecords(selectedPayrollPeriod);
    } catch (error) {
      notify(error.message);
    } finally {
      setPayrollItemDeleting(false);
    }
  }

  async function approvePayrollRecord(recordId) {
    if (!token || !recordId) return;

    const confirmed = window.confirm(
      "Are you sure you want to approve this employee's payroll record?",
    );

    if (!confirmed) return;

    setPayrollApproving(true);

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/payroll/records/${encodeURIComponent(recordId)}/approve`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.message || "Unable to approve payroll record.");
      }

      notify(data.message || "Payroll record approved successfully.");

      await loadAdminPayrollRecords(selectedPayrollPeriod);
      await loadAdminPayrollPeriods();
    } catch (error) {
      notify(error.message);
    } finally {
      setPayrollApproving(false);
    }
  }

  async function approvePayrollPeriod(periodId) {
    if (!token || !periodId) return;

    const confirmed = window.confirm(
      "Are you sure you want to approve all payroll records in this period?",
    );

    if (!confirmed) return;

    setPayrollPeriodApproving(true);

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/payroll/periods/${encodeURIComponent(periodId)}/approve`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.message || "Unable to approve payroll period.");
      }

      notify(data.message || "Payroll period approved successfully.");

      await loadAdminPayrollRecords(periodId);
      await loadAdminPayrollPeriods();
    } catch (error) {
      notify(error.message);
    } finally {
      setPayrollPeriodApproving(false);
    }
  }

  async function payPayrollRecord(recordId) {
    if (!token || !recordId || payrollPaymentSubmitting) return;

    if (!payrollPaymentReference.trim() || !payrollPaymentDate) {
      notify("Please provide a payment reference and payment date.");
      return;
    }

    const confirmed = window.confirm(
      "Are you sure you want to mark this employee's payroll as paid?",
    );

    if (!confirmed) return;

    setPayrollPaymentSubmitting(true);

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/payroll/records/${encodeURIComponent(recordId)}/pay`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            payment_reference: payrollPaymentReference.trim(),
            payment_date: payrollPaymentDate,
          }),
        },
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.message || "Unable to process payroll payment.");
      }

      notify(data.message || "Payroll record marked as paid.");

      setPayrollPaymentReference("");

      await loadAdminPayrollRecords(selectedPayrollPeriod);
      await loadAdminPayrollPeriods();
    } catch (error) {
      notify(error.message);
    } finally {
      setPayrollPaymentSubmitting(false);
    }
  }

  async function payPayrollPeriod(periodId) {
    if (!token || !periodId || payrollPaymentSubmitting) return;

    if (!payrollPaymentReference.trim() || !payrollPaymentDate) {
      notify("Please provide a batch payment reference and payment date.");
      return;
    }

    const confirmed = window.confirm(
      "Are you sure you want to pay all outstanding approved records in this payroll period?",
    );

    if (!confirmed) return;

    setPayrollPaymentSubmitting(true);

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/payroll/periods/${encodeURIComponent(periodId)}/pay`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            payment_reference: payrollPaymentReference.trim(),
            payment_date: payrollPaymentDate,
          }),
        },
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          data.message || "Unable to process bulk payroll payment.",
        );
      }

      notify(data.message || "Payroll period payments processed successfully.");

      setPayrollPaymentReference("");

      await loadAdminPayrollRecords(periodId);
      await loadAdminPayrollPeriods();
    } catch (error) {
      notify(error.message);
    } finally {
      setPayrollPaymentSubmitting(false);
    }
  }

  async function closePayrollPeriod(periodId) {
    if (!token || !periodId) return;

    const confirmed = window.confirm(
      "Are you sure you want to close this payroll period? This action should only be performed after all employees have been paid.",
    );

    if (!confirmed) return;

    setPayrollPeriodClosing(true);

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/payroll/periods/${encodeURIComponent(periodId)}/close`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.message || "Unable to close payroll period.");
      }

      notify(data.message || "Payroll period closed successfully.");

      await loadAdminPayrollRecords(periodId);
      await loadAdminPayrollPeriods();
    } catch (error) {
      notify(error.message);
    } finally {
      setPayrollPeriodClosing(false);
    }
  }

  async function loadAdminPayrollRecords(periodId) {
    if (!token || !periodId) return;

    setAdminPayrollRecordsLoading(true);
    setAdminPayrollRecordsError("");

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/payroll/periods/${encodeURIComponent(periodId)}/records`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.message || "Unable to retrieve payroll records.");
      }

      setAdminPayrollRecords(data.records || []);
      setAdminPayrollSummary(data.summary || null);
      setAdminPayrollPeriodDetails(data.period || null);
    } catch (error) {
      setAdminPayrollRecordsError(error.message);
      setAdminPayrollRecords([]);
      setAdminPayrollSummary(null);
      setAdminPayrollPeriodDetails(null);
    } finally {
      setAdminPayrollRecordsLoading(false);
    }
  }

  async function loadAdminLeaveData() {
    if (!token) return;

    setAdminLeaveLoading(true);
    setAdminLeaveError("");

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/employees/leave-management`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Unable to retrieve leave management data.",
        );
      }

      setAdminLeaveData(data);
    } catch (error) {
      setAdminLeaveError(error.message);
    } finally {
      setAdminLeaveLoading(false);
    }
  }

  async function loadAdminAttendanceData() {
    if (!token) return;

    setAdminAttendanceLoading(true);
    setAdminAttendanceError("");

    try {
      const params = new URLSearchParams();

      if (adminAttendanceDate) {
        params.append("date", adminAttendanceDate);
      }

      if (adminAttendanceSearch.trim()) {
        params.append("search", adminAttendanceSearch.trim());
      }

      if (adminAttendanceDepartment) {
        params.append("department", adminAttendanceDepartment);
      }

      const response = await fetch(
        `${API_BASE_URL}/api/employees/attendance-management?${params.toString()}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          data.message || "Unable to retrieve attendance management data.",
        );
      }

      setAdminAttendanceData(data);
    } catch (error) {
      setAdminAttendanceError(error.message);
    } finally {
      setAdminAttendanceLoading(false);
    }
  }

  async function loadAdminShiftData() {
    if (!token) return;

    setAdminShiftLoading(true);
    setAdminShiftError("");

    try {
      const params = new URLSearchParams();

      if (adminShiftDate) {
        params.append("date", adminShiftDate);
      }

      const response = await fetch(
        `${API_BASE_URL}/api/employees/shift-management?${params.toString()}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          data.message || "Unable to retrieve shift management data.",
        );
      }

      setAdminShiftData(data);
    } catch (error) {
      setAdminShiftError(error.message);
    } finally {
      setAdminShiftLoading(false);
    }
  }

  async function assignEmployeeShift() {
    if (!shiftEmployeeId || !shiftId || !adminShiftDate) {
      setShiftMessage("Please select an employee, shift and date.");
      return;
    }

    setShiftSubmitting(true);
    setShiftMessage("");

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/employees/shift-management/assign`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            employee_id: shiftEmployeeId,
            shift_id: shiftId,
            shift_date: adminShiftDate,
          }),
        },
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.message || "Unable to assign employee shift.");
      }

      setShiftMessage("Employee shift assigned successfully.");

      setShiftEmployeeId("");
      setShiftId("");

      await loadAdminShiftData();
    } catch (error) {
      setShiftMessage(error.message);
    } finally {
      setShiftSubmitting(false);
    }
  }

  async function processLeaveRequest(requestId, decision) {
    const remarks = leaveDecisionRemarks[requestId] || "";

    if (decision === "REJECTED" && !remarks.trim()) {
      notify("Please provide a reason for rejecting this request.");
      return;
    }

    const confirmed = window.confirm(
      `Are you sure you want to ${decision.toLowerCase()} this leave request?`,
    );

    if (!confirmed) return;

    setProcessingLeaveId(requestId);

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/employees/leave-requests/${requestId}/decision`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            decision,
            decision_remarks: remarks,
          }),
        },
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to process leave request.");
      }

      notify(data.message);

      setLeaveDecisionRemarks((previous) => {
        const updated = { ...previous };
        delete updated[requestId];
        return updated;
      });

      await loadAdminLeaveData();
    } catch (error) {
      notify(error.message);
    } finally {
      setProcessingLeaveId(null);
    }
  }

  useEffect(() => {
    if (portal === "Administrator" && page === "Attendance") {
      loadAdminAttendanceData();
    }
  }, [
    portal,
    page,
    token,
    adminAttendanceDate,
    adminAttendanceSearch,
    adminAttendanceDepartment,
  ]);

  useEffect(() => {
    if (portal === "Administrator" && page === "Shift Management") {
      loadAdminShiftData();
    }
  }, [portal, page, token, adminShiftDate]);

  useEffect(() => {
    if (portal === "Administrator" && page === "Leave Management") {
      loadAdminLeaveData();
    }
  }, [portal, page, token]);

  useEffect(() => {
    if (portal === "Administrator" && page === "Payroll") {
      loadAdminPayrollPeriods();
    }
  }, [portal, page, token]);

  useEffect(() => {
    if (portal === "Administrator" && page === "Payroll") {
      loadAdminPayrollEmployees();
    }
  }, [portal, page, token]);

  useEffect(() => {
    if (
      portal === "Administrator" &&
      page === "Payroll" &&
      selectedPayrollPeriod
    ) {
      loadAdminPayrollRecords(selectedPayrollPeriod);
    } else {
      setAdminPayrollRecords([]);
      setAdminPayrollSummary(null);
      setAdminPayrollPeriodDetails(null);
    }
  }, [portal, page, selectedPayrollPeriod, token]);

  useEffect(() => {
    if (portal === "Employee") {
      loadEmployeeProfile();
    }
  }, [portal, token]);

  useEffect(() => {
    if (portal === "Patient / Client" && token) {
      loadPatientAppointments();
    }
  }, [portal, token]);

  const [appointments, setAppointments] = useState([]);
  const [form, setForm] = useState({
    name: "",
    phone: "",
    service: "General consultation",
    date: "",
  });

  const nav = menus[portal];
  const switchPortal = (p) => {
    updateNavigation(p, menus[p][0][0]);
    setMobileOpen(false);
  };
  const notify = (message) => {
    setToast(message);
    window.setTimeout(() => setToast(""), 2600);
  };

  const title = page;
  const subtitle =
    portal === "Administrator"
      ? "Hospital workforce overview and management"
      : portal === "Employee"
        ? "Your personal employment information"
        : "Your hospital services and appointment information";

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileOpen ? "sidebar-open" : ""}`}>
        <div className="brand">
          <img
            src="/st-teresa-logo.png"
            alt="St Teresa Hospital"
            className="brand-logo"
          />
          <button
            className="mobile-close icon-btn"
            onClick={() => setMobileOpen(false)}
          >
            <X size={19} />
          </button>
        </div>
        <div className="portal-label">WORKSPACE</div>
        <div className="portal-switch">
          <span className="portal-dot"></span>
          <select
            value={portal}
            onChange={(e) => switchPortal(e.target.value)}
            aria-label="Choose portal"
          >
            {allowedPortals.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
          <ChevronDown size={15} />
        </div>
        <div className="nav-caption">MENU</div>
        <nav className="side-nav">
          {nav.map(([label, Icon]) => (
            <button
              key={label}
              className={`nav-item ${page === label ? "active" : ""}`}
              onClick={() => {
                updateNavigation(portal, label);
                setMobileOpen(false);
              }}
            >
              <Icon size={18} />
              <span>{label}</span>
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          {!helpDismissed && (
            <div className="help-card">
              <button
                type="button"
                className="help-card-close"
                onClick={() => setHelpDismissed(true)}
                aria-label="Dismiss assistance panel"
                title="Dismiss"
              >
                <X size={15} />
              </button>
              <div className="help-icon">
                <CircleHelp size={18} />
              </div>
              <strong>Need assistance?</strong>
              <p>Contact the hospital support team for help.</p>
              <button
                className="help-contact"
                onClick={() =>
                  notify("Support contact: support@stteresahospital.co.ke")
                }
              >
                Contact support <ArrowUpRight size={14} />
              </button>
            </div>
          )}
          <div className="profile-mini">
            <div className="avatar avatar-orange">{getInitials(user)}</div>
            <div className="profile-copy">
              <strong>{getDisplayName(user)}</strong>
              <span>{portal}</span>
            </div>
            <button
              className="icon-btn logout-mini"
              title="Sign out"
              onClick={onLogout}
            >
              <LogOut size={17} />
            </button>
          </div>
        </div>
      </aside>

      {mobileOpen && (
        <div className="scrim" onClick={() => setMobileOpen(false)} />
      )}
      <main className="main-area">
        <header className="topbar">
          <div className="top-left">
            <button
              className="icon-btn mobile-menu"
              onClick={() => setMobileOpen(true)}
            >
              <Menu size={21} />
            </button>
            <div className="breadcrumb">
              St Teresa Hospital <span>/</span> <b>{page}</b>
            </div>
          </div>
          <div className="top-actions">
            <label className="search-box">
              <Search size={16} />
              <input
                placeholder="Search..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <kbd>⌘ K</kbd>
            </label>
            <button
              className="icon-btn notification-btn"
              onClick={() =>
                notify("You are all caught up with notifications.")
              }
            >
              <Bell size={19} />
              <i></i>
            </button>
            <button className="btn btn-light top-logout" onClick={onLogout}>
              <LogOut size={15} /> Sign out
            </button>
            <div className="top-avatar">{getInitials(user)}</div>
          </div>
        </header>

        <div className="page-content">
          <div className="page-heading">
            <div>
              <div className="eyebrow">{portal.toUpperCase()} PORTAL</div>
              <h1>{title}</h1>
              <p>{subtitle}</p>
            </div>
            <div className="heading-actions">
              <button
                className="btn btn-light"
                onClick={() => exportCurrentPage(page, notify)}
              >
                <Download size={16} /> Export
              </button>
              {portal === "Administrator" && (
                <button
                  className="btn btn-primary"
                  onClick={() => setShowModal(true)}
                >
                  <Plus size={17} /> Add employee
                </button>
              )}
              {portal === "Patient / Client" && page === "Book Appointment" && (
                <button
                  className="btn btn-primary"
                  onClick={() => setShowModal(true)}
                >
                  <Plus size={17} /> Request appointment
                </button>
              )}
            </div>
          </div>

          {portal === "Administrator" && (
            <AdminPage
              page={page}
              notify={notify}
              token={token}
              adminLeaveData={adminLeaveData}
              adminLeaveLoading={adminLeaveLoading}
              adminLeaveError={adminLeaveError}
              loadAdminLeaveData={loadAdminLeaveData}
              leaveDecisionRemarks={leaveDecisionRemarks}
              setLeaveDecisionRemarks={setLeaveDecisionRemarks}
              processingLeaveId={processingLeaveId}
              processLeaveRequest={processLeaveRequest}
              adminAttendanceData={adminAttendanceData}
              adminAttendanceLoading={adminAttendanceLoading}
              adminAttendanceError={adminAttendanceError}
              adminShiftData={adminShiftData}
              adminShiftLoading={adminShiftLoading}
              adminShiftError={adminShiftError}
              adminShiftDate={adminShiftDate}
              setAdminShiftDate={setAdminShiftDate}
              shiftEmployeeId={shiftEmployeeId}
              setShiftEmployeeId={setShiftEmployeeId}
              shiftId={shiftId}
              setShiftId={setShiftId}
              shiftSubmitting={shiftSubmitting}
              shiftMessage={shiftMessage}
              loadAdminShiftData={loadAdminShiftData}
              assignEmployeeShift={assignEmployeeShift}
              loadAdminAttendanceData={loadAdminAttendanceData}
              adminAttendanceDate={adminAttendanceDate}
              setAdminAttendanceDate={setAdminAttendanceDate}
              adminAttendanceSearch={adminAttendanceSearch}
              setAdminAttendanceSearch={setAdminAttendanceSearch}
              adminAttendanceDepartment={adminAttendanceDepartment}
              setAdminAttendanceDepartment={setAdminAttendanceDepartment}
              adminPayrollPeriods={adminPayrollPeriods}
              adminPayrollLoading={adminPayrollLoading}
              adminPayrollError={adminPayrollError}
              loadAdminPayrollPeriods={loadAdminPayrollPeriods}
              selectedPayrollPeriod={selectedPayrollPeriod}
              setSelectedPayrollPeriod={setSelectedPayrollPeriod}
              adminPayrollRecords={adminPayrollRecords}
              adminPayrollSummary={adminPayrollSummary}
              adminPayrollPeriodDetails={adminPayrollPeriodDetails}
              adminPayrollEmployees={adminPayrollEmployees}
              adminPayrollEmployeesLoading={adminPayrollEmployeesLoading}
              adminPayrollEmployeesError={adminPayrollEmployeesError}
              selectedPayrollEmployee={selectedPayrollEmployee}
              setSelectedPayrollEmployee={setSelectedPayrollEmployee}
              payrollGenerating={payrollGenerating}
              payrollCalculating={payrollCalculating}
              generatePayrollRecord={generatePayrollRecord}
              calculatePayrollRecord={calculatePayrollRecord}
              addPayrollItem={addPayrollItem}
              payrollItemSubmitting={payrollItemSubmitting}
              deletePayrollItem={deletePayrollItem}
              payrollItemDeleting={payrollItemDeleting}
              approvePayrollRecord={approvePayrollRecord}
              payrollApproving={payrollApproving}
              approvePayrollPeriod={approvePayrollPeriod}
              payrollPeriodApproving={payrollPeriodApproving}
              payrollPaymentReference={payrollPaymentReference}
              setPayrollPaymentReference={setPayrollPaymentReference}
              payrollPaymentDate={payrollPaymentDate}
              setPayrollPaymentDate={setPayrollPaymentDate}
              payrollPaymentSubmitting={payrollPaymentSubmitting}
              payPayrollRecord={payPayrollRecord}
              payPayrollPeriod={payPayrollPeriod}
              payrollPeriodClosing={payrollPeriodClosing}
              closePayrollPeriod={closePayrollPeriod}
              adminPayrollRecordsLoading={adminPayrollRecordsLoading}
              adminPayrollRecordsError={adminPayrollRecordsError}
              loadAdminPayrollRecords={loadAdminPayrollRecords}
              createAdminPayrollPeriod={createAdminPayrollPeriod}
              payrollPeriodCreating={payrollPeriodCreating}
              payrollPeriodName={payrollPeriodName}
              setPayrollPeriodName={setPayrollPeriodName}
              payrollPeriodStartDate={payrollPeriodStartDate}
              setPayrollPeriodStartDate={setPayrollPeriodStartDate}
              payrollPeriodEndDate={payrollPeriodEndDate}
              setPayrollPeriodEndDate={setPayrollPeriodEndDate}
              payrollPeriodPaymentDate={payrollPeriodPaymentDate}
              setPayrollPeriodPaymentDate={setPayrollPeriodPaymentDate}
              selectedReport={selectedReport}
              reportData={reportData}
              reportLoading={reportLoading}
              reportError={reportError}
              reportStartDate={reportStartDate}
              reportEndDate={reportEndDate}
              setReportStartDate={setReportStartDate}
              setReportEndDate={setReportEndDate}
              loadReport={loadReport}
              exportReportCSV={exportReportCSV}
            />
          )}
          {portal === "Employee" && (
            <EmployeePage
              page={page}
              notify={notify}
              token={token}
              employeeProfile={employeeProfile}
              profileLoading={profileLoading}
              profileError={profileError}
              onRetryProfile={loadEmployeeProfile}
            />
          )}
          {portal === "Patient / Client" && (
            <PatientPage
              page={page}
              appointments={appointments}
              onBook={() => setShowModal(true)}
              notify={notify}
              user={user}
              token={token}
            />
          )}
        </div>
        <footer className="footer">
          <span>© 2026 St Teresa Hospital. Prototype interface.</span>
          <span>Trusted care. Here for you.</span>
        </footer>
      </main>

      {showModal && (
        <Modal
          portal={portal}
          form={form}
          setForm={setForm}
          onClose={() => setShowModal(false)}
          onSubmit={async () => {
            if (portal === "Patient / Client") {
              if (!form.name || !form.phone || !form.date) {
                return notify("Please complete the required fields.");
              }

              try {
                const response = await fetch(
                  `${API_BASE_URL}/api/patient/appointments`,
                  {
                    method: "POST",
                    headers: {
                      "Content-Type": "application/json",
                      Authorization: `Bearer ${token}`,
                    },
                    body: JSON.stringify({
                      full_name: form.name,
                      phone: form.phone,
                      service: form.service,
                      appointment_date: form.date,
                    }),
                  },
                );

                const data = await response.json().catch(() => ({}));

                if (!response.ok) {
                  throw new Error(
                    data.message || "Unable to submit appointment request.",
                  );
                }

                setAppointments((previous) => [data.appointment, ...previous]);

                setForm({
                  name: "",
                  phone: "",
                  service: "General consultation",
                  date: "",
                });

                setPage("My Appointments");
                notify("Appointment request submitted successfully.");
              } catch (error) {
                notify(error.message);
              }
            } else notify("Employee form submitted in prototype mode.");
            setShowModal(false);
          }}
        />
      )}
      {toast && (
        <div className="toast">
          <Check size={17} />
          {toast}
        </div>
      )}
    </div>
  );
}

function AdminPage({
  page,
  notify,
  token,
  adminPayrollPeriods,
  adminPayrollLoading,
  adminPayrollError,
  loadAdminPayrollPeriods,
  selectedPayrollPeriod,
  setSelectedPayrollPeriod,
  adminPayrollRecords,
  adminPayrollSummary,
  adminPayrollPeriodDetails,
  adminPayrollEmployees,
  adminPayrollEmployeesLoading,
  adminPayrollEmployeesError,
  selectedPayrollEmployee,
  setSelectedPayrollEmployee,
  payrollGenerating,
  payrollCalculating,
  generatePayrollRecord,
  calculatePayrollRecord,
  addPayrollItem,
  payrollItemSubmitting,
  deletePayrollItem,
  payrollItemDeleting,
  approvePayrollRecord,
  payrollApproving,
  approvePayrollPeriod,
  payrollPeriodApproving,
  payrollPaymentReference,
  setPayrollPaymentReference,
  payrollPaymentDate,
  setPayrollPaymentDate,
  payrollPaymentSubmitting,
  payPayrollRecord,
  payPayrollPeriod,
  payrollPeriodClosing,
  closePayrollPeriod,
  adminPayrollRecordsLoading,
  adminPayrollRecordsError,
  loadAdminPayrollRecords,
  createAdminPayrollPeriod,
  payrollPeriodCreating,
  payrollPeriodName,
  setPayrollPeriodName,
  payrollPeriodStartDate,
  setPayrollPeriodStartDate,
  payrollPeriodEndDate,
  setPayrollPeriodEndDate,
  payrollPeriodPaymentDate,
  setPayrollPeriodPaymentDate,

  adminAttendanceData,
  adminAttendanceLoading,
  adminAttendanceError,
  loadAdminAttendanceData,
  adminAttendanceDate,
  setAdminAttendanceDate,
  adminAttendanceSearch,
  setAdminAttendanceSearch,
  adminAttendanceDepartment,
  setAdminAttendanceDepartment,

  adminLeaveData,
  adminLeaveLoading,
  adminLeaveError,
  loadAdminLeaveData,
  leaveDecisionRemarks,
  setLeaveDecisionRemarks,
  processingLeaveId,
  processLeaveRequest,

  adminShiftData,
  adminShiftLoading,
  adminShiftError,
  adminShiftDate,
  setAdminShiftDate,
  shiftEmployeeId,
  setShiftEmployeeId,
  shiftId,
  setShiftId,
  shiftSubmitting,
  shiftMessage,
  loadAdminShiftData,
  assignEmployeeShift,

  // Reports Management
  selectedReport,
  reportData,
  reportLoading,
  reportError,
  reportStartDate,
  reportEndDate,
  setReportStartDate,
  setReportEndDate,
  loadReport,
  exportReportCSV,
}) {
  const [search, setSearch] = useState("");
  const [employees, setEmployees] = useState([]);
  const [employeesLoading, setEmployeesLoading] = useState(false);
  const [employeesError, setEmployeesError] = useState("");
  const [performanceReviews, setPerformanceReviews] = useState([]);
  const [performanceLoading, setPerformanceLoading] = useState(false);
  const [performanceError, setPerformanceError] = useState("");
  const [showPerformanceForm, setShowPerformanceForm] = useState(false);

  const [performanceForm, setPerformanceForm] = useState({
    employee_id: "",
    reviewer_id: "",
    review_period_start: "",
    review_period_end: "",
  });

  const [editingPerformanceReview, setEditingPerformanceReview] =
    useState(null);

  const [performanceSaving, setPerformanceSaving] = useState(false);

  const [performanceEditForm, setPerformanceEditForm] = useState({
    performance_score: "",
    strengths: "",
    areas_for_improvement: "",
    recommendations: "",
    review_status: "DRAFT",
  });

  const [showEmployeeForm, setShowEmployeeForm] = useState(false);
  const [employeeCreating, setEmployeeCreating] = useState(false);
  const [createdEmployee, setCreatedEmployee] = useState(null);
  const [newEmployeeDepartmentId, setNewEmployeeDepartmentId] = useState("");

  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [isEditingEmployee, setIsEditingEmployee] = useState(false);
  const [employeeSaving, setEmployeeSaving] = useState(false);
  const [employeeOptions, setEmployeeOptions] = useState({
    departments: [],
    positions: [],
    supervisors: [],
  });
  const [editDepartmentId, setEditDepartmentId] = useState("");
  const [editPositionId, setEditPositionId] = useState("");
  const [employeeProfileLoading, setEmployeeProfileLoading] = useState(false);
  const [employeeProfileError, setEmployeeProfileError] = useState("");

  // Department management
  const [departments, setDepartments] = useState([]);
  const [departmentsLoading, setDepartmentsLoading] = useState(false);
  const [departmentsError, setDepartmentsError] = useState("");
  const [showDepartmentForm, setShowDepartmentForm] = useState(false);

  const [editingDepartment, setEditingDepartment] = useState(null);
  const [departmentSaving, setDepartmentSaving] = useState(false);
  const [departmentForm, setDepartmentForm] = useState({
    department_name: "",
    description: "",
    head_employee_id: "",
  });

  // Position management
  const [positions, setPositions] = useState([]);
  const [positionsLoading, setPositionsLoading] = useState(false);
  const [positionsError, setPositionsError] = useState("");
  const [showPositionForm, setShowPositionForm] = useState(false);
  const [editingPosition, setEditingPosition] = useState(null);
  const [positionSaving, setPositionSaving] = useState(false);
  const [positionForm, setPositionForm] = useState({
    department_id: "",
    position_title: "",
    description: "",
  });
  // Recruitment management
  const [recruitmentVacancies, setRecruitmentVacancies] = useState([]);
  const [recruitmentApplications, setRecruitmentApplications] = useState([]);

  const [recruitmentLoading, setRecruitmentLoading] = useState(false);
  const [recruitmentError, setRecruitmentError] = useState("");

  const [showVacancyForm, setShowVacancyForm] = useState(false);
  const [editingVacancy, setEditingVacancy] = useState(null);
  const [vacancySaving, setVacancySaving] = useState(false);

  const [vacancyForm, setVacancyForm] = useState({
    department_id: "",
    position_id: "",
    job_title: "",
    job_description: "",
    employment_type: "FULL_TIME",
    vacancies: 1,
    application_deadline: "",
    job_status: "OPEN",
  });

  const [selectedRecruitmentVacancy, setSelectedRecruitmentVacancy] =
    useState("ALL");

  const [applicationStatusFilter, setApplicationStatusFilter] = useState("ALL");

  // Patient enquiry management
  const [patientEnquiries, setPatientEnquiries] = useState([]);
  const [patientEnquiriesLoading, setPatientEnquiriesLoading] = useState(false);
  const [patientEnquiriesError, setPatientEnquiriesError] = useState("");
  const [enquiryStatusUpdating, setEnquiryStatusUpdating] = useState(null);

  // Applicant remarks popup
  const [showRemarksModal, setShowRemarksModal] = useState(false);
  const [selectedRemarksApplication, setSelectedRemarksApplication] =
    useState(null);
  const [applicationRemarks, setApplicationRemarks] = useState("");
  const [remarksSaving, setRemarksSaving] = useState(false);

  // Role and permission management
  const [systemRoles, setSystemRoles] = useState([]);
  const [systemPermissions, setSystemPermissions] = useState([]);
  const [rolesLoading, setRolesLoading] = useState(false);
  const [rolesError, setRolesError] = useState("");

  const [selectedRoleId, setSelectedRoleId] = useState("");
  const [selectedPermissionIds, setSelectedPermissionIds] = useState([]);
  const [roleSaving, setRoleSaving] = useState(false);

  const [roleUsers, setRoleUsers] = useState([]);
  const [roleUsersLoading, setRoleUsersLoading] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState("");
  const [selectedUserRoleId, setSelectedUserRoleId] = useState("");
  const [roleAssignmentSaving, setRoleAssignmentSaving] = useState(false);

  async function loadRoleManagement() {
    if (!token) return;

    setRolesLoading(true);
    setRolesError("");

    try {
      const headers = {
        Authorization: `Bearer ${token}`,
      };

      const [rolesResponse, permissionsResponse, usersResponse] =
        await Promise.all([
          fetch(`${API_BASE_URL}/api/roles`, { headers }),
          fetch(`${API_BASE_URL}/api/roles/permissions`, { headers }),
          fetch(`${API_BASE_URL}/api/roles/users`, { headers }),
        ]);

      const [rolesData, permissionsData, usersData] = await Promise.all([
        rolesResponse.json(),
        permissionsResponse.json(),
        usersResponse.json(),
      ]);

      if (!rolesResponse.ok) {
        throw new Error(rolesData.message || "Could not load roles.");
      }

      if (!permissionsResponse.ok) {
        throw new Error(
          permissionsData.message || "Could not load permissions.",
        );
      }

      if (!usersResponse.ok) {
        throw new Error(usersData.message || "Could not load users.");
      }

      setSystemRoles(rolesData.roles || []);
      setSystemPermissions(permissionsData.permissions || []);
      setRoleUsers(usersData.users || []);

      const initialRole =
        rolesData.roles?.find((role) => role.role_name === "DEPARTMENT_HEAD") ||
        rolesData.roles?.[0];

      if (initialRole) {
        setSelectedRoleId(initialRole.id);
        setSelectedPermissionIds(
          initialRole.permissions.map((permission) => permission.id),
        );
      }
    } catch (error) {
      setRolesError(error.message);
    } finally {
      setRolesLoading(false);
    }
  }

  function selectSystemRole(roleId) {
    const role = systemRoles.find((item) => item.id === roleId);

    setSelectedRoleId(roleId);
    setSelectedPermissionIds(
      role ? role.permissions.map((permission) => permission.id) : [],
    );
  }

  async function saveRolePermissions() {
    if (!selectedRoleId) return;

    setRoleSaving(true);
    setRolesError("");

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/roles/${selectedRoleId}/permissions`,
        {
          method: "PUT",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            permission_ids: selectedPermissionIds,
          }),
        },
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Could not save permissions.");
      }

      notify("Role permissions updated successfully.");
      await loadRoleManagement();
    } catch (error) {
      setRolesError(error.message);
    } finally {
      setRoleSaving(false);
    }
  }

  async function assignUserRole() {
    if (!selectedUserId || !selectedUserRoleId) {
      notify("Select a user and a role first.");
      return;
    }

    setRoleAssignmentSaving(true);

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/roles/users/${selectedUserId}`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            role_id: selectedUserRoleId,
          }),
        },
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Could not assign role.");
      }

      notify(data.message);
      setSelectedUserId("");
      setSelectedUserRoleId("");
      await loadRoleManagement();
    } catch (error) {
      setRolesError(error.message);
    } finally {
      setRoleAssignmentSaving(false);
    }
  }

  async function removeUserRole(userId, roleId) {
    if (!window.confirm("Are you sure you want to remove this user role?")) {
      return;
    }

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/roles/users/${userId}/${roleId}`,
        {
          method: "DELETE",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Could not remove role.");
      }

      notify(data.message);
      await loadRoleManagement();
    } catch (error) {
      setRolesError(error.message);
    }
  }

  async function loadEmployees() {
    if (!token) return;

    setEmployeesLoading(true);
    setEmployeesError("");

    try {
      const response = await fetch(`${API_BASE_URL}/api/employees`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.message || "Unable to retrieve employees.");
      }

      setEmployees(Array.isArray(data.employees) ? data.employees : []);
    } catch (error) {
      setEmployeesError(error.message);
    } finally {
      setEmployeesLoading(false);
    }
  }

  async function openEmployeeProfile(employeeId) {
    if (!token || !employeeId) return;
    loadEmployeeOptions();

    setEmployeeProfileLoading(true);
    setEmployeeProfileError("");
    setSelectedEmployee(null);

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/employees/${employeeId}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.message || "Unable to retrieve employee profile.");
      }

      setSelectedEmployee(data.employee);
      setEditDepartmentId(data.employee.department_id || "");
      setEditPositionId(data.employee.position_id || "");
    } catch (error) {
      setEmployeeProfileError(error.message);
    } finally {
      setEmployeeProfileLoading(false);
    }
  }

  async function loadEmployeeOptions() {
    if (!token) return;

    try {
      const response = await fetch(`${API_BASE_URL}/api/employees/options`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.message || "Unable to load employee options.");
      }

      setEmployeeOptions({
        departments: data.departments || [],
        positions: data.positions || [],
        supervisors: data.supervisors || [],
      });
    } catch (error) {
      notify(error.message);
    }
  }

  async function loadDepartments() {
    if (!token) return;

    setDepartmentsLoading(true);
    setDepartmentsError("");

    try {
      const response = await fetch(`${API_BASE_URL}/api/departments`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.message || "Unable to retrieve departments.");
      }

      setDepartments(Array.isArray(data.departments) ? data.departments : []);
    } catch (error) {
      setDepartmentsError(error.message);
    } finally {
      setDepartmentsLoading(false);
    }
  }

  async function loadPositions() {
    if (!token) return;

    setPositionsLoading(true);
    setPositionsError("");

    try {
      const response = await fetch(`${API_BASE_URL}/api/positions`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.message || "Unable to retrieve positions.");
      }

      setPositions(Array.isArray(data.positions) ? data.positions : []);
    } catch (error) {
      setPositionsError(error.message);
    } finally {
      setPositionsLoading(false);
    }
  }

  async function loadRecruitmentData() {
    if (!token) return;

    setRecruitmentLoading(true);
    setRecruitmentError("");

    try {
      const headers = {
        Authorization: `Bearer ${token}`,
      };

      const [vacanciesResponse, applicationsResponse] = await Promise.all([
        fetch(`${API_BASE_URL}/api/recruitment/vacancies`, { headers }),
        fetch(`${API_BASE_URL}/api/recruitment/applications`, { headers }),
      ]);

      const vacanciesData = await vacanciesResponse.json().catch(() => ({}));
      const applicationsData = await applicationsResponse
        .json()
        .catch(() => ({}));

      if (!vacanciesResponse.ok) {
        throw new Error(vacanciesData.message || "Unable to load vacancies.");
      }

      if (!applicationsResponse.ok) {
        throw new Error(
          applicationsData.message || "Unable to load applications.",
        );
      }

      setRecruitmentVacancies(vacanciesData.vacancies || []);
      setRecruitmentApplications(applicationsData.applications || []);
    } catch (error) {
      setRecruitmentError(error.message);
    } finally {
      setRecruitmentLoading(false);
    }
  }

  const loadPatientEnquiries = async () => {
    try {
      setPatientEnquiriesLoading(true);
      setPatientEnquiriesError("");

      const response = await fetch(`${API_BASE_URL}/api/patient-enquiries`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to load patient enquiries.");
      }

      setPatientEnquiries(data.enquiries || []);
    } catch (error) {
      setPatientEnquiriesError(error.message);
    } finally {
      setPatientEnquiriesLoading(false);
    }
  };

  const updatePatientEnquiryStatus = async (enquiryId, status) => {
    try {
      setEnquiryStatusUpdating(enquiryId);

      const response = await fetch(
        `${API_BASE_URL}/api/patient-enquiries/${enquiryId}/status`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ status }),
        },
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to update enquiry status.");
      }

      setPatientEnquiries((previous) =>
        previous.map((enquiry) =>
          enquiry.id === enquiryId
            ? {
                ...enquiry,
                enquiry_status: status,
                handled_by: data.enquiry.handled_by,
              }
            : enquiry,
        ),
      );

      notify("Enquiry status updated successfully.");
    } catch (error) {
      notify(error.message || "Unable to update enquiry status.");
    } finally {
      setEnquiryStatusUpdating(null);
    }
  };

  useEffect(() => {
    if (page === "Patient Enquiries") {
      loadPatientEnquiries();
    }
  }, [page, token]);

  async function loadPerformanceReviews() {
    if (!token) return;

    setPerformanceLoading(true);
    setPerformanceError("");

    try {
      const response = await fetch(`${API_BASE_URL}/api/performance/reviews`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.message || "Unable to load performance reviews.");
      }

      setPerformanceReviews(data.reviews || []);
    } catch (error) {
      setPerformanceError(error.message);
    } finally {
      setPerformanceLoading(false);
    }
  }

  function openPerformanceReview(review) {
    setEditingPerformanceReview(review);

    setPerformanceEditForm({
      performance_score: review.performance_score ?? "",
      strengths: review.strengths || "",
      areas_for_improvement: review.areas_for_improvement || "",
      recommendations: review.recommendations || "",
      review_status: review.review_status || "DRAFT",
    });
  }

  async function updatePerformanceReview(event) {
    event.preventDefault();

    if (!editingPerformanceReview || !token) return;

    setPerformanceSaving(true);

    try {
      const score =
        performanceEditForm.performance_score === ""
          ? null
          : Number(performanceEditForm.performance_score);

      const response = await fetch(
        `${API_BASE_URL}/api/performance/reviews/${editingPerformanceReview.id}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            ...performanceEditForm,
            performance_score: score,
          }),
        },
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.message || "Could not update performance review.");
      }

      notify("Performance review updated successfully.");
      setEditingPerformanceReview(null);

      await loadPerformanceReviews();
    } catch (error) {
      notify(error.message);
    } finally {
      setPerformanceSaving(false);
    }
  }

  async function createPerformanceReview(event) {
    event.preventDefault();

    if (!token) return;

    try {
      const response = await fetch(`${API_BASE_URL}/api/performance/reviews`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(performanceForm),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.message || "Unable to create performance review.");
      }

      notify("Performance review created successfully.");

      setShowPerformanceForm(false);

      setPerformanceForm({
        employee_id: "",
        reviewer_id: "",
        review_period_start: "",
        review_period_end: "",
      });

      await loadPerformanceReviews();
    } catch (error) {
      notify(error.message);
    }
  }

  async function updateApplicationStatus(applicationId, status, remarks = "") {
    if (!token) return;

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/recruitment/applications/${applicationId}/status`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ application_status: status, remarks }),
        },
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.message || "Unable to update application.");
      }

      notify("Application status updated successfully.");
      await loadRecruitmentData();
    } catch (error) {
      notify(error.message);
    }
  }

  async function downloadApplicantCV(applicationId) {
    if (!token) return;

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/recruitment/applications/${applicationId}/resume`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      );

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.message || "Unable to download CV.");
      }

      const blob = await response.blob();
      const downloadUrl = window.URL.createObjectURL(blob);
      const link = document.createElement("a");

      link.href = downloadUrl;
      link.download = `applicant-CV-${applicationId}`;
      document.body.appendChild(link);
      link.click();
      link.remove();

      window.URL.revokeObjectURL(downloadUrl);

      notify("CV downloaded successfully.");
    } catch (error) {
      notify(error.message);
    }
  }

  async function scheduleInterview(applicationId, interviewDate, remarks = "") {
    if (!token) return;

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/recruitment/applications/${applicationId}/interview`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            interview_date: interviewDate,
            remarks,
          }),
        },
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.message || "Unable to schedule interview.");
      }

      notify("Interview scheduled successfully.");
      await loadRecruitmentData();
    } catch (error) {
      notify(error.message);
    }
  }

  function openRemarksPopup(application) {
    setSelectedRemarksApplication(application);
    setApplicationRemarks(application.remarks || "");
    setShowRemarksModal(true);
  }

  async function saveApplicationRemarks() {
    if (!selectedRemarksApplication || !token || remarksSaving) return;

    setRemarksSaving(true);

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/recruitment/applications/${selectedRemarksApplication.id}/status`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            application_status: selectedRemarksApplication.application_status,
            remarks: applicationRemarks,
          }),
        },
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.message || "Unable to save remarks.");
      }

      notify("Applicant remarks saved successfully.");
      setShowRemarksModal(false);
      setSelectedRemarksApplication(null);
      await loadRecruitmentData();
    } catch (error) {
      notify(error.message);
    } finally {
      setRemarksSaving(false);
    }
  }

  function openVacancyForm(vacancy = null) {
    setEditingVacancy(vacancy);

    setVacancyForm(
      vacancy
        ? {
            department_id: vacancy.department_id || "",
            position_id: vacancy.position_id || "",
            job_title: vacancy.job_title || "",
            job_description: vacancy.job_description || "",
            employment_type: vacancy.employment_type || "FULL_TIME",
            vacancies: vacancy.vacancies || 1,
            application_deadline: vacancy.application_deadline
              ? String(vacancy.application_deadline).slice(0, 10)
              : "",
            job_status: vacancy.job_status || "OPEN",
          }
        : {
            department_id: "",
            position_id: "",
            job_title: "",
            job_description: "",
            employment_type: "FULL_TIME",
            vacancies: 1,
            application_deadline: "",
            job_status: "OPEN",
          },
    );

    setShowVacancyForm(true);
  }

  async function saveVacancy() {
    if (!token || vacancySaving) return;

    setVacancySaving(true);

    try {
      const url = editingVacancy
        ? `${API_BASE_URL}/api/recruitment/vacancies/${editingVacancy.id}`
        : `${API_BASE_URL}/api/recruitment/vacancies`;

      const response = await fetch(url, {
        method: editingVacancy ? "PUT" : "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          ...vacancyForm,
          vacancies: Number(vacancyForm.vacancies),
          application_deadline: vacancyForm.application_deadline || null,
        }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.message || "Unable to save vacancy.");
      }

      notify(
        editingVacancy
          ? "Vacancy updated successfully."
          : "Vacancy created successfully.",
      );

      setShowVacancyForm(false);
      setEditingVacancy(null);
      await loadRecruitmentData();
    } catch (error) {
      notify(error.message);
    } finally {
      setVacancySaving(false);
    }
  }

  async function deleteVacancy(vacancyId) {
    if (!token) return;

    if (!window.confirm("Are you sure you want to delete this vacancy?")) {
      return;
    }

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/recruitment/vacancies/${vacancyId}`,
        {
          method: "DELETE",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.message || "Unable to delete vacancy.");
      }

      notify("Vacancy deleted successfully.");
      await loadRecruitmentData();
    } catch (error) {
      notify(error.message);
    }
  }

  async function saveDepartment(e) {
    e.preventDefault();

    if (!departmentForm.department_name.trim()) {
      return notify("Please enter a department name.");
    }

    setDepartmentSaving(true);

    try {
      const response = await fetch(
        editingDepartment
          ? `${API_BASE_URL}/api/departments/${editingDepartment.id}`
          : `${API_BASE_URL}/api/departments`,
        {
          method: editingDepartment ? "PUT" : "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            department_name: departmentForm.department_name.trim(),
            description: departmentForm.description.trim(),
            head_employee_id: departmentForm.head_employee_id || null,
          }),
        },
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.message || "Unable to save department.");
      }

      notify(data.message || "Department saved successfully.");
      setShowDepartmentForm(false);
      setEditingDepartment(null);
      setDepartmentForm({
        department_name: "",
        description: "",
        head_employee_id: "",
      });

      await Promise.all([loadDepartments(), loadEmployeeOptions()]);
    } catch (error) {
      notify(error.message);
    } finally {
      setDepartmentSaving(false);
    }
  }

  async function deleteDepartment(id) {
    if (
      !window.confirm(
        "Are you sure you want to delete this department? This cannot be undone.",
      )
    )
      return;

    try {
      const response = await fetch(`${API_BASE_URL}/api/departments/${id}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.message || "Unable to delete department.");
      }

      notify(data.message || "Department deleted successfully.");
      await Promise.all([loadDepartments(), loadEmployeeOptions()]);
    } catch (error) {
      notify(error.message);
    }
  }

  async function savePosition(e) {
    e.preventDefault();

    if (!positionForm.department_id || !positionForm.position_title.trim()) {
      return notify("Please select a department and enter a position title.");
    }

    setPositionSaving(true);

    try {
      const response = await fetch(
        editingPosition
          ? `${API_BASE_URL}/api/positions/${editingPosition.id}`
          : `${API_BASE_URL}/api/positions`,
        {
          method: editingPosition ? "PUT" : "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            department_id: positionForm.department_id,
            position_title: positionForm.position_title.trim(),
            description: positionForm.description.trim(),
          }),
        },
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.message || "Unable to save position.");
      }

      notify(data.message || "Position saved successfully.");
      setShowPositionForm(false);
      setEditingPosition(null);
      setPositionForm({
        department_id: "",
        position_title: "",
        description: "",
      });

      await Promise.all([loadPositions(), loadEmployeeOptions()]);
    } catch (error) {
      notify(error.message);
    } finally {
      setPositionSaving(false);
    }
  }

  async function deletePosition(id) {
    if (
      !window.confirm(
        "Are you sure you want to delete this position? This cannot be undone.",
      )
    )
      return;

    try {
      const response = await fetch(`${API_BASE_URL}/api/positions/${id}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.message || "Unable to delete position.");
      }

      notify(data.message || "Position deleted successfully.");
      await Promise.all([loadPositions(), loadEmployeeOptions()]);
    } catch (error) {
      notify(error.message);
    }
  }

  async function createEmployee(formData) {
    if (!token) return;

    setEmployeeCreating(true);

    try {
      const response = await fetch(`${API_BASE_URL}/api/employees`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(formData),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.message || "Unable to create employee.");
      }

      setCreatedEmployee(data);
      setShowEmployeeForm(false);
      setNewEmployeeDepartmentId("");

      await loadEmployees();

      notify("Employee and login account created successfully.");
    } catch (error) {
      notify(error.message);
    } finally {
      setEmployeeCreating(false);
    }
  }

  async function resendEmployeeActivation(employeeId) {
    if (!token || !employeeId) return;

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/employees/${employeeId}/resend-activation`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.message || "Unable to generate activation link.");
      }

      setCreatedEmployee(data);
      notify("A new employee activation link has been generated.");
    } catch (error) {
      notify(error.message);
    }
  }

  async function saveEmployeeProfile(updatedEmployee) {
    if (!token || !selectedEmployee?.id) return;

    setEmployeeSaving(true);

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/employees/${selectedEmployee.id}`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(updatedEmployee),
        },
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.message || "Unable to update employee profile.");
      }

      setSelectedEmployee(data.employee);
      setIsEditingEmployee(false);
      await loadEmployees();
      notify("Employee profile updated successfully.");
    } catch (error) {
      notify(error.message);
    } finally {
      setEmployeeSaving(false);
    }
  }

  useEffect(() => {
    if (!token) return;

    if (page === "Employees") {
      loadEmployees();
    }

    if (page === "Departments") {
      loadDepartments();
      loadEmployeeOptions();
    }

    if (page === "Positions") {
      loadPositions();
      loadDepartments();
    }

    if (page === "Recruitment") {
      loadRecruitmentData();
      loadDepartments();
      loadPositions();
    }

    if (page === "Performance") {
      loadPerformanceReviews();
      loadEmployees();
    }
  }, [page, token]);

  const [payrollItemRecordId, setPayrollItemRecordId] = useState("");
  const [payrollItemType, setPayrollItemType] = useState("EARNING");
  const [payrollItemCode, setPayrollItemCode] = useState("");
  const [payrollItemDescription, setPayrollItemDescription] = useState("");
  const [payrollItemAmount, setPayrollItemAmount] = useState("");

  const [payrollItemTaxable, setPayrollItemTaxable] = useState(true);
  const [payrollItemPensionable, setPayrollItemPensionable] = useState(true);
  const [payrollItemShifLiable, setPayrollItemShifLiable] = useState(true);
  const [payrollItemHousingLevyLiable, setPayrollItemHousingLevyLiable] =
    useState(true);

  async function handleAddPayrollItem(event) {
    event.preventDefault();

    const amount = Number(payrollItemAmount);

    if (
      !payrollItemRecordId ||
      !payrollItemCode.trim() ||
      !payrollItemDescription.trim() ||
      !Number.isFinite(amount) ||
      amount <= 0 ||
      Math.round(amount * 100) !== amount * 100
    ) {
      notify("Please provide a valid payroll item and amount.");
      return;
    }

    const item = {
      item_type: payrollItemType,
      item_code: payrollItemCode.trim(),
      description: payrollItemDescription.trim(),
      amount,
    };

    if (payrollItemType === "EARNING") {
      item.is_paye_taxable = payrollItemTaxable;
      item.is_pensionable = payrollItemPensionable;
      item.is_shif_liable = payrollItemShifLiable;
      item.is_housing_levy_liable = payrollItemHousingLevyLiable;
    }

    const success = await addPayrollItem(payrollItemRecordId, item);

    if (!success) return;

    setPayrollItemRecordId("");
    setPayrollItemType("EARNING");
    setPayrollItemCode("");
    setPayrollItemDescription("");
    setPayrollItemAmount("");
    setPayrollItemTaxable(true);
    setPayrollItemPensionable(true);
    setPayrollItemShifLiable(true);
    setPayrollItemHousingLevyLiable(true);
  }

  const [editingAttendance, setEditingAttendance] = React.useState(null);

  const [correctionForm, setCorrectionForm] = React.useState({
    clock_in: "",
    clock_out: "",
    attendance_status: "PRESENT",
    reason: "",
  });

  const [correctionSaving, setCorrectionSaving] = React.useState(false);
  const [correctionError, setCorrectionError] = React.useState("");
  const [correctionMessage, setCorrectionMessage] = React.useState("");

  const toNairobiInput = (value) => {
    if (!value) return "";

    return new Intl.DateTimeFormat("sv-SE", {
      timeZone: "Africa/Nairobi",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    })
      .format(new Date(value))
      .replace(" ", "T");
  };

  const openAttendanceCorrection = (record) => {
    setEditingAttendance(record);

    setCorrectionForm({
      clock_in: toNairobiInput(record.clock_in),
      clock_out: toNairobiInput(record.clock_out),
      attendance_status:
        record.attendance_status || record.calculated_status || "PRESENT",
      reason: "",
    });

    setCorrectionError("");
    setCorrectionMessage("");
  };

  const saveAttendanceCorrection = async () => {
    if (!editingAttendance) return;

    if (!correctionForm.reason.trim()) {
      setCorrectionError("Please provide a correction reason.");
      return;
    }

    if (correctionForm.clock_out && !correctionForm.clock_in) {
      setCorrectionError("Clock-in is required when clock-out is provided.");
      return;
    }

    setCorrectionSaving(true);
    setCorrectionError("");
    setCorrectionMessage("");

    try {
      const toNairobiISO = (value) =>
        value ? new Date(`${value}:00+03:00`).toISOString() : null;

      const response = await fetch(
        `http://localhost:5000/api/employees/attendance-management/${editingAttendance.attendance_id}/correction`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            clock_in: toNairobiISO(correctionForm.clock_in),
            clock_out: toNairobiISO(correctionForm.clock_out),
            attendance_status: correctionForm.attendance_status,
            reason: correctionForm.reason,
          }),
        },
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Unable to correct attendance.");
      }

      setCorrectionMessage("Attendance corrected successfully.");

      await loadAdminAttendanceData();

      setEditingAttendance(null);

      notify("Attendance corrected successfully.", "success");
    } catch (error) {
      setCorrectionError(error.message);
    } finally {
      setCorrectionSaving(false);
    }
  };

  if (page === "Employees" && showEmployeeForm) {
    return (
      <>
        <div className="section-toolbar">
          <div>
            <h2>Register new employee</h2>
            <p>Create an employee profile and login account.</p>
          </div>

          <button
            className="btn btn-light"
            onClick={() => setShowEmployeeForm(false)}
          >
            Cancel
          </button>
        </div>

        <div className="table-card" style={{ padding: 24 }}>
          <form
            onSubmit={(event) => {
              event.preventDefault();

              const formData = Object.fromEntries(
                new FormData(event.currentTarget).entries(),
              );

              formData.base_salary =
                formData.base_salary === "" ? 0 : Number(formData.base_salary);

              createEmployee(formData);
            }}
          >
            <h3>Personal information</h3>

            <div className="form-grid">
              <div>
                <label>Employee number *</label>
                <input name="employee_number" required />
              </div>

              <div>
                <label>First name *</label>
                <input name="first_name" required />
              </div>

              <div>
                <label>Last name *</label>
                <input name="last_name" required />
              </div>

              <div>
                <label>Gender</label>
                <select name="gender" defaultValue="">
                  <option value="">Select gender</option>
                  <option value="MALE">Male</option>
                  <option value="FEMALE">Female</option>
                  <option value="OTHER">Other</option>
                </select>
              </div>

              <div>
                <label>Date of birth</label>
                <input type="date" name="date_of_birth" />
              </div>

              <div>
                <label>National ID</label>
                <input name="national_id" />
              </div>

              <div>
                <label>Personal email *</label>
                <input type="email" name="personal_email" required />
              </div>

              <div>
                <label>Phone number</label>
                <input name="phone" />
              </div>
            </div>

            <label>Residential address</label>
            <textarea name="address" rows="3" />

            <h3 style={{ marginTop: 28 }}>Employment information</h3>

            <div className="form-grid">
              <div>
                <label>Hire date *</label>
                <input type="date" name="hire_date" required />
              </div>

              <div>
                <label>Employment type</label>
                <input name="employment_type" defaultValue="PERMANENT" />
              </div>

              <div>
                <label>Employment status</label>
                <input name="employment_status" defaultValue="ACTIVE" />
              </div>

              <div>
                <label>Base salary (KSh)</label>
                <input
                  type="number"
                  name="base_salary"
                  min="0"
                  step="0.01"
                  defaultValue="0"
                />
              </div>

              <div>
                <label>Department</label>
                <select
                  name="department_id"
                  value={newEmployeeDepartmentId}
                  onChange={(event) =>
                    setNewEmployeeDepartmentId(event.target.value)
                  }
                >
                  <option value="">Select department</option>
                  {employeeOptions.departments.map((department) => (
                    <option key={department.id} value={department.id}>
                      {department.department_name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label>Position</label>
                <select name="position_id" defaultValue="">
                  <option value="">Select position</option>
                  {employeeOptions.positions
                    .filter(
                      (position) =>
                        position.department_id === newEmployeeDepartmentId,
                    )
                    .map((position) => (
                      <option key={position.id} value={position.id}>
                        {position.position_title}
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label>Supervisor</label>
                <select name="supervisor_id" defaultValue="">
                  <option value="">No supervisor</option>
                  {employeeOptions.supervisors.map((supervisor) => (
                    <option key={supervisor.id} value={supervisor.id}>
                      {supervisor.first_name} {supervisor.last_name} (
                      {supervisor.employee_number})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div style={{ display: "flex", gap: 10, marginTop: 28 }}>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={employeeCreating}
              >
                {employeeCreating ? "Creating employee..." : "Create employee"}
              </button>

              <button
                type="button"
                className="btn btn-light"
                onClick={() => setShowEmployeeForm(false)}
                disabled={employeeCreating}
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      </>
    );
  }

  if (page === "Employees" && selectedEmployee) {
    const e = selectedEmployee;

    return (
      <>
        <div className="section-toolbar">
          <div>
            <h2>Employee profile</h2>
            <p>View staff employment and personal details.</p>
          </div>
          <div style={{ display: "flex", gap: 10 }}>
            <button
              className="btn btn-primary"
              onClick={() => setIsEditingEmployee(true)}
            >
              <UserPlus size={16} /> Edit profile
            </button>

            <button
              className="btn btn-light"
              onClick={() => {
                setSelectedEmployee(null);
                setIsEditingEmployee(false);
              }}
            >
              Back to employees
            </button>

            <button
              className="btn btn-light"
              onClick={() => resendEmployeeActivation(selectedEmployee.id)}
            >
              Resend activation link
            </button>
          </div>
        </div>

        {createdEmployee?.employee?.id === selectedEmployee.id && (
          <div className="table-card" style={{ padding: 20, marginBottom: 20 }}>
            <h3>Employee account activation</h3>

            <p>
              <strong>Employee:</strong> {createdEmployee.employee.name}
            </p>

            <p>
              <strong>Email:</strong> {createdEmployee.employee.email}
            </p>

            {createdEmployee.activation?.development_link ? (
              <>
                <p>Activation link (valid for 24 hours):</p>

                <a
                  href={createdEmployee.activation.development_link}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Open activation page
                </a>

                <p style={{ marginTop: 10, wordBreak: "break-all" }}>
                  {createdEmployee.activation.development_link}
                </p>
              </>
            ) : (
              <p>
                Email delivery is pending integration. No development link is
                available.
              </p>
            )}
          </div>
        )}

        {employeeProfileLoading ? (
          <p className="empty-state">Loading employee profile...</p>
        ) : (
          <div className="table-card" style={{ padding: 24 }}>
            {isEditingEmployee && (
              <form
                onSubmit={(event) => {
                  event.preventDefault();

                  const formData = new FormData(event.currentTarget);
                  const updatedEmployee = Object.fromEntries(
                    formData.entries(),
                  );

                  updatedEmployee.base_salary =
                    updatedEmployee.base_salary === ""
                      ? null
                      : Number(updatedEmployee.base_salary);

                  saveEmployeeProfile(updatedEmployee);
                }}
              >
                <h3>Edit Employee Details</h3>

                <label>Department</label>
                <select
                  name="department_id"
                  value={editDepartmentId}
                  onChange={(event) => {
                    setEditDepartmentId(event.target.value);
                    setEditPositionId("");
                  }}
                >
                  <option value="">Select department</option>
                  {employeeOptions.departments.map((department) => (
                    <option key={department.id} value={department.id}>
                      {department.department_name}
                    </option>
                  ))}
                </select>

                <label>Position</label>
                <select
                  name="position_id"
                  value={editPositionId}
                  onChange={(event) => setEditPositionId(event.target.value)}
                >
                  <option value="">Select position</option>
                  {employeeOptions.positions
                    .filter(
                      (position) => position.department_id === editDepartmentId,
                    )
                    .map((position) => (
                      <option key={position.id} value={position.id}>
                        {position.position_title}
                      </option>
                    ))}
                </select>

                <label>Supervisor</label>
                <select
                  name="supervisor_id"
                  defaultValue={e.supervisor_id || ""}
                >
                  <option value="">No supervisor</option>
                  {employeeOptions.supervisors
                    .filter((supervisor) => supervisor.id !== e.id)
                    .map((supervisor) => (
                      <option key={supervisor.id} value={supervisor.id}>
                        {supervisor.first_name} {supervisor.last_name} (
                        {supervisor.employee_number})
                      </option>
                    ))}
                </select>

                <label>First name</label>
                <input
                  name="first_name"
                  defaultValue={e.first_name || ""}
                  required
                />

                <label>Last name</label>
                <input
                  name="last_name"
                  defaultValue={e.last_name || ""}
                  required
                />

                <label>Gender</label>
                <input name="gender" defaultValue={e.gender || ""} />

                <label>Date of birth</label>
                <input
                  type="date"
                  name="date_of_birth"
                  defaultValue={
                    e.date_of_birth ? String(e.date_of_birth).slice(0, 10) : ""
                  }
                />

                <label>National ID</label>
                <input name="national_id" defaultValue={e.national_id || ""} />

                <label>Email</label>
                <input
                  type="email"
                  name="personal_email"
                  defaultValue={e.personal_email || ""}
                />

                <label>Phone</label>
                <input name="phone" defaultValue={e.phone || ""} />

                <label>Address</label>
                <textarea name="address" defaultValue={e.address || ""} />

                <label>Hire date</label>
                <input
                  type="date"
                  name="hire_date"
                  defaultValue={
                    e.hire_date ? String(e.hire_date).slice(0, 10) : ""
                  }
                  required
                />

                <label>Employment type</label>
                <input
                  name="employment_type"
                  defaultValue={e.employment_type || ""}
                />

                <label>Employment status</label>
                <input
                  name="employment_status"
                  defaultValue={e.employment_status || ""}
                />

                <label>Base salary (KSh)</label>
                <input
                  type="number"
                  name="base_salary"
                  min="0"
                  step="0.01"
                  defaultValue={e.base_salary ?? ""}
                />

                <div style={{ display: "flex", gap: 10, marginTop: 20 }}>
                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={employeeSaving}
                  >
                    {employeeSaving ? "Saving..." : "Save changes"}
                  </button>

                  <button
                    type="button"
                    className="btn btn-light"
                    onClick={() => setIsEditingEmployee(false)}
                    disabled={employeeSaving}
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}

            {!isEditingEmployee && (
              <>
                <h3>
                  {e.first_name} {e.last_name}
                </h3>
                <p>
                  <strong>Employee number:</strong> {e.employee_number}
                </p>
                <p>
                  <strong>Department:</strong>{" "}
                  {e.department_name || "Not assigned"}
                </p>
                <p>
                  <strong>Position:</strong>{" "}
                  {e.position_title || "Not assigned"}
                </p>
                <p>
                  <strong>Supervisor:</strong>{" "}
                  {e.supervisor_name || "Not assigned"}
                </p>
                <p>
                  <strong>Email:</strong> {e.personal_email || "Not provided"}
                </p>
                <p>
                  <strong>Phone:</strong> {e.phone || "Not provided"}
                </p>
                <p>
                  <strong>Address:</strong> {e.address || "Not provided"}
                </p>
                <p>
                  <strong>Gender:</strong> {e.gender || "Not provided"}
                </p>
                <p>
                  <strong>Date of birth:</strong>{" "}
                  {e.date_of_birth || "Not provided"}
                </p>
                <p>
                  <strong>Hire date:</strong> {e.hire_date || "Not provided"}
                </p>
                <p>
                  <strong>Employment type:</strong>{" "}
                  {e.employment_type || "Not provided"}
                </p>
                <p>
                  <strong>Employment status:</strong>{" "}
                  {e.employment_status || "Not provided"}
                </p>
                <p>
                  <strong>Base salary:</strong>{" "}
                  {e.base_salary == null
                    ? "Not provided"
                    : `KSh ${Number(e.base_salary).toLocaleString()}`}
                </p>
              </>
            )}
          </div>
        )}
      </>
    );
  }

  if (page === "Departments") {
    const filteredDepartments = departments.filter((d) =>
      `${d.department_name} ${d.description || ""} ${d.department_head || ""}`
        .toLowerCase()
        .includes(search.toLowerCase()),
    );

    return (
      <>
        <div className="section-toolbar">
          <div>
            <h2>Department management</h2>
            <p>
              Manage hospital departments, descriptions and department heads.
            </p>
          </div>
          <button
            className="btn btn-primary"
            onClick={() => {
              setEditingDepartment(null);
              setDepartmentForm({
                department_name: "",
                description: "",
                head_employee_id: "",
              });
              loadEmployeeOptions();
              setShowDepartmentForm(true);
            }}
          >
            <Plus size={16} /> Add department
          </button>
        </div>

        {showDepartmentForm && (
          <div className="table-card" style={{ padding: 20, marginBottom: 20 }}>
            <h3>
              {editingDepartment
                ? `Editing: ${editingDepartment.department_name}`
                : "New department"}
            </h3>

            <form onSubmit={saveDepartment}>
              <div className="form-grid">
                <label>
                  Department name *
                  <input
                    required
                    value={departmentForm.department_name}
                    onChange={(e) =>
                      setDepartmentForm({
                        ...departmentForm,
                        department_name: e.target.value,
                      })
                    }
                    placeholder="e.g. Human Resources"
                  />
                </label>

                <label>
                  Department head
                  <select
                    value={departmentForm.head_employee_id}
                    onChange={(e) =>
                      setDepartmentForm({
                        ...departmentForm,
                        head_employee_id: e.target.value,
                      })
                    }
                  >
                    <option value="">No department head assigned</option>
                    {employeeOptions.supervisors.map((employee) => (
                      <option key={employee.id} value={employee.id}>
                        {employee.first_name} {employee.last_name} (
                        {employee.employee_number})
                      </option>
                    ))}
                  </select>
                </label>

                <label style={{ gridColumn: "1 / -1" }}>
                  Description
                  <textarea
                    value={departmentForm.description}
                    onChange={(e) =>
                      setDepartmentForm({
                        ...departmentForm,
                        description: e.target.value,
                      })
                    }
                    placeholder="Describe the department's responsibilities..."
                    rows={3}
                  />
                </label>
              </div>

              <div style={{ display: "flex", gap: 10, marginTop: 18 }}>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={departmentSaving}
                >
                  {departmentSaving
                    ? "Saving..."
                    : editingDepartment
                      ? "Update department"
                      : "Create department"}
                </button>

                <button
                  type="button"
                  className="btn btn-light"
                  onClick={() => {
                    setShowDepartmentForm(false);
                    setEditingDepartment(null);
                  }}
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        )}

        <div className="table-card">
          <div className="table-top">
            <strong>
              All departments{" "}
              <span className="count-pill">{departments.length}</span>
            </strong>

            <button
              className="btn btn-light btn-sm"
              onClick={loadDepartments}
              disabled={departmentsLoading}
            >
              <Filter size={15} /> Refresh
            </button>
          </div>

          {departmentsLoading ? (
            <p className="empty-state">Loading departments...</p>
          ) : departmentsError ? (
            <p className="empty-state">{departmentsError}</p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>DEPARTMENT</th>
                    <th>DEPARTMENT HEAD</th>
                    <th>POSITIONS</th>
                    <th>DESCRIPTION</th>
                    <th>ACTIONS</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredDepartments.length === 0 ? (
                    <tr>
                      <td colSpan="5">
                        {departments.length === 0
                          ? "No departments found."
                          : "No departments match your search."}
                      </td>
                    </tr>
                  ) : (
                    filteredDepartments.map((d) => (
                      <tr key={d.id}>
                        <td>
                          <strong>{d.department_name}</strong>
                        </td>
                        <td>{d.department_head || "Not assigned"}</td>
                        <td>{d.position_count ?? 0}</td>
                        <td>{d.description || "—"}</td>
                        <td>
                          <div style={{ display: "flex", gap: 6 }}>
                            <button
                              type="button"
                              className="btn btn-light btn-sm"
                              onClick={() => {
                                alert("Department Edit button clicked");

                                setEditingDepartment(d);
                                setDepartmentForm({
                                  department_name: d.department_name || "",
                                  description: d.description || "",
                                  head_employee_id: d.head_employee_id || "",
                                });
                                setShowDepartmentForm(true);
                              }}
                            >
                              Edit
                            </button>

                            <button
                              className="btn btn-light btn-sm"
                              onClick={() => deleteDepartment(d.id)}
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </>
    );
  }

  if (page === "Positions") {
    const filteredPositions = positions.filter((p) =>
      `${p.position_title} ${p.department_name || ""} ${p.description || ""}`
        .toLowerCase()
        .includes(search.toLowerCase()),
    );

    return (
      <>
        <div className="section-toolbar">
          <div>
            <h2>Position management</h2>
            <p>Manage job titles and their assigned departments.</p>
          </div>

          <button
            className="btn btn-primary"
            onClick={() => {
              setEditingPosition(null);
              setPositionForm({
                department_id: "",
                position_title: "",
                description: "",
              });
              loadDepartments();
              setShowPositionForm(true);
            }}
          >
            <Plus size={16} /> Add position
          </button>
        </div>

        {showPositionForm && (
          <div className="table-card" style={{ padding: 20, marginBottom: 20 }}>
            <h3>{editingPosition ? "Edit position" : "New position"}</h3>

            <form onSubmit={savePosition}>
              <div className="form-grid">
                <label>
                  Department *
                  <select
                    required
                    value={positionForm.department_id}
                    onChange={(e) =>
                      setPositionForm({
                        ...positionForm,
                        department_id: e.target.value,
                      })
                    }
                  >
                    <option value="">Select department</option>
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.department_name}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  Position title *
                  <input
                    required
                    value={positionForm.position_title}
                    onChange={(e) =>
                      setPositionForm({
                        ...positionForm,
                        position_title: e.target.value,
                      })
                    }
                    placeholder="e.g. HR Manager"
                  />
                </label>

                <label style={{ gridColumn: "1 / -1" }}>
                  Description
                  <textarea
                    value={positionForm.description}
                    onChange={(e) =>
                      setPositionForm({
                        ...positionForm,
                        description: e.target.value,
                      })
                    }
                    placeholder="Describe the responsibilities of this position..."
                    rows={3}
                  />
                </label>
              </div>

              <div style={{ display: "flex", gap: 10, marginTop: 18 }}>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={positionSaving}
                >
                  {positionSaving
                    ? "Saving..."
                    : editingPosition
                      ? "Update position"
                      : "Create position"}
                </button>

                <button
                  type="button"
                  className="btn btn-light"
                  onClick={() => {
                    setShowPositionForm(false);
                    setEditingPosition(null);
                  }}
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        )}

        <div className="table-card">
          <div className="table-top">
            <strong>
              All positions{" "}
              <span className="count-pill">{positions.length}</span>
            </strong>

            <button
              className="btn btn-light btn-sm"
              onClick={loadPositions}
              disabled={positionsLoading}
            >
              <Filter size={15} /> Refresh
            </button>
          </div>

          {positionsLoading ? (
            <p className="empty-state">Loading positions...</p>
          ) : positionsError ? (
            <p className="empty-state">{positionsError}</p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>POSITION TITLE</th>
                    <th>DEPARTMENT</th>
                    <th>EMPLOYEES</th>
                    <th>DESCRIPTION</th>
                    <th>ACTIONS</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredPositions.length === 0 ? (
                    <tr>
                      <td colSpan="5">
                        {positions.length === 0
                          ? "No positions found."
                          : "No positions match your search."}
                      </td>
                    </tr>
                  ) : (
                    filteredPositions.map((p) => (
                      <tr key={p.id}>
                        <td>
                          <strong>{p.position_title}</strong>
                        </td>
                        <td>{p.department_name}</td>
                        <td>{p.employee_count ?? 0}</td>
                        <td>{p.description || "—"}</td>
                        <td>
                          <div style={{ display: "flex", gap: 6 }}>
                            <button
                              className="btn btn-light btn-sm"
                              onClick={() => {
                                setEditingPosition(p);
                                setPositionForm({
                                  department_id: p.department_id,
                                  position_title: p.position_title || "",
                                  description: p.description || "",
                                });
                                loadDepartments();
                                setShowPositionForm(true);
                              }}
                            >
                              Edit
                            </button>

                            <button
                              className="btn btn-light btn-sm"
                              onClick={() => deletePosition(p.id)}
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </>
    );
  }

  if (page === "Employees") {
    const filtered = employees.filter((e) =>
      `${e.first_name} ${e.last_name} ${e.employee_number} ${e.position_title || ""} ${e.department_name || ""}`
        .toLowerCase()
        .includes(search.toLowerCase()),
    );

    return (
      <>
        <div className="section-toolbar">
          <div>
            <h2>Employee directory</h2>
            <p>Manage hospital staff profiles and employment details.</p>
          </div>
          <button
            className="btn btn-primary"
            onClick={() => {
              setCreatedEmployee(null);
              setNewEmployeeDepartmentId("");
              loadEmployeeOptions();
              setShowEmployeeForm(true);
            }}
          >
            <UserPlus size={16} /> Add employee
          </button>
        </div>

        {createdEmployee && (
          <div className="table-card" style={{ padding: 20, marginBottom: 20 }}>
            <h3>Employee created successfully</h3>
            <p>The employee profile and login account have been created.</p>

            {createdEmployee.activation?.development_link ? (
              <>
                <p>
                  <strong>Development activation link:</strong>
                </p>
                <a
                  href={createdEmployee.activation.development_link}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Open employee activation page
                </a>
              </>
            ) : (
              <p>
                No development activation link is available in this environment.
              </p>
            )}

            <button
              className="btn btn-light"
              style={{ marginTop: 16 }}
              onClick={() => setCreatedEmployee(null)}
            >
              Dismiss
            </button>
          </div>
        )}

        <div className="table-card">
          <div className="table-top">
            <strong>
              All employees{" "}
              <span className="count-pill">{employees.length}</span>
            </strong>
            <button
              className="btn btn-light btn-sm"
              onClick={() => loadEmployees()}
              disabled={employeesLoading}
            >
              <Filter size={15} /> Refresh
            </button>
          </div>

          {employeesLoading ? (
            <p className="empty-state">Loading employees...</p>
          ) : employeesError ? (
            <p className="empty-state">{employeesError}</p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>EMPLOYEE</th>
                    <th>POSITION</th>
                    <th>DEPARTMENT</th>
                    <th>STATUS</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.length === 0 ? (
                    <tr>
                      <td colSpan="5">
                        {employees.length === 0
                          ? "No employees found."
                          : "No employees match your search."}
                      </td>
                    </tr>
                  ) : (
                    filtered.map((e) => {
                      const name = `${e.first_name} ${e.last_name}`;
                      const initials =
                        `${e.first_name?.[0] || ""}${e.last_name?.[0] || ""}`.toUpperCase();

                      return (
                        <tr key={e.id}>
                          <td>
                            <div className="person-cell">
                              <div className="avatar">{initials}</div>
                              <button
                                className="btn btn-light btn-sm"
                                onClick={() => openEmployeeProfile(e.id)}
                              >
                                {name}
                              </button>
                            </div>
                          </td>
                          <td>{e.position_title || "Not assigned"}</td>
                          <td>{e.department_name || "Not assigned"}</td>
                          <td>
                            <Status value={e.employment_status || "UNKNOWN"} />
                          </td>
                          <td>
                            <button
                              className="icon-btn"
                              onClick={() => openEmployeeProfile(e.id)}
                              title="View employee profile"
                            >
                              <MoreHorizontal size={18} />
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </>
    );
  }

  if (page === "Attendance")
    return (
      <>
        {adminAttendanceLoading && !adminAttendanceData ? (
          <Panel title="Loading attendance">
            <p className="muted">Retrieving hospital attendance records...</p>
          </Panel>
        ) : adminAttendanceError && !adminAttendanceData ? (
          <Panel title="Unable to load attendance">
            <div className="notice">{adminAttendanceError}</div>
            <button
              className="btn btn-primary"
              onClick={loadAdminAttendanceData}
            >
              Try again
            </button>
          </Panel>
        ) : (
          <>
            {(() => {
              const statistics = adminAttendanceData?.statistics || {};
              const records = adminAttendanceData?.attendance || [];
              const departments = adminAttendanceData?.departments || [];

              return (
                <>
                  <Stats
                    items={[
                      [
                        "Present",
                        String(statistics.days_present ?? 0),
                        "Selected date",
                        Users,
                      ],
                      [
                        "Absent",
                        String(statistics.days_absent ?? 0),
                        "Selected date",
                        Clock3,
                      ],
                      [
                        "Late arrivals",
                        String(statistics.days_late ?? 0),
                        "Selected date",
                        Activity,
                      ],
                      [
                        "On approved leave",
                        String(statistics.on_leave ?? 0),
                        "Selected date",
                        CalendarCheck,
                      ],
                      [
                        "Awaiting attendance",
                        String(statistics.awaiting ?? 0),
                        "Within shift schedule",
                        Clock3,
                      ],
                      [
                        "Not scheduled",
                        String(statistics.not_scheduled ?? 0),
                        "No shift assigned",
                        CalendarDays,
                      ],
                    ]}
                  />

                  <Panel
                    title="Attendance Overview"
                    subtitle={`Active employees: ${statistics.total_employees ?? 0} | Recorded attendance: ${statistics.total_records ?? 0} | Scheduled: ${statistics.total_scheduled ?? 0} | Hours worked: ${Number(statistics.total_hours ?? 0).toFixed(2)}`}
                  >
                    <div className="form-grid">
                      <Field label="Attendance date">
                        <input
                          type="date"
                          value={adminAttendanceDate}
                          onChange={(e) =>
                            setAdminAttendanceDate(e.target.value)
                          }
                        />
                      </Field>

                      <Field label="Search employee">
                        <input
                          type="text"
                          placeholder="Name, employee number or email"
                          value={adminAttendanceSearch}
                          onChange={(e) =>
                            setAdminAttendanceSearch(e.target.value)
                          }
                        />
                      </Field>

                      <Field label="Department">
                        <select
                          value={adminAttendanceDepartment}
                          onChange={(e) =>
                            setAdminAttendanceDepartment(e.target.value)
                          }
                        >
                          <option value="">All departments</option>
                          {departments.map((department) => (
                            <option
                              key={department.id}
                              value={department.department_name}
                            >
                              {department.department_name}
                            </option>
                          ))}
                        </select>
                      </Field>
                    </div>

                    <div className="form-actions">
                      <button
                        className="btn btn-primary"
                        onClick={loadAdminAttendanceData}
                        disabled={adminAttendanceLoading}
                      >
                        {adminAttendanceLoading
                          ? "Refreshing..."
                          : "Refresh attendance"}
                      </button>

                      <button
                        className="btn btn-secondary"
                        onClick={() => {
                          setAdminAttendanceDate("");
                          setAdminAttendanceSearch("");
                          setAdminAttendanceDepartment("");
                        }}
                      >
                        Clear filters
                      </button>
                    </div>
                  </Panel>

                  {adminAttendanceError && (
                    <div className="notice">{adminAttendanceError}</div>
                  )}

                  {editingAttendance && (
                    <Panel title="Correct Attendance Record">
                      <div className="form-grid">
                        <Field label="Employee">
                          <input
                            type="text"
                            value={`${editingAttendance.first_name} ${editingAttendance.last_name}`}
                            disabled
                          />
                        </Field>

                        <Field label="Attendance Date">
                          <input
                            type="text"
                            value={editingAttendance.attendance_date || ""}
                            disabled
                          />
                        </Field>

                        <Field label="Clock In">
                          <input
                            type="datetime-local"
                            value={correctionForm.clock_in}
                            onChange={(e) =>
                              setCorrectionForm((prev) => ({
                                ...prev,
                                clock_in: e.target.value,
                              }))
                            }
                          />
                        </Field>

                        <Field label="Clock Out">
                          <input
                            type="datetime-local"
                            value={correctionForm.clock_out}
                            onChange={(e) =>
                              setCorrectionForm((prev) => ({
                                ...prev,
                                clock_out: e.target.value,
                              }))
                            }
                          />
                        </Field>

                        <Field label="Attendance Status">
                          <select
                            value={correctionForm.attendance_status}
                            onChange={(e) =>
                              setCorrectionForm((prev) => ({
                                ...prev,
                                attendance_status: e.target.value,
                              }))
                            }
                          >
                            <option value="PRESENT">Present</option>
                            <option value="ABSENT">Absent</option>
                            <option value="LATE">Late</option>
                            <option value="HALF_DAY">Half Day</option>
                            <option value="ON_LEAVE">On Leave</option>
                          </select>
                        </Field>

                        <Field label="Correction Reason">
                          <textarea
                            value={correctionForm.reason}
                            onChange={(e) =>
                              setCorrectionForm((prev) => ({
                                ...prev,
                                reason: e.target.value,
                              }))
                            }
                            placeholder="Explain why this attendance record is being corrected..."
                            required
                          />
                        </Field>
                      </div>

                      {correctionError && (
                        <p className="error-message">{correctionError}</p>
                      )}

                      <div className="form-actions">
                        <button
                          type="button"
                          className="btn btn-primary"
                          onClick={saveAttendanceCorrection}
                          disabled={correctionSaving}
                        >
                          {correctionSaving ? "Saving..." : "Save Correction"}
                        </button>

                        <button
                          type="button"
                          className="btn btn-secondary"
                          onClick={() => {
                            setEditingAttendance(null);
                            setCorrectionError("");
                          }}
                          disabled={correctionSaving}
                        >
                          Cancel
                        </button>
                      </div>
                    </Panel>
                  )}

                  <Panel
                    title="Employee Attendance Register"
                    subtitle={`${records.length} employees shown`}
                  >
                    {records.length === 0 ? (
                      <div className="empty-state">
                        <h3>No employees found</h3>
                        <p className="muted">
                          No employees match your selected filters.
                        </p>
                      </div>
                    ) : (
                      <SimpleTable
                        headers={[
                          "ACTIONS",
                          "EMPLOYEE",
                          "EMPLOYEE NUMBER",
                          "DEPARTMENT",
                          "POSITION",
                          "SHIFT",
                          "CLOCK IN",
                          "CLOCK OUT",
                          "HOURS",
                          "STATUS",
                        ]}
                        rows={records.map((record) => {
                          const status =
                            record.calculated_status ||
                            record.attendance_status ||
                            "Pending";

                          return [
                            <button
                              key={record.attendance_id || record.employee_id}
                              type="button"
                              className="btn btn-secondary"
                              onClick={() => openAttendanceCorrection(record)}
                              disabled={!record.attendance_id}
                            >
                              Edit
                            </button>,

                            `${record.first_name} ${record.last_name}`,
                            record.employee_number,
                            record.department_name || "Unassigned",
                            record.position_title || "Unassigned",

                            record.shift_name
                              ? `${record.shift_name} (${record.start_time?.slice(0, 5) || ""} - ${record.end_time?.slice(0, 5) || ""})`
                              : "Not assigned",

                            record.clock_in
                              ? new Date(record.clock_in).toLocaleTimeString(
                                  "en-KE",
                                  {
                                    timeZone: "Africa/Nairobi",
                                    hour: "2-digit",
                                    minute: "2-digit",
                                  },
                                )
                              : "—",

                            record.clock_out
                              ? new Date(record.clock_out).toLocaleTimeString(
                                  "en-KE",
                                  {
                                    timeZone: "Africa/Nairobi",
                                    hour: "2-digit",
                                    minute: "2-digit",
                                  },
                                )
                              : "—",

                            record.hours_worked == null
                              ? "—"
                              : `${record.hours_worked} hrs`,

                            status,
                          ];
                        })}
                      />
                    )}
                  </Panel>
                </>
              );
            })()}
          </>
        )}
      </>
    );

  if (page === "Shift Management") {
    const shifts = adminShiftData?.shifts || [];
    const employees = adminShiftData?.employees || [];
    const assignments = adminShiftData?.assignments || [];

    return (
      <>
        {adminShiftLoading && !adminShiftData ? (
          <Panel title="Loading shift management">
            <p className="muted">
              Retrieving shifts and employee assignments...
            </p>
          </Panel>
        ) : adminShiftError && !adminShiftData ? (
          <Panel title="Unable to load shift management">
            <div className="notice">{adminShiftError}</div>
            <button className="btn btn-primary" onClick={loadAdminShiftData}>
              Try again
            </button>
          </Panel>
        ) : (
          <>
            <Stats
              items={[
                [
                  "Available shifts",
                  String(shifts.length),
                  "Active shift schedules",
                  Clock3,
                ],
                [
                  "Active employees",
                  String(employees.length),
                  "Eligible employees",
                  Users,
                ],
                [
                  "Assigned employees",
                  String(assignments.length),
                  "Selected date",
                  CalendarCheck,
                ],
              ]}
            />

            <Panel
              title="Assign Employee to Shift"
              subtitle="Schedule an active employee for a selected working date."
            >
              <div className="form-grid">
                <Field label="Shift date">
                  <input
                    type="date"
                    value={adminShiftDate}
                    onChange={(e) => setAdminShiftDate(e.target.value)}
                  />
                </Field>

                <Field label="Select employee">
                  <select
                    value={shiftEmployeeId}
                    onChange={(e) => setShiftEmployeeId(e.target.value)}
                  >
                    <option value="">Choose employee</option>
                    {employees.map((employee) => (
                      <option key={employee.id} value={employee.id}>
                        {employee.first_name} {employee.last_name} (
                        {employee.employee_number})
                      </option>
                    ))}
                  </select>
                </Field>

                <Field label="Select shift">
                  <select
                    value={shiftId}
                    onChange={(e) => setShiftId(e.target.value)}
                  >
                    <option value="">Choose shift</option>
                    {shifts.map((shift) => (
                      <option key={shift.id} value={shift.id}>
                        {shift.shift_name} (
                        {String(shift.start_time).slice(0, 5)}
                        {" - "}
                        {String(shift.end_time).slice(0, 5)})
                      </option>
                    ))}
                  </select>
                </Field>
              </div>

              {shiftMessage && <div className="notice">{shiftMessage}</div>}

              <div className="form-actions">
                <button
                  className="btn btn-primary"
                  onClick={assignEmployeeShift}
                  disabled={shiftSubmitting}
                >
                  {shiftSubmitting ? "Assigning..." : "Assign Shift"}
                </button>

                <button
                  className="btn btn-secondary"
                  onClick={loadAdminShiftData}
                  disabled={adminShiftLoading}
                >
                  Refresh assignments
                </button>
              </div>
            </Panel>

            <Panel
              title="Employee Shift Assignments"
              subtitle={`${assignments.length} assignments for ${adminShiftDate}`}
            >
              {assignments.length === 0 ? (
                <div className="empty-state">
                  <h3>No shift assignments found</h3>
                  <p className="muted">
                    No employees have been assigned shifts for this date.
                  </p>
                </div>
              ) : (
                <SimpleTable
                  headers={[
                    "EMPLOYEE",
                    "EMPLOYEE NUMBER",
                    "DEPARTMENT",
                    "SHIFT",
                    "START TIME",
                    "END TIME",
                  ]}
                  rows={assignments.map((assignment) => [
                    `${assignment.first_name} ${assignment.last_name}`,
                    assignment.employee_number,
                    assignment.department_name || "Unassigned",
                    assignment.shift_name,
                    String(assignment.start_time).slice(0, 5),
                    String(assignment.end_time).slice(0, 5),
                  ])}
                />
              )}
            </Panel>
          </>
        )}
      </>
    );
  }

  if (page === "Leave Management") {
    const statistics = adminLeaveData?.statistics || {};
    const requests = adminLeaveData?.requests || [];

    return (
      <>
        <Stats
          items={[
            [
              "Pending requests",
              statistics.pending_requests || "0",
              "Awaiting review",
              CalendarCheck,
            ],
            [
              "Approved this month",
              statistics.approved_this_month || "0",
              "November 2026",
              Check,
            ],
            [
              "On leave today",
              statistics.employees_on_leave_today || "0",
              "Across departments",
              Users,
            ],
            [
              "Rejected",
              statistics.rejected_this_month || "0",
              "This month",
              X,
            ],
          ]}
        />

        <Panel
          title="Employee leave requests"
          action="Refresh"
          onAction={loadAdminLeaveData}
        >
          {adminLeaveError && (
            <div className="alert alert-error">{adminLeaveError}</div>
          )}

          {adminLeaveLoading ? (
            <p>Loading employee leave requests...</p>
          ) : requests.length === 0 ? (
            <p>No leave requests found.</p>
          ) : (
            <div style={{ overflowX: "auto" }}>
              <table>
                <thead>
                  <tr>
                    <th>EMPLOYEE</th>
                    <th>DEPARTMENT</th>
                    <th>LEAVE TYPE</th>
                    <th>DATES</th>
                    <th>DAYS</th>
                    <th>REASON</th>
                    <th>STATUS</th>
                    <th>DECISION</th>
                  </tr>
                </thead>

                <tbody>
                  {requests.map((request) => (
                    <tr key={request.id}>
                      <td>
                        <strong>
                          {request.first_name} {request.last_name}
                        </strong>
                        <br />
                        <small>{request.employee_number}</small>
                      </td>

                      <td>{request.department_name}</td>

                      <td>{request.leave_name}</td>

                      <td>
                        {String(request.start_date).slice(0, 10)}
                        <br />
                        to
                        <br />
                        {String(request.end_date).slice(0, 10)}
                      </td>

                      <td>{request.total_days}</td>

                      <td>{request.reason || "Not provided"}</td>

                      <td>
                        <strong>{request.request_status}</strong>
                      </td>

                      <td>
                        {request.request_status === "PENDING" ? (
                          <div
                            style={{
                              minWidth: "190px",
                              display: "grid",
                              gap: "8px",
                            }}
                          >
                            <textarea
                              placeholder="Decision remarks..."
                              value={leaveDecisionRemarks[request.id] || ""}
                              onChange={(e) =>
                                setLeaveDecisionRemarks((previous) => ({
                                  ...previous,
                                  [request.id]: e.target.value,
                                }))
                              }
                            />

                            <button
                              className="btn btn-primary"
                              disabled={processingLeaveId === request.id}
                              onClick={() =>
                                processLeaveRequest(request.id, "APPROVED")
                              }
                            >
                              Approve
                            </button>

                            <button
                              className="btn btn-danger"
                              disabled={processingLeaveId === request.id}
                              onClick={() =>
                                processLeaveRequest(request.id, "REJECTED")
                              }
                            >
                              Reject
                            </button>

                            {processingLeaveId === request.id && (
                              <small>Processing decision...</small>
                            )}
                          </div>
                        ) : (
                          <div>
                            <strong>{request.reviewer_name || "HR"}</strong>
                            <br />
                            <small>
                              {request.decision_remarks || "No remarks"}
                            </small>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      </>
    );
  }

  if (page === "Payroll") {
    const summary = adminPayrollSummary || {};

    const selectedPeriod = adminPayrollPeriods.find(
      (period) => period.id === selectedPayrollPeriod,
    );

    const existingPayrollEmployeeIds = new Set(
      adminPayrollRecords.map((record) => record.employee_id),
    );

    const availablePayrollEmployees = adminPayrollEmployees.filter(
      (employee) => !existingPayrollEmployeeIds.has(employee.id),
    );

    const formatPayrollMoney = (amount) =>
      `KSh ${Number(amount || 0).toLocaleString("en-KE", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`;

    return (
      <>
        <section className="payroll-page-intro">
          <div>
            <span className="payroll-eyebrow">FINANCE &amp; HUMAN RESOURCES</span>
            <h2>Payroll overview</h2>
            <p>Manage salary processing, deductions, approvals and employee payments in one place.</p>
          </div>
          <div className="payroll-intro-status">
            <span className="payroll-status-dot" />
            <span>{selectedPeriod ? selectedPeriod.period_status.replaceAll("_", " ") : "No period selected"}</span>
          </div>
        </section>

        <Panel
          className="payroll-period-panel"
          title="Payroll Management"
          subtitle="Set up a pay period, review payroll totals and manage processing steps."
          action="Refresh"
          onAction={loadAdminPayrollPeriods}
          actionDisabled={adminPayrollLoading}
        >
          {adminPayrollError && (
            <div className="alert alert-error">{adminPayrollError}</div>
          )}

          <form
            onSubmit={(event) => {
              event.preventDefault();
              createAdminPayrollPeriod();
            }}
            className="payroll-period-form"
          >
            <div className="form-group">
              <label>Payroll Period Name</label>
              <input
                type="text"
                value={payrollPeriodName}
                onChange={(event) => setPayrollPeriodName(event.target.value)}
                maxLength={100}
                placeholder="e.g. November 2026"
                required
              />
            </div>

            <div className="form-group">
              <label>Start Date</label>
              <input
                type="date"
                value={payrollPeriodStartDate}
                onChange={(event) =>
                  setPayrollPeriodStartDate(event.target.value)
                }
                required
              />
            </div>

            <div className="form-group">
              <label>End Date</label>
              <input
                type="date"
                value={payrollPeriodEndDate}
                min={payrollPeriodStartDate || undefined}
                onChange={(event) =>
                  setPayrollPeriodEndDate(event.target.value)
                }
                required
              />
            </div>

            <div className="form-group">
              <label>Payment Date (Optional)</label>
              <input
                type="date"
                value={payrollPeriodPaymentDate}
                min={payrollPeriodEndDate || undefined}
                onChange={(event) =>
                  setPayrollPeriodPaymentDate(event.target.value)
                }
              />
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              disabled={
                payrollPeriodCreating ||
                adminPayrollLoading ||
                !payrollPeriodName.trim() ||
                !payrollPeriodStartDate ||
                !payrollPeriodEndDate
              }
            >
              {payrollPeriodCreating
                ? "Creating Period..."
                : "Create Payroll Period"}
            </button>
          </form>

          {adminPayrollLoading ? (
            <p>Loading payroll periods...</p>
          ) : adminPayrollPeriods.length === 0 ? (
            <p>
              No payroll periods found. Create a payroll period to get started.
            </p>
          ) : (
            <div className="payroll-period-select">
              <label>Select payroll period</label>
              <select
                value={selectedPayrollPeriod}
                disabled={adminPayrollRecordsLoading}
                onChange={(e) => setSelectedPayrollPeriod(e.target.value)}
                className="payroll-select"
              >
                <option value="">Choose a payroll period</option>
                {adminPayrollPeriods.map((period) => (
                  <option key={period.id} value={period.id}>
                    {period.period_name} — {period.period_status}
                  </option>
                ))}
              </select>
            </div>
          )}
        </Panel>

        {selectedPayrollPeriod && (
          <>
            {selectedPeriod?.period_status === "OPEN" && (
              <Panel
                className="payroll-action-panel"
                title="Generate Employee Payroll"
                subtitle="Add eligible employees to the selected open payroll period."
              >
                {adminPayrollEmployeesError && (
                  <div className="alert alert-error">
                    {adminPayrollEmployeesError}
                  </div>
                )}

                {adminPayrollEmployeesLoading ? (
                  <p>Loading active employees...</p>
                ) : adminPayrollEmployees.length === 0 ? (
                  <p>No active employees available for payroll.</p>
                ) : availablePayrollEmployees.length === 0 ? (
                  <p>
                    All active employees already have payroll records for this
                    period.
                  </p>
                ) : (
                  <div className="payroll-generate-form">
                    <label>Select employee</label>

                    <select
                      value={selectedPayrollEmployee}
                      disabled={payrollGenerating || adminPayrollRecordsLoading}
                      onChange={(e) =>
                        setSelectedPayrollEmployee(e.target.value)
                      }
                      className="payroll-select"
                    >
                      <option value="">Choose an employee</option>

                      {availablePayrollEmployees.map((employee) => (
                        <option key={employee.id} value={employee.id}>
                          {employee.first_name} {employee.last_name} —{" "}
                          {employee.employee_number}
                        </option>
                      ))}
                    </select>

                    <button
                      className="btn btn-primary"
                      onClick={generatePayrollRecord}
                      disabled={
                        !selectedPayrollEmployee ||
                        payrollGenerating ||
                        adminPayrollRecordsLoading
                      }
                    >
                      {payrollGenerating ? "Generating..." : "Generate Payroll"}
                    </button>
                  </div>
                )}
              </Panel>
            )}

            {adminPayrollPeriodDetails?.period_status === "APPROVED" &&
              adminPayrollRecords.some(
                (record) => record.payment_status === "APPROVED",
              ) && (
                <Panel
                  className="payroll-action-panel"
                  title="Process Payroll Payments"
                  subtitle="Record the batch payment reference and payment date."
                >
                  <form
                    onSubmit={(event) => {
                      event.preventDefault();
                      payPayrollPeriod(selectedPayrollPeriod);
                    }}
                  >
                    <div className="form-group">
                      <label>Batch Payment Reference</label>
                      <input
                        type="text"
                        value={payrollPaymentReference}
                        onChange={(event) =>
                          setPayrollPaymentReference(event.target.value)
                        }
                        maxLength={100}
                        placeholder="Enter bank or transaction reference"
                        required
                      />
                    </div>

                    <div className="form-group">
                      <label>Payment Date</label>
                      <input
                        type="date"
                        value={payrollPaymentDate}
                        onChange={(event) =>
                          setPayrollPaymentDate(event.target.value)
                        }
                        min={adminPayrollPeriodDetails.end_date?.slice(0, 10)}
                        required
                      />
                    </div>

                    <button
                      type="submit"
                      className="btn btn-primary"
                      disabled={
                        payrollPaymentSubmitting ||
                        adminPayrollRecordsLoading ||
                        !payrollPaymentReference.trim() ||
                        !payrollPaymentDate ||
                        !adminPayrollRecords.some(
                          (record) => record.payment_status === "APPROVED",
                        )
                      }
                    >
                      {payrollPaymentSubmitting
                        ? "Processing Payments..."
                        : "Pay All Outstanding Records"}
                    </button>
                  </form>
                </Panel>
              )}

            <div className="payroll-stats">
            <Stats
              items={[
                [
                  "Employees",
                  summary.total_employees || 0,
                  "In selected period",
                  Users,
                ],
                [
                  "Gross salary",
                  formatPayrollMoney(summary.total_gross_salary),
                  "Total gross earnings",
                  Wallet,
                ],
                [
                  "Total deductions",
                  formatPayrollMoney(summary.total_deductions),
                  "Employee deductions",
                  TrendingDown,
                ],
                [
                  "Net payroll",
                  formatPayrollMoney(summary.total_net_salary),
                  "Take-home pay",
                  Banknote,
                ],
              ]}
            />
            </div>

            <Panel className="payroll-detail-panel" title="Selected payroll period" subtitle="Review the period dates and current processing status.">
              {adminPayrollPeriodDetails ? (
                <div className="payroll-period-overview">
                  <p>
                    <strong>Period:</strong>{" "}
                    {adminPayrollPeriodDetails.period_name}
                  </p>
                  <p>
                    <strong>Start date:</strong>{" "}
                    {String(adminPayrollPeriodDetails.start_date).slice(0, 10)}
                  </p>
                  <p>
                    <strong>End date:</strong>{" "}
                    {String(adminPayrollPeriodDetails.end_date).slice(0, 10)}
                  </p>
                  <p>
                    <strong>Payment date:</strong>{" "}
                    {adminPayrollPeriodDetails.payment_date
                      ? String(adminPayrollPeriodDetails.payment_date).slice(
                          0,
                          10,
                        )
                      : "Not scheduled"}
                  </p>
                  <p>
                    <strong>Status:</strong>{" "}
                    {adminPayrollPeriodDetails.period_status}
                  </p>
                  {adminPayrollPeriodDetails.period_status === "OPEN" &&
                    adminPayrollRecords.length > 0 && (
                      <button
                        type="button"
                        className="btn btn-primary"
                        style={{ marginTop: "15px" }}
                        disabled={
                          payrollPeriodApproving ||
                          adminPayrollRecordsLoading ||
                          adminPayrollRecords.length === 0
                        }
                        onClick={() =>
                          approvePayrollPeriod(selectedPayrollPeriod)
                        }
                      >
                        {payrollPeriodApproving
                          ? "Approving Period..."
                          : "Approve Entire Payroll Period"}
                      </button>
                    )}

                  {adminPayrollPeriodDetails.period_status === "PAID" && (
                    <button
                      type="button"
                      className="btn btn-primary"
                      style={{ marginTop: "15px", marginLeft: "8px" }}
                      disabled={
                        payrollPeriodClosing || adminPayrollRecordsLoading
                      }
                      onClick={() => closePayrollPeriod(selectedPayrollPeriod)}
                    >
                      {payrollPeriodClosing
                        ? "Closing Period..."
                        : "Close Payroll Period"}
                    </button>
                  )}
                </div>
              ) : (
                <p>Select a payroll period to view its details.</p>
              )}
            </Panel>

            {adminPayrollPeriodDetails?.period_status === "OPEN" && (
              <Panel
                className="payroll-adjustment-panel"
                title="Add Manual Payroll Adjustment"
                subtitle="Add an earning or deduction to an employee record before approval."
              >
                <form className="payroll-adjustment-form" onSubmit={handleAddPayrollItem}>
                  <div className="form-group">
                    <label>Select pending employee record</label>
                    <select
                      value={payrollItemRecordId}
                      onChange={(e) => setPayrollItemRecordId(e.target.value)}
                      required
                    >
                      <option value="">Choose employee</option>

                      {adminPayrollRecords
                        .filter((record) => record.payment_status === "PENDING")
                        .map((record) => (
                          <option key={record.id} value={record.id}>
                            {record.first_name} {record.last_name} —{" "}
                            {record.employee_number}
                          </option>
                        ))}
                    </select>
                  </div>

                  <div className="form-group">
                    <label>Adjustment type</label>
                    <select
                      value={payrollItemType}
                      onChange={(e) => setPayrollItemType(e.target.value)}
                    >
                      <option value="EARNING">Earning</option>
                      <option value="DEDUCTION">Deduction</option>
                    </select>
                  </div>

                  <div className="form-group">
                    <label>Item code</label>
                    <input
                      type="text"
                      value={payrollItemCode}
                      onChange={(e) => setPayrollItemCode(e.target.value)}
                      maxLength={50}
                      placeholder="e.g. TRANSPORT_ALLOWANCE"
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label>Description</label>
                    <input
                      type="text"
                      value={payrollItemDescription}
                      onChange={(e) =>
                        setPayrollItemDescription(e.target.value)
                      }
                      maxLength={150}
                      placeholder="Enter adjustment description"
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label>Amount (KSh)</label>
                    <input
                      type="number"
                      value={payrollItemAmount}
                      onChange={(e) => setPayrollItemAmount(e.target.value)}
                      min="0.01"
                      step="0.01"
                      placeholder="0.00"
                      required
                    />
                  </div>

                  {payrollItemType === "EARNING" && (
                    <div style={{ marginBottom: "15px" }}>
                      <strong>Statutory treatment</strong>

                      <label>
                        <input
                          type="checkbox"
                          checked={payrollItemTaxable}
                          onChange={(e) =>
                            setPayrollItemTaxable(e.target.checked)
                          }
                        />
                        PAYE taxable
                      </label>

                      <label>
                        <input
                          type="checkbox"
                          checked={payrollItemPensionable}
                          onChange={(e) =>
                            setPayrollItemPensionable(e.target.checked)
                          }
                        />
                        Pensionable
                      </label>

                      <label>
                        <input
                          type="checkbox"
                          checked={payrollItemShifLiable}
                          onChange={(e) =>
                            setPayrollItemShifLiable(e.target.checked)
                          }
                        />
                        SHIF liable
                      </label>

                      <label>
                        <input
                          type="checkbox"
                          checked={payrollItemHousingLevyLiable}
                          onChange={(e) =>
                            setPayrollItemHousingLevyLiable(e.target.checked)
                          }
                        />
                        Housing levy liable
                      </label>
                    </div>
                  )}

                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={
                      payrollItemSubmitting ||
                      adminPayrollRecordsLoading ||
                      !payrollItemRecordId
                    }
                  >
                    {payrollItemSubmitting ? "Adding..." : "Add Adjustment"}
                  </button>
                </form>
              </Panel>
            )}

            <Panel
              className="payroll-records-panel"
              title="Employee payroll records"
              action="Refresh records"
              onAction={() => loadAdminPayrollRecords(selectedPayrollPeriod)}
              actionDisabled={
                !selectedPayrollPeriod || adminPayrollRecordsLoading
              }
            >
              {adminPayrollRecordsError && (
                <div className="alert alert-error">
                  {adminPayrollRecordsError}
                </div>
              )}

              {adminPayrollRecordsLoading ? (
                <p>Loading employee payroll records...</p>
              ) : adminPayrollRecords.length === 0 ? (
                <p>No employee payroll records found for this period.</p>
              ) : (
                <div className="payroll-table-wrap" style={{ overflowX: "auto" }}>
                  <table>
                    <thead>
                      <tr>
                        <th>EMPLOYEE</th>
                        <th>DEPARTMENT</th>
                        <th>BASIC SALARY</th>
                        <th>GROSS SALARY</th>
                        <th>DEDUCTIONS</th>
                        <th>NET SALARY</th>
                        <th>PAYMENT STATUS</th>
                        <th>ACTIONS</th>
                      </tr>
                    </thead>

                    <tbody>
                      {adminPayrollRecords.map((record) => (
                        <tr key={record.id}>
                          <td>
                            <strong>
                              {record.first_name} {record.last_name}
                            </strong>
                            <br />
                            <small>{record.employee_number}</small>
                          </td>

                          <td>{record.department_name || "Not assigned"}</td>

                          <td>{formatPayrollMoney(record.basic_salary)}</td>

                          <td>{formatPayrollMoney(record.gross_salary)}</td>

                          <td>{formatPayrollMoney(record.total_deductions)}</td>

                          <td>
                            <strong>
                              {formatPayrollMoney(record.net_salary)}
                            </strong>
                          </td>

                          <td>
                            <strong>{record.payment_status}</strong>
                          </td>

                          <td>
                            {record.payment_status === "PENDING" &&
                              selectedPeriod?.period_status === "OPEN" && (
                                <>
                                  <button
                                    type="button"
                                    className="btn btn-primary"
                                    disabled={
                                      payrollCalculating ||
                                      adminPayrollRecordsLoading
                                    }
                                    onClick={() =>
                                      calculatePayrollRecord(record.id)
                                    }
                                  >
                                    {payrollCalculating
                                      ? "Calculating..."
                                      : "Calculate"}
                                  </button>

                                  {record.payment_status === "PENDING" &&
                                    record.statutory_rates_snapshot
                                      ?.calculation_bases && (
                                      <button
                                        type="button"
                                        className="btn btn-primary"
                                        style={{ marginLeft: "8px" }}
                                        disabled={
                                          payrollApproving ||
                                          payrollItemDeleting ||
                                          payrollCalculating ||
                                          adminPayrollRecordsLoading
                                        }
                                        onClick={() =>
                                          approvePayrollRecord(record.id)
                                        }
                                      >
                                        {payrollApproving
                                          ? "Approving..."
                                          : "Approve"}
                                      </button>
                                    )}

                                  <div style={{ marginTop: "10px" }}>
                                    {record.payroll_items
                                      ?.filter(
                                        (item) =>
                                          ["EARNING", "DEDUCTION"].includes(
                                            item.item_type,
                                          ) &&
                                          item.item_code !== "BASIC_SALARY",
                                      )
                                      .map((item) => (
                                        <div
                                          key={item.id}
                                          style={{ marginBottom: "8px" }}
                                        >
                                          <small>
                                            {item.description} —{" "}
                                            {formatPayrollMoney(item.amount)}
                                          </small>

                                          <button
                                            type="button"
                                            className="btn btn-danger"
                                            style={{ marginLeft: "8px" }}
                                            disabled={payrollItemDeleting}
                                            onClick={() =>
                                              deletePayrollItem(
                                                record.id,
                                                item.id,
                                              )
                                            }
                                          >
                                            Remove
                                          </button>
                                        </div>
                                      ))}
                                  </div>
                                </>
                              )}

                            {record.payment_status === "APPROVED" &&
                              adminPayrollPeriodDetails?.period_status ===
                                "APPROVED" && (
                                <button
                                  type="button"
                                  className="btn btn-primary"
                                  disabled={
                                    payrollPaymentSubmitting ||
                                    adminPayrollRecordsLoading
                                  }
                                  onClick={() => payPayrollRecord(record.id)}
                                >
                                  {payrollPaymentSubmitting
                                    ? "Processing..."
                                    : "Mark as Paid"}
                                </button>
                              )}

                            {record.payment_status === "PAID" && (
                              <span>Paid</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Panel>
          </>
        )}
      </>
    );
  }

  if (page === "Departments")
    return (
      <div className="card-grid">
        {[
          ["Outpatient", "42 employees"],
          ["Maternity", "36 employees"],
          ["Laboratory", "18 employees"],
          ["Pharmacy", "14 employees"],
          ["Nursing", "78 employees"],
          ["Human Resources", "8 employees"],
        ].map(([n, c]) => (
          <div className="department-card" key={n}>
            <div className="dept-icon">
              <Building2 size={20} />
            </div>
            <h3>{n}</h3>
            <p>{c}</p>
            <button onClick={() => notify(`${n} department selected`)}>
              View department <ArrowUpRight size={14} />
            </button>
          </div>
        ))}
      </div>
    );

  if (page === "Recruitment") {
    const openVacancies = recruitmentVacancies.filter(
      (item) => item.job_status === "OPEN",
    );

    const totalApplications = recruitmentApplications.length;

    const shortlisted = recruitmentApplications.filter(
      (item) => item.application_status === "SHORTLISTED",
    ).length;

    const interviews = recruitmentApplications.filter(
      (item) => item.application_status === "INTERVIEW",
    ).length;

    const filteredApplications =
      selectedRecruitmentVacancy === "ALL"
        ? recruitmentApplications
        : recruitmentApplications.filter(
            (item) => item.job_opening_id === selectedRecruitmentVacancy,
          );

    return (
      <>
        <Stats
          items={[
            [
              "Open vacancies",
              String(openVacancies.length),
              "Currently accepting applications",
              BriefcaseBusiness,
            ],
            [
              "Applications",
              String(totalApplications),
              "All received applications",
              FileText,
            ],
            [
              "Shortlisted",
              String(shortlisted),
              "Awaiting further action",
              Users,
            ],
            [
              "Interviews",
              String(interviews),
              "Interview-stage applications",
              CalendarDays,
            ],
          ]}
        />

        {recruitmentError && <p className="text-red-600">{recruitmentError}</p>}

        <Panel
          title="Active vacancies"
          action="Create vacancy"
          onAction={() => openVacancyForm()}
        >
          {recruitmentLoading ? (
            <p>Loading recruitment records...</p>
          ) : recruitmentVacancies.length === 0 ? (
            <p>No vacancies found. Create your first vacancy.</p>
          ) : (
            <SimpleTable
              headers={[
                "POSITION",
                "DEPARTMENT",
                "VACANCIES",
                "APPLICANTS",
                "CLOSING DATE",
                "STATUS",
                "ACTIONS",
              ]}
              rows={recruitmentVacancies.map((vacancy) => [
                vacancy.job_title,
                vacancy.department_name || "Not assigned",
                String(vacancy.vacancies ?? 1),
                String(vacancy.application_count ?? 0),
                vacancy.application_deadline
                  ? String(vacancy.application_deadline).slice(0, 10)
                  : "Not specified",
                vacancy.job_status,
                <div className="flex gap-2" key={vacancy.id}>
                  <button
                    type="button"
                    onClick={() => openVacancyForm(vacancy)}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteVacancy(vacancy.id)}
                  >
                    Delete
                  </button>
                </div>,
              ])}
            />
          )}
        </Panel>

        <Panel title="Job applications">
          <select
            value={selectedRecruitmentVacancy}
            onChange={(event) =>
              setSelectedRecruitmentVacancy(event.target.value)
            }
          >
            <option value="ALL">All vacancies</option>
            {recruitmentVacancies.map((vacancy) => (
              <option key={vacancy.id} value={vacancy.id}>
                {vacancy.job_title}
              </option>
            ))}
          </select>

          {filteredApplications.length === 0 ? (
            <p>No applications found.</p>
          ) : (
            <SimpleTable
              headers={[
                "APPLICANT",
                "EMAIL",
                "VACANCY",
                "STATUS",
                "APPLIED",
                "ACTIONS",
              ]}
              rows={filteredApplications.map((application) => [
                application.full_name,
                application.email,
                application.job_title,
                <select
                  key={`${application.id}-status`}
                  value={application.application_status}
                  onChange={(event) =>
                    updateApplicationStatus(
                      application.id,
                      event.target.value,
                      application.remarks || "",
                    )
                  }
                >
                  <option value="RECEIVED">Received</option>
                  <option value="SHORTLISTED">Shortlisted</option>
                  <option value="INTERVIEW">Interview</option>
                  <option value="SELECTED">Selected</option>
                  <option value="REJECTED">Rejected</option>
                  <option value="WITHDRAWN">Withdrawn</option>
                </select>,
                application.applied_at
                  ? new Date(application.applied_at).toLocaleDateString()
                  : "—",
                <>
                  <button
                    key={`${application.id}-cv`}
                    type="button"
                    onClick={() => downloadApplicantCV(application.id)}
                    disabled={!application.resume_path}
                  >
                    Download CV
                  </button>

                  <button
                    key={`${application.id}-interview`}
                    type="button"
                    onClick={() => {
                      const interviewDate = window.prompt(
                        "Enter interview date and time (YYYY-MM-DDTHH:MM):",
                      );

                      if (interviewDate) {
                        scheduleInterview(
                          application.id,
                          interviewDate,
                          application.remarks || "",
                        );
                      }
                    }}
                  >
                    Schedule interview
                  </button>

                  <button
                    key={`${application.id}-remarks`}
                    type="button"
                    onClick={() => openRemarksPopup(application)}
                  >
                    Edit Remarks
                  </button>
                </>,
              ])}
            />
          )}
        </Panel>

        {showVacancyForm && (
          <Panel
            title={editingVacancy ? "Edit vacancy" : "Create vacancy"}
            action="Cancel"
            onAction={() => {
              setShowVacancyForm(false);
              setEditingVacancy(null);
            }}
          >
            <form
              onSubmit={(event) => {
                event.preventDefault();
                saveVacancy();
              }}
              className="space-y-4"
            >
              <input
                required
                placeholder="Job title"
                value={vacancyForm.job_title}
                onChange={(event) =>
                  setVacancyForm({
                    ...vacancyForm,
                    job_title: event.target.value,
                  })
                }
              />

              <select
                required
                value={vacancyForm.department_id}
                onChange={(event) =>
                  setVacancyForm({
                    ...vacancyForm,
                    department_id: event.target.value,
                    position_id: "",
                  })
                }
              >
                <option value="">Select department</option>
                {departments.map((department) => (
                  <option key={department.id} value={department.id}>
                    {department.department_name}
                  </option>
                ))}
              </select>

              <select
                required
                value={vacancyForm.position_id}
                onChange={(event) =>
                  setVacancyForm({
                    ...vacancyForm,
                    position_id: event.target.value,
                  })
                }
              >
                <option value="">Select position</option>
                {positions
                  .filter(
                    (position) =>
                      String(position.department_id) ===
                      String(vacancyForm.department_id),
                  )
                  .map((position) => (
                    <option key={position.id} value={position.id}>
                      {position.position_title}
                    </option>
                  ))}
              </select>

              <textarea
                required
                placeholder="Job description"
                value={vacancyForm.job_description}
                onChange={(event) =>
                  setVacancyForm({
                    ...vacancyForm,
                    job_description: event.target.value,
                  })
                }
              />

              <input
                type="number"
                min="1"
                required
                placeholder="Number of vacancies"
                value={vacancyForm.vacancies}
                onChange={(event) =>
                  setVacancyForm({
                    ...vacancyForm,
                    vacancies: event.target.value,
                  })
                }
              />

              <select
                value={vacancyForm.employment_type}
                onChange={(event) =>
                  setVacancyForm({
                    ...vacancyForm,
                    employment_type: event.target.value,
                  })
                }
              >
                <option value="FULL_TIME">Full time</option>
                <option value="PART_TIME">Part time</option>
                <option value="CONTRACT">Contract</option>
                <option value="TEMPORARY">Temporary</option>
              </select>

              <input
                type="date"
                value={vacancyForm.application_deadline}
                onChange={(event) =>
                  setVacancyForm({
                    ...vacancyForm,
                    application_deadline: event.target.value,
                  })
                }
              />

              <select
                value={vacancyForm.job_status}
                onChange={(event) =>
                  setVacancyForm({
                    ...vacancyForm,
                    job_status: event.target.value,
                  })
                }
              >
                <option value="DRAFT">Draft</option>
                <option value="OPEN">Open</option>
                <option value="CLOSED">Closed</option>
                <option value="CANCELLED">Cancelled</option>
              </select>

              <button type="submit" disabled={vacancySaving}>
                {vacancySaving
                  ? "Saving..."
                  : editingVacancy
                    ? "Update vacancy"
                    : "Create vacancy"}
              </button>
            </form>
          </Panel>
        )}

        {showRemarksModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl">
              <h2 className="mb-2 text-xl font-semibold text-gray-900">
                Edit Applicant Remarks
              </h2>

              <p className="mb-4 text-sm text-gray-600">
                Applicant: {selectedRemarksApplication?.full_name}
              </p>

              <textarea
                rows={5}
                className="w-full rounded-lg border border-gray-300 p-3 text-gray-800 outline-none focus:border-blue-500"
                placeholder="Enter interview feedback, qualifications assessment, or recruitment notes..."
                value={applicationRemarks}
                onChange={(event) => setApplicationRemarks(event.target.value)}
              />

              <div className="mt-5 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setShowRemarksModal(false);
                    setSelectedRemarksApplication(null);
                  }}
                  className="rounded-lg border border-gray-300 px-4 py-2"
                >
                  Cancel
                </button>

                <button
                  type="button"
                  disabled={remarksSaving}
                  onClick={saveApplicationRemarks}
                  className="rounded-lg bg-[#102A43] px-4 py-2 text-white disabled:opacity-50"
                >
                  {remarksSaving ? "Saving..." : "Save Remarks"}
                </button>
              </div>
            </div>
          </div>
        )}
      </>
    );
  }

  if (page === "Patient Enquiries") {
    const openCount = patientEnquiries.filter(
      (item) => item.enquiry_status === "OPEN",
    ).length;

    const inProgressCount = patientEnquiries.filter(
      (item) => item.enquiry_status === "IN_PROGRESS",
    ).length;

    const resolvedCount = patientEnquiries.filter(
      (item) => item.enquiry_status === "RESOLVED",
    ).length;

    return (
      <>
        <Stats
          items={[
            [
              "Total enquiries",
              String(patientEnquiries.length),
              "All patient enquiries",
              MessageSquare,
            ],
            ["Open", String(openCount), "Awaiting attention", Clock3],
            [
              "In progress",
              String(inProgressCount),
              "Being handled",
              TrendingUp,
            ],
            [
              "Resolved",
              String(resolvedCount),
              "Successfully resolved",
              CheckCircle,
            ],
          ]}
        />

        <Panel
          title="Patient enquiries and feedback"
          action="Refresh"
          onAction={loadPatientEnquiries}
        >
          {patientEnquiriesError && (
            <p className="text-red-600">{patientEnquiriesError}</p>
          )}

          {patientEnquiriesLoading ? (
            <p>Loading patient enquiries...</p>
          ) : patientEnquiries.length === 0 ? (
            <p>No patient enquiries have been submitted yet.</p>
          ) : (
            <SimpleTable
              headers={[
                "PATIENT",
                "CONTACT",
                "SUBJECT",
                "MESSAGE",
                "SUBMITTED",
                "STATUS",
              ]}
              rows={patientEnquiries.map((enquiry) => [
                enquiry.full_name,
                <>
                  <div>{enquiry.email || "No email"}</div>
                  <div>{enquiry.phone || "No phone"}</div>
                </>,
                enquiry.subject,
                <div className="whitespace-normal max-w-xs">
                  {enquiry.message}
                </div>,
                enquiry.created_at
                  ? new Date(enquiry.created_at).toLocaleString()
                  : "—",
                <select
                  key={enquiry.id}
                  value={enquiry.enquiry_status}
                  disabled={enquiryStatusUpdating === enquiry.id}
                  onChange={(event) =>
                    updatePatientEnquiryStatus(enquiry.id, event.target.value)
                  }
                >
                  <option value="OPEN">Open</option>
                  <option value="IN_PROGRESS">In progress</option>
                  <option value="RESOLVED">Resolved</option>
                  <option value="CLOSED">Closed</option>
                </select>,
              ])}
            />
          )}
        </Panel>
      </>
    );
  }

  if (page === "Performance")
    return (
      <>
        <Stats
          items={[
            [
              "Total reviews",
              String(performanceReviews.length),
              "Recorded appraisals",
              ClipboardList,
            ],
            [
              "Draft reviews",
              String(
                performanceReviews.filter(
                  (review) => review.review_status === "DRAFT",
                ).length,
              ),
              "Awaiting completion",
              Activity,
            ],
            [
              "Submitted",
              String(
                performanceReviews.filter(
                  (review) => review.review_status === "SUBMITTED",
                ).length,
              ),
              "Awaiting acknowledgement",
              TrendingUp,
            ],
            [
              "Finalized",
              String(
                performanceReviews.filter(
                  (review) => review.review_status === "FINALIZED",
                ).length,
              ),
              "Completed reviews",
              Check,
            ],
          ]}
        />

        <Panel title="Performance review management">
          <div className="flex items-center justify-between gap-3 mb-4">
            <p>Manage employee appraisals and performance reviews.</p>

            <button
              type="button"
              onClick={() => setShowPerformanceForm((previous) => !previous)}
            >
              {showPerformanceForm ? "Cancel" : "New performance review"}
            </button>
          </div>

          {performanceError && (
            <p className="text-red-600">{performanceError}</p>
          )}

          {performanceLoading && <p>Loading performance reviews...</p>}

          {showPerformanceForm && (
            <form onSubmit={createPerformanceReview}>
              <label>Employee</label>
              <select
                required
                value={performanceForm.employee_id}
                onChange={(event) =>
                  setPerformanceForm({
                    ...performanceForm,
                    employee_id: event.target.value,
                  })
                }
              >
                <option value="">Select employee</option>
                {employees.map((employee) => (
                  <option key={employee.id} value={employee.id}>
                    {employee.first_name} {employee.last_name}
                  </option>
                ))}
              </select>

              <label>Reviewer</label>
              <select
                value={performanceForm.reviewer_id}
                onChange={(event) =>
                  setPerformanceForm({
                    ...performanceForm,
                    reviewer_id: event.target.value,
                  })
                }
              >
                <option value="">Select reviewer (optional)</option>
                {employees.map((employee) => (
                  <option key={employee.id} value={employee.id}>
                    {employee.first_name} {employee.last_name}
                  </option>
                ))}
              </select>

              <label>Review period start</label>
              <input
                type="date"
                required
                value={performanceForm.review_period_start}
                onChange={(event) =>
                  setPerformanceForm({
                    ...performanceForm,
                    review_period_start: event.target.value,
                  })
                }
              />

              <label>Review period end</label>
              <input
                type="date"
                required
                value={performanceForm.review_period_end}
                onChange={(event) =>
                  setPerformanceForm({
                    ...performanceForm,
                    review_period_end: event.target.value,
                  })
                }
              />

              <button type="submit">Create review</button>
            </form>
          )}

          {editingPerformanceReview && (
            <form onSubmit={updatePerformanceReview} className="form-grid">
              <h3>Performance Appraisal Details</h3>

              <label>
                Performance Score (0–100)
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  value={performanceEditForm.performance_score}
                  onChange={(event) =>
                    setPerformanceEditForm((prev) => ({
                      ...prev,
                      performance_score: event.target.value,
                    }))
                  }
                />
              </label>

              <label>
                Strengths
                <textarea
                  value={performanceEditForm.strengths}
                  onChange={(event) =>
                    setPerformanceEditForm((prev) => ({
                      ...prev,
                      strengths: event.target.value,
                    }))
                  }
                />
              </label>

              <label>
                Areas for Improvement
                <textarea
                  value={performanceEditForm.areas_for_improvement}
                  onChange={(event) =>
                    setPerformanceEditForm((prev) => ({
                      ...prev,
                      areas_for_improvement: event.target.value,
                    }))
                  }
                />
              </label>

              <label>
                Recommendations
                <textarea
                  value={performanceEditForm.recommendations}
                  onChange={(event) =>
                    setPerformanceEditForm((prev) => ({
                      ...prev,
                      recommendations: event.target.value,
                    }))
                  }
                />
              </label>

              <label>
                Review Status
                <select
                  value={performanceEditForm.review_status}
                  onChange={(event) =>
                    setPerformanceEditForm((prev) => ({
                      ...prev,
                      review_status: event.target.value,
                    }))
                  }
                >
                  <option value="DRAFT">Draft</option>
                  <option value="SUBMITTED">Submitted</option>
                  <option value="ACKNOWLEDGED">Acknowledged</option>
                  <option value="FINALIZED">Finalized</option>
                </select>
              </label>

              <div className="form-actions">
                <button type="submit" disabled={performanceSaving}>
                  {performanceSaving ? "Saving..." : "Save Appraisal"}
                </button>

                <button
                  type="button"
                  onClick={() => setEditingPerformanceReview(null)}
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          {performanceReviews.length === 0 && !performanceLoading ? (
            <p>No performance reviews found.</p>
          ) : (
            <SimpleTable
              headers={[
                "EMPLOYEE",
                "REVIEWER",
                "REVIEW PERIOD",
                "SCORE",
                "STATUS",
                "ACTIONS",
              ]}
              rows={performanceReviews.map((review) => [
                review.employee_name,
                review.reviewer_name || "Not assigned",
                `${new Date(review.review_period_start).toLocaleDateString()} – ${new Date(review.review_period_end).toLocaleDateString()}`,
                review.performance_score ?? "Not rated",
                review.review_status,
                <button
                  key={`edit-review-${review.id}`}
                  type="button"
                  onClick={() => openPerformanceReview(review)}
                >
                  Edit
                </button>,
              ])}
            />
          )}
        </Panel>
      </>
    );

  if (page === "Reports")
    return (
      <>
        <div className="report-grid">
          <div className="report-card">
            <Activity />
            <h3>Workforce report</h3>
            <p>Headcount, staffing and department distribution.</p>
            <button type="button" onClick={() => loadReport("workforce")}>
              Open report <ArrowUpRight size={14} />
            </button>
          </div>

          <div className="report-card">
            <Clock3 />
            <h3>Attendance report</h3>
            <p>Daily attendance, lateness and hours worked.</p>
            <button type="button" onClick={() => loadReport("attendance")}>
              Open report <ArrowUpRight size={14} />
            </button>
          </div>

          <div className="report-card">
            <Wallet />
            <h3>Payroll report</h3>
            <p>Payroll summaries and deduction breakdowns.</p>
            <button type="button" onClick={() => loadReport("payroll")}>
              Open report <ArrowUpRight size={14} />
            </button>
          </div>
        </div>

        {selectedReport && (
          <div className="panel" style={{ marginTop: 24 }}>
            <div className="panel-header">
              <div>
                <h2>
                  {selectedReport.charAt(0).toUpperCase() +
                    selectedReport.slice(1)}{" "}
                  Report
                </h2>
                <p>Live data retrieved from the hospital database.</p>
              </div>

              <button
                type="button"
                onClick={exportReportCSV}
                disabled={!reportData || reportLoading}
              >
                <Download size={15} /> Export CSV
              </button>
            </div>

            {selectedReport !== "workforce" && (
              <div className="report-filters">
                <label>
                  Start date
                  <input
                    type="date"
                    value={reportStartDate}
                    onChange={(e) => setReportStartDate(e.target.value)}
                  />
                </label>

                <label>
                  End date
                  <input
                    type="date"
                    value={reportEndDate}
                    onChange={(e) => setReportEndDate(e.target.value)}
                  />
                </label>

                <button
                  type="button"
                  onClick={() => loadReport(selectedReport)}
                  disabled={reportLoading}
                >
                  <Filter size={15} /> Apply filters
                </button>
              </div>
            )}

            {reportLoading && <p>Loading report data...</p>}

            {reportError && <p className="form-error">{reportError}</p>}

            {reportData && (
              <>
                <div className="stats-grid">
                  {Object.entries(reportData.summary || {}).map(
                    ([key, value]) => (
                      <div className="stat-card" key={key}>
                        <span>{key.replaceAll("_", " ")}</span>
                        <strong>{value ?? 0}</strong>
                      </div>
                    ),
                  )}
                </div>

                {selectedReport === "workforce" && (
                  <>
                    <h3>Department distribution</h3>
                    <div className="table-wrapper">
                      <table>
                        <thead>
                          <tr>
                            <th>Department</th>
                            <th>Employee count</th>
                          </tr>
                        </thead>
                        <tbody>
                          {reportData.departments?.map((item) => (
                            <tr key={item.department_name}>
                              <td>{item.department_name}</td>
                              <td>{item.employee_count}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <h3>Employment types</h3>
                    <div className="table-wrapper">
                      <table>
                        <thead>
                          <tr>
                            <th>Employment type</th>
                            <th>Employee count</th>
                          </tr>
                        </thead>
                        <tbody>
                          {reportData.employment_types?.map((item, index) => (
                            <tr key={item.employment_type || index}>
                              <td>{item.employment_type || "Not specified"}</td>
                              <td>{item.employee_count}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}

                {(selectedReport === "attendance" ||
                  selectedReport === "payroll") && (
                  <div className="table-wrapper">
                    <table>
                      <thead>
                        <tr>
                          {Object.keys(reportData.records?.[0] || {}).map(
                            (key) => (
                              <th key={key}>{key.replaceAll("_", " ")}</th>
                            ),
                          )}
                        </tr>
                      </thead>

                      <tbody>
                        {reportData.records?.map((record, index) => (
                          <tr key={record.id || index}>
                            {Object.keys(record).map((key) => (
                              <td key={key}>
                                {record[key] == null
                                  ? "—"
                                  : String(record[key])}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>

                    {!reportData.records?.length && (
                      <p>No records found for this report.</p>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </>
    );

  if (page === "Settings")
    return (
      <>
        <Panel title="System settings">
          <div className="settings-row">
            <div>
              <strong>Portal appearance</strong>
              <p>St Teresa dark blue and orange theme</p>
            </div>
            <span className="theme-swatches">
              <i></i>
              <i></i>
            </span>
          </div>

          <div className="settings-row">
            <div>
              <strong>Role-based access</strong>
              <p>Manage system roles, permissions and user access.</p>
            </div>
            <button
              className="btn btn-primary btn-sm"
              onClick={loadRoleManagement}
              disabled={rolesLoading}
            >
              {rolesLoading ? "Loading..." : "Load role management"}
            </button>
          </div>
        </Panel>

        {rolesError && <div className="error-message">{rolesError}</div>}

        {systemRoles.length > 0 && (
          <>
            <Panel
              title="Role permissions"
              subtitle="Select a role to view its assigned permissions."
            >
              <div className="form-group">
                <label>Select system role</label>
                <select
                  value={selectedRoleId}
                  onChange={(e) => selectSystemRole(e.target.value)}
                >
                  {systemRoles.map((role) => (
                    <option key={role.id} value={role.id}>
                      {role.role_name}
                    </option>
                  ))}
                </select>
              </div>

              {(() => {
                const selectedRole = systemRoles.find(
                  (role) => role.id === selectedRoleId,
                );

                return selectedRole ? (
                  <>
                    <div className="settings-row">
                      <div>
                        <strong>{selectedRole.role_name}</strong>
                        <p>
                          {selectedRole.description ||
                            "No description available."}
                        </p>
                      </div>
                      <span>{selectedPermissionIds.length} permissions</span>
                    </div>

                    <div className="form-grid">
                      {systemPermissions.map((permission) => (
                        <label key={permission.id} className="checkbox-row">
                          <input
                            type="checkbox"
                            checked={selectedPermissionIds.includes(
                              permission.id,
                            )}
                            disabled={selectedRole.role_name === "SUPER_ADMIN"}
                            onChange={(e) =>
                              setSelectedPermissionIds((current) =>
                                e.target.checked
                                  ? [...current, permission.id]
                                  : current.filter(
                                      (id) => id !== permission.id,
                                    ),
                              )
                            }
                          />
                          <span>
                            <strong>{permission.permission_name}</strong>
                            <small>{permission.description}</small>
                          </span>
                        </label>
                      ))}
                    </div>

                    {selectedRole.role_name === "SUPER_ADMIN" ? (
                      <p>
                        Super Admin permissions are protected and cannot be
                        edited here.
                      </p>
                    ) : (
                      <button
                        className="btn btn-primary"
                        onClick={saveRolePermissions}
                        disabled={roleSaving}
                      >
                        {roleSaving ? "Saving..." : "Save permissions"}
                      </button>
                    )}
                  </>
                ) : null;
              })()}
            </Panel>

            <Panel
              title="User role assignments"
              subtitle="Assign roles and manage existing user access."
            >
              <div className="form-grid">
                <div className="form-group">
                  <label>Select user</label>
                  <select
                    value={selectedUserId}
                    onChange={(e) => setSelectedUserId(e.target.value)}
                  >
                    <option value="">Choose user</option>
                    {roleUsers.map((user) => (
                      <option key={user.id} value={user.id}>
                        {user.full_name} ({user.email})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label>Select role</label>
                  <select
                    value={selectedUserRoleId}
                    onChange={(e) => setSelectedUserRoleId(e.target.value)}
                  >
                    <option value="">Choose role</option>
                    {systemRoles.map((role) => (
                      <option key={role.id} value={role.id}>
                        {role.role_name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <button
                className="btn btn-primary"
                onClick={assignUserRole}
                disabled={
                  roleAssignmentSaving || !selectedUserId || !selectedUserRoleId
                }
              >
                {roleAssignmentSaving ? "Assigning..." : "Assign role"}
              </button>

              <div className="table-wrapper">
                <table>
                  <thead>
                    <tr>
                      <th>User</th>
                      <th>Email</th>
                      <th>Assigned roles</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {roleUsers.map((user) => (
                      <tr key={user.id}>
                        <td>{user.full_name}</td>
                        <td>{user.email}</td>
                        <td>
                          {user.roles.length > 0
                            ? user.roles
                                .map((role) => role.role_name)
                                .join(", ")
                            : "No roles"}
                        </td>
                        <td>
                          {user.roles.map((role) => (
                            <button
                              key={role.id}
                              className="btn btn-light btn-sm"
                              onClick={() => removeUserRole(user.id, role.id)}
                            >
                              Remove {role.role_name}
                            </button>
                          ))}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Panel>
          </>
        )}
      </>
    );

  return (
    <>
      <Stats
        items={[
          ["Total employees", "263", "+8 this quarter", Users],
          ["Present today", "218", "83% attendance", CalendarCheck],
          ["On leave", "16", "Across departments", Clock3],
          ["Open vacancies", "12", "Recruitment", BriefcaseBusiness],
        ]}
      />

      <div className="dashboard-grid">
        <Panel
          title="Attendance overview"
          subtitle="Workforce attendance today"
        >
          <div className="attendance-chart">
            <div className="donut">
              <div>
                <strong>83%</strong>
                <span>Present</span>
              </div>
            </div>
            <div className="chart-legend">
              <span>
                <i className="legend-blue"></i>Present <b>218</b>
              </span>
              <span>
                <i className="legend-orange"></i>On leave <b>16</b>
              </span>
              <span>
                <i className="legend-grey"></i>Absent <b>29</b>
              </span>
            </div>
          </div>
        </Panel>
        <Panel
          title="Department distribution"
          subtitle="Employees by department"
        >
          <div className="bar-list">
            {[
              ["Nursing", 78, 90],
              ["Outpatient", 42, 65],
              ["Maternity", 36, 55],
              ["Laboratory", 18, 35],
              ["Pharmacy", 14, 25],
            ].map(([n, v, w]) => (
              <div className="bar-row" key={n}>
                <div>
                  <span>{n}</span>
                  <b>{v}</b>
                </div>
                <div className="bar-track">
                  <i style={{ width: `${w}%` }} />
                </div>
              </div>
            ))}
          </div>
        </Panel>
      </div>

      <Panel
        title="Recent employee activity"
        action="View directory"
        onAction={() =>
          notify("Select Employees from the sidebar to open the directory.")
        }
      >
        <SimpleTable
          headers={["EMPLOYEE", "POSITION", "DEPARTMENT", "STATUS"]}
          rows={[]}
        />
      </Panel>
    </>
  );
}

function EmployeePage({
  page,
  notify,
  token,
  employeeProfile,
  profileLoading,
  profileError,
  onRetryProfile,
}) {
  const [dashboardData, setDashboardData] = useState(null);
  const [dashboardLoading, setDashboardLoading] = useState(false);
  const [dashboardError, setDashboardError] = useState("");

  const [leaveTypes, setLeaveTypes] = useState([]);
  const [leaveRequests, setLeaveRequests] = useState([]);
  const [leaveLoading, setLeaveLoading] = useState(false);
  const [leaveError, setLeaveError] = useState("");
  const [leaveSubmitting, setLeaveSubmitting] = useState(false);
  const [attendanceHistory, setAttendanceHistory] = useState([]);
  const [attendanceHistoryLoading, setAttendanceHistoryLoading] =
    useState(false);
  const [attendanceHistoryError, setAttendanceHistoryError] = useState("");
  const [payslips, setPayslips] = useState([]);
  const [payslipsLoading, setPayslipsLoading] = useState(false);
  const [payslipsError, setPayslipsError] = useState("");
  const [attendanceActionLoading, setAttendanceActionLoading] = useState(false);
  const [attendanceActionMessage, setAttendanceActionMessage] = useState("");

  const [leaveForm, setLeaveForm] = useState({
    leave_type_id: "",
    start_date: "",
    end_date: "",
    reason: "",
  });

  async function loadAttendanceHistory() {
    if (!token) return;

    setAttendanceHistoryLoading(true);
    setAttendanceHistoryError("");

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/employees/attendance/me`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          data.message || "Unable to retrieve attendance history.",
        );
      }

      setAttendanceHistory(data.attendance || []);
    } catch (error) {
      setAttendanceHistoryError(error.message);
    } finally {
      setAttendanceHistoryLoading(false);
    }
  }

  async function loadPayslips() {
    if (!token) return;

    setPayslipsLoading(true);
    setPayslipsError("");

    try {
      const response = await fetch(`${API_BASE_URL}/api/payroll/my-payslips`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.message || "Unable to retrieve payslips.");
      }

      setPayslips(data.payslips || []);
    } catch (error) {
      setPayslipsError(error.message);
    } finally {
      setPayslipsLoading(false);
    }
  }

  async function handleDownloadPayslip(recordId, periodName) {
    try {
      const response = await fetch(
        `${API_BASE_URL}/api/payroll/my-payslips/${recordId}/pdf`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      );

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.message || "Unable to download payslip.");
      }

      const blob = await response.blob();
      const downloadUrl = window.URL.createObjectURL(blob);

      const link = document.createElement("a");
      link.href = downloadUrl;
      link.download = `Payslip_${periodName}.pdf`;

      document.body.appendChild(link);
      link.click();
      link.remove();

      window.URL.revokeObjectURL(downloadUrl);

      notify("Payslip downloaded successfully.");
    } catch (error) {
      notify(error.message);
    }
  }

  useEffect(() => {
    if (page === "My Payslips" && token) {
      loadPayslips();
    }
  }, [page, token]);

  async function handleAttendanceAction(action) {
    if (!token || attendanceActionLoading) return;

    setAttendanceActionLoading(true);
    setAttendanceActionMessage("");
    setAttendanceHistoryError("");

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/employees/attendance/${action}`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.message || "Attendance action failed.");
      }

      setAttendanceActionMessage(data.message);

      await loadAttendanceHistory();
      await loadDashboard();
    } catch (error) {
      setAttendanceActionMessage(error.message);
    } finally {
      setAttendanceActionLoading(false);
    }
  }

  async function loadLeaveData() {
    if (!token) return;

    setLeaveLoading(true);
    setLeaveError("");

    try {
      const headers = {
        Authorization: `Bearer ${token}`,
      };

      const [typesResponse, requestsResponse] = await Promise.all([
        fetch(`${API_BASE_URL}/api/employees/leave-types`, { headers }),
        fetch(`${API_BASE_URL}/api/employees/leave-requests`, { headers }),
      ]);

      const typesData = await typesResponse.json();
      const requestsData = await requestsResponse.json();

      if (!typesResponse.ok) {
        throw new Error(typesData.message || "Unable to load leave types.");
      }

      if (!requestsResponse.ok) {
        throw new Error(
          requestsData.message || "Unable to load leave requests.",
        );
      }

      setLeaveTypes(typesData.leave_types || []);
      setLeaveRequests(requestsData.requests || []);
    } catch (error) {
      setLeaveError(error.message);
    } finally {
      setLeaveLoading(false);
    }
  }

  async function submitLeaveRequest() {
    if (!token) return;

    if (
      !leaveForm.leave_type_id ||
      !leaveForm.start_date ||
      !leaveForm.end_date
    ) {
      setLeaveError("Please complete the leave type and date fields.");
      return;
    }

    if (leaveForm.end_date < leaveForm.start_date) {
      setLeaveError("End date cannot be earlier than start date.");
      return;
    }

    setLeaveSubmitting(true);
    setLeaveError("");

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/employees/leave-requests`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(leaveForm),
        },
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to submit leave request.");
      }

      notify(data.message || "Leave request submitted successfully.");

      setLeaveForm({
        leave_type_id: "",
        start_date: "",
        end_date: "",
        reason: "",
      });

      await loadLeaveData();
    } catch (error) {
      setLeaveError(error.message);
    } finally {
      setLeaveSubmitting(false);
    }
  }

  useEffect(() => {
    if (page === "My Attendance") {
      loadAttendanceHistory();
    }
  }, [page, token]);

  useEffect(() => {
    loadLeaveData();
  }, [token]);

  async function loadDashboard() {
    if (!token) return;

    setDashboardLoading(true);
    setDashboardError("");

    try {
      const response = await fetch(`${API_BASE_URL}/api/employees/dashboard`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          data.message || "Unable to retrieve dashboard information.",
        );
      }

      setDashboardData(data.dashboard);
    } catch (error) {
      setDashboardError(error.message);
    } finally {
      setDashboardLoading(false);
    }
  }

  useEffect(() => {
    loadDashboard();
  }, [token]);

  const employeeName = employeeProfile
    ? `${employeeProfile.first_name} ${employeeProfile.last_name}`
    : "Employee";

  const department = employeeProfile?.department_name || "Not assigned";
  const position = employeeProfile?.position_title || "Not assigned";

  const formatDate = (value) => {
    if (!value) return "Not provided";

    return new Date(value).toLocaleDateString("en-KE", {
      day: "2-digit",
      month: "long",
      year: "numeric",
    });
  };

  const formatCurrency = (value) => {
    if (value === null || value === undefined || value === "") {
      return "Not available";
    }

    return new Intl.NumberFormat("en-KE", {
      style: "currency",
      currency: "KES",
      minimumFractionDigits: 2,
    }).format(Number(value));
  };

  const formatTime = (value) => {
    if (!value) return "—";

    return new Date(value).toLocaleTimeString("en-KE", {
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const attendance = dashboardData?.attendance;
  const leave = dashboardData?.leave;
  const shifts = dashboardData?.upcoming_shifts || [];
  const payroll = dashboardData?.latest_payroll;
  const notifications = dashboardData?.notifications || [];

  const leaveBalances = leave?.balances || [];

  const annualLeave = leaveBalances.find(
    (item) => item.leave_name?.toLowerCase() === "annual leave",
  );

  if (profileLoading && !employeeProfile) {
    return (
      <Panel title="Loading employee profile">
        <p className="muted">Retrieving your information securely...</p>
      </Panel>
    );
  }

  if (profileError && !employeeProfile) {
    return (
      <Panel title="Unable to load employee profile">
        <div className="notice">
          <ShieldCheck size={18} />
          <span>{profileError}</span>
        </div>

        <button className="btn btn-primary" onClick={onRetryProfile}>
          Try again
        </button>
      </Panel>
    );
  }

  if (page === "My Attendance") {
    const today = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Africa/Nairobi",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());

    const todayAttendance = attendanceHistory.find(
      (record) => String(record.attendance_date).slice(0, 10) === today,
    );

    const hasClockedIn = Boolean(todayAttendance?.clock_in);
    const hasClockedOut = Boolean(todayAttendance?.clock_out);

    return (
      <>
        <Stats
          items={[
            [
              "Days present",
              String(attendance?.days_present ?? 0),
              "This month",
              CalendarCheck,
            ],
            [
              "Days absent",
              String(attendance?.days_absent ?? 0),
              "This month",
              Clock3,
            ],
            [
              "Late arrivals",
              String(attendance?.days_late ?? 0),
              "This month",
              Activity,
            ],
            [
              "Hours worked",
              `${Number(attendance?.total_hours ?? 0).toFixed(1)} hrs`,
              "This month",
              TrendingUp,
            ],
          ]}
        />

        <Panel
          title="Today's Attendance"
          subtitle="Record your daily working hours"
        >
          {attendanceHistoryLoading && !attendanceHistory.length ? (
            <p className="muted">Checking today's attendance...</p>
          ) : (
            <>
              <div className="form-grid">
                <div>
                  <strong>Clock-in</strong>
                  <p>{formatTime(todayAttendance?.clock_in)}</p>
                </div>

                <div>
                  <strong>Clock-out</strong>
                  <p>{formatTime(todayAttendance?.clock_out)}</p>
                </div>

                <div>
                  <strong>Hours worked</strong>
                  <p>
                    {todayAttendance?.hours_worked != null
                      ? `${todayAttendance.hours_worked} hrs`
                      : "—"}
                  </p>
                </div>

                <div>
                  <strong>Status</strong>
                  <p>
                    {todayAttendance?.attendance_status || "Not clocked in"}
                  </p>
                </div>
              </div>

              {attendanceActionMessage && (
                <div className="notice">{attendanceActionMessage}</div>
              )}

              {attendanceHistoryError && (
                <div className="notice">{attendanceHistoryError}</div>
              )}

              <div className="form-actions">
                <button
                  className="btn btn-primary"
                  disabled={attendanceActionLoading || hasClockedIn}
                  onClick={() => handleAttendanceAction("clock-in")}
                >
                  {attendanceActionLoading
                    ? "Processing..."
                    : hasClockedIn
                      ? "Already Clocked In"
                      : "Clock In"}
                </button>

                <button
                  className="btn btn-secondary"
                  disabled={
                    attendanceActionLoading || !hasClockedIn || hasClockedOut
                  }
                  onClick={() => handleAttendanceAction("clock-out")}
                >
                  {hasClockedOut ? "Clock-out Completed" : "Clock Out"}
                </button>
              </div>
            </>
          )}
        </Panel>

        <Panel
          title="My Attendance History"
          subtitle="Your personal attendance records"
        >
          {attendanceHistoryError ? (
            <div className="notice">
              {attendanceHistoryError}
              <button
                className="btn btn-primary"
                onClick={loadAttendanceHistory}
              >
                Try again
              </button>
            </div>
          ) : attendanceHistoryLoading && !attendanceHistory.length ? (
            <p className="muted">Loading attendance records...</p>
          ) : (
            <SimpleTable
              headers={["DATE", "CLOCK IN", "CLOCK OUT", "HOURS", "STATUS"]}
              rows={attendanceHistory.map((record) => [
                formatDate(record.attendance_date),
                formatTime(record.clock_in),
                formatTime(record.clock_out),
                record.hours_worked == null
                  ? "—"
                  : `${record.hours_worked} hrs`,
                record.attendance_status || "Pending",
              ])}
            />
          )}
        </Panel>
      </>
    );
  }

  if (page === "My Payslips") {
    const latestPayslip = payslips[0];

    return (
      <>
        {payslipsLoading && payslips.length === 0 ? (
          <Panel title="My Payslips">
            <p>Loading your payslips...</p>
          </Panel>
        ) : payslipsError ? (
          <Panel title="My Payslips">
            <div className="notice">
              <ShieldCheck size={18} />
              {payslipsError}
            </div>
            <button className="btn btn-primary" onClick={loadPayslips}>
              Retry
            </button>
          </Panel>
        ) : payslips.length === 0 ? (
          <Panel title="My Payslips">
            <p>No approved or paid payslips are available yet.</p>
          </Panel>
        ) : (
          <>
            <div className="page-actions">
              <button
                className="btn btn-secondary"
                onClick={loadPayslips}
                disabled={payslipsLoading}
              >
                {payslipsLoading ? "Refreshing..." : "Refresh payslips"}
              </button>
            </div>

            <div className="payslip-highlight">
              <div>
                <span>{latestPayslip.period_name} · Net salary</span>
                <h2>{formatCurrency(latestPayslip.net_salary)}</h2>
                <small>Payment status: {latestPayslip.payment_status}</small>
                <small>
                  Payment date:{" "}
                  {latestPayslip.payment_date
                    ? formatDate(latestPayslip.payment_date)
                    : "Not yet paid"}
                </small>
              </div>
              <button
                className="btn btn-primary"
                onClick={() =>
                  handleDownloadPayslip(
                    latestPayslip.payroll_record_id,
                    latestPayslip.period_name,
                  )
                }
              >
                <Download size={16} />
                Download payslip
              </button>
            </div>

            <div className="dashboard-grid">
              <Panel title="Earnings">
                {latestPayslip.payroll_items
                  ?.filter((item) => item.item_type === "EARNING")
                  .map((item) => (
                    <MoneyRow
                      key={item.id}
                      label={item.description}
                      value={formatCurrency(item.amount)}
                    />
                  ))}

                <MoneyRow
                  label="Gross pay"
                  value={formatCurrency(latestPayslip.gross_salary)}
                  total
                />
              </Panel>

              <Panel title="Deductions">
                {latestPayslip.payroll_items
                  ?.filter((item) => item.item_type === "DEDUCTION")
                  .map((item) => (
                    <MoneyRow
                      key={item.id}
                      label={item.description}
                      value={formatCurrency(item.amount)}
                    />
                  ))}

                <MoneyRow
                  label="Total deductions"
                  value={formatCurrency(latestPayslip.total_deductions)}
                  total
                />
              </Panel>
            </div>

            <Panel title="Employer Contributions">
              {latestPayslip.payroll_items
                ?.filter((item) => item.item_type === "EMPLOYER_CONTRIBUTION")
                .map((item) => (
                  <MoneyRow
                    key={item.id}
                    label={item.description}
                    value={formatCurrency(item.amount)}
                  />
                ))}

              {!latestPayslip.payroll_items?.some(
                (item) => item.item_type === "EMPLOYER_CONTRIBUTION",
              ) && <p>No employer contributions recorded.</p>}
            </Panel>

            <Panel title="Previous payslips">
              <SimpleTable
                headers={["PERIOD", "GROSS PAY", "NET PAY", "STATUS"]}
                rows={payslips
                  .slice(1)
                  .map((payslip) => [
                    payslip.period_name,
                    formatCurrency(payslip.gross_salary),
                    formatCurrency(payslip.net_salary),
                    payslip.payment_status,
                  ])}
              />
              {payslips.length === 1 && <p>No previous payslips available.</p>}
            </Panel>
          </>
        )}
      </>
    );
  }

  if (page === "My Shifts") {
    return (
      <Panel title="My shift schedule" subtitle="Upcoming assigned shifts">
        {shifts.length === 0 ? (
          <p className="muted">No upcoming shifts have been assigned.</p>
        ) : (
          <SimpleTable
            headers={["DATE", "SHIFT", "START", "END"]}
            rows={shifts.map((shift) => [
              formatDate(shift.shift_date),
              shift.shift_name,
              shift.start_time,
              shift.end_time,
            ])}
          />
        )}
      </Panel>
    );
  }

  if (page === "Apply for Leave")
    return (
      <div className="page-content">
        <Panel title="Leave application">
          {leaveError && <div className="alert alert-error">{leaveError}</div>}

          {leaveLoading ? (
            <p>Loading leave information...</p>
          ) : (
            <>
              <div className="form-grid">
                <Field label="Leave type">
                  <select
                    value={leaveForm.leave_type_id}
                    onChange={(e) =>
                      setLeaveForm({
                        ...leaveForm,
                        leave_type_id: e.target.value,
                      })
                    }
                    required
                  >
                    <option value="">Select leave type</option>

                    {leaveTypes.map((type) => (
                      <option key={type.id} value={type.id}>
                        {type.leave_name}
                        {type.is_paid ? " (Paid)" : " (Unpaid)"}
                      </option>
                    ))}
                  </select>
                </Field>

                <Field label="Start date">
                  <input
                    type="date"
                    value={leaveForm.start_date}
                    onChange={(e) =>
                      setLeaveForm({
                        ...leaveForm,
                        start_date: e.target.value,
                      })
                    }
                    required
                  />
                </Field>

                <Field label="End date">
                  <input
                    type="date"
                    min={leaveForm.start_date || undefined}
                    value={leaveForm.end_date}
                    onChange={(e) =>
                      setLeaveForm({
                        ...leaveForm,
                        end_date: e.target.value,
                      })
                    }
                    required
                  />
                </Field>

                <Field label="Reason">
                  <textarea
                    placeholder="Provide a brief reason..."
                    value={leaveForm.reason}
                    onChange={(e) =>
                      setLeaveForm({
                        ...leaveForm,
                        reason: e.target.value,
                      })
                    }
                  />
                </Field>
              </div>

              <button
                className="btn btn-primary"
                onClick={submitLeaveRequest}
                disabled={leaveSubmitting || leaveTypes.length === 0}
              >
                {leaveSubmitting ? "Submitting..." : "Submit application"}
              </button>
            </>
          )}
        </Panel>

        <Panel title="My leave history">
          {leaveLoading ? (
            <p>Loading leave history...</p>
          ) : leaveRequests.length === 0 ? (
            <p>No leave requests found.</p>
          ) : (
            <div style={{ overflowX: "auto" }}>
              <table>
                <thead>
                  <tr>
                    <th>Leave type</th>
                    <th>Start date</th>
                    <th>End date</th>
                    <th>Days</th>
                    <th>Status</th>
                  </tr>
                </thead>

                <tbody>
                  {leaveRequests.map((request) => (
                    <tr key={request.id}>
                      <td>{request.leave_name}</td>
                      <td>{request.start_date?.slice(0, 10)}</td>
                      <td>{request.end_date?.slice(0, 10)}</td>
                      <td>{request.total_days}</td>
                      <td>{request.request_status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      </div>
    );

  if (page === "My Profile")
    return (
      <Panel
        title="My employee profile"
        subtitle="Your employment information retrieved from the hospital database."
      >
        <div className="profile-banner">
          <div className="avatar avatar-large">
            {employeeProfile
              ? `${employeeProfile.first_name?.[0] || ""}${employeeProfile.last_name?.[0] || ""}`
              : "U"}
          </div>

          <div>
            <h2>{employeeName}</h2>
            <p>
              {position} · {department}
            </p>

            <span
              className={`status ${
                employeeProfile?.employment_status === "ACTIVE"
                  ? "status-green"
                  : "status-orange"
              }`}
            >
              {employeeProfile?.employment_status || "Status unavailable"}
            </span>
          </div>
        </div>

        <div className="detail-grid">
          <Detail
            label="Employee number"
            value={employeeProfile?.employee_number || "Not provided"}
          />

          <Detail
            label="Login email"
            value={employeeProfile?.login_email || "Not provided"}
          />

          <Detail
            label="Personal email"
            value={employeeProfile?.personal_email || "Not provided"}
          />

          <Detail
            label="Phone number"
            value={employeeProfile?.phone || "Not provided"}
          />

          <Detail label="Department" value={department} />

          <Detail label="Position" value={position} />

          <Detail
            label="Employment type"
            value={employeeProfile?.employment_type || "Not provided"}
          />

          <Detail
            label="Date joined"
            value={formatDate(employeeProfile?.hire_date)}
          />

          <Detail
            label="Date of birth"
            value={formatDate(employeeProfile?.date_of_birth)}
          />

          <Detail
            label="Gender"
            value={employeeProfile?.gender || "Not provided"}
          />

          <Detail
            label="Supervisor"
            value={employeeProfile?.supervisor_name || "Not assigned"}
          />

          <Detail
            label="Base salary"
            value={formatCurrency(employeeProfile?.base_salary)}
          />

          <Detail
            label="Address"
            value={employeeProfile?.address || "Not provided"}
          />
        </div>

        <div className="notice">
          <ShieldCheck size={18} />
          Your profile information is retrieved using your authenticated
          employee account.
        </div>

        <button
          className="btn btn-light"
          onClick={onRetryProfile}
          disabled={profileLoading}
        >
          {profileLoading ? "Refreshing..." : "Refresh profile"}
        </button>
      </Panel>
    );

  if (page === "Notifications") {
    return (
      <Panel title="Notifications">
        {notifications.length === 0 ? (
          <p className="muted">You have no recent notifications.</p>
        ) : (
          notifications.map((item) => (
            <Notification
              key={item.id}
              title={item.title}
              body={item.message}
              time={formatDate(item.sent_at || item.created_at)}
            />
          ))
        )}
      </Panel>
    );
  }

  return (
    <>
      <div className="welcome-card">
        <div>
          <span className="eyebrow light">EMPLOYEE SELF-SERVICE</span>
          <h2>
            Welcome, {employeeProfile?.first_name || "Employee"}
          </h2>
          <p>
            {position} · {department}
          </p>
        </div>

        <div className="welcome-icon">
          <UserRound size={42} />
        </div>
      </div>

      {dashboardLoading && !dashboardData ? (
        <Panel title="Loading your dashboard">
          <p className="muted">Retrieving your latest hospital records...</p>
        </Panel>
      ) : dashboardError && !dashboardData ? (
        <Panel title="Unable to load dashboard">
          <div className="notice">
            <ShieldCheck size={18} />
            <span>{dashboardError}</span>
          </div>

          <button className="btn btn-primary" onClick={loadDashboard}>
            Try again
          </button>
        </Panel>
      ) : (
        <>
          <Stats
            items={[
              [
                "Attendance this month",
                `${attendance?.days_present ?? 0} days`,
                `${attendance?.days_absent ?? 0} days absent`,
                CalendarCheck,
              ],
              [
                "Annual leave balance",
                annualLeave?.days_remaining == null
                  ? "Not available"
                  : `${annualLeave.days_remaining} days`,
                "Based on approved leave",
                Clock3,
              ],
              [
                "Next shift",
                shifts.length > 0 ? shifts[0].start_time : "Not assigned",
                shifts.length > 0
                  ? formatDate(shifts[0].shift_date)
                  : "No upcoming shift",
                CalendarDays,
              ],
              [
                "Latest payslip",
                payroll ? formatCurrency(payroll.net_salary) : "Not available",
                payroll?.period_name || "No payroll record",
                Wallet,
              ],
            ]}
          />

          <div className="dashboard-grid">
            <Panel title="Upcoming shift">
              {shifts.length > 0 ? (
                <>
                  <div className="shift-panel">
                    <div className="shift-time">
                      <strong>{shifts[0].start_time}</strong>
                      <span>Start</span>
                    </div>

                    <div className="shift-line">
                      <i />
                    </div>

                    <div className="shift-time">
                      <strong>{shifts[0].end_time}</strong>
                      <span>Finish</span>
                    </div>
                  </div>

                  <p className="muted small">
                    {shifts[0].shift_name} · {formatDate(shifts[0].shift_date)}
                  </p>
                </>
              ) : (
                <p className="muted">No upcoming shift assigned.</p>
              )}
            </Panel>

            <Panel title="Quick actions">
              <div className="quick-actions">
                <button
                  onClick={() =>
                    notify("Choose Apply for Leave from the sidebar.")
                  }
                >
                  <CalendarCheck />
                  Apply for leave
                </button>

                <button
                  onClick={() => notify("Choose My Payslips from the sidebar.")}
                >
                  <Wallet />
                  View payslip
                </button>

                <button
                  onClick={() =>
                    notify("Choose My Attendance from the sidebar.")
                  }
                >
                  <Clock3 />
                  Attendance history
                </button>
              </div>
            </Panel>
          </div>

          <Panel title="Recent notifications">
            {notifications.length === 0 ? (
              <p className="muted">No recent notifications.</p>
            ) : (
              notifications
                .slice(0, 3)
                .map((item) => (
                  <Notification
                    key={item.id}
                    title={item.title}
                    body={item.message}
                    time={formatDate(item.sent_at || item.created_at)}
                  />
                ))
            )}
          </Panel>
        </>
      )}
    </>
  );
}

function PatientPage({ page, appointments, onBook, notify, user, token }) {
  const [enquiryForm, setEnquiryForm] = useState({
    full_name: user?.fullName || "",
    email: user?.email || "",
    phone: user?.phone || "",
    subject: "",
    message: "",
  });

  const [enquirySubmitting, setEnquirySubmitting] = useState(false);

  const [myEnquiries, setMyEnquiries] = useState([]);
  const openEnquiryCount = myEnquiries.filter(
    (item) => item.enquiry_status === "OPEN",
  ).length;

  const inProgressEnquiryCount = myEnquiries.filter(
    (item) => item.enquiry_status === "IN_PROGRESS",
  ).length;
  const [myEnquiriesLoading, setMyEnquiriesLoading] = useState(false);
  const [myEnquiriesError, setMyEnquiriesError] = useState("");

  const loadMyEnquiries = async () => {
    try {
      setMyEnquiriesLoading(true);
      setMyEnquiriesError("");

      const response = await fetch(`${API_BASE_URL}/api/patient/enquiries`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to load your enquiries.");
      }

      setMyEnquiries(data.enquiries || []);
    } catch (error) {
      setMyEnquiriesError(error.message);
    } finally {
      setMyEnquiriesLoading(false);
    }
  };

  useEffect(() => {
    loadMyEnquiries();
  }, [page, token]);

  const handleEnquirySubmit = async () => {
    if (
      !enquiryForm.full_name.trim() ||
      !enquiryForm.subject.trim() ||
      !enquiryForm.message.trim()
    ) {
      notify("Please complete your name, subject and message.");
      return;
    }

    try {
      setEnquirySubmitting(true);

      const response = await fetch(`${API_BASE_URL}/api/patient/enquiries`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(enquiryForm),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to submit enquiry.");
      }

      notify("Your enquiry has been submitted successfully.");

      setEnquiryForm((previous) => ({
        ...previous,
        subject: "",
        message: "",
      }));
    } catch (error) {
      notify(error.message || "Unable to submit enquiry.");
    } finally {
      setEnquirySubmitting(false);
    }
  };

  if (page === "Book Appointment")
    return (
      <Panel
        title="Request an appointment"
        subtitle="Submit your preferred service and date. The hospital will confirm availability."
      >
        <div className="form-grid">
          <Field label="Full name">
            <input placeholder="Enter your full name" />
          </Field>
          <Field label="Phone number">
            <input placeholder="+254 7XX XXX XXX" />
          </Field>
          <Field label="Service">
            <select>
              <option>General consultation</option>
              <option>Dental consultation</option>
              <option>Maternity services</option>
              <option>Laboratory services</option>
              <option>Pharmacy</option>
            </select>
          </Field>
          <Field label="Preferred date">
            <input type="date" />
          </Field>
        </div>
        <button className="btn btn-primary" onClick={onBook}>
          Continue appointment request
        </button>
        <p className="muted small">
          This prototype does not transmit or book real appointments.
        </p>
      </Panel>
    );
  if (page === "My Appointments")
    return (
      <Panel
        title="My appointment requests"
        action="Request appointment"
        onAction={onBook}
      >
        <div className="appointment-list">
          {appointments.map((a, i) => (
            <div className="appointment-row" key={i}>
              <div className="appointment-icon">
                <CalendarDays />
              </div>
              <div className="appointment-info">
                <strong>{a.service}</strong>
                <span>
                  {a.date} · {a.time}
                </span>
              </div>
              <Status value={a.status} />
            </div>
          ))}
        </div>
      </Panel>
    );
  if (page === "My Profile")
    return (
      <Panel
        title="My Patient Profile"
        subtitle="Your personal information registered with St Teresa Hospital."
      >
        <div className="profile-banner">
          <div className="avatar avatar-large">{getInitials(user)}</div>

          <div>
            <h2>{getDisplayName(user)}</h2>
            <p>Patient / Client</p>
            <span className="status status-green">Account active</span>
          </div>
        </div>

        <div className="detail-grid">
          <Detail label="Full name" value={getDisplayName(user)} />

          <Detail
            label="Email address"
            value={user?.email || user?.login_email || "Not provided"}
          />

          <Detail label="Phone number" value={user?.phone || "Not provided"} />

          <Detail label="Account type" value="Patient / Client" />
        </div>

        <div className="notice">
          <ShieldCheck size={18} />
          Your profile information is associated with your authenticated patient
          account.
        </div>
      </Panel>
    );
  if (page === "Enquiries & Feedback")
    return (
      <>
        <Panel
          title="Contact the hospital"
          subtitle="Send a question or feedback to the St Teresa Hospital team."
        >
          <div className="form-grid">
            <Field label="Full name">
              <input
                value={enquiryForm.full_name}
                onChange={(e) =>
                  setEnquiryForm({
                    ...enquiryForm,
                    full_name: e.target.value,
                  })
                }
                placeholder="Your full name"
              />
            </Field>

            <Field label="Email address">
              <input
                type="email"
                value={enquiryForm.email}
                onChange={(e) =>
                  setEnquiryForm({
                    ...enquiryForm,
                    email: e.target.value,
                  })
                }
                placeholder="Your email"
              />
            </Field>

            <Field label="Phone number">
              <input
                value={enquiryForm.phone}
                onChange={(e) =>
                  setEnquiryForm({
                    ...enquiryForm,
                    phone: e.target.value,
                  })
                }
                placeholder="Your phone number"
              />
            </Field>

            <Field label="Subject">
              <input
                value={enquiryForm.subject}
                onChange={(e) =>
                  setEnquiryForm({
                    ...enquiryForm,
                    subject: e.target.value,
                  })
                }
                placeholder="How can we help?"
              />
            </Field>

            <Field label="Message">
              <textarea
                value={enquiryForm.message}
                onChange={(e) =>
                  setEnquiryForm({
                    ...enquiryForm,
                    message: e.target.value,
                  })
                }
                placeholder="Write your message..."
                rows={5}
              />
            </Field>
          </div>

          <button
            className="btn btn-primary"
            onClick={handleEnquirySubmit}
            disabled={enquirySubmitting}
          >
            {enquirySubmitting ? "Submitting..." : "Submit enquiry"}
          </button>
        </Panel>

        <Panel
          title="My previous enquiries"
          subtitle="Track the progress of questions and feedback you have submitted."
          action="Refresh"
          onAction={loadMyEnquiries}
        >
          {myEnquiriesError && (
            <p className="text-red-600">{myEnquiriesError}</p>
          )}

          {myEnquiriesLoading ? (
            <p>Loading your enquiries...</p>
          ) : myEnquiries.length === 0 ? (
            <p>You have not submitted any enquiries yet.</p>
          ) : (
            <SimpleTable
              headers={["SUBJECT", "MESSAGE", "SUBMITTED", "STATUS"]}
              rows={myEnquiries.map((enquiry) => [
                enquiry.subject,
                <div className="whitespace-normal max-w-xs">
                  {enquiry.message}
                </div>,
                enquiry.created_at
                  ? new Date(enquiry.created_at).toLocaleDateString()
                  : "—",
                enquiry.enquiry_status.replace("_", " "),
              ])}
            />
          )}
        </Panel>
      </>
    );
  if (page === "Hospital Information")
    return (
      <div className="info-grid">
        <div className="info-card">
          <HeartPulse />
          <h3>Our hospital</h3>
          <p>
            St Teresa Hospital provides healthcare services with a commitment to
            trusted, patient-centred care.
          </p>
        </div>
        <div className="info-card">
          <Clock3 />
          <h3>Availability</h3>
          <p>
            Contact the hospital to confirm service hours and appointment
            availability.
          </p>
        </div>
        <div className="info-card">
          <MessageSquare />
          <h3>Get in touch</h3>
          <p>
            Use the Enquiries & Feedback section to send a message to the
            hospital.
          </p>
        </div>
      </div>
    );
  return (
    <>
      <div className="patient-hero">
        <div>
          <span className="eyebrow light">ST TERESA HOSPITAL</span>
          <h2>Your care journey, made simpler.</h2>
          <p>
            Request appointments, check appointment updates and contact our team
            from one place.
          </p>
          <button className="btn btn-primary" onClick={onBook}>
            <CalendarDays size={16} /> Request an appointment
          </button>
        </div>
        <div className="hero-symbol">
          <HeartPulse size={74} />
        </div>
      </div>

      <Stats
        items={[
          [
            "Total enquiries",
            String(myEnquiries.length),
            "All submitted enquiries",
            MessageSquare,
          ],
          [
            "Open enquiries",
            String(openEnquiryCount),
            "Awaiting attention",
            Clock3,
          ],
          [
            "In progress",
            String(inProgressEnquiryCount),
            "Being handled",
            TrendingUp,
          ],
        ]}
      />

      <div className="dashboard-grid"></div>

      <div className="dashboard-grid">
        <Panel title="Upcoming appointments">
          <div className="appointment-list">
            {appointments.slice(0, 2).map((a, i) => (
              <div className="appointment-row" key={i}>
                <div className="appointment-icon">
                  <CalendarDays />
                </div>
                <div className="appointment-info">
                  <strong>{a.service}</strong>
                  <span>
                    {a.date} · {a.time}
                  </span>
                </div>
                <Status value={a.status} />
              </div>
            ))}
          </div>
        </Panel>
        <Panel title="Patient portal services">
          <div className="quick-actions">
            <button onClick={onBook}>
              <CalendarDays />
              Book appointment
            </button>
            <button
              onClick={() => notify("Open My Appointments from the sidebar.")}
            >
              <ClipboardList />
              View appointments
            </button>
            <button
              onClick={() =>
                notify("Open Enquiries & Feedback from the sidebar.")
              }
            >
              <MessageSquare />
              Send an enquiry
            </button>
          </div>
        </Panel>
      </div>
    </>
  );
}

function Stats({ items }) {
  return (
    <div className="stats-grid">
      {items.map(([label, value, sub, Icon]) => (
        <div className="stat-card" key={label}>
          <div className="stat-top">
            <span>{label}</span>
            <div className="stat-icon">
              <Icon size={18} />
            </div>
          </div>
          <strong>{value}</strong>
          <small>{sub}</small>
        </div>
      ))}
    </div>
  );
}
function Panel({
  title,
  subtitle,
  className = "",
  action,
  onAction,
  actionDisabled = false,
  children,
}) {
  return (
    <section className={`panel ${className}`.trim()}>
      <div className="panel-heading">
        <div>
          <h2>{title}</h2>
          {subtitle && <p>{subtitle}</p>}
        </div>
        {action && (
          <button
            className="text-action"
            onClick={onAction}
            disabled={actionDisabled}
          >
            {action}
            <ArrowUpRight size={14} />
          </button>
        )}
      </div>
      {children}
    </section>
  );
}
function SimpleTable({ headers, rows }) {
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            {headers.map((h) => (
              <th key={h}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((v, j) => (
                <td key={j}>
                  {j === r.length - 1 &&
                  [
                    "Present",
                    "On duty",
                    "On leave",
                    "Off shift",
                    "Late",
                    "Scheduled",
                    "Pending",
                    "Approved",
                    "Paid",
                    "Open",
                    "Draft",
                    "Confirmed",
                    "Completed",
                  ].includes(v) ? (
                    <Status value={v} />
                  ) : (
                    v
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
function Status({ value }) {
  const cls = [
    "Present",
    "On duty",
    "Approved",
    "Paid",
    "Confirmed",
    "Completed",
    "Active",
  ].includes(value)
    ? "green"
    : ["Pending", "Late", "Scheduled", "Draft", "On leave", "Open"].includes(
          value,
        )
      ? "orange"
      : "grey";
  return (
    <span className={`status status-${cls}`}>
      <i />
      {value}
    </span>
  );
}
function Field({ label, children }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  );
}
function MoneyRow({ label, value, total }) {
  return (
    <div className={`money-row ${total ? "money-total" : ""}`}>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}
function Detail({ label, value }) {
  return (
    <div className="detail-item">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}
function Notification({ title, body, time }) {
  return (
    <div className="notification-row">
      <div className="notification-bullet" />
      <div>
        <strong>{title}</strong>
        <p>{body}</p>
        <small>{time}</small>
      </div>
    </div>
  );
}

function Modal({ portal, form, setForm, onClose, onSubmit }) {
  const isPatient = portal === "Patient / Client";
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="modal">
        <div className="modal-head">
          <div>
            <h2>{isPatient ? "Request an appointment" : "Add employee"}</h2>
            <p>
              {isPatient
                ? "Enter your details and preferred date."
                : "Create a staff record (demo form)."}
            </p>
          </div>
          <button className="icon-btn" onClick={onClose}>
            <X />
          </button>
        </div>
        <div className="modal-body">
          <Field label={isPatient ? "Full name *" : "Employee full name"}>
            <input
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Full name"
            />
          </Field>
          <Field label={isPatient ? "Phone number *" : "Work email"}>
            <input
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              placeholder={
                isPatient ? "+254 7XX XXX XXX" : "name@stteresahospital.co.ke"
              }
            />
          </Field>
          {isPatient && (
            <>
              <Field label="Service">
                <select
                  value={form.service}
                  onChange={(e) =>
                    setForm({ ...form, service: e.target.value })
                  }
                >
                  <option>General consultation</option>
                  <option>Dental consultation</option>
                  <option>Maternity services</option>
                  <option>Laboratory services</option>
                </select>
              </Field>
              <Field label="Preferred date *">
                <input
                  type="date"
                  value={form.date}
                  onChange={(e) => setForm({ ...form, date: e.target.value })}
                />
              </Field>
            </>
          )}
        </div>
        <div className="modal-actions">
          <button className="btn btn-light" onClick={onClose}>
            Cancel
          </button>
          <button className="btn btn-primary" onClick={onSubmit}>
            {isPatient ? "Submit request" : "Save employee"}
          </button>
        </div>
      </div>
    </div>
  );
}

export default App;
