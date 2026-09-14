"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import "./results.css";

export default function ResultsPage() {
  const params = useParams();
  const router = useRouter();

  const [scan, setScan] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadResult() {
      try {
        setLoading(true);
        setError("");

        const response = await fetch(
          `/api/scans/${params.id}`,
          {
            method: "GET",
            credentials: "include",
          }
        );

        const data = await response.json();

        if (!response.ok) {
          setError(
            data.message ||
              "Failed to load scan result"
          );
          return;
        }

        setScan(data.scan);
      } catch (error) {
        console.error(
          "Result loading error:",
          error
        );

        setError(
          "Something went wrong while loading the result"
        );
      } finally {
        setLoading(false);
      }
    }

    if (params.id) {
      loadResult();
    }
  }, [params.id]);

  function getStatusClass(status) {
    if (status === "verified") {
      return "result-verified";
    }

    if (status === "suspicious") {
      return "result-suspicious";
    }

    if (status === "fake") {
      return "result-fake";
    }

    return "";
  }

  function getStatusText(status) {
    if (status === "verified") {
      return "Verified";
    }

    if (status === "suspicious") {
      return "Suspicious";
    }

    if (status === "fake") {
      return "Fake Detected";
    }

    return status;
  }

  if (loading) {
    return (
      <main className="results-page">
        <div className="results-container">
          <div className="results-card">
            <p>Loading scan result...</p>
          </div>
        </div>
      </main>
    );
  }

  if (error) {
    return (
      <main className="results-page">
        <div className="results-container">
          <div className="results-card">
            <h1>Unable to Load Result</h1>

            <p className="result-error">
              {error}
            </p>

            <button
              onClick={() => router.push("/dashboard")}
              className="result-button"
            >
              Back to Dashboard
            </button>
          </div>
        </div>
      </main>
    );
  }

  if (!scan) {
    return null;
  }

  return (
    <main className="results-page">
      <div className="results-container">

        {/* Header */}

        <div className="results-header">
          <div>
            <p className="results-label">
              AI Identity Analysis
            </p>

            <h1>Scan Result</h1>
          </div>

          <button
            onClick={() => router.push("/dashboard")}
            className="back-button"
          >
            ← Dashboard
          </button>
        </div>

        {/* Status */}

        <div
          className={`result-status-card ${getStatusClass(
            scan.status
          )}`}
        >
          <div>
            <p className="status-label">
              Detection Status
            </p>

            <h2>
              {getStatusText(scan.status)}
            </h2>
          </div>

          <div className="risk-score">
            <span>Risk Score</span>
            <strong>{scan.riskScore}/100</strong>
          </div>
        </div>

        {/* Document Information */}

        <div className="result-card">
          <h2>Document Information</h2>

          {scan.document ? (
            <div className="result-grid">

              <div className="result-field">
                <span>File Name</span>
                <strong>
                  {scan.document.fileName}
                </strong>
              </div>

              <div className="result-field">
                <span>File Type</span>
                <strong>
                  {scan.document.fileType}
                </strong>
              </div>

              <div className="result-field">
                <span>File Size</span>
                <strong>
                  {(
                    scan.document.fileSize /
                    (1024 * 1024)
                  ).toFixed(2)}{" "}
                  MB
                </strong>
              </div>

              <div className="result-field">
                <span>Document Status</span>
                <strong>
                  {scan.document.status}
                </strong>
              </div>

            </div>
          ) : (
            <p>
              Document information unavailable.
            </p>
          )}
        </div>

        {/* Analysis */}

        <div className="result-card">
          <h2>Analysis</h2>

          <p className="analysis-text">
            {scan.analysis ||
              "No analysis available."}
          </p>
        </div>

        {/* Detected Issues */}

        <div className="result-card">
          <h2>Detected Issues</h2>

          {scan.detectedIssues.length === 0 ? (
            <div className="no-issues">
              ✓ No suspicious issues detected.
            </div>
          ) : (
            <ul className="issues-list">
              {scan.detectedIssues.map(
                (issue, index) => (
                  <li key={index}>
                    {issue}
                  </li>
                )
              )}
            </ul>
          )}
        </div>

        {/* Extracted Data */}

        <div className="result-card">
          <h2>Extracted Data</h2>

          <pre className="extracted-data">
            {JSON.stringify(
              scan.extractedData,
              null,
              2
            )}
          </pre>
        </div>

      </div>
    </main>
  );
}