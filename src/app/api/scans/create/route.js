import { NextResponse } from "next/server";

import { getDb, isValidId, mapDocument, mapScan } from "@/lib/db";
import { getAuthenticatedUser } from "@/lib/auth";

import { extractAndAnalyzeDocument } from "@/lib/scanner";

export const runtime = "nodejs";

function fail(message, status, error) {
  return NextResponse.json(
    {
      success: false,
      message,
      error: process.env.NODE_ENV === "development" ? error?.message : undefined,
    },
    { status }
  );
}

function asArray(value) {
  return Array.isArray(value) ? value : [];
}

function asObject(value) {
  return value && typeof value === "object" ? value : {};
}

export async function POST(request) {
  let document = null;
  let sql = null;

  try {
    console.log("\n======================================");
    console.log("DOCUMENT SCANNING STARTED");
    console.log("======================================");

    // Authentication
    const user = await getAuthenticatedUser();

    if (!user) {
      return fail("Unauthorized. Please login first.", 401);
    }

    sql = await getDb();

    // Request body
    const body = await request.json();
    const documentId = body?.documentId;

    console.log("Document ID:", documentId);

    if (!documentId) {
      return fail("documentId is required.", 400);
    }

    if (!isValidId(documentId)) {
      return fail("Invalid document ID.", 400);
    }

    // Find the user's document
    const [docRow] = await sql`
      SELECT * FROM documents WHERE id = ${documentId} AND user_id = ${user.id}
    `;

    document = mapDocument(docRow);

    if (!document) {
      return fail("Document not found.", 404);
    }

    console.log("Document found:", document.fileName);

    // Already scanned?
    const [existingRow] = await sql`
      SELECT * FROM scan_results WHERE document_id = ${document.id} AND user_id = ${user.id}
    `;

    if (existingRow) {
      const existingScan = mapScan(existingRow);

      console.log("Existing scan found:", existingScan.id);

      return NextResponse.json(
        {
          success: true,
          message: "Scan already completed.",
          scanId: existingScan.id,
          scan: existingScan,
          result: existingScan,
        },
        { status: 200 }
      );
    }

    // Mark document as processing
    await sql`UPDATE documents SET status = 'processing', updated_at = now() WHERE id = ${document.id}`;

    console.log("Starting document analysis...");

    // Extract + analyze
    const analysisResult = await extractAndAnalyzeDocument(document);

    console.log("Document analysis completed.");
    console.log("Extraction method:", analysisResult?.extraction?.method);
    console.log("Risk score:", analysisResult?.riskScore);

    const extractedText = analysisResult?.extractedText || "";

    const extraction = {
      method: analysisResult?.extraction?.method || "unknown",
      textLength: analysisResult?.extraction?.textLength ?? extractedText.length,
      pageCount: analysisResult?.extraction?.pageCount ?? null,
      ocrConfidence: analysisResult?.extraction?.ocrConfidence ?? null,
      extractionError: analysisResult?.extraction?.extractionError ?? null,
    };

    const riskScore = Math.max(
      0,
      Math.min(100, Math.round(Number(analysisResult?.riskScore ?? 0)) || 0)
    );

    const status = ["verified", "suspicious", "fake"].includes(analysisResult?.status)
      ? analysisResult.status
      : "verified";

    const riskLevel = ["LOW", "MEDIUM", "HIGH"].includes(analysisResult?.riskLevel)
      ? analysisResult.riskLevel
      : "LOW";

    // Save scan result
    const [scanRow] = await sql`
      INSERT INTO scan_results (
        document_id, user_id, status, risk_score, risk_level,
        detected_issues, risk_reasons, extracted_text, extraction,
        extracted_data, document_classification, identity_validation,
        text_tampering, visual_tampering, analysis
      ) VALUES (
        ${document.id}, ${user.id}, ${status}, ${riskScore}, ${riskLevel},
        ${JSON.stringify(asArray(analysisResult?.detectedIssues))}::jsonb,
        ${JSON.stringify(asArray(analysisResult?.riskReasons))}::jsonb,
        ${extractedText},
        ${JSON.stringify(extraction)}::jsonb,
        ${JSON.stringify(asObject(analysisResult?.extractedData))}::jsonb,
        ${JSON.stringify(asObject(analysisResult?.documentClassification))}::jsonb,
        ${JSON.stringify(asObject(analysisResult?.identityValidation))}::jsonb,
        ${JSON.stringify(asObject(analysisResult?.textTampering))}::jsonb,
        ${JSON.stringify(asObject(analysisResult?.visualTampering))}::jsonb,
        ${analysisResult?.analysis || ""}
      )
      RETURNING *
    `;

    const scan = mapScan(scanRow);

    // Mark document completed
    await sql`UPDATE documents SET status = 'completed', updated_at = now() WHERE id = ${document.id}`;

    console.log("======================================");
    console.log("DOCUMENT SCANNING COMPLETED");
    console.log("Scan ID:", scan.id, "| Risk:", scan.riskScore, scan.riskLevel, "| Status:", scan.status);
    console.log("======================================\n");

    return NextResponse.json(
      {
        success: true,
        message: "Document scanned successfully.",
        scanId: scan.id,
        scan,
        result: scan,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("DOCUMENT SCANNING ERROR", error);

    if (document && sql) {
      await sql`UPDATE documents SET status = 'failed', updated_at = now() WHERE id = ${document.id}`.catch(
        (e) => console.error("Could not update document status:", e)
      );
    }

    return fail("Document scanning failed.", 500, error);
  }
}
