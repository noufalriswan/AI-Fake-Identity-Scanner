import { NextResponse } from "next/server";

import { getDb, isValidId, mapDocument, mapScan } from "@/lib/db";
import { getAuthenticatedUser } from "@/lib/auth";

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

export async function GET(request, { params }) {
  try {
    // Authentication
    const user = await getAuthenticatedUser();

    if (!user) {
      return fail("Unauthorized.", 401);
    }

    const { id } = await params;

    if (!isValidId(id)) {
      return fail("Invalid scan ID.", 400);
    }

    const sql = await getDb();

    // Find scan (only the owner's)
    const [scanRow] = await sql`
      SELECT * FROM scan_results WHERE id = ${id} AND user_id = ${user.id}
    `;

    const scan = mapScan(scanRow);

    if (!scan) {
      return fail("Scan result not found.", 404);
    }

    const [docRow] = await sql`SELECT * FROM documents WHERE id = ${scan.documentId}`;
    const document = mapDocument(docRow);

    const extractedText = scan.extractedText || "";

    const extraction = {
      method: scan.extraction?.method || "unknown",
      textLength: scan.extraction?.textLength ?? extractedText.length,
      pageCount: scan.extraction?.pageCount ?? null,
      ocrConfidence: scan.extraction?.ocrConfidence ?? null,
      extractionError: scan.extraction?.extractionError || null,
    };

    const riskScore = Number(scan.riskScore ?? 0);

    const riskLevel =
      scan.riskLevel ||
      (riskScore >= 70 ? "HIGH" : riskScore >= 40 ? "MEDIUM" : "LOW");

    const result = {
      ...scan,
      status: scan.status || "verified",
      riskScore,
      riskLevel,
      extractedText,
      extraction,
      // The results page expects the document object here
      documentId: document,
    };

    return NextResponse.json(
      { success: true, scan: result, result, document },
      { status: 200 }
    );
  } catch (error) {
    console.error("Get scan error:", error);

    return fail("Failed to load scan result.", 500, error);
  }
}
