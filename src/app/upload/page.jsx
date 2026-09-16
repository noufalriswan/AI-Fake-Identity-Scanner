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

    // Some browsers may not correctly provide the MIME type,
    // so we also check the file extension.
    const extension = file.name
      .split(".")
      .pop()
      ?.toLowerCase();

    const allowedExtensions = [
      "pdf",
      "doc",
      "docx",
      "jpg",
      "jpeg",
      "png",
    ];

    const validType =
      allowedTypes.includes(file.type) ||
      allowedExtensions.includes(extension);

    if (!validType) {
      setError(
        "Unsupported file format. Please upload PDF, DOC, DOCX, JPG, JPEG or PNG."
      );
      setSelectedFile(null);
      return;
    }

    // 10 MB maximum
    if (file.size > 10 * 1024 * 1024) {
      setError("File size must not exceed 10 MB.");
      setSelectedFile(null);
      return;
    }

    setSelectedFile(file);
  }

  function getFileCategory(file) {
    if (!file) return "";

    const extension = file.name
      .split(".")
      .pop()
      ?.toLowerCase();

    if (["jpg", "jpeg", "png"].includes(extension)) {
      return "image";
    }

    if (extension === "pdf") {
      return "pdf";
    }

    if (["doc", "docx"].includes(extension)) {
      return "word";
    }

    return "unknown";
  }

  function getFileIcon(file) {
    const category = getFileCategory(file);

    if (category === "image") return "🖼️";
    if (category === "pdf") return "📄";
    if (category === "word") return "📝";

    return "📁";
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

      // ==========================================
      // STEP 1: Upload document
      // ==========================================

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

      const uploadData = await uploadResponse.json();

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
        "Document uploaded. Starting document analysis..."
      );

      // ==========================================
      // STEP 2: Create scan
      // ==========================================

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

      // ==========================================
      // STEP 3: Open results page
      // ==========================================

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

  function removeFile() {
    setSelectedFile(null);
    setError("");
    setSuccess("");

    const input =
      document.getElementById("document");

    if (input) {
      input.value = "";
    }
  }

  return (
    <main className="upload-page">
      <div className="upload-container">

        <div className="upload-card">

          {/* Header */}
          <div className="upload-header">
            <h1>AI Identity Detection</h1>

            <p>
              Upload an identity document
              to analyze its authenticity.
            </p>
          </div>

          {/* Form */}
          <form
            className="upload-form"
            onSubmit={handleUploadAndScan}
          >

            {/* Upload Box */}
            <div className="upload-box">

              <div className="upload-icon">
                ↑
              </div>

              <h2>
                Upload Identity Document
              </h2>

              <p>
                Choose an identity document
                from your computer.
              </p>

              <p className="file-info">
                Supported formats:
                <br />
                <strong>
                  JPG, JPEG, PNG, PDF, DOC, DOCX
                </strong>
                <br />
                Maximum size: 10 MB
              </p>

              <label
                htmlFor="document"
                className="choose-button"
              >
                Choose File
              </label>

              <input
                id="document"
                type="file"
                accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
                onChange={handleFileChange}
                disabled={loading}
                hidden
              />

            </div>

            {/* Selected File */}
            {selectedFile && (
              <div className="selected-file">

                <div className="file-details">

                  <div className="file-symbol">
                    {getFileIcon(selectedFile)}
                  </div>

                  <div>
                    <h3>
                      {selectedFile.name}
                    </h3>

                    <p>
                      {getFileCategory(
                        selectedFile
                      ).toUpperCase()}{" "}
                      •{" "}
                      {(
                        selectedFile.size /
                        (1024 * 1024)
                      ).toFixed(2)}{" "}
                      MB
                    </p>
                  </div>

                </div>

                <button
                  type="button"
                  className="remove-button"
                  onClick={removeFile}
                  disabled={loading}
                >
                  Remove
                </button>

              </div>
            )}

            {/* Processing Information */}
            {selectedFile && (
              <div className="processing-info">

                <strong>
                  What happens next?
                </strong>

                <p>
                  Your document will be uploaded,
                  scanned and analyzed for identity
                  authenticity.
                </p>

              </div>
            )}

            {/* Error */}
            {error && (
              <div className="error-message">
                {error}
              </div>
            )}

            {/* Success */}
            {success && (
              <div className="success-message">
                {success}
              </div>
            )}

            {/* Upload Button */}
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