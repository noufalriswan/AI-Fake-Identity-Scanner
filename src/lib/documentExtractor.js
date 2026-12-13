import fs from "fs/promises";
import path from "path";

import mammoth from "mammoth";

import { runPythonOCR } from "@/lib/pythonOCR";
import { runPythonPDFExtractor } from "@/lib/pythonPDFExtractor";


/*
|--------------------------------------------------------------------------
| DOCUMENT EXTRACTOR
|--------------------------------------------------------------------------
|
| PDF   -> PyMuPDF -> Native Text
|                    ↓
|                    OCR fallback
|
| DOCX  -> Mammoth
|
| JPG   -> Tesseract OCR
|
| PNG   -> Tesseract OCR
|
|--------------------------------------------------------------------------
*/


/* =========================================================================
   GET PHYSICAL FILE PATH
   ========================================================================= */

function getDocumentFilePath(
  document
) {

  if (!document?.fileUrl) {

    throw new Error(
      "Document fileUrl is missing"
    );
  }


  /*
   * Database example:
   *
   * storage/uploads/abc.pdf
   *
   * Converted to:
   *
   * C:\...\project\storage\uploads\abc.pdf
   */

  const filePath =
    path.join(
      process.cwd(),
      document.fileUrl
    );


  return filePath;
}


/* =========================================================================
   IMAGE OCR
   ========================================================================= */

async function extractImageText(
  filePath
) {

  console.log(
    "Starting Python image OCR..."
  );


  const result =
    await runPythonOCR(
      filePath
    );


  if (!result?.success) {

    throw new Error(
      result?.error ||
        "Python OCR failed"
    );
  }


  console.log(
    "Image OCR successful"
  );


  console.log(
    "OCR confidence:",
    result.confidence
  );


  console.log(
    "OCR text length:",
    result.text?.length ||
      0
  );


  return {

    text:
      result.text || "",

    pageCount:
      null,

    method:
      "python-ocr",

    ocrConfidence:
      result.confidence ?? null,

    extractionError:
      null,
  };
}


/* =========================================================================
   DOCX
   ========================================================================= */

async function extractDOCXText(
  filePath
) {

  console.log(
    "Starting DOCX extraction..."
  );


  const result =
    await mammoth.extractRawText({
      path: filePath,
    });


  const text =
    result.value
      ?.replace(/\r/g, "\n")
      .replace(
        /\n{3,}/g,
        "\n\n"
      )
      .trim() || "";


  console.log(
    "DOCX text length:",
    text.length
  );


  return {

    text,

    pageCount:
      null,

    method:
      "mammoth",

    ocrConfidence:
      null,

    extractionError:
      null,
  };
}


/* =========================================================================
   MAIN
   ========================================================================= */

export async function extractDocumentText(
  document
) {

  try {

    console.log(
      "================================================"
    );

    console.log(
      "DOCUMENT EXTRACTION START"
    );

    console.log(
      "File name:",
      document?.fileName
    );

    console.log(
      "File type:",
      document?.fileType
    );

    console.log(
      "File URL:",
      document?.fileUrl
    );

    console.log(
      "================================================"
    );


    /*
     * ---------------------------------------------------------
     * GET FILE
     * ---------------------------------------------------------
     */

    const filePath =
      getDocumentFilePath(
        document
      );


    console.log(
      "Physical file path:",
      filePath
    );


    /*
     * ---------------------------------------------------------
     * CHECK FILE
     * ---------------------------------------------------------
     */

    try {

      await fs.access(
        filePath
      );

    } catch {

      throw new Error(
        `Uploaded file does not exist: ${filePath}`
      );
    }


    /*
     * ---------------------------------------------------------
     * PDF
     * ---------------------------------------------------------
     */

    if (
      document.fileType ===
      "application/pdf"
    ) {

      console.log(
        "PDF detected."
      );


      console.log(
        "Sending PDF to Python PDF extractor..."
      );


      const result =
        await runPythonPDFExtractor(
          filePath
        );


      console.log(
        "Python PDF extraction result:"
      );


      console.log(
        "Success:",
        result?.success
      );


      console.log(
        "Method:",
        result?.method
      );


      console.log(
        "Pages:",
        result?.pageCount
      );


      console.log(
        "Text length:",
        result?.text?.length ||
          0
      );


      /*
       * -------------------------------------------------------
       * SUCCESS
       * -------------------------------------------------------
       */

      if (
        result?.success &&
        result?.text
      ) {

        return {

          text:
            result.text,

          pageCount:
            result.pageCount ??
            null,

          method:
            result.method ||
            "pymupdf",

          ocrConfidence:
            result.confidence ??
            null,

          extractionError:
            null,
        };
      }


      /*
       * -------------------------------------------------------
       * FAILURE
       * -------------------------------------------------------
       */

      return {

        text:
          result?.text ||
          "",

        pageCount:
          result?.pageCount ??
          null,

        method:
          result?.method ||
          "pdf-failed",

        ocrConfidence:
          result?.confidence ??
          0,

        extractionError:
          result?.error ||
          "PDF text extraction failed",
      };
    }


    /*
     * ---------------------------------------------------------
     * DOCX
     * ---------------------------------------------------------
     */

    if (
      document.fileType ===
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    ) {

      return await extractDOCXText(
        filePath
      );
    }


    /*
     * ---------------------------------------------------------
     * DOC
     * ---------------------------------------------------------
     */

    if (
      document.fileType ===
      "application/msword"
    ) {

      return {

        text: "",

        pageCount: null,

        method:
          "doc-not-supported",

        ocrConfidence:
          null,

        extractionError:
          "Old .DOC format requires conversion to DOCX or PDF.",
      };
    }


    /*
     * ---------------------------------------------------------
     * JPG
     * ---------------------------------------------------------
     */

    if (
      document.fileType ===
      "image/jpeg"
    ) {

      return await extractImageText(
        filePath
      );
    }


    /*
     * ---------------------------------------------------------
     * PNG
     * ---------------------------------------------------------
     */

    if (
      document.fileType ===
      "image/png"
    ) {

      return await extractImageText(
        filePath
      );
    }


    /*
     * ---------------------------------------------------------
     * UNKNOWN
     * ---------------------------------------------------------
     */

    return {

      text: "",

      pageCount: null,

      method:
        "unsupported",

      ocrConfidence:
        null,

      extractionError:
        "Unsupported document format.",
    };

  } catch (error) {

    console.error(
      "DOCUMENT EXTRACTION ERROR:",
      error
    );


    return {

      text: "",

      pageCount: null,

      method:
        "extraction-failed",

      ocrConfidence:
        null,

      extractionError:
        error?.message ||
        "Document extraction failed",
    };
  }
}