import React, { useEffect, useState } from "react";

const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

export default function CandidatePortal() {
  const [vacancies, setVacancies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedVacancy, setSelectedVacancy] = useState(null);
  const [applicantForm, setApplicantForm] = useState({
    full_name: "",
    email: "",
    phone: "",
    qualifications: "",
  });
  const [resumeFile, setResumeFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [applicationMessage, setApplicationMessage] = useState("");

  useEffect(() => {
    async function loadVacancies() {
      try {
        setLoading(true);
        setError("");

        const response = await fetch(
          `${API_BASE_URL}/api/public/recruitment/vacancies`,
        );

        const data = await response.json().catch(() => ({}));

        if (!response.ok) {
          throw new Error(data.message || "Unable to load vacancies.");
        }

        setVacancies(data.vacancies || []);
      } catch (err) {
        setError(err.message || "Something went wrong.");
      } finally {
        setLoading(false);
      }
    }

    loadVacancies();
  }, []);

  async function submitApplication(event) {
    event.preventDefault();

    if (!selectedVacancy || submitting) return;

    if (!resumeFile) {
      setApplicationMessage("Please attach your CV.");
      return;
    }

    if (resumeFile.size > 5 * 1024 * 1024) {
      setApplicationMessage("Your CV must not exceed 5 MB.");
      return;
    }

    const formData = new FormData();

    formData.append("job_opening_id", selectedVacancy.id);
    formData.append("full_name", applicantForm.full_name);
    formData.append("email", applicantForm.email);
    formData.append("phone", applicantForm.phone);
    formData.append("qualifications", applicantForm.qualifications);
    formData.append("resume", resumeFile);

    setSubmitting(true);
    setApplicationMessage("");

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/public/recruitment/applications`,
        {
          method: "POST",
          body: formData,
        },
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.message || "Application submission failed.");
      }

      setApplicationMessage(
        "Your application has been submitted successfully!",
      );

      setApplicantForm({
        full_name: "",
        email: "",
        phone: "",
        qualifications: "",
      });

      setResumeFile(null);
    } catch (error) {
      setApplicationMessage(error.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800">
      <header className="bg-[#102A43] px-6 py-5 text-white">
        <div className="mx-auto flex max-w-6xl items-center gap-4">
          <img
            src="/st-teresa-logo.png"
            alt="St Teresa Hospital"
            className="h-14 w-14 rounded-full bg-white object-contain p-1"
          />
          <div>
            <h1 className="text-xl font-bold">St Teresa Hospital</h1>
            <p className="text-sm text-slate-200">Careers and Recruitment</p>
          </div>
        </div>
      </header>

      <section className="bg-[#102A43] px-6 pb-16 pt-12 text-center text-white">
        <h2 className="text-3xl font-bold md:text-4xl">
          Build Your Career With Us
        </h2>
        <p className="mx-auto mt-4 max-w-2xl text-slate-200">
          Explore career opportunities at St Teresa Hospital and take the next
          step in your professional journey.
        </p>
      </section>

      <main className="mx-auto max-w-6xl px-6 py-12">
        {selectedVacancy && (
          <section className="mb-10 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-6 flex items-center justify-between">
              <div>
                <h2 className="text-2xl font-bold text-[#102A43]">
                  Job Application
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Applying for: {selectedVacancy.job_title}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setSelectedVacancy(null)}
                className="rounded-lg border px-4 py-2 text-sm"
              >
                Cancel
              </button>
            </div>

            <form
              onSubmit={submitApplication}
              className="grid gap-5 md:grid-cols-2"
            >
              <div>
                <label className="mb-2 block text-sm font-medium">
                  Full Name
                </label>
                <input
                  required
                  value={applicantForm.full_name}
                  onChange={(event) =>
                    setApplicantForm({
                      ...applicantForm,
                      full_name: event.target.value,
                    })
                  }
                  className="w-full rounded-lg border p-3"
                  placeholder="Enter your full name"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium">
                  Email Address
                </label>
                <input
                  required
                  type="email"
                  value={applicantForm.email}
                  onChange={(event) =>
                    setApplicantForm({
                      ...applicantForm,
                      email: event.target.value,
                    })
                  }
                  className="w-full rounded-lg border p-3"
                  placeholder="Enter your email"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium">
                  Phone Number
                </label>
                <input
                  required
                  type="tel"
                  value={applicantForm.phone}
                  onChange={(event) =>
                    setApplicantForm({
                      ...applicantForm,
                      phone: event.target.value,
                    })
                  }
                  className="w-full rounded-lg border p-3"
                  placeholder="Enter your phone number"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium">
                  CV / Resume
                </label>
                <input
                  required
                  type="file"
                  accept=".pdf,.doc,.docx"
                  onChange={(event) =>
                    setResumeFile(event.target.files?.[0] || null)
                  }
                  className="w-full rounded-lg border p-2"
                />
                <p className="mt-1 text-xs text-slate-500">
                  Accepted formats: PDF, DOC and DOCX.
                </p>
              </div>

              <div className="md:col-span-2">
                <label className="mb-2 block text-sm font-medium">
                  Qualifications and Experience
                </label>
                <textarea
                  required
                  rows={4}
                  value={applicantForm.qualifications}
                  onChange={(event) =>
                    setApplicantForm({
                      ...applicantForm,
                      qualifications: event.target.value,
                    })
                  }
                  className="w-full rounded-lg border p-3"
                  placeholder="Describe your academic qualifications and relevant experience"
                />
              </div>

              {applicationMessage && (
                <p className="md:col-span-2 rounded-lg bg-blue-50 p-3 text-sm text-blue-800">
                  {applicationMessage}
                </p>
              )}

              <div className="flex gap-3 md:col-span-2">
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-[#102A43] px-6 py-3 font-semibold text-white disabled:opacity-50"
                >
                  {submitting ? "Submitting..." : "Submit Application"}
                </button>
              </div>
            </form>
          </section>
        )}

        <div className="mb-8">
          <h2 className="text-2xl font-bold text-[#102A43]">
            Current Job Opportunities
          </h2>
          <p className="mt-2 text-sm text-slate-500">
            Browse our available vacancies below.
          </p>
        </div>

        {loading && <p className="py-10 text-center">Loading vacancies...</p>}

        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-700">
            {error}
          </div>
        )}

        {!loading && !error && vacancies.length === 0 && (
          <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
            <h3 className="font-semibold">No current vacancies</h3>
            <p className="mt-2 text-sm text-slate-500">
              Please check again later for new opportunities.
            </p>
          </div>
        )}

        <div className="grid gap-6 md:grid-cols-2">
          {vacancies.map((vacancy) => (
            <article
              key={vacancy.id}
              className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
            >
              <h3 className="text-lg font-bold text-[#102A43]">
                {vacancy.job_title}
              </h3>

              <p className="mt-2 text-sm text-slate-500">
                {vacancy.department_name || "St Teresa Hospital"}
              </p>

              <div className="mt-4 flex flex-wrap gap-2 text-xs">
                <span className="rounded-full bg-blue-50 px-3 py-1 text-blue-800">
                  {vacancy.employment_type?.replaceAll("_", " ") ||
                    "Employment"}
                </span>
                <span className="rounded-full bg-orange-50 px-3 py-1 text-orange-800">
                  {vacancy.vacancies} position(s)
                </span>
              </div>

              <p className="mt-4 line-clamp-3 text-sm text-slate-600">
                {vacancy.job_description ||
                  "See the vacancy details for more information."}
              </p>

              <p className="mt-4 text-xs text-slate-500">
                Application deadline:{" "}
                {vacancy.application_deadline
                  ? new Date(vacancy.application_deadline).toLocaleDateString()
                  : "Not specified"}
              </p>

              <button
                type="button"
                onClick={() => {
                  setSelectedVacancy(vacancy);
                  setApplicationMessage("");
                  setApplicantForm({
                    full_name: "",
                    email: "",
                    phone: "",
                    qualifications: "",
                  });
                  setResumeFile(null);
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                className="mt-5 w-full rounded-lg bg-[#F28C28] px-4 py-3 font-semibold text-white hover:opacity-90"
              >
                Apply Now
              </button>
            </article>
          ))}
        </div>
      </main>

      <footer className="bg-[#102A43] px-6 py-6 text-center text-sm text-slate-300">
        © {new Date().getFullYear()} St Teresa Hospital. All rights reserved.
      </footer>
    </div>
  );
}
