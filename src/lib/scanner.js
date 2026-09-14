export async function analyzeDocument(
  document,
  extractedDocument
) {
  const text = (
    extractedDocument?.text || ""
  ).trim();

  const detectedIssues = [];

  let riskScore = 0;

  // --------------------------------------------------
  // Extraction checks
  // --------------------------------------------------

  if (!text) {
    detectedIssues.push(
      "No readable text was extracted from the document"
    );

    riskScore += 30;
  }

  if (
    extractedDocument?.method ===
    "pdf-extraction-failed"
  ) {
    detectedIssues.push(
      "PDF text extraction failed"
    );

    riskScore += 10;
  }

  if (
    extractedDocument?.method ===
    "docx-extraction-failed"
  ) {
    detectedIssues.push(
      "DOCX text extraction failed"
    );

    riskScore += 10;
  }

  if (
    extractedDocument?.method ===
    "doc-extraction-pending"
  ) {
    detectedIssues.push(
      "Legacy DOC text extraction is not currently supported"
    );

    riskScore += 10;
  }

  if (
    extractedDocument?.method ===
    "ocr-failed"
  ) {
    detectedIssues.push(
      "OCR could not read the document image"
    );

    riskScore += 20;
  }

  if (
    extractedDocument?.confidence !== null &&
    extractedDocument?.confidence !== undefined
  ) {
    if (extractedDocument.confidence < 50) {
      detectedIssues.push(
        "OCR confidence is low"
      );

      riskScore += 15;
    }
  }

  // --------------------------------------------------
  // Text length check
  // --------------------------------------------------

  if (text.length > 0 && text.length < 50) {
    detectedIssues.push(
      "Very little readable information was detected"
    );

    riskScore += 15;
  }

  // --------------------------------------------------
  // Suspicious text patterns
  // --------------------------------------------------

  const suspiciousPatterns = [
    {
      pattern: /edited|modified|altered/i,
      issue:
        "Possible editing or modification indicator",
      score: 20,
    },

    {
      pattern: /sample|specimen|dummy/i,
      issue:
        "Document contains sample/specimen wording",
      score: 25,
    },

    {
      pattern: /fake|forged|forgery/i,
      issue:
        "Document contains forgery-related wording",
      score: 30,
    },

    {
      pattern: /test document|testing document/i,
      issue:
        "Document appears to be a test document",
      score: 20,
    },

    {
      pattern: /template|example document/i,
      issue:
        "Document contains template/example wording",
      score: 15,
    },
  ];

  for (const item of suspiciousPatterns) {
    if (item.pattern.test(text)) {
      detectedIssues.push(item.issue);
      riskScore += item.score;
    }
  }

  // --------------------------------------------------
  // Repeated characters
  // --------------------------------------------------

  if (/(.)\1{7,}/.test(text)) {
    detectedIssues.push(
      "Unusual repeated character sequence detected"
    );

    riskScore += 10;
  }

  // --------------------------------------------------
  // Unusual spacing
  // --------------------------------------------------

  if (/\s{8,}/.test(text)) {
    detectedIssues.push(
      "Unusual spacing detected in extracted text"
    );

    riskScore += 10;
  }

  // --------------------------------------------------
  // Excessive uppercase text
  // --------------------------------------------------

  const letters = text.match(/[A-Za-z]/g);

  if (letters && letters.length > 50) {
    const uppercaseLetters = text.match(/[A-Z]/g) || [];

    const uppercaseRatio =
      uppercaseLetters.length / letters.length;

    if (uppercaseRatio > 0.8) {
      detectedIssues.push(
        "Unusually high amount of uppercase text detected"
      );

      riskScore += 10;
    }
  }

  // --------------------------------------------------
  // Limit score
  // --------------------------------------------------

  riskScore = Math.min(
    Math.max(riskScore, 0),
    100
  );

  // --------------------------------------------------
  // Determine status
  // --------------------------------------------------

  let status;

  if (riskScore >= 70) {
    status = "fake";
  } else if (riskScore >= 35) {
    status = "suspicious";
  } else {
    status = "verified";
  }

  // --------------------------------------------------
  // Analysis message
  // --------------------------------------------------

  let analysis;

  if (status === "verified") {
    analysis =
      "The document passed the current automated checks. No strong suspicious indicators were detected.";
  } else if (status === "suspicious") {
    analysis =
      "The document contains characteristics that require additional verification. This result should not be treated as definitive proof of fraud.";
  } else {
    analysis =
      "The document triggered multiple high-risk indicators. Additional manual or specialized forensic verification is recommended.";
  }

  // --------------------------------------------------
  // Return result
  // --------------------------------------------------

  return {
    status,

    riskScore,

    detectedIssues,

    extractedData: {
      fileName: document.fileName,
      fileType: document.fileType,
      fileSize: document.fileSize,

      extractionMethod:
        extractedDocument?.method || null,

      pageCount:
        extractedDocument?.pageCount ?? null,

      textLength: text.length,

      extractedText: text,

      extractionError:
        extractedDocument?.extractionError || null,
    },

    analysis,
  };
}