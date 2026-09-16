"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import "./results.css";

export default function ResultsPage() {
  const params = useParams();
  const router = useRouter();

  const scanId = params?.id;

  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!scanId) return;

    async function fetchResult() {
      try {
        setLoading(true);
        setError("");

        const response = await fetch(`/api/scans/${scanId}`, {
          method: "GET",
          credentials: "include",
        });

        const data = await response.json();

        if (!response.ok) {
          setError(data.message || "Failed to load scan result.");
          return;
        }

        setResult(data.scan || data.result);
      } catch (error) {
        console.error("Results fetch error:", error);

        setError("Something went wrong while loading the result.");
      } finally {
        setLoading(false);
      }
    }

    fetchResult();
  }, [scanId]);

  // --------------------------------------------------
  // Loading
  // --------------------------------------------------

  if (loading) {
    return (
      <main className="results-page">
        <div className="results-container">
          <div className="results-loading">
            <div className="loading-spinner"></div>

            <h2>Loading scan result...</h2>

            <p>Please wait while we retrieve the document analysis.</p>
          </div>
        </div>
      </main>
    );
  }

  // --------------------------------------------------
  // Error
  // --------------------------------------------------

  if (error || !result) {
    return (
      <main className="results-page">
        <div className="results-container">
          <div className="results-error">
            <div className="error-icon">!</div>

            <h2>Unable to load result</h2>

            <p>{error || "The scan result could not be found."}</p>

            <button
              className="secondary-button"
              onClick={() => router.push("/dashboard")}
            >
              Back to Dashboard
            </button>
          </div>
        </div>
      </main>
    );
  }
  const extractedData = result.extractedData || {};

  const identity = extractedData.identity || {};

  const identityValidation = extractedData.identityValidation || {};

  const detectedIssues = result.detectedIssues || [];

  const riskScore = Number(result.riskScore) || 0;

  const ocrConfidence = extractedData.ocrConfidence;

  const status = result.status || "unknown";

  // --------------------------------------------------
  // Helpers
  // --------------------------------------------------

  function getStatusLabel() {
    if (status === "verified") {
      return "Verified";
    }

    if (status === "suspicious") {
      return "Suspicious";
    }

    if (status === "fake") {
      return "High Risk";
    }

    return "Unknown";
  }

  function getRiskLabel() {
    if (riskScore >= 70) {
      return "High Risk";
    }

    if (riskScore >= 35) {
      return "Moderate Risk";
    }

    return "Low Risk";
  }

  function formatFileSize(size) {
    if (!size) return "Unknown";

    if (size < 1024) {
      return `${size} B`;
    }

    if (size < 1024 * 1024) {
      return `${(size / 1024).toFixed(2)} KB`;
    }

    return `${(size / (1024 * 1024)).toFixed(2)} MB`;
  }

  function formatDate(date) {
    if (!date) return "Unknown";

    return new Date(date).toLocaleString();
  }

  function displayValue(value) {
    if (value === null || value === undefined || value === "") {
      return "Not detected";
    }

    return value;
  }

  // --------------------------------------------------
  // Page
  // --------------------------------------------------

  return (
    <main className="results-page">
      <div className="results-container">
        {/* ==========================================
            Header
        ========================================== */}

        <div className="results-header">
          <div>
            <button
              className="back-button"
              onClick={() => router.push("/dashboard")}
            >
              ← Back to Dashboard
            </button>

            <h1>Document Scan Result</h1>

            <p>Automated identity-document screening results</p>
          </div>
        </div>

        {/* ==========================================
            Main Status
        ========================================== */}

        <section className="result-status-card">
          <div className="status-left">
            <div className={`status-icon ${status}`}>
              {status === "verified" && "✓"}
              {status === "suspicious" && "!"}
              {status === "fake" && "!"}
            </div>

            <div>
              <span className="section-label">Detection Status</span>

              <h2>{getStatusLabel()}</h2>

              <p>{result.analysis || "No analysis available."}</p>
            </div>
          </div>

          <div className="risk-score">
            <span>Risk Score</span>

            <strong>{riskScore}</strong>

            <small>/ 100</small>
          </div>
        </section>

        {/* ==========================================
            Risk Score
        ========================================== */}

        <section className="result-card">
          <div className="card-header">
            <div>
              <h2>Risk Assessment</h2>

              <p>Current automated screening assessment</p>
            </div>

            <span className={`risk-label ${status}`}>{getRiskLabel()}</span>
          </div>

          <div className="risk-bar-container">
            <div className="risk-bar-background">
              <div
                className={`risk-bar ${status}`}
                style={{
                  width: `${riskScore}%`,
                }}
              ></div>
            </div>

            <div className="risk-scale">
              <span>0</span>
              <span>35</span>
              <span>70</span>
              <span>100</span>
            </div>
          </div>

          <div className="risk-explanation">
            <div>
              <strong>0–34</strong>
              <span>Low risk</span>
            </div>

            <div>
              <strong>35–69</strong>
              <span>Moderate risk</span>
            </div>

            <div>
              <strong>70–100</strong>
              <span>High risk</span>
            </div>
          </div>
        </section>

        {/* ==========================================
            OCR Quality
        ========================================== */}

        <section className="result-card">
          <div className="card-header">
            <div>
              <h2>OCR Quality</h2>

              <p>Quality of text recognition from the uploaded document</p>
            </div>
          </div>

          <div className="ocr-content">
            <div className="ocr-score">
              <strong>
                {ocrConfidence !== null && ocrConfidence !== undefined
                  ? `${ocrConfidence}%`
                  : "N/A"}
              </strong>

              <span>OCR Confidence</span>
            </div>

            <div className="ocr-bar-wrapper">
              <div className="ocr-bar-background">
                <div
                  className="ocr-bar"
                  style={{
                    width: `${Math.min(
                      Math.max(Number(ocrConfidence || 0), 0),
                      100,
                    )}%`,
                  }}
                ></div>
              </div>

              <p>
                OCR confidence represents text-recognition quality. It does not
                determine whether a document is authentic.
              </p>
            </div>
          </div>
        </section>

        {/* ==========================================
            Identity Information
        ========================================== */}

        <section className="result-card">
          <div className="card-header">
            <div>
              <h2>Extracted Identity Information</h2>

              <p>Information detected from the document</p>
            </div>
          </div>

          <div className="identity-grid">
            <div className="identity-item">
              <span>Name</span>

              <strong>{displayValue(identity.name)}</strong>
            </div>

            <div className="identity-item">
              <span>Date of Birth</span>

              <strong>{displayValue(identity.dateOfBirth)}</strong>
            </div>

            <div className="identity-item">
              <span>Gender</span>

              <strong className="capitalize">
                {displayValue(identity.gender)}
              </strong>
            </div>

            <div className="identity-item">
              <span>Document ID</span>

              <strong>{displayValue(identity.documentId)}</strong>
            </div>

            <div className="identity-item identity-full">
              <span>Address</span>

              <strong>{displayValue(identity.address)}</strong>
            </div>
          </div>
        </section>

        {/* ==========================================
            Identity Validation
        ========================================== */}

        <section className="result-card">
          <div className="card-header">
            <div>
              <h2>Identity Validation</h2>

              <p>Basic validation of extracted identity fields</p>
            </div>

            <span
              className={`validation-badge ${
                identityValidation.valid ? "valid" : "invalid"
              }`}
            >
              {identityValidation.valid ? "✓ Valid" : "! Review Required"}
            </span>
          </div>

          {identityValidation.valid ? (
            <div className="validation-success">
              <span>✓</span>

              <p>No basic identity-field validation problems were detected.</p>
            </div>
          ) : (
            <div className="validation-issues">
              {(identityValidation.issues || []).map((item, index) => (
                <div className="validation-issue" key={index}>
                  <span>!</span>

                  <div>
                    <strong>{item.issue}</strong>

                    <small>Risk contribution: +{item.score}</small>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* ==========================================
            Detected Issues
        ========================================== */}

        <section className="result-card">
          <div className="card-header">
            <div>
              <h2>Detected Issues</h2>

              <p>Indicators found during automated screening</p>
            </div>

            <span className="issue-count">{detectedIssues.length}</span>
          </div>

          {detectedIssues.length === 0 ? (
            <div className="no-issues">
              <span>✓</span>

              <p>
                No suspicious indicators were detected by the current checks.
              </p>
            </div>
          ) : (
            <div className="issues-list">
              {detectedIssues.map((issue, index) => (
                <div className="issue-item" key={index}>
                  <span>!</span>

                  <p>{issue}</p>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* ==========================================
            Document Information
        ========================================== */}

        <section className="result-card">
          <div className="card-header">
            <div>
              <h2>Document Information</h2>

              <p>Uploaded document details</p>
            </div>
          </div>

          <div className="document-grid">
            <div className="document-item">
              <span>File Name</span>

              <strong>{displayValue(extractedData.fileName)}</strong>
            </div>

            <div className="document-item">
              <span>File Type</span>

              <strong>{displayValue(extractedData.fileType)}</strong>
            </div>

            <div className="document-item">
              <span>File Size</span>

              <strong>{formatFileSize(extractedData.fileSize)}</strong>
            </div>

            <div className="document-item">
              <span>Extraction Method</span>

              <strong>{displayValue(extractedData.extractionMethod)}</strong>
            </div>

            <div className="document-item">
              <span>Text Length</span>

              <strong>{extractedData.textLength ?? "0"} characters</strong>
            </div>

            <div className="document-item">
              <span>Scan Date</span>

              <strong>{formatDate(result.createdAt)}</strong>
            </div>
          </div>
        </section>

        {/* ==========================================
            Extracted Text
        ========================================== */}

        <section className="result-card">
          <div className="card-header">
            <div>
              <h2>Extracted Text</h2>

              <p>Raw text returned by the document extraction system</p>
            </div>
          </div>

          <div className="extracted-text">
            {extractedData.extractedText || "No text was extracted."}
          </div>
        </section>

        {/* ==========================================
            Disclaimer
        ========================================== */}

        <div className="results-disclaimer">
          <strong>Important:</strong>

          <p>
            This result is an automated screening assessment based on OCR,
            extracted information and predefined detection rules. A Verified
            result does not establish that a document is genuinely issued or
            authentic, and a suspicious result does not by itself prove fraud.
            Additional verification may be required.
          </p>
        </div>

        {/* ==========================================
            Bottom Actions
        ========================================== */}

        <div className="results-actions">
          <button
            className="secondary-button"
            onClick={() => router.push("/dashboard")}
          >
            Dashboard
          </button>

          <button
            className="primary-button"
            onClick={() => router.push("/upload")}
          >
            Scan Another Document
          </button>
        </div>
      </div>
    </main>
  );
}
