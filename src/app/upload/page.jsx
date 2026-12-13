"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";

import "./upload.css";


export default function UploadPage() {

  const router = useRouter();

  const fileInputRef = useRef(null);


  const [selectedFile, setSelectedFile] =
    useState(null);

  const [uploading, setUploading] =
    useState(false);

  const [message, setMessage] =
    useState("");

  const [error, setError] =
    useState("");

  const [progress, setProgress] =
    useState(0);


  /*
  |--------------------------------------------------------------------------
  | ALLOWED FILE TYPES
  |--------------------------------------------------------------------------
  */

  const allowedTypes = [
    "application/pdf",

    "application/msword",

    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",

    "image/jpeg",

    "image/png",
  ];


  /*
  |--------------------------------------------------------------------------
  | FILE SIZE
  |--------------------------------------------------------------------------
  */

  const MAX_FILE_SIZE =
    10 * 1024 * 1024;


  /*
  |--------------------------------------------------------------------------
  | SELECT FILE
  |--------------------------------------------------------------------------
  */

  function handleFileChange(event) {

    const file =
      event.target.files?.[0];


    if (!file) {
      return;
    }


    setError("");

    setMessage("");

    setProgress(0);


    /*
    | Check file type
    */

    if (
      !allowedTypes.includes(
        file.type
      )
    ) {

      setSelectedFile(null);

      setError(
        "Unsupported file format. Please upload PDF, DOC, DOCX, JPG or PNG."
      );

      return;
    }


    /*
    | Check file size
    */

    if (
      file.size >
      MAX_FILE_SIZE
    ) {

      setSelectedFile(null);

      setError(
        "File size must not exceed 10 MB."
      );

      return;
    }


    setSelectedFile(file);
  }


  /*
  |--------------------------------------------------------------------------
  | FORMAT FILE SIZE
  |--------------------------------------------------------------------------
  */

  function formatFileSize(bytes) {

    if (bytes < 1024) {

      return `${bytes} B`;
    }


    if (
      bytes <
      1024 * 1024
    ) {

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
  | SELECT BUTTON
  |--------------------------------------------------------------------------
  */

  function openFilePicker() {

    if (uploading) {
      return;
    }

    fileInputRef.current?.click();
  }


  /*
  |--------------------------------------------------------------------------
  | REMOVE FILE
  |--------------------------------------------------------------------------
  */

  function removeFile() {

    if (uploading) {
      return;
    }


    setSelectedFile(null);

    setError("");

    setMessage("");

    setProgress(0);


    if (fileInputRef.current) {

      fileInputRef.current.value =
        "";
    }
  }


  /*
  |--------------------------------------------------------------------------
  | UPLOAD + SCAN
  |--------------------------------------------------------------------------
  */

  async function handleUpload() {

    if (!selectedFile) {

      setError(
        "Please select a document first."
      );

      return;
    }


    try {

      setUploading(true);

      setError("");

      setMessage(
        "Uploading document..."
      );

      setProgress(10);


      /*
      |--------------------------------------------------------------------------
      | CREATE FORM DATA
      |--------------------------------------------------------------------------
      */

      const formData =
        new FormData();


      formData.append(
        "file",
        selectedFile
      );


      /*
      |--------------------------------------------------------------------------
      | UPLOAD DOCUMENT
      |--------------------------------------------------------------------------
      */

      console.log(
        "Starting document upload..."
      );


      const uploadResponse =
        await fetch(
          "/api/documents/upload",
          {
            method: "POST",

            credentials: "include",

            body: formData,
          }
        );


      const uploadData =
        await uploadResponse.json();


      console.log(
        "UPLOAD API RESPONSE:",
        uploadData
      );


      /*
      |--------------------------------------------------------------------------
      | UPLOAD ERROR
      |--------------------------------------------------------------------------
      */

      if (!uploadResponse.ok) {

        throw new Error(
          uploadData?.message ||
            "Document upload failed."
        );
      }


      /*
      |--------------------------------------------------------------------------
      | GET DOCUMENT ID
      |--------------------------------------------------------------------------
      */

      const documentId =
        uploadData?.document?.id ||
        uploadData?.document?._id;


      console.log(
        "DOCUMENT ID:",
        documentId
      );


      if (!documentId) {

        throw new Error(
          "Document uploaded, but document ID was not returned."
        );
      }


      setProgress(30);

      setMessage(
        "Document uploaded. Starting document analysis..."
      );


      /*
      |--------------------------------------------------------------------------
      | START SCAN
      |--------------------------------------------------------------------------
      */

      console.log(
        "Starting document scan..."
      );

      console.log(
        "Document ID:",
        documentId
      );


      const scanResponse =
        await fetch(
          "/api/scans/create",
          {
            method: "POST",

            headers: {
              "Content-Type":
                "application/json",
            },

            credentials: "include",

            body: JSON.stringify({
              documentId:
                documentId,
            }),
          }
        );


      /*
      |--------------------------------------------------------------------------
      | READ SCAN RESPONSE
      |--------------------------------------------------------------------------
      */

      const scanData =
        await scanResponse.json();


      console.log(
        "SCAN API RESPONSE:",
        scanData
      );


      /*
      |--------------------------------------------------------------------------
      | SCAN ERROR
      |--------------------------------------------------------------------------
      */

      if (!scanResponse.ok) {

        throw new Error(
          scanData?.message ||
            "Document scanning failed."
        );
      }


      setProgress(90);

      setMessage(
        "Scan completed. Loading results..."
      );


      /*
      |--------------------------------------------------------------------------
      | GET SCAN ID
      |--------------------------------------------------------------------------
      |
      | The API now returns:
      |
      | scanId
      | scan._id
      | result._id
      |
      | We check all three so the frontend
      | works safely with the response.
      |
      */

      const scanId =
        scanData?.scanId ||
        scanData?.scan?._id ||
        scanData?.result?._id;


      console.log(
        "FINAL SCAN ID:",
        scanId
      );


      /*
      |--------------------------------------------------------------------------
      | NO SCAN ID
      |--------------------------------------------------------------------------
      */

      if (!scanId) {

        console.error(
          "Complete scan response:",
          scanData
        );


        throw new Error(
          "Scan completed, but scan ID was not returned."
        );
      }


      /*
      |--------------------------------------------------------------------------
      | SUCCESS
      |--------------------------------------------------------------------------
      */

      console.log(
        "Scan successful."
      );

      console.log(
        "Redirecting to:",
        `/results/${scanId}`
      );


      setProgress(100);


      /*
      |--------------------------------------------------------------------------
      | REDIRECT
      |--------------------------------------------------------------------------
      */

      router.push(
        `/results/${scanId}`
      );


    } catch (error) {

      console.error(
        "Upload/scan error:",
        error
      );


      setError(
        error?.message ||
          "Something went wrong while uploading or scanning the document."
      );


      setMessage("");

      setProgress(0);


    } finally {

      setUploading(false);
    }
  }


  /*
  |--------------------------------------------------------------------------
  | PAGE
  |--------------------------------------------------------------------------
  */

  return (

    <main className="upload-page">

      <div className="upload-container">


        {/* ============================================================
            HEADER
        ============================================================ */}

        <div className="upload-header">

          <button
            className="back-button"
            onClick={() =>
              router.push("/dashboard")
            }
            disabled={uploading}
          >
            ← Dashboard
          </button>


          <h1>
            Upload Document
          </h1>


          <p>
            Upload an identity document for
            AI-powered analysis and tampering
            detection.
          </p>

        </div>


        {/* ============================================================
            UPLOAD CARD
        ============================================================ */}

        <section className="upload-card">


          {/* ==========================================================
              DROP / SELECT AREA
          ========================================================== */}

          {!selectedFile && (

            <div
              className="upload-dropzone"
              onClick={openFilePicker}
            >

              <div className="upload-icon">
                ↑
              </div>


              <h2>
                Select your document
              </h2>


              <p>
                Click here to choose a file
              </p>


              <span>
                PDF, DOC, DOCX, JPG or PNG
              </span>


              <small>
                Maximum file size: 10 MB
              </small>


              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
                onChange={
                  handleFileChange
                }
                hidden
              />

            </div>

          )}


          {/* ==========================================================
              SELECTED FILE
          ========================================================== */}

          {selectedFile && (

            <div className="selected-file">


              <div className="file-icon">

                {selectedFile.type ===
                "application/pdf"
                  ? "PDF"
                  : selectedFile.type.startsWith(
                      "image/"
                    )
                  ? "IMG"
                  : "DOC"}

              </div>


              <div className="file-details">

                <h3>
                  {selectedFile.name}
                </h3>


                <p>
                  {formatFileSize(
                    selectedFile.size
                  )}
                </p>

              </div>


              {!uploading && (

                <button
                  type="button"
                  className="remove-file"
                  onClick={
                    removeFile
                  }
                >
                  ×
                </button>

              )}

            </div>

          )}


          {/* ==========================================================
              ERROR
          ========================================================== */}

          {error && (

            <div className="upload-error">

              <span>
                ⚠
              </span>

              <p>
                {error}
              </p>

            </div>

          )}


          {/* ==========================================================
              MESSAGE
          ========================================================== */}

          {message && (

            <div className="upload-message">

              <span>
                ℹ
              </span>

              <p>
                {message}
              </p>

            </div>

          )}


          {/* ==========================================================
              PROGRESS
          ========================================================== */}

          {uploading && (

            <div className="upload-progress">

              <div className="progress-header">

                <span>
                  Processing
                </span>

                <strong>
                  {progress}%
                </strong>

              </div>


              <div className="progress-track">

                <div
                  className="progress-fill"
                  style={{
                    width:
                      `${progress}%`,
                  }}
                />

              </div>


              <p>

                {progress < 30
                  ? "Uploading document..."
                  : progress < 90
                  ? "Extracting text and analyzing document..."
                  : "Preparing results..."}

              </p>

            </div>

          )}


          {/* ==========================================================
              BUTTONS
          ========================================================== */}

          <div className="upload-actions">


            <button
              type="button"
              className="choose-button"
              onClick={
                openFilePicker
              }
              disabled={uploading}
            >
              Choose File
            </button>


            <button
              type="button"
              className="scan-button"
              onClick={
                handleUpload
              }
              disabled={
                !selectedFile ||
                uploading
              }
            >

              {uploading
                ? "Analyzing..."
                : "Upload & Scan"}

            </button>

          </div>


          {/* ==========================================================
              INFORMATION
          ========================================================== */}

          <div className="upload-information">

            <h3>
              Supported Documents
            </h3>


            <ul>

              <li>
                PDF identity documents
              </li>

              <li>
                Microsoft Word documents
              </li>

              <li>
                JPG / JPEG images
              </li>

              <li>
                PNG images
              </li>

              <li>
                Maximum size: 10 MB
              </li>

            </ul>

          </div>


        </section>


        {/* ============================================================
            PROCESS FLOW
        ============================================================ */}

        <section className="upload-flow">

          <div className="flow-step">

            <div className="flow-number">
              1
            </div>

            <div>

              <h3>
                Upload
              </h3>

              <p>
                Your document is securely
                uploaded.
              </p>

            </div>

          </div>


          <div className="flow-line"></div>


          <div className="flow-step">

            <div className="flow-number">
              2
            </div>

            <div>

              <h3>
                Extract
              </h3>

              <p>
                Text is extracted using
                document extraction or OCR.
              </p>

            </div>

          </div>


          <div className="flow-line"></div>


          <div className="flow-step">

            <div className="flow-number">
              3
            </div>

            <div>

              <h3>
                Analyze
              </h3>

              <p>
                Identity and tampering
                indicators are analyzed.
              </p>

            </div>

          </div>


          <div className="flow-line"></div>


          <div className="flow-step">

            <div className="flow-number">
              4
            </div>

            <div>

              <h3>
                Results
              </h3>

              <p>
                Your scan result is displayed.
              </p>

            </div>

          </div>

        </section>


      </div>

    </main>
  );
}