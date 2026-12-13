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


  /*
  |--------------------------------------------------------------------------
  | LOAD RESULT
  |--------------------------------------------------------------------------
  */

  useEffect(() => {

    if (!scanId) {
      return;
    }


    async function loadResult() {

      try {

        setLoading(true);

        setError("");


        const response =
          await fetch(
            `/api/scans/${scanId}`,
            {
              method: "GET",

              credentials: "include",

              cache: "no-store",
            }
          );


        const data =
          await response.json();


        console.log(
          "RESULT API RESPONSE:",
          data
        );


        if (!response.ok) {

          throw new Error(
            data?.message ||
              "Failed to load scan result"
          );
        }


        /*
         * Your API returns:
         *
         * {
         *   success: true,
         *   scan: {...},
         *   result: {...}
         * }
         */

        const scan =
          data?.scan ||
          data?.result ||
          null;


        if (!scan) {

          throw new Error(
            "Scan result data is missing."
          );
        }


        setResult(scan);

      } catch (error) {

        console.error(
          "Result loading error:",
          error
        );


        setError(
          error?.message ||
            "Failed to load result."
        );

      } finally {

        setLoading(false);
      }
    }


    loadResult();

  }, [scanId]);


  /*
  |--------------------------------------------------------------------------
  | LOADING
  |--------------------------------------------------------------------------
  */

  if (loading) {

    return (
      <main className="results-page">

        <div className="results-loading">

          <div className="loading-spinner"></div>

          <h2>
            Loading scan result...
          </h2>

          <p>
            Please wait while we load the document analysis.
          </p>

        </div>

      </main>
    );
  }


  /*
  |--------------------------------------------------------------------------
  | ERROR
  |--------------------------------------------------------------------------
  */

  if (error) {

    return (
      <main className="results-page">

        <div className="results-error">

          <h2>
            Unable to load result
          </h2>

          <p>
            {error}
          </p>

          <button
            onClick={() =>
              router.push("/dashboard")
            }
          >
            Back to Dashboard
          </button>

        </div>

      </main>
    );
  }


  if (!result) {

    return null;
  }


  /*
  |--------------------------------------------------------------------------
  | DOCUMENT
  |--------------------------------------------------------------------------
  */

  const document =
    result.documentId &&
    typeof result.documentId === "object"
      ? result.documentId
      : null;


  /*
  |--------------------------------------------------------------------------
  | EXTRACTION
  |--------------------------------------------------------------------------
  */

  const extraction =
    result.extraction || {};


  /*
  |--------------------------------------------------------------------------
  | IDENTITY DATA
  |--------------------------------------------------------------------------
  */

  const identity =
    result.extractedData || {};


  /*
  |--------------------------------------------------------------------------
  | CLASSIFICATION
  |--------------------------------------------------------------------------
  */

  const classification =
    result.documentClassification || {};


  /*
  |--------------------------------------------------------------------------
  | VALIDATION
  |--------------------------------------------------------------------------
  */

  const validation =
    result.identityValidation || {};


  /*
  |--------------------------------------------------------------------------
  | TEXT TAMPERING
  |--------------------------------------------------------------------------
  */

  const textTampering =
    result.textTampering || {};


  /*
  |--------------------------------------------------------------------------
  | VISUAL TAMPERING
  |--------------------------------------------------------------------------
  */

  const visualTampering =
    result.visualTampering || {};


  /*
  |--------------------------------------------------------------------------
  | RISK
  |--------------------------------------------------------------------------
  */

  const riskScore =
    Number(result.riskScore) || 0;


  const riskLevel =
    result.riskLevel ||
    (
      riskScore >= 70
        ? "HIGH"
        : riskScore >= 40
        ? "MEDIUM"
        : "LOW"
    );


  /*
  |--------------------------------------------------------------------------
  | STATUS
  |--------------------------------------------------------------------------
  */

  const status =
    result.status || "verified";


  /*
  |--------------------------------------------------------------------------
  | STATUS TEXT
  |--------------------------------------------------------------------------
  */

  const statusText =
    status === "fake"
      ? "FAKE"
      : status === "suspicious"
      ? "SUSPICIOUS"
      : "VERIFIED";


  /*
  |--------------------------------------------------------------------------
  | STATUS CLASS
  |--------------------------------------------------------------------------
  */

  const statusClass =
    status === "fake"
      ? "danger"
      : status === "suspicious"
      ? "warning"
      : "success";


  /*
  |--------------------------------------------------------------------------
  | TAMPERING
  |--------------------------------------------------------------------------
  */

  const tamperingDetected =
    textTampering?.tampered === true ||
    visualTampering?.tampered === true;


  /*
  |--------------------------------------------------------------------------
  | DETECTED ISSUES
  |--------------------------------------------------------------------------
  */

  const detectedIssues =
    Array.isArray(
      result.detectedIssues
    )
      ? result.detectedIssues
      : [];


  /*
  |--------------------------------------------------------------------------
  | RISK REASONS
  |--------------------------------------------------------------------------
  */

  const riskReasons =
    Array.isArray(
      result.riskReasons
    )
      ? result.riskReasons
      : [];


  /*
  |--------------------------------------------------------------------------
  | OCR CONFIDENCE
  |--------------------------------------------------------------------------
  */

  const ocrConfidence =
    extraction.ocrConfidence;


  /*
  |--------------------------------------------------------------------------
  | TEXT
  |--------------------------------------------------------------------------
  */

  const extractedText =
    result.extractedText ||
    "";


  /*
  |--------------------------------------------------------------------------
  | FORMAT DATE
  |--------------------------------------------------------------------------
  */

  function formatDate(date) {

    if (!date) {
      return "Not available";
    }

    try {

      return new Date(
        date
      ).toLocaleString();

    } catch {

      return "Not available";
    }
  }


  /*
  |--------------------------------------------------------------------------
  | FORMAT FILE SIZE
  |--------------------------------------------------------------------------
  */

  function formatFileSize(bytes) {

    if (!bytes) {
      return "Unknown";
    }


    if (bytes < 1024) {
      return `${bytes} B`;
    }


    if (bytes < 1024 * 1024) {

      return `${(
        bytes / 1024
      ).toFixed(2)} KB`;
    }


    return `${(
      bytes /
      (1024 * 1024)
    ).toFixed(2)} MB`;
  }


  /*
  |--------------------------------------------------------------------------
  | PAGE
  |--------------------------------------------------------------------------
  */

  return (

    <main className="results-page">

      <div className="results-container">


        {/* ============================================================
            HEADER
        ============================================================ */}

        <section className="results-header">

          <div>

            <p className="results-eyebrow">
              AI DOCUMENT ANALYSIS
            </p>

            <h1>
              Scan Result
            </h1>

            <p>
              Automated identity document screening result
            </p>

          </div>


          <button
            className="back-button"
            onClick={() =>
              router.push("/dashboard")
            }
          >
            ← Dashboard
          </button>

        </section>


        {/* ============================================================
            MAIN RESULT
        ============================================================ */}

        <section className="result-summary">

          <div className="result-status">

            <span
              className={`status-badge ${statusClass}`}
            >
              {statusText}
            </span>


            <h2>
              {tamperingDetected
                ? "Possible document tampering detected"
                : status === "suspicious"
                ? "Suspicious indicators detected"
                : "No strong tampering indicators detected"}
            </h2>


            <p>
              {result.analysis ||
                "Automated analysis completed."}
            </p>

          </div>


          <div className="risk-box">

            <div className="risk-top">

              <span>
                Risk Score
              </span>

              <strong>
                {riskScore}
                <small>
                  /100
                </small>
              </strong>

            </div>


            <div className="risk-bar">

              <div
                className={`risk-fill ${riskLevel.toLowerCase()}`}
                style={{
                  width: `${riskScore}%`,
                }}
              />

            </div>


            <div className="risk-level">

              <span>
                Risk Level
              </span>

              <strong
                className={
                  riskLevel.toLowerCase()
                }
              >
                {riskLevel}
              </strong>

            </div>

          </div>

        </section>


        {/* ============================================================
            TAMPERING ALERT
        ============================================================ */}

        {tamperingDetected && (

          <section className="tampering-alert">

            <div className="alert-icon">
              ⚠
            </div>

            <div>

              <h3>
                HIGH RISK — TAMPERING DETECTED
              </h3>

              <p>
                The automated analysis detected
                indicators of possible document
                manipulation. Manual verification
                is recommended.
              </p>

            </div>

          </section>

        )}


        {/* ============================================================
            IDENTITY INFORMATION
        ============================================================ */}

        <section className="result-card">

          <div className="card-header">

            <div>

              <h2>
                Extracted Identity Information
              </h2>

              <p>
                Information extracted from the uploaded document
              </p>

            </div>

          </div>


          <div className="identity-grid">


            <InfoItem
              label="Name"
              value={
                identity.name ||
                "Not detected"
              }
            />


            <InfoItem
              label="Date of Birth"
              value={
                identity.dateOfBirth ||
                "Not detected"
              }
            />


            <InfoItem
              label="Gender"
              value={
                identity.gender ||
                "Not detected"
              }
            />


            <InfoItem
              label="Father Name"
              value={
                identity.fatherName ||
                "Not detected"
              }
            />


            <InfoItem
              label="Mother Name"
              value={
                identity.motherName ||
                "Not detected"
              }
            />


            <InfoItem
              label="Document ID"
              value={
                identity.idNumber ||
                "Not detected"
              }
            />


            <InfoItem
              label="Address"
              value={
                identity.address ||
                "Not detected"
              }
              wide
            />

          </div>

        </section>


        {/* ============================================================
            DOCUMENT CLASSIFICATION
        ============================================================ */}

        <section className="result-card">

          <div className="card-header">

            <div>

              <h2>
                Document Classification
              </h2>

              <p>
                Detected identity document type
              </p>

            </div>

          </div>


          <div className="classification-grid">

            <InfoItem
              label="Document Type"
              value={
                classification.type ||
                "Not detected"
              }
            />


            <InfoItem
              label="Classification Confidence"
              value={
                classification.confidence !==
                undefined &&
                classification.confidence !==
                null
                  ? `${classification.confidence}%`
                  : "Not available"
              }
            />

          </div>

        </section>


        {/* ============================================================
            EXTRACTION INFORMATION
        ============================================================ */}

        <section className="result-card">

          <div className="card-header">

            <div>

              <h2>
                Text Extraction
              </h2>

              <p>
                Information about the extraction process
              </p>

            </div>

          </div>


          <div className="extraction-grid">

            <InfoItem
              label="Extraction Method"
              value={
                extraction.method ||
                "Not detected"
              }
            />


            <InfoItem
              label="Text Length"
              value={
                extraction.textLength !==
                undefined
                  ? `${extraction.textLength} characters`
                  : `${extractedText.length} characters`
              }
            />


            <InfoItem
              label="Page Count"
              value={
                extraction.pageCount ??
                document?.pageCount ??
                "Not available"
              }
            />


            <InfoItem
              label="OCR Quality"
              value={
                ocrConfidence !==
                null &&
                ocrConfidence !==
                undefined
                  ? `${ocrConfidence}%`
                  : "Native PDF text"
              }
            />

          </div>


          {extraction.extractionError && (

            <div className="extraction-error">

              ⚠ {extraction.extractionError}

            </div>

          )}

        </section>


        {/* ============================================================
            TEXT TAMPERING
        ============================================================ */}

        <section className="result-card">

          <div className="card-header">

            <div>

              <h2>
                Text Tampering Analysis
              </h2>

              <p>
                Checks for inconsistent identity information
              </p>

            </div>


            <span
              className={
                textTampering.tampered
                  ? "analysis-badge danger"
                  : "analysis-badge success"
              }
            >
              {textTampering.tampered
                ? "TAMPERING DETECTED"
                : "NO TAMPERING DETECTED"}
            </span>

          </div>


          {textTampering.tampered ? (

            <div className="tampering-details">

              <div className="tampering-item">

                <span>
                  Name inconsistency
                </span>

                <strong>
                  {textTampering.nameTampered
                    ? "Detected"
                    : "Not detected"}
                </strong>

              </div>


              <div className="tampering-item">

                <span>
                  DOB inconsistency
                </span>

                <strong>
                  {textTampering.dobTampered
                    ? "Detected"
                    : "Not detected"}
                </strong>

              </div>


              <div className="tampering-item">

                <span>
                  Father name inconsistency
                </span>

                <strong>
                  {textTampering.fatherNameTampered
                    ? "Detected"
                    : "Not detected"}
                </strong>

              </div>


              <div className="tampering-item">

                <span>
                  ID number inconsistency
                </span>

                <strong>
                  {textTampering.idNumberTampered
                    ? "Detected"
                    : "Not detected"}
                </strong>

              </div>

            </div>

          ) : (

            <div className="success-message">

              ✓ No text-level identity inconsistencies
              were detected.

            </div>

          )}

        </section>


        {/* ============================================================
            VISUAL TAMPERING
        ============================================================ */}

        <section className="result-card">

          <div className="card-header">

            <div>

              <h2>
                Visual Tampering Analysis
              </h2>

              <p>
                Image-level document manipulation screening
              </p>

            </div>


            <span
              className={
                visualTampering.tampered
                  ? "analysis-badge danger"
                  : "analysis-badge success"
              }
            >
              {visualTampering.tampered
                ? "TAMPERING DETECTED"
                : "NO TAMPERING DETECTED"}
            </span>

          </div>


          <div className="visual-analysis-grid">

            <InfoItem
              label="Visual Risk Score"
              value={
                visualTampering.riskScore !==
                undefined
                  ? `${visualTampering.riskScore}/100`
                  : "0/100"
              }
            />


            <InfoItem
              label="Analysis Status"
              value={
                visualTampering.tampered
                  ? "Possible manipulation"
                  : "No strong anomaly"
              }
            />

          </div>


          {Array.isArray(
            visualTampering.issues
          ) &&
            visualTampering.issues.length >
              0 && (

              <div className="issue-list">

                {visualTampering.issues.map(
                  (issue, index) => (

                    <div
                      className="issue-item"
                      key={index}
                    >
                      ⚠ {issue}
                    </div>

                  )
                )}

              </div>

            )}

        </section>


        {/* ============================================================
            IDENTITY VALIDATION
        ============================================================ */}

        <section className="result-card">

          <div className="card-header">

            <div>

              <h2>
                Identity Validation
              </h2>

              <p>
                Basic validation of extracted identity fields
              </p>

            </div>


            <span
              className={
                validation.valid
                  ? "analysis-badge success"
                  : "analysis-badge warning"
              }
            >
              {validation.valid
                ? "VALID"
                : "REVIEW REQUIRED"}
            </span>

          </div>


          {Array.isArray(
            validation.issues
          ) &&
            validation.issues.length >
              0 ? (

            <div className="issue-list">

              {validation.issues.map(
                (issue, index) => (

                  <div
                    className="issue-item"
                    key={index}
                  >
                    ⚠ {issue}
                  </div>

                )
              )}

            </div>

          ) : (

            <div className="success-message">

              ✓ All required extracted identity
              fields passed the basic validation checks.

            </div>

          )}

        </section>


        {/* ============================================================
            DETECTED ISSUES
        ============================================================ */}

        <section className="result-card">

          <div className="card-header">

            <div>

              <h2>
                Detected Issues
              </h2>

              <p>
                Indicators found during automated screening
              </p>

            </div>


            <span className="issue-count">

              {detectedIssues.length}

            </span>

          </div>


          {detectedIssues.length >
          0 ? (

            <div className="issue-list">

              {detectedIssues.map(
                (issue, index) => (

                  <div
                    className="issue-item"
                    key={index}
                  >
                    ⚠ {issue}
                  </div>

                )
              )}

            </div>

          ) : (

            <div className="success-message">

              ✓ No suspicious indicators were
              detected by the current checks.

            </div>

          )}

        </section>


        {/* ============================================================
            RISK REASONS
        ============================================================ */}

        {riskReasons.length >
          0 && (

          <section className="result-card">

            <div className="card-header">

              <div>

                <h2>
                  Risk Analysis
                </h2>

                <p>
                  Signals contributing to the risk assessment
                </p>

              </div>

            </div>


            <div className="risk-reasons">

              {riskReasons.map(
                (reason, index) => (

                  <div
                    className="risk-reason"
                    key={index}
                  >

                    <span>
                      {index + 1}
                    </span>

                    <p>
                      {reason}
                    </p>

                  </div>

                )
              )}

            </div>

          </section>

        )}


        {/* ============================================================
            DOCUMENT INFORMATION
        ============================================================ */}

        <section className="result-card">

          <div className="card-header">

            <div>

              <h2>
                Document Information
              </h2>

              <p>
                Uploaded document details
              </p>

            </div>

          </div>


          <div className="document-grid">

            <InfoItem
              label="File Name"
              value={
                document?.fileName ||
                "Not detected"
              }
            />


            <InfoItem
              label="File Type"
              value={
                document?.fileType ||
                "Not detected"
              }
            />


            <InfoItem
              label="File Size"
              value={
                formatFileSize(
                  document?.fileSize
                )
              }
            />


            <InfoItem
              label="Extraction Method"
              value={
                extraction.method ||
                "Not detected"
              }
            />


            <InfoItem
              label="Text Length"
              value={
                `${extractedText.length} characters`
              }
            />


            <InfoItem
              label="Scan Date"
              value={
                formatDate(
                  result.createdAt
                )
              }
            />

          </div>

        </section>


        {/* ============================================================
            EXTRACTED TEXT
        ============================================================ */}

        <section className="result-card">

          <div className="card-header">

            <div>

              <h2>
                Extracted Text
              </h2>

              <p>
                Text extracted from the uploaded document
              </p>

            </div>

          </div>


          {extractedText ? (

            <pre className="extracted-text">

              {extractedText}

            </pre>

          ) : (

            <div className="empty-text">

              No text was extracted from this document.

            </div>

          )}

        </section>


        {/* ============================================================
            DISCLAIMER
        ============================================================ */}

        <section className="results-disclaimer">

          <strong>
            Important:
          </strong>

          <span>
            This automated analysis is a screening
            system. A verified result does not prove
            that a document is genuine, and a tampering
            result indicates possible manipulation that
            should be manually reviewed.
          </span>

        </section>


        {/* ============================================================
            BUTTONS
        ============================================================ */}

        <div className="results-actions">

          <button
            onClick={() =>
              router.push("/dashboard")
            }
          >
            ← Dashboard
          </button>


          <button
            onClick={() =>
              router.push("/upload")
            }
          >
            Scan Another Document
          </button>

        </div>


      </div>

    </main>
  );
}


/* =========================================================================
   INFO ITEM
   ========================================================================= */

function InfoItem({
  label,
  value,
  wide = false,
}) {

  return (

    <div
      className={
        wide
          ? "info-item wide"
          : "info-item"
      }
    >

      <span>
        {label}
      </span>

      <strong>
        {value}
      </strong>

    </div>

  );
}