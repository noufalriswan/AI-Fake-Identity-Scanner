"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import "./upload.css";

export default function UploadPage() {
  const router = useRouter();

  const [selectedFile, setSelectedFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  function handleFileChange(event) {
    const file = event.target.files?.[0];

    setError("");
    setSuccess("");

    if (!file) {
      setSelectedFile(null);
      return;
    }

    const allowedTypes = [
      "application/pdf",
      "application/msword",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "image/jpeg",
      "image/png",
    ];

    if (!allowedTypes.includes(file.type)) {
      setError(
        "Unsupported file format. Please upload PDF, DOC, DOCX, JPG or PNG."
      );
      setSelectedFile(null);
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setError("File size must not exceed 10 MB.");
      setSelectedFile(null);
      return;
    }

    setSelectedFile(file);
  }

  async function handleUploadAndScan(event) {
    event.preventDefault();

    if (!selectedFile) {
      setError("Please select a document first.");
      return;
    }

    try {
      setLoading(true);
      setError("");
      setSuccess("");

      // --------------------------------
      // STEP 1: Upload document
      // --------------------------------

      const formData = new FormData();

      formData.append("file", selectedFile);

      const uploadResponse = await fetch(
        "/api/documents/upload",
        {
          method: "POST",
          credentials: "include",
          body: formData,
        }
      );

      const uploadData =
        await uploadResponse.json();

      if (!uploadResponse.ok) {
        setError(
          uploadData.message ||
            "Document upload failed."
        );
        return;
      }

      const documentId =
        uploadData.document?.id;

      if (!documentId) {
        setError(
          "Document uploaded, but document ID was not returned."
        );
        return;
      }

      setSuccess(
        "Document uploaded. Starting AI analysis..."
      );

      // --------------------------------
      // STEP 2: Create scan
      // --------------------------------

      const scanResponse = await fetch(
        "/api/scans/create",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          credentials: "include",
          body: JSON.stringify({
            documentId,
          }),
        }
      );

      const scanData =
        await scanResponse.json();

      if (!scanResponse.ok) {
        setError(
          scanData.message ||
            "Document scanning failed."
        );
        return;
      }

      const scanId =
        scanData.scan?.id;

      if (!scanId) {
        setError(
          "Scan completed, but scan ID was not returned."
        );
        return;
      }

      // --------------------------------
      // STEP 3: Open results page
      // --------------------------------

      router.push(`/results/${scanId}`);
    } catch (error) {
      console.error(
        "Upload and scan error:",
        error
      );

      setError(
        "Something went wrong. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="upload-page">
      <div className="upload-container">

        <div className="upload-card">

          <div className="upload-header">
            <h1>AI Identity Detection</h1>

            <p>
              Upload a document to analyze
              its authenticity.
            </p>
          </div>

          <form
            className="upload-form"
            onSubmit={handleUploadAndScan}
          >

            <div className="upload-box">

              <label
                htmlFor="document"
                className="upload-label"
              >
                Select Document
              </label>

              <input
                id="document"
                type="file"
                accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
                onChange={handleFileChange}
                disabled={loading}
              />

              <p className="upload-help">
                PDF, DOC, DOCX, JPG or PNG
                <br />
                Maximum size: 10 MB
              </p>

            </div>

            {selectedFile && (
              <div className="selected-file">

                <strong>
                  Selected File
                </strong>

                <p>
                  {selectedFile.name}
                </p>

                <small>
                  {(
                    selectedFile.size /
                    (1024 * 1024)
                  ).toFixed(2)}{" "}
                  MB
                </small>

              </div>
            )}

            {error && (
              <div className="upload-error">
                {error}
              </div>
            )}

            {success && (
              <div className="upload-success">
                {success}
              </div>
            )}

            <button
              type="submit"
              className="upload-button"
              disabled={
                loading ||
                !selectedFile
              }
            >
              {loading
                ? "Uploading & Analyzing..."
                : "Upload & Scan"}
            </button>

          </form>

        </div>

      </div>
    </main>
  );
}