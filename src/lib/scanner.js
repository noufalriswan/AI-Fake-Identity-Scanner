import fs from "fs/promises";
import path from "path";

import { extractDocumentText } from "@/lib/documentExtractor";

import {
  runVisualTampering,
} from "@/lib/pythonVisualTampering";

import {
  runPDFVisualTampering,
} from "@/lib/pythonPDFVisualTampering";


// ============================================================
// NORMALIZE TEXT
// ============================================================

function normalizeText(text) {

  return (text || "")
    .replace(/\r/g, "")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}


// ============================================================
// DOCUMENT CLASSIFICATION
// ============================================================

function classifyIdentityDocument(text) {

  const normalized =
    normalizeText(text).toLowerCase();


  const classifications = {

    aadhaar: [
      "aadhaar",
      "aadhar",
      "unique identification",
      "uidai",
      "vid",
      "enrolment no",
      "enrollment no",
    ],

    pan: [
      "income tax department",
      "permanent account number",
      "pan card",
    ],

    passport: [
      "passport",
      "republic of india",
      "nationality",
    ],

    "driving-licence": [
      "driving licence",
      "driving license",
      "dl no",
      "licence",
      "license",
    ],

    "voter-id": [
      "election commission",
      "voter",
      "epic",
      "elector",
    ],
  };


  let bestType =
    "generic-identity-document";

  let bestScore = 0;


  for (
    const [type, keywords]
    of Object.entries(
      classifications
    )
  ) {

    let score = 0;

    for (
      const keyword of keywords
    ) {

      if (
        normalized.includes(keyword)
      ) {

        score++;
      }
    }


    if (
      score > bestScore
    ) {

      bestScore = score;

      bestType = type;
    }
  }


  if (
    bestScore === 0
  ) {

    return {
      type: "unknown",

      confidence: 0,

      matchedKeywords: [],
    };
  }


  const matchedKeywords =
    classifications[
      bestType
    ].filter(
      (keyword) =>
        normalized.includes(
          keyword
        )
    );


  const confidence =
    Math.min(
      100,
      Math.round(
        (
          bestScore /
          classifications[
            bestType
          ].length
        ) *
        100
      )
    );


  return {

    type:
      bestType,

    confidence,

    matchedKeywords,
  };
}


// ============================================================
// EXTRACT NAME
// ============================================================

function extractName(text) {

  const lines =
    normalizeText(text)
      .split("\n")
      .map(
        (line) =>
          line.trim()
      )
      .filter(Boolean);


  const nameCandidates = [];


  for (
    let i = 0;
    i < lines.length;
    i++
  ) {

    const line =
      lines[i];


    const match =
      line.match(
        /^name\s*[:\-]\s*(.+)$/i
      );


    if (match) {

      nameCandidates.push(
        match[1].trim()
      );
    }


    if (
      /^to$/i.test(line) &&
      lines[i + 1]
    ) {

      nameCandidates.push(
        lines[i + 1].trim()
      );
    }
  }


  /*
  | Remove obvious non-name values
  */

  const filtered =
    nameCandidates.filter(
      (name) => {

        if (
          name.length < 3
        ) {
          return false;
        }

        if (
          /^(male|female|address|dob)$/i.test(
            name
          )
        ) {
          return false;
        }

        return true;
      }
    );


  if (
    filtered.length === 0
  ) {

    return null;
  }


  return filtered[0];
}


// ============================================================
// EXTRACT DOB
// ============================================================

function extractDOB(text) {

  const normalized =
    normalizeText(text);


  const match =
    normalized.match(
      /(?:dob|date of birth|birth|பிறந்த நாள்)\s*[:\-\/]?\s*(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4})/i
    );


  if (match) {

    return match[1];
  }


  return null;
}


// ============================================================
// EXTRACT GENDER
// ============================================================

function extractGender(text) {

  const normalized =
    normalizeText(text);


  if (
    /\bmale\b/i.test(
      normalized
    )
  ) {

    return "MALE";
  }


  if (
    /\bfemale\b/i.test(
      normalized
    )
  ) {

    return "FEMALE";
  }


  return null;
}


// ============================================================
// EXTRACT ADDRESS
// ============================================================

function extractAddress(text) {

  const lines =
    normalizeText(text)
      .split("\n")
      .map(
        (line) =>
          line.trim()
      )
      .filter(Boolean);


  for (
    let i = 0;
    i < lines.length;
    i++
  ) {

    if (
      /^address\s*:?\s*$/i.test(
        lines[i]
      )
    ) {

      return lines
        .slice(i + 1, i + 6)
        .join(", ");
    }


    const match =
      lines[i].match(
        /^address\s*:\s*(.+)$/i
      );


    if (match) {

      return match[1].trim();
    }
  }


  return null;
}


// ============================================================
// EXTRACT DOCUMENT ID
// ============================================================

function extractDocumentID(text) {

  const normalized =
    normalizeText(text);


  /*
  | Aadhaar
  */

  const aadhaar =
    normalized.match(
      /\b\d{4}\s\d{4}\s\d{4}\b/
    );


  if (aadhaar) {

    return aadhaar[0];
  }


  /*
  | PAN
  */

  const pan =
    normalized.match(
      /\b[A-Z]{5}[0-9]{4}[A-Z]\b/
    );


  if (pan) {

    return pan[0];
  }


  /*
  | Generic ID
  */

  const id =
    normalized.match(
      /(?:id number|document id|id no|dl no)\s*[:\-]\s*([A-Z0-9\-]+)/i
    );


  if (id) {

    return id[1];
  }


  return null;
}


// ============================================================
// EXTRACT IDENTITY DATA
// ============================================================

function extractIdentityData(
  text
) {

  return {

    name:
      extractName(text),

    dateOfBirth:
      extractDOB(text),

    gender:
      extractGender(text),

    address:
      extractAddress(text),

    documentId:
      extractDocumentID(text),
  };
}


// ============================================================
// NAME CONSISTENCY / TEXT TAMPERING
// ============================================================

function analyzeNameConsistency(
  text,
  extractedData
) {

  const normalized =
    normalizeText(text);


  const names = [];


  /*
  | Name fields
  */

  const nameMatches =
    normalized.matchAll(
      /(?:name|to)\s*[:\-]?\s*([A-Za-z][A-Za-z .'-]{2,60})/gi
    );


  for (
    const match of nameMatches
  ) {

    const name =
      match[1]
        .trim()
        .replace(
          /\s+/g,
          " "
        );


    if (
      name.length >= 3
    ) {

      names.push(name);
    }
  }


  /*
  | Remove duplicates
  */

  const uniqueNames =
    [
      ...new Set(
        names.map(
          (name) =>
            name.toLowerCase()
        )
      ),
    ];


  /*
  | Not enough evidence
  */

  if (
    uniqueNames.length <= 1
  ) {

    return {

      detected: false,

      severity: "none",

      score: 0,

      namesFound:
        uniqueNames,

      message:
        "No conflicting name values were detected.",
    };
  }


  /*
  | Compare names
  */

  const first =
    uniqueNames[0];

  let mismatch = false;


  for (
    const name
    of uniqueNames.slice(1)
  ) {

    if (
      name !== first
    ) {

      mismatch = true;

      break;
    }
  }


  if (!mismatch) {

    return {

      detected: false,

      severity: "none",

      score: 0,

      namesFound:
        uniqueNames,

      message:
        "Name values are consistent.",
    };
  }


  /*
  | Name mismatch
  */

  return {

    detected: true,

    severity: "high",

    score: 45,

    namesFound:
      uniqueNames,

    message:
      "Different name values were detected in the document.",
  };
}


// ============================================================
// IDENTITY VALIDATION
// ============================================================

function validateIdentityData(
  extractedData
) {

  const missingFields = [];


  if (
    !extractedData.name
  ) {

    missingFields.push(
      "Name"
    );
  }


  if (
    !extractedData.dateOfBirth
  ) {

    missingFields.push(
      "Date of Birth"
    );
  }


  if (
    !extractedData.gender
  ) {

    missingFields.push(
      "Gender"
    );
  }


  if (
    !extractedData.address
  ) {

    missingFields.push(
      "Address"
    );
  }


  return {

    valid:
      missingFields.length === 0,

    missingFields,

    message:
      missingFields.length === 0
        ? "All basic identity fields were detected."
        : "Some identity fields could not be detected.",
  };
}


// ============================================================
// VISUAL TAMPERING
// ============================================================

async function analyzeVisualTampering(
  document
) {

  try {

    const filePath =
      path.join(
        process.cwd(),
        document.fileUrl
      );


    /*
    | PDF
    */

    if (
      document.fileType ===
      "application/pdf"
    ) {

      console.log(
        "Running PDF visual tampering analysis..."
      );


      const result =
        await runPDFVisualTampering(
          filePath
        );


      return {

        available:
          true,

        ...result,
      };
    }


    /*
    | JPG / PNG
    */

    if (
      document.fileType ===
        "image/jpeg" ||

      document.fileType ===
        "image/png"
    ) {

      console.log(
        "Running image visual tampering analysis..."
      );


      const result =
        await runVisualTampering(
          filePath
        );


      return {

        available:
          true,

        ...result,
      };
    }


    /*
    | Other document types
    */

    return {

      available: false,

      detected: false,

      score: 0,

      message:
        "Visual tampering analysis is not available for this file type.",
    };


  } catch (error) {

    console.error(
      "Visual tampering analysis failed:",
      error
    );


    return {

      available: false,

      detected: false,

      score: 0,

      message:
        "Visual tampering analysis failed.",

      error:
        error?.message,
    };
  }
}


// ============================================================
// CALCULATE RISK
// ============================================================

function calculateRisk(
  nameTampering,
  visualTampering,
  identityValidation,
  classification
) {

  let score = 0;

  const riskReasons = [];


  /*
  |--------------------------------------------------------------------------
  | TEXT TAMPERING
  |--------------------------------------------------------------------------
  */

  if (
    nameTampering.detected
  ) {

    score += 45;

    riskReasons.push(
      "Conflicting identity name values were detected."
    );
  }


  /*
  |--------------------------------------------------------------------------
  | VISUAL TAMPERING
  |--------------------------------------------------------------------------
  */

  if (
    visualTampering?.detected
  ) {

    /*
    | Visual tampering is a strong indicator.
    */

    score += 40;

    riskReasons.push(
      "Visual document anomalies were detected."
    );
  }


  /*
  |--------------------------------------------------------------------------
  | MISSING IDENTITY INFORMATION
  |--------------------------------------------------------------------------
  */

  if (
    !identityValidation.valid
  ) {

    score += 10;

    riskReasons.push(
      "Some expected identity fields could not be detected."
    );
  }


  /*
  |--------------------------------------------------------------------------
  | UNKNOWN CLASSIFICATION
  |--------------------------------------------------------------------------
  */

  if (
    classification.type ===
    "unknown"
  ) {

    score += 5;

    riskReasons.push(
      "The document type could not be classified."
    );
  }


  /*
  |--------------------------------------------------------------------------
  | LIMIT
  |--------------------------------------------------------------------------
  */

  score =
    Math.min(
      100,
      score
    );


  /*
  |--------------------------------------------------------------------------
  | LEVEL
  |--------------------------------------------------------------------------
  */

  let riskLevel;


  if (
    score >= 70
  ) {

    riskLevel =
      "HIGH";

  } else if (
    score >= 40
  ) {

    riskLevel =
      "MEDIUM";

  } else {

    riskLevel =
      "LOW";
  }


  return {

    riskScore:
      score,

    riskLevel,

    riskReasons,
  };
}


// ============================================================
// FINAL STATUS
// ============================================================

function getStatus(
  riskScore
) {

  if (
    riskScore >= 70
  ) {

    return "fake";
  }


  if (
    riskScore >= 40
  ) {

    return "suspicious";
  }


  return "verified";
}


// ============================================================
// ANALYSIS MESSAGE
// ============================================================

function createAnalysis(
  status,
  riskScore,
  riskLevel,
  classification,
  extraction,
  detectedIssues
) {

  if (
    riskLevel === "HIGH"
  ) {

    return (
      `High-risk indicators were detected. ` +
      `The document received a risk score of ${riskScore}/100. ` +
      `Review the detected issues carefully.`
    );
  }


  if (
    riskLevel === "MEDIUM"
  ) {

    return (
      `The document contains indicators requiring review. ` +
      `The current automated analysis produced a risk score of ${riskScore}/100.`
    );
  }


  return (
    `The document was classified as ${
      classification.type
    }. ` +
    `Current automated analysis produced a low risk score of ${
      riskScore
    }/100. ` +
    `No strong tampering indicators were detected.`
  );
}


// ============================================================
// MAIN ANALYZER
// ============================================================

export async function analyzeDocument(
  document,
  extractedDocument
) {

  /*
  |--------------------------------------------------------------------------
  | TEXT
  |--------------------------------------------------------------------------
  */

  const text =
    normalizeText(
      extractedDocument?.text ||
      ""
    );


  console.log(
    "FINAL EXTRACTED TEXT LENGTH:",
    text.length
  );


  console.log(
    "FINAL EXTRACTION METHOD:",
    extractedDocument?.method
  );


  /*
  |--------------------------------------------------------------------------
  | CLASSIFICATION
  |--------------------------------------------------------------------------
  */

  const classification =
    classifyIdentityDocument(
      text
    );


  /*
  |--------------------------------------------------------------------------
  | IDENTITY
  |--------------------------------------------------------------------------
  */

  const extractedData =
    extractIdentityData(
      text
    );


  /*
  |--------------------------------------------------------------------------
  | VALIDATION
  |--------------------------------------------------------------------------
  */

  const identityValidation =
    validateIdentityData(
      extractedData
    );


  /*
  |--------------------------------------------------------------------------
  | TEXT TAMPERING
  |--------------------------------------------------------------------------
  */

  const textTampering =
    analyzeNameConsistency(
      text,
      extractedData
    );


  /*
  |--------------------------------------------------------------------------
  | VISUAL TAMPERING
  |--------------------------------------------------------------------------
  */

  const visualTampering =
    await analyzeVisualTampering(
      document
    );


  /*
  |--------------------------------------------------------------------------
  | RISK
  |--------------------------------------------------------------------------
  */

  const risk =
    calculateRisk(
      textTampering,
      visualTampering,
      identityValidation,
      classification
    );


  /*
  |--------------------------------------------------------------------------
  | STATUS
  |--------------------------------------------------------------------------
  */

  const status =
    getStatus(
      risk.riskScore
    );


  /*
  |--------------------------------------------------------------------------
  | ISSUES
  |--------------------------------------------------------------------------
  */

  const detectedIssues =
    [];


  if (
    textTampering.detected
  ) {

    detectedIssues.push(
      textTampering.message
    );
  }


  if (
    visualTampering?.detected
  ) {

    detectedIssues.push(
      visualTampering.message ||
        "Visual tampering indicators detected."
    );
  }


  /*
  |--------------------------------------------------------------------------
  | ANALYSIS
  |--------------------------------------------------------------------------
  */

  const analysis =
    createAnalysis(
      status,
      risk.riskScore,
      risk.riskLevel,
      classification,
      extractedDocument,
      detectedIssues
    );


  /*
  |--------------------------------------------------------------------------
  | FINAL RESULT
  |--------------------------------------------------------------------------
  */

  return {

    status,

    riskScore:
      risk.riskScore,

    riskLevel:
      risk.riskLevel,


    detectedIssues,

    riskReasons:
      risk.riskReasons,


    /*
    | IMPORTANT
    */

    extractedText:
      text,


    /*
    | IMPORTANT
    */

    extraction: {

      method:
        extractedDocument?.method ||
        "unknown",

      textLength:
        text.length,

      pageCount:
        extractedDocument?.pageCount ??
        null,

      ocrConfidence:
        extractedDocument?.ocrConfidence ??
        null,

      extractionError:
        extractedDocument?.extractionError ??
        null,
    },


    extractedData,


    documentClassification:
      classification,


    identityValidation,


    textTampering,


    visualTampering,


    analysis,
  };
}


// ============================================================
// EXTRACT + ANALYZE
// ============================================================

export async function extractAndAnalyzeDocument(
  document
) {

  console.log(
    "======================================"
  );

  console.log(
    "DOCUMENT EXTRACTION START"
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
    "======================================"
  );


  /*
  |--------------------------------------------------------------------------
  | EXTRACTION
  |--------------------------------------------------------------------------
  */

  const extractedDocument =
    await extractDocumentText(
      document
    );


  console.log(
    "Native PDF/text extraction result:"
  );

  console.log(
    "Method:",
    extractedDocument?.method
  );

  console.log(
    "Text length:",
    extractedDocument?.text?.length ||
      0
  );


  /*
  |--------------------------------------------------------------------------
  | ANALYSIS
  |--------------------------------------------------------------------------
  */

  const result =
    await analyzeDocument(
      document,
      extractedDocument
    );


  console.log(
    "======================================"
  );

  console.log(
    "FINAL ANALYSIS"
  );

  console.log(
    "Status:",
    result.status
  );

  console.log(
    "Risk:",
    result.riskScore
  );

  console.log(
    "Risk level:",
    result.riskLevel
  );

  console.log(
    "Text length:",
    result.extraction.textLength
  );

  console.log(
    "======================================"
  );


  return result;
}