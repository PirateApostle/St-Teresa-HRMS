import React, { useState } from "react";

const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

export default function VerifyEmail() {
  const [status, setStatus] = useState("ready");
  const [message, setMessage] = useState("");

  const token = new URLSearchParams(window.location.search).get("token");

  async function verifyEmail() {
    if (!token) {
      setStatus("error");
      setMessage("Verification token is missing.");
      return;
    }

    setStatus("loading");

    try {
      const response = await fetch(`${API_BASE_URL}/api/auth/verify-email`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ token }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Email verification failed.");
      }

      setStatus("success");
      setMessage(data.message);
    } catch (error) {
      setStatus("error");
      setMessage(error.message);
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-heading">
          <h1>Verify your email</h1>
          <p>Complete your St Teresa Hospital account verification.</p>
        </div>

        {status === "ready" && (
          <>
            <p>Click below to verify your email address.</p>
            <button type="button" onClick={verifyEmail} className="auth-submit">
              Verify Email Address
            </button>
          </>
        )}

        {status === "loading" && <p>Verifying your email address...</p>}

        {status === "success" && <p>{message}</p>}

        {status === "error" && <p>{message}</p>}

        {status === "success" && <a href="/">Proceed to Login</a>}
      </div>
    </div>
  );
}
