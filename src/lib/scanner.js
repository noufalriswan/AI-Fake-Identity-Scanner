// ======================================================
// AI Fake Identity Detection
// Document Scanner
// Step 22 - Stronger Identity Validation
// ======================================================


// ======================================================
// MAIN ANALYSIS FUNCTION
// ======================================================

export async function analyzeDocument(
  document,
  extractedDocument
) {
  const text = (
    extractedDocument?.text || ""
  ).trim();

  const detectedIssues = [];

  let riskScore = 0;


  // ====================================================
  // 1. DETERMINE DOCUMENT CATEGORY
  // ====================================================

  const documentCategory =
    getDocumentCategory(document);


  // ====================================================
  // 2. DOCUMENT-SPECIFIC ANALYSIS
  // ====================================================

  const documentAnalysis =
    analyzeDocumentType(
      documentCategory,
      extractedDocument,
      text
    );

  detectedIssues.push(
    ...documentAnalysis.issues
  );

  riskScore +=
    documentAnalysis.riskScore;


  // ====================================================
  // 3. GENERAL EXTRACTION CHECKS
  // ====================================================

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


  // ====================================================
  // 4. OCR QUALITY
  // ====================================================

  const ocrConfidence =
    extractedDocument?.ocrConfidence ??
    extractedDocument?.confidence ??
    null;


  if (
    ocrConfidence !== null &&
    ocrConfidence !== undefined
  ) {
    if (ocrConfidence < 40) {
      detectedIssues.push(
        "OCR confidence is very low"
      );

      riskScore += 15;
    } else if (ocrConfidence < 50) {
      detectedIssues.push(
        "OCR confidence is low"
      );

      riskScore += 10;
    } else if (ocrConfidence < 60) {
      detectedIssues.push(
        "OCR confidence is moderate"
      );

      riskScore += 5;
    }
  }


  // ====================================================
  // 5. TEXT LENGTH
  // ====================================================

  if (
    text.length > 0 &&
    text.length < 50
  ) {
    detectedIssues.push(
      "Very little readable information was detected"
    );

    riskScore += 15;
  }


  // ====================================================
  // 6. EXTRACT IDENTITY INFORMATION
  // ====================================================

  const extractedIdentity =
    extractIdentityFields(text);


  // ====================================================
  // 7. STRONGER IDENTITY VALIDATION
  // ====================================================

  const identityValidation =
    validateIdentityDocument(
      extractedIdentity,
      documentCategory,
      text
    );


  for (
    const issue
    of identityValidation.issues
  ) {
    detectedIssues.push(
      issue.issue
    );

    riskScore +=
      issue.score;
  }


  // ====================================================
  // 8. SUSPICIOUS TEXT PATTERNS
  // ====================================================

  const suspiciousPatterns = [
    {
      pattern:
        /\bedited\b|\bmodified\b|\baltered\b/i,

      issue:
        "Possible editing or modification indicator",

      score: 20,
    },

    {
      pattern:
        /\bsample\b|\bspecimen\b|\bdummy\b/i,

      issue:
        "Document contains sample/specimen wording",

      score: 25,
    },

    {
      pattern:
        /\bfake\b|\bforged\b|\bforgery\b/i,

      issue:
        "Document contains forgery-related wording",

      score: 30,
    },

    {
      pattern:
        /\btest document\b|\btesting document\b/i,

      issue:
        "Document appears to be a test document",

      score: 20,
    },

    {
      pattern:
        /\btemplate\b|\bexample document\b/i,

      issue:
        "Document contains template/example wording",

      score: 15,
    },
  ];


  for (
    const item
    of suspiciousPatterns
  ) {
    if (
      item.pattern.test(text)
    ) {
      detectedIssues.push(
        item.issue
      );

      riskScore +=
        item.score;
    }
  }


  // ====================================================
  // 9. REPEATED CHARACTERS
  // ====================================================

  if (
    /(.)\1{7,}/.test(text)
  ) {
    detectedIssues.push(
      "Unusual repeated character sequence detected"
    );

    riskScore += 10;
  }


  // ====================================================
  // 10. UNUSUAL SPACING
  // ====================================================

  if (
    /\s{8,}/.test(text)
  ) {
    detectedIssues.push(
      "Unusual spacing detected in extracted text"
    );

    riskScore += 10;
  }


  // ====================================================
  // 11. EXCESSIVE UPPERCASE
  // ====================================================

  const letters =
    text.match(/[A-Za-z]/g);

  if (
    letters &&
    letters.length > 50
  ) {
    const uppercaseLetters =
      text.match(/[A-Z]/g) || [];

    const uppercaseRatio =
      uppercaseLetters.length /
      letters.length;

    if (
      uppercaseRatio > 0.8
    ) {
      detectedIssues.push(
        "Unusually high amount of uppercase text detected"
      );

      riskScore += 10;
    }
  }


  // ====================================================
  // 12. DUPLICATE ISSUES
  // ====================================================

  const uniqueIssues = [
    ...new Set(
      detectedIssues
    ),
  ];


  // ====================================================
  // 13. LIMIT SCORE
  // ====================================================

  riskScore =
    Math.min(
      Math.max(
        riskScore,
        0
      ),
      100
    );


  // ====================================================
  // 14. DETERMINE STATUS
  // ====================================================

  let status;

  if (
    riskScore >= 70
  ) {
    status = "fake";
  } else if (
    riskScore >= 35
  ) {
    status = "suspicious";
  } else {
    status = "verified";
  }


  // ====================================================
  // 15. ANALYSIS MESSAGE
  // ====================================================

  let analysis;

  if (
    status === "verified"
  ) {
    analysis =
      "The document passed the current automated screening checks. No strong suspicious indicators were detected.";
  } else if (
    status === "suspicious"
  ) {
    analysis =
      "The document contains characteristics that require additional verification. This result should not be treated as definitive proof of fraud.";
  } else {
    analysis =
      "The document triggered multiple high-risk screening indicators. Additional manual or specialized forensic verification is recommended.";
  }


  // ====================================================
  // 16. RETURN RESULT
  // ====================================================

  return {
    status,

    riskScore,

    detectedIssues:
      uniqueIssues,

    extractedData: {
      fileName:
        document.fileName,

      fileType:
        document.fileType,

      documentCategory,

      fileSize:
        document.fileSize,

      extractionMethod:
        extractedDocument?.method ||
        null,

      pageCount:
        extractedDocument?.pageCount ??
        null,

      ocrConfidence,

      textLength:
        text.length,

      extractedText:
        text,

      identity:
        extractedIdentity,

      identityValidation,

      extractionError:
        extractedDocument?.extractionError ||
        null,
    },

    analysis,
  };
}


// ======================================================
// DOCUMENT CATEGORY
// ======================================================

function getDocumentCategory(
  document
) {
  const fileType =
    document?.fileType || "";


  if (
    fileType ===
      "image/jpeg" ||
    fileType ===
      "image/png"
  ) {
    return "image";
  }


  if (
    fileType ===
    "application/pdf"
  ) {
    return "pdf";
  }


  if (
    fileType ===
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  ) {
    return "docx";
  }


  if (
    fileType ===
    "application/msword"
  ) {
    return "doc";
  }


  return "unknown";
}


// ======================================================
// DOCUMENT-SPECIFIC ANALYSIS
// ======================================================

function analyzeDocumentType(
  category,
  extractedDocument,
  text
) {
  const issues = [];

  let riskScore = 0;


  // ====================================================
  // IMAGE
  // ====================================================

  if (
    category === "image"
  ) {
    if (
      extractedDocument?.method ===
      "python-ocr"
    ) {
      const confidence =
        extractedDocument?.ocrConfidence ??
        extractedDocument?.confidence ??
        null;


      if (
        confidence !== null &&
        confidence !== undefined
      ) {
        if (
          confidence < 40
        ) {
          issues.push(
            "Image OCR quality is very low"
          );

          riskScore += 15;
        } else if (
          confidence < 60
        ) {
          issues.push(
            "Image OCR quality is limited"
          );

          riskScore += 5;
        }
      }
    }


    if (
      extractedDocument?.method ===
      "ocr-failed"
    ) {
      issues.push(
        "Identity information could not be reliably extracted from the image"
      );

      riskScore += 20;
    }


    if (
      extractedDocument?.method ===
        "python-ocr" &&
      !text
    ) {
      issues.push(
        "No readable text was detected in the image"
      );

      riskScore += 15;
    }
  }


  // ====================================================
  // PDF
  // ====================================================

  if (
    category === "pdf"
  ) {
    if (
      extractedDocument?.method ===
      "pdf-text-extraction"
    ) {
      const pageCount =
        extractedDocument?.pageCount;


      if (
        pageCount !== null &&
        pageCount !== undefined
      ) {
        if (
          pageCount === 0
        ) {
          issues.push(
            "PDF contains no readable pages"
          );

          riskScore += 20;
        }


        if (
          pageCount > 50
        ) {
          issues.push(
            "PDF contains an unusually large number of pages"
          );

          riskScore += 5;
        }
      }
    }


    if (
      extractedDocument?.method ===
      "pdf-extraction-failed"
    ) {
      issues.push(
        "PDF text could not be reliably extracted"
      );

      riskScore += 15;
    }


    if (
      extractedDocument?.method ===
        "pdf-text-extraction" &&
      !text
    ) {
      issues.push(
        "PDF contains no readable text"
      );

      riskScore += 15;
    }
  }


  // ====================================================
  // DOCX
  // ====================================================

  if (
    category === "docx"
  ) {
    if (
      extractedDocument?.method ===
      "docx-text-extraction"
    ) {
      if (!text) {
        issues.push(
          "DOCX document contains no readable text"
        );

        riskScore += 15;
      }
    }


    if (
      extractedDocument?.method ===
      "docx-extraction-failed"
    ) {
      issues.push(
        "DOCX text could not be reliably extracted"
      );

      riskScore += 15;
    }
  }


  // ====================================================
  // DOC
  // ====================================================

  if (
    category === "doc"
  ) {
    if (
      extractedDocument?.method ===
      "doc-extraction-pending"
    ) {
      issues.push(
        "Legacy DOC files require additional text extraction support"
      );

      riskScore += 10;
    }
  }


  // ====================================================
  // UNKNOWN
  // ====================================================

  if (
    category === "unknown"
  ) {
    issues.push(
      "Document type could not be identified"
    );

    riskScore += 20;
  }


  return {
    issues,
    riskScore,
  };
}


// ======================================================
// IDENTITY FIELD EXTRACTION
// ======================================================

function extractIdentityFields(
  text
) {
  const identity = {
    name: null,
    dateOfBirth: null,
    gender: null,
    documentId: null,
    address: null,
  };


  if (!text) {
    return identity;
  }


  const normalizedText =
    text
      .replace(/\r/g, "")
      .replace(/[ \t]+/g, " ")
      .trim();


  // ====================================================
  // NAME
  // ====================================================

  const namePatterns = [
    /(?:full\s*name|name)\s*[:\-|]\s*([A-Za-z][A-Za-z .'-]{2,80})/i,

    /(?:^|\n)\s*name\s+([A-Za-z][A-Za-z .'-]{2,80})/im,
  ];


  for (
    const pattern
    of namePatterns
  ) {
    const match =
      normalizedText.match(
        pattern
      );


    if (
      match?.[1]
    ) {
      const candidate =
        cleanExtractedValue(
          match[1]
        );


      if (
        isValidName(
          candidate
        )
      ) {
        identity.name =
          candidate;

        break;
      }
    }
  }


  // ====================================================
  // NAME FALLBACK
  // ====================================================

  if (!identity.name) {
    const lines =
      normalizedText
        .split("\n")
        .map(
          (line) =>
            line.trim()
        )
        .filter(Boolean);


    for (
      const line
      of lines
    ) {
      const cleanedLine =
        line
          .replace(
            /^[^A-Za-z]+/,
            ""
          )
          .trim();


      if (
        isCommonDocumentText(
          cleanedLine
        )
      ) {
        continue;
      }


      const words =
        cleanedLine
          .split(/\s+/);


      if (
        words.length >= 2 &&
        words.length <= 5 &&
        words.every(
          (word) =>
            /^[A-Za-z.'-]+$/.test(
              word
            )
        )
      ) {
        if (
          isValidName(
            cleanedLine
          )
        ) {
          identity.name =
            cleanExtractedValue(
              cleanedLine
            );

          break;
        }
      }
    }
  }


  // ====================================================
  // DATE OF BIRTH
  // ====================================================

  const dobPatterns = [

    // 15/01/2001
    /(?:date\s*of\s*birth|dob|d\.o\.b)\s*[:\-|]?\s*(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{4})/i,

    // 15 January 2001
    /(?:date\s*of\s*birth|dob|d\.o\.b)[^\d]{0,30}(\d{1,2}\s+(?:jan|january|feb|february|mar|march|apr|april|may|jun|june|jul|july|aug|august|sep|september|oct|october|nov|november|dec|december)\s+\d{4})/i,

    // Standalone numeric date
    /\b(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{4})\b/,

    // Standalone text date
    /\b(\d{1,2}\s+(?:jan|january|feb|february|mar|march|apr|april|may|jun|june|jul|july|aug|august|sep|september|oct|october|nov|november|dec|december)\s+\d{4})\b/i,
  ];


  for (
    const pattern
    of dobPatterns
  ) {
    const match =
      normalizedText.match(
        pattern
      );


    if (
      match?.[1]
    ) {
      identity.dateOfBirth =
        cleanExtractedValue(
          match[1]
        );

      break;
    }
  }


  // ====================================================
  // GENDER
  // ====================================================

  const genderMatch =
    normalizedText.match(
      /\b(MALE|FEMALE|OTHER)\b/i
    );


  if (
    genderMatch?.[1]
  ) {
    identity.gender =
      genderMatch[1]
        .toLowerCase();
  }


  // ====================================================
  // DOCUMENT ID
  // ====================================================

  const documentIdPatterns = [

    /(?:document\s*(?:id|no|number)|identity\s*(?:id|no|number)|id\s*(?:no|number))\s*[:\-]?\s*([A-Z0-9][A-Z0-9\-\/]{5,40})/i,

    /\b(\d{4}\s?\d{4}\s?\d{4})\b/,
  ];


  for (
    const pattern
    of documentIdPatterns
  ) {
    const match =
      normalizedText.match(
        pattern
      );


    if (
      match?.[1]
    ) {
      const candidate =
        cleanExtractedValue(
          match[1]
        );


      if (
        isValidDocumentId(
          candidate
        )
      ) {
        identity.documentId =
          candidate;

        break;
      }
    }
  }


  // ====================================================
  // ADDRESS
  // ====================================================

  const addressMatch =
    normalizedText.match(
      /(?:address)\s*[:\-]\s*([\s\S]{5,250}?)(?=\n\s*(?:dob|date\s*of\s*birth|gender|sex|name|document|id)\b|$)/i
    );


  if (
    addressMatch?.[1]
  ) {
    identity.address =
      cleanExtractedValue(
        addressMatch[1]
      );
  }


  return identity;
}


// ======================================================
// STRONG IDENTITY DOCUMENT VALIDATION
// ======================================================

function validateIdentityDocument(
  identity,
  documentCategory,
  text
) {
  const issues = [];


  // ====================================================
  // Determine expected fields
  // ====================================================

  const expectedFields =
    getExpectedIdentityFields(
      documentCategory
    );


  // ====================================================
  // 1. REQUIRED FIELD CHECK
  // ====================================================

  for (
    const field
    of expectedFields
  ) {
    if (
      !identity[field]
    ) {
      issues.push({
        issue:
          `${formatFieldName(field)} could not be reliably extracted`,
        score:
          getMissingFieldScore(
            field
          ),
      });
    }
  }


  // ====================================================
  // 2. NAME VALIDATION
  // ====================================================

  if (
    identity.name
  ) {
    const nameParts =
      identity.name
        .trim()
        .split(/\s+/);


    if (
      nameParts.length < 2
    ) {
      issues.push({
        issue:
          "Extracted name contains very little information",
        score: 5,
      });
    }


    if (
      identity.name.length > 60
    ) {
      issues.push({
        issue:
          "Extracted name is unusually long",
        score: 5,
      });
    }


    if (
      /\d/.test(
        identity.name
      )
    ) {
      issues.push({
        issue:
          "Extracted name contains unexpected numbers",
        score: 10,
      });
    }


    if (
      isCommonDocumentText(
        identity.name
      )
    ) {
      issues.push({
        issue:
          "Extracted name resembles common document wording",
        score: 5,
      });
    }
  }


  // ====================================================
  // 3. DOB VALIDATION
  // ====================================================

  if (
    identity.dateOfBirth
  ) {
    const parsedDate =
      parseDateOfBirth(
        identity.dateOfBirth
      );


    if (!parsedDate) {
      issues.push({
        issue:
          "Extracted date of birth has an invalid format",
        score: 10,
      });
    } else {
      const today =
        new Date();


      // Future DOB
      if (
        parsedDate > today
      ) {
        issues.push({
          issue:
            "Extracted date of birth is in the future",
          score: 25,
        });
      }


      const currentYear =
        today.getFullYear();

      const birthYear =
        parsedDate.getFullYear();


      // Impossible year
      if (
        birthYear < 1900 ||
        birthYear > currentYear
      ) {
        issues.push({
          issue:
            "Extracted date of birth contains an unreasonable year",
          score: 15,
        });
      }


      // Very old age
      const age =
        calculateAge(
          parsedDate,
          today
        );


      if (
        age > 120
      ) {
        issues.push({
          issue:
            "Extracted date of birth indicates an unusually high age",
          score: 10,
        });
      }


      // Future age protection
      if (
        age < 0
      ) {
        issues.push({
          issue:
            "Extracted date of birth produces an invalid age",
          score: 15,
        });
      }
    }
  }


  // ====================================================
  // 4. GENDER VALIDATION
  // ====================================================

  if (
    identity.gender
  ) {
    const validGenders = [
      "male",
      "female",
      "other",
    ];


    if (
      !validGenders.includes(
        identity.gender.toLowerCase()
      )
    ) {
      issues.push({
        issue:
          "Extracted gender value is not recognized",
        score: 10,
      });
    }
  }


  // ====================================================
  // 5. DOCUMENT ID VALIDATION
  // ====================================================

  if (
    identity.documentId
  ) {
    if (
      !isValidDocumentId(
        identity.documentId
      )
    ) {
      issues.push({
        issue:
          "Extracted document ID has an unusual format",
        score: 10,
      });
    }


    // Too many spaces
    if (
      /\s{2,}/.test(
        identity.documentId
      )
    ) {
      issues.push({
        issue:
          "Document ID contains unusual spacing",
        score: 5,
      });
    }
  }


  // ====================================================
  // 6. ADDRESS VALIDATION
  // ====================================================

  if (
    identity.address
  ) {
    if (
      identity.address.length < 10
    ) {
      issues.push({
        issue:
          "Extracted address contains very little information",
        score: 5,
      });
    }


    if (
      identity.address.length > 250
    ) {
      issues.push({
        issue:
          "Extracted address is unusually long",
        score: 5,
      });
    }
  }


  // ====================================================
  // 7. FIELD CONSISTENCY
  // ====================================================

  const consistency =
    checkIdentityConsistency(
      identity,
      text
    );


  issues.push(
    ...consistency.issues
  );


  // ====================================================
  // 8. FIELD COMPLETENESS
  // ====================================================

  const completeness =
    calculateFieldCompleteness(
      identity,
      expectedFields
    );


  // We expose completeness,
  // but do not add a large penalty.
  //
  // Different identity documents can
  // legitimately contain different fields.

  if (
    completeness < 40
  ) {
    issues.push({
      issue:
        "A large portion of expected identity information could not be extracted",
      score: 10,
    });
  }


  return {
    valid:
      issues.length === 0,

    completeness,

    expectedFields,

    issues,
  };
}


// ======================================================
// EXPECTED IDENTITY FIELDS
// ======================================================

function getExpectedIdentityFields(
  documentCategory
) {
  /*
   * We use a conservative generic identity
   * document profile.
   *
   * Not every real document contains every field.
   */

  if (
    documentCategory ===
      "image" ||
    documentCategory ===
      "pdf"
  ) {
    return [
      "name",
      "dateOfBirth",
      "documentId",
    ];
  }


  if (
    documentCategory ===
    "docx"
  ) {
    return [
      "name",
      "dateOfBirth",
    ];
  }


  if (
    documentCategory ===
    "doc"
  ) {
    return [
      "name",
      "dateOfBirth",
    ];
  }


  return [
    "name",
    "dateOfBirth",
  ];
}


// ======================================================
// MISSING FIELD SCORE
// ======================================================

function getMissingFieldScore(
  field
) {
  switch (field) {
    case "name":
      return 5;

    case "dateOfBirth":
      return 5;

    case "documentId":
      return 5;

    case "gender":
      return 3;

    case "address":
      return 3;

    default:
      return 3;
  }
}


// ======================================================
// FIELD COMPLETENESS
// ======================================================

function calculateFieldCompleteness(
  identity,
  expectedFields
) {
  if (
    !expectedFields.length
  ) {
    return 100;
  }


  let found = 0;


  for (
    const field
    of expectedFields
  ) {
    if (
      identity[field]
    ) {
      found++;
    }
  }


  return Math.round(
    (found /
      expectedFields.length) *
      100
  );
}


// ======================================================
// IDENTITY CONSISTENCY
// ======================================================

function checkIdentityConsistency(
  identity,
  text
) {
  const issues = [];


  // --------------------------------------------------
  // Name should not contain obvious field labels
  // --------------------------------------------------

  if (
    identity.name &&
    /date|birth|address|gender|document|identity|number/i.test(
      identity.name
    )
  ) {
    issues.push({
      issue:
        "Extracted name appears to contain another document field label",
      score: 10,
    });
  }


  // --------------------------------------------------
  // DOB should not be mixed with another value
  // --------------------------------------------------

  if (
    identity.dateOfBirth &&
    /[A-Za-z]{2,}\s+\d{4}/.test(
      identity.dateOfBirth
    )
  ) {
    // Text dates such as
    // "15 January 2001" are valid.
    // This condition is intentionally not
    // treated as a risk by itself.
  }


  // --------------------------------------------------
  // Document ID should not be a common word
  // --------------------------------------------------

  if (
    identity.documentId &&
    /^(entity|document|identity|number|sample|test)$/i.test(
      identity.documentId
    )
  ) {
    issues.push({
      issue:
        "Extracted document ID appears to be a generic word rather than an identifier",
      score: 15,
    });
  }


  // --------------------------------------------------
  // Address should not simply be a label
  // --------------------------------------------------

  if (
    identity.address &&
    /^(address|document|identity|proof)$/i.test(
      identity.address
    )
  ) {
    issues.push({
      issue:
        "Extracted address appears to be a document label rather than an address",
      score: 10,
    });
  }


  return {
    valid:
      issues.length === 0,

    issues,
  };
}


// ======================================================
// NAME VALIDATION
// ======================================================

function isValidName(
  value
) {
  if (!value) {
    return false;
  }


  const words =
    value
      .trim()
      .split(/\s+/);


  if (
    words.length < 2 ||
    words.length > 5
  ) {
    return false;
  }


  if (
    value.length < 3 ||
    value.length > 60
  ) {
    return false;
  }


  if (
    /\d/.test(value)
  ) {
    return false;
  }


  if (
    /government|india|aadhaar|address|male|female|proof|document|identity|authority/i.test(
      value
    )
  ) {
    return false;
  }


  return words.every(
    (word) =>
      /^[A-Za-z.'-]+$/.test(
        word
      )
  );
}


// ======================================================
// COMMON DOCUMENT TEXT
// ======================================================

function isCommonDocumentText(
  value
) {
  if (!value) {
    return true;
  }


  const blockedWords = [
    "government",
    "india",
    "aadhaar",
    "authority",
    "identity",
    "document",
    "address",
    "proof",
    "citizenship",
    "date",
    "birth",
    "male",
    "female",
    "name",
    "gender",
    "number",
    "sample",
    "specimen",
  ];


  const lowerValue =
    value.toLowerCase();


  return blockedWords.some(
    (word) =>
      lowerValue.includes(
        word
      )
  );
}


// ======================================================
// DOCUMENT ID VALIDATION
// ======================================================

function isValidDocumentId(
  value
) {
  if (!value) {
    return false;
  }


  const cleaned =
    value
      .replace(/\s/g, "")
      .trim();


  if (
    cleaned.length < 6 ||
    cleaned.length > 30
  ) {
    return false;
  }


  // Must contain at least one number
  if (
    !/\d/.test(
      cleaned
    )
  ) {
    return false;
  }


  // Only reasonable identifier characters
  if (
    !/^[A-Za-z0-9\-\/]+$/.test(
      cleaned
    )
  ) {
    return false;
  }


  return true;
}


// ======================================================
// DATE OF BIRTH PARSER
// ======================================================

function parseDateOfBirth(
  value
) {
  if (!value) {
    return null;
  }


  // ====================================================
  // Numeric format
  // 15/01/2001
  // 15-01-2001
  // ====================================================

  const numericMatch =
    value.match(
      /^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/
    );


  if (
    numericMatch
  ) {
    const day =
      Number(
        numericMatch[1]
      );

    const month =
      Number(
        numericMatch[2]
      );

    const year =
      Number(
        numericMatch[3]
      );


    const date =
      new Date(
        year,
        month - 1,
        day
      );


    if (
      date.getFullYear() !==
        year ||
      date.getMonth() !==
        month - 1 ||
      date.getDate() !==
        day
    ) {
      return null;
    }


    return date;
  }


  // ====================================================
  // Text format
  // 15 January 2001
  // ====================================================

  const textMatch =
    value.match(
      /^(\d{1,2})\s+(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{4})$/i
    );


  if (
    textMatch
  ) {
    const day =
      Number(
        textMatch[1]
      );


    const monthName =
      textMatch[2]
        .toLowerCase();


    const year =
      Number(
        textMatch[3]
      );


    const months = {
      january: 0,
      february: 1,
      march: 2,
      april: 3,
      may: 4,
      june: 5,
      july: 6,
      august: 7,
      september: 8,
      october: 9,
      november: 10,
      december: 11,
    };


    const month =
      months[monthName];


    const date =
      new Date(
        year,
        month,
        day
      );


    if (
      date.getFullYear() !==
        year ||
      date.getMonth() !==
        month ||
      date.getDate() !==
        day
    ) {
      return null;
    }


    return date;
  }


  return null;
}


// ======================================================
// CALCULATE AGE
// ======================================================

function calculateAge(
  birthDate,
  today
) {
  let age =
    today.getFullYear() -
    birthDate.getFullYear();


  const monthDifference =
    today.getMonth() -
    birthDate.getMonth();


  if (
    monthDifference < 0 ||
    (
      monthDifference === 0 &&
      today.getDate() <
        birthDate.getDate()
    )
  ) {
    age--;
  }


  return age;
}


// ======================================================
// FORMAT FIELD NAME
// ======================================================

function formatFieldName(
  field
) {
  switch (field) {
    case "name":
      return "Name";

    case "dateOfBirth":
      return "Date of birth";

    case "documentId":
      return "Document ID";

    case "gender":
      return "Gender";

    case "address":
      return "Address";

    default:
      return field;
  }
}


// ======================================================
// CLEAN EXTRACTED VALUE
// ======================================================

function cleanExtractedValue(
  value
) {
  if (!value) {
    return null;
  }


  return value
    .replace(
      /\s+/g,
      " "
    )
    .replace(
      /^[\s:;\-,|]+/,
      ""
    )
    .replace(
      /[\s:;\-,|]+$/,
      ""
    )
    .trim();
}