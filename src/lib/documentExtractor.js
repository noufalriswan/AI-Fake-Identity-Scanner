import fs from "fs/promises";
import { extractText, getDocumentProxy } from "unpdf";
import mammoth from "mammoth";

import { runPythonOCR } from "@/lib/pythonOCR";


// ======================================================
// Main Document Text Extraction
// ======================================================

export async function extractDocumentText(document) {
  if (!document) {
    throw new Error(
      "Document information is missing"
    );
  }

  if (!document.fileUrl) {
    throw new Error(
      "Document file path is missing"
    );
  }

  const relativePath =
    document.fileUrl.replace(
      /^storage[\\/]/,
      ""
    );

  const filePath =
    require("path").join(
      process.cwd(),
      "storage",
      relativePath
    );

  console.log(
    "=========================================="
  );

  console.log(
    "Starting document extraction"
  );

  console.log(
    "File:",
    document.fileName
  );

  console.log(
    "Type:",
    document.fileType
  );

  console.log(
    "Path:",
    filePath
  );

  console.log(
    "=========================================="
  );


  // ====================================================
  // Check file exists
  // ====================================================

  try {
    await fs.access(filePath);
  } catch (error) {
    console.error(
      "Document file does not exist:",
      filePath
    );

    throw new Error(
      "Uploaded document file could not be found"
    );
  }


  // ====================================================
  // PDF
  // ====================================================

  if (
    document.fileType ===
    "application/pdf"
  ) {
    return await extractPdfText(
      filePath
    );
  }


  // ====================================================
  // DOCX
  // ====================================================

  if (
    document.fileType ===
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  ) {
    return await extractDocxText(
      filePath
    );
  }


  // ====================================================
  // Legacy DOC
  // ====================================================

  if (
    document.fileType ===
    "application/msword"
  ) {
    console.warn(
      "Legacy DOC extraction is not supported yet."
    );

    return {
      text: "",
      pageCount: null,
      method:
        "doc-extraction-pending",
      extractionError:
        "Legacy DOC extraction is not currently supported",
    };
  }


  // ====================================================
  // JPG / PNG
  // ====================================================

  if (
    document.fileType ===
      "image/jpeg" ||
    document.fileType ===
      "image/png"
  ) {
    return await extractImageText(
      filePath
    );
  }


  // ====================================================
  // Unknown
  // ====================================================

  throw new Error(
    `Unsupported document type: ${document.fileType}`
  );
}


// ======================================================
// PDF Text Extraction
// ======================================================

async function extractPdfText(
  filePath
) {
  try {
    console.log(
      "PDF detected."
    );

    console.log(
      "Reading PDF file..."
    );

    const buffer =
      await fs.readFile(
        filePath
      );

    if (!buffer || buffer.length === 0) {
      throw new Error(
        "PDF file is empty"
      );
    }

    console.log(
      "PDF size:",
      buffer.length,
      "bytes"
    );


    // --------------------------------------------------
    // Convert Buffer to Uint8Array
    // --------------------------------------------------

    const pdfData =
      new Uint8Array(buffer);


    // --------------------------------------------------
    // Create PDF document
    // --------------------------------------------------

    console.log(
      "Creating PDF document proxy..."
    );

    const pdf =
      await getDocumentProxy(
        pdfData
      );

    console.log(
      "PDF loaded successfully."
    );

    console.log(
      "PDF pages:",
      pdf.numPages
    );


    // --------------------------------------------------
    // Security / resource limit
    // --------------------------------------------------

    const MAX_PDF_PAGES = 50;

    if (
      pdf.numPages >
      MAX_PDF_PAGES
    ) {
      throw new Error(
        `PDF contains too many pages. Maximum allowed is ${MAX_PDF_PAGES}.`
      );
    }


    // --------------------------------------------------
    // Extract text
    // --------------------------------------------------

    console.log(
      "Extracting PDF text..."
    );

    const result =
      await extractText(
        pdf,
        {
          mergePages: true,
        }
      );


    let text = "";

    if (
      typeof result.text ===
      "string"
    ) {
      text =
        result.text;
    } else if (
      Array.isArray(
        result.text
      )
    ) {
      text =
        result.text.join(
          "\n\n"
        );
    }


    text =
      text
        .replace(/\r/g, "")
        .trim();


    console.log(
      "PDF extraction completed."
    );

    console.log(
      "Extracted text length:",
      text.length
    );


    // --------------------------------------------------
    // No text
    // --------------------------------------------------

    if (!text) {
      console.warn(
        "PDF contains no selectable text."
      );

      return {
        text: "",
        pageCount:
          result.totalPages ??
          pdf.numPages ??
          null,

        method:
          "pdf-text-extraction",

        extractionError:
          "PDF contains no selectable text",
      };
    }


    // --------------------------------------------------
    // Success
    // --------------------------------------------------

    console.log(
      "PDF text extraction successful."
    );

    return {
      text,

      pageCount:
        result.totalPages ??
        pdf.numPages ??
        null,

      method:
        "pdf-text-extraction",

      extractionError:
        null,
    };

  } catch (error) {
    console.error(
      "PDF extraction error:"
    );

    console.error(
      error
    );

    return {
      text: "",

      pageCount:
        null,

      method:
        "pdf-extraction-failed",

      extractionError:
        error?.message ||
        "PDF text extraction failed",
    };
  }
}


// ======================================================
// DOCX Text Extraction
// ======================================================

async function extractDocxText(
  filePath
) {
  try {
    console.log(
      "DOCX detected."
    );

    const buffer =
      await fs.readFile(
        filePath
      );

    const result =
      await mammoth.extractRawText({
        buffer,
      });

    const text =
      result.value
        ?.replace(/\r/g, "")
        .trim() || "";

    console.log(
      "DOCX extraction completed."
    );

    console.log(
      "Extracted text length:",
      text.length
    );

    return {
      text,

      pageCount:
        null,

      method:
        "docx-text-extraction",

      extractionError:
        null,
    };

  } catch (error) {
    console.error(
      "DOCX extraction error:",
      error
    );

    return {
      text: "",

      pageCount:
        null,

      method:
        "docx-extraction-failed",

      extractionError:
        error?.message ||
        "DOCX text extraction failed",
    };
  }
}


// ======================================================
// Image OCR
// ======================================================

async function extractImageText(
  filePath
) {
  try {
    console.log(
      "Image detected."
    );

    console.log(
      "Starting Python OCR..."
    );

    const result =
      await runPythonOCR(
        filePath
      );

    if (!result?.success) {
      console.error(
        "Python OCR failed:",
        result?.error
      );

      return {
        text: "",

        pageCount:
          null,

        method:
          "ocr-failed",

        ocrConfidence:
          result?.confidence ??
          null,

        extractionError:
          result?.error ||
          "Python OCR failed",
      };
    }

    const text =
      result.text
        ?.replace(/\r/g, "")
        .trim() || "";

    console.log(
      "Python OCR successful."
    );

    console.log(
      "OCR confidence:",
      result.confidence
    );

    console.log(
      "OCR text length:",
      text.length
    );

    return {
      text,

      pageCount:
        null,

      method:
        "python-ocr",

      ocrConfidence:
        result.confidence ??
        null,

      extractionError:
        null,
    };

  } catch (error) {
    console.error(
      "Python OCR error:",
      error
    );

    return {
      text: "",

      pageCount:
        null,

      method:
        "ocr-failed",

      ocrConfidence:
        null,

      extractionError:
        error?.message ||
        "Python OCR failed",
    };
  }
}