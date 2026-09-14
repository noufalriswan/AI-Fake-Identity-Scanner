import fs from "fs/promises";
import path from "path";
import { extractText } from "unpdf";
import * as mammoth from "mammoth";

export async function extractDocumentText(document) {
  if (!document?.fileUrl) {
    throw new Error("Document storage path is missing");
  }

  const filePath = path.join(
    process.cwd(),
    document.fileUrl
  );

  console.log("Reading document from:", filePath);

  const buffer = await fs.readFile(filePath);

  console.log(
    "Document read successfully:",
    buffer.length,
    "bytes"
  );

  // ==========================================
  // PDF
  // ==========================================

  if (document.fileType === "application/pdf") {
    try {
      console.log("Starting PDF text extraction...");

      const { text, totalPages } = await extractText(
        new Uint8Array(buffer)
      );

      const extractedText = Array.isArray(text)
        ? text.join("\n")
        : text || "";

      console.log(
        "PDF extraction successful."
      );

      console.log(
        "Pages:",
        totalPages
      );

      console.log(
        "Text length:",
        extractedText.length
      );

      return {
        text: extractedText.trim(),
        pageCount: totalPages || null,
        method: "pdf-text-extraction",
      };
    } catch (error) {
      console.error(
        "PDF extraction failed:",
        error
      );

      return {
        text: "",
        pageCount: null,
        method: "pdf-extraction-failed",
        extractionError:
          error?.message ||
          "PDF extraction failed",
      };
    }
  }

  // ==========================================
  // DOCX
  // ==========================================

  if (
    document.fileType ===
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  ) {
    try {
      console.log(
        "Starting DOCX text extraction..."
      );

      const result =
        await mammoth.extractRawText({
          buffer,
        });

      const text = (
        result?.value || ""
      ).trim();

      console.log(
        "DOCX extraction successful."
      );

      console.log(
        "Text length:",
        text.length
      );

      return {
        text,
        pageCount: null,
        method: "docx-text-extraction",
      };
    } catch (error) {
      console.error(
        "DOCX extraction failed:",
        error
      );

      return {
        text: "",
        pageCount: null,
        method: "docx-extraction-failed",
        extractionError:
          error?.message ||
          "DOCX extraction failed",
      };
    }
  }

  // ==========================================
  // DOC
  // ==========================================

  if (
    document.fileType ===
    "application/msword"
  ) {
    console.log(
      "Legacy DOC format detected."
    );

    return {
      text: "",
      pageCount: null,
      method: "doc-extraction-pending",
    };
  }

  // ==========================================
  // JPG / PNG
  // ==========================================

  if (
    document.fileType === "image/jpeg" ||
    document.fileType === "image/png"
  ) {
    console.log(
      "Image detected. OCR is currently disabled."
    );

    return {
      text: "",
      pageCount: null,
      method: "ocr-pending",
    };
  }

  throw new Error(
    `Unsupported document type: ${document.fileType}`
  );
}