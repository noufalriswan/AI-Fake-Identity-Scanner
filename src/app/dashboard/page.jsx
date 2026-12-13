"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import "./dashboard.css";

export default function DashboardPage() {
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [dashboard, setDashboard] = useState(null);

  // Fetches dashboard data without touching React state.
  // Returns null when the user was redirected to /login.
  async function requestDashboard() {
    const response = await fetch("/api/dashboard", {
      method: "GET",
      credentials: "include",
      cache: "no-store",
    });

    if (response.status === 401) {
      router.replace("/login");
      return null;
    }

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "Failed to load dashboard");
    }

    return data;
  }

  function handleData(data) {
    if (data) setDashboard(data);
    setLoading(false);
  }

  function handleError(error) {
    console.error("Dashboard loading error:", error);
    setError(error.message || "Unable to load dashboard");
    setLoading(false);
  }

  // Retry button: show the loader again, then refetch.
  function loadDashboard() {
    setLoading(true);
    setError("");
    requestDashboard().then(handleData, handleError);
  }

  useEffect(() => {
    requestDashboard().then(handleData, handleError);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function formatFileSize(bytes) {
    if (!bytes) return "0 B";

    if (bytes < 1024) {
      return `${bytes} B`;
    }

    if (bytes < 1024 * 1024) {
      return `${(bytes / 1024).toFixed(1)} KB`;
    }

    return `${(
      bytes /
      (1024 * 1024)
    ).toFixed(2)} MB`;
  }

  function formatDate(date) {
    if (!date) return "-";

    return new Date(date).toLocaleDateString(
      "en-IN",
      {
        day: "2-digit",
        month: "short",
        year: "numeric",
      }
    );
  }

  function getStatusLabel(status) {
    if (status === "verified") {
      return "Verified";
    }

    if (status === "suspicious") {
      return "Suspicious";
    }

    if (status === "fake") {
      return "Fake";
    }

    return "Unknown";
  }

  if (loading) {
    return (
      <main className="dashboard-page">
        <div className="dashboard-loading">
          Loading dashboard...
        </div>
      </main>
    );
  }

  if (error) {
    return (
      <main className="dashboard-page">
        <div className="dashboard-error">
          <h2>Unable to load dashboard</h2>

          <p>{error}</p>

          <button
            onClick={loadDashboard}
          >
            Try Again
          </button>
        </div>
      </main>
    );
  }

  if (!dashboard) {
    return null;
  }

  const {
    user,
    statistics,
    subscription,
    recentScans,
  } = dashboard;

  const usagePercentage =
    subscription.uploadLimit > 0
      ? Math.min(
          (subscription.uploadsUsed /
            subscription.uploadLimit) *
            100,
          100
        )
      : 0;

  return (
    <main className="dashboard-page">
      <div className="dashboard-container">

        {/* HEADER */}
        <header className="dashboard-header">
          <div>
            <p className="dashboard-label">
              USER DASHBOARD
            </p>

            <h1>
              Welcome, {user.name}
            </h1>

            <p className="dashboard-subtitle">
              Monitor your identity document
              verification activity.
            </p>
          </div>

          <button
            className="upload-top-button"
            onClick={() =>
              router.push("/upload")
            }
          >
            + Upload Document
          </button>
        </header>

        {/* STATISTICS */}
        <section className="stats-grid">

          <div className="stat-card">
            <div className="stat-icon">
              📄
            </div>

            <div>
              <p>Total Documents</p>

              <h2>
                {statistics.totalDocuments}
              </h2>
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-icon">
              ✓
            </div>

            <div>
              <p>Verified</p>

              <h2>
                {statistics.verified}
              </h2>
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-icon">
              !
            </div>

            <div>
              <p>Suspicious</p>

              <h2>
                {statistics.suspicious}
              </h2>
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-icon">
              ⚠
            </div>

            <div>
              <p>Fake Detected</p>

              <h2>
                {statistics.fakeDetected}
              </h2>
            </div>
          </div>

        </section>

        {/* UPLOAD USAGE */}
        <section className="usage-card">

          <div className="usage-header">
            <div>
              <h2>Upload Usage</h2>

              <p>
                {subscription.plan
                  .charAt(0)
                  .toUpperCase() +
                  subscription.plan.slice(1)}{" "}
                plan
              </p>
            </div>

            <strong>
              {subscription.uploadsUsed} /{" "}
              {subscription.uploadLimit}
            </strong>
          </div>

          <div className="progress-background">
            <div
              className="progress-bar"
              style={{
                width: `${usagePercentage}%`,
              }}
            />
          </div>

          <div className="usage-footer">
            <span>
              {subscription.remainingUploads}{" "}
              uploads remaining
            </span>

            {subscription.plan ===
              "free" && (
              <button
                onClick={() =>
                  alert(
                    "Subscription plans will be available soon."
                  )
                }
              >
                Upgrade Plan
              </button>
            )}
          </div>

        </section>

        {/* QUICK ACTION */}
        <section className="quick-upload">

          <div>
            <h2>
              Verify a New Document
            </h2>

            <p>
              Upload an identity document and
              check whether it is genuine,
              suspicious, or potentially fake.
            </p>
          </div>

          <button
            onClick={() =>
              router.push("/upload")
            }
          >
            Upload Document →
          </button>

        </section>

        {/* RECENT SCANS */}
        <section className="recent-section">

          <div className="section-heading">
            <div>
              <h2>Recent Scans</h2>

              <p>
                Your latest document analysis
                results.
              </p>
            </div>
          </div>

          {recentScans.length === 0 ? (
            <div className="empty-state">

              <div className="empty-icon">
                📄
              </div>

              <h3>
                No scans yet
              </h3>

              <p>
                Upload your first document to
                start the identity verification
                process.
              </p>

              <button
                onClick={() =>
                  router.push("/upload")
                }
              >
                Upload Document
              </button>

            </div>
          ) : (
            <div className="scan-list">

              {recentScans.map((scan) => (
                <div
                  className="scan-item"
                  key={scan.id}
                >

                  <div className="scan-file">
                    <div className="scan-file-icon">
                      📄
                    </div>

                    <div>
                      <h3>
                        {scan.fileName}
                      </h3>

                      <p>
                        Scanned{" "}
                        {formatDate(
                          scan.createdAt
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="scan-result">

                    <span
                      className={`status-badge ${scan.status}`}
                    >
                      {getStatusLabel(
                        scan.status
                      )}
                    </span>

                    <span className="risk-score">
                      Risk:{" "}
                      {scan.riskScore}/100
                    </span>

                  </div>

                  <button
                    className="view-button"
                    onClick={() =>
                      router.push(
                        `/results/${scan.id}`
                      )
                    }
                  >
                    View
                  </button>

                </div>
              ))}

            </div>
          )}

        </section>

      </div>
    </main>
  );
}