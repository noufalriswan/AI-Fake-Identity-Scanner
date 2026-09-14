import mongoose from "mongoose";

import connectDB from "@/lib/mongodb";
import { getAuthenticatedUser } from "@/lib/auth";

import Document from "@/models/Document";
import ScanResult from "@/models/ScanResult";

import { extractDocumentText } from "@/lib/documentExtractor";
import { analyzeDocument } from "@/lib/scanner";

export const runtime = "nodejs";

export async function POST(request) {
  let document = null;

  try {
    // --------------------------------------------------
    // 1. Check authentication
    // --------------------------------------------------

    const user = await getAuthenticatedUser();

    if (!user) {
      return Response.json(
        {
          success: false,
          message:
            "Unauthorized. Please login first.",
        },
        { status: 401 }
      );
    }

    // --------------------------------------------------
    // 2. Connect MongoDB
    // --------------------------------------------------

    await connectDB();

    // --------------------------------------------------
    // 3. Read request body
    // --------------------------------------------------

    const body = await request.json();

    const { documentId } = body;

    console.log(
      "Scan request received. documentId:",
      documentId
    );

    if (!documentId) {
      return Response.json(
        {
          success: false,
          message: "documentId is required",
        },
        { status: 400 }
      );
    }

    // --------------------------------------------------
    // 4. Validate MongoDB ObjectId
    // --------------------------------------------------

    if (!mongoose.Types.ObjectId.isValid(documentId)) {
      return Response.json(
        {
          success: false,
          message: "Invalid documentId",
        },
        { status: 400 }
      );
    }

    // --------------------------------------------------
    // 5. Find document belonging to logged-in user
    // --------------------------------------------------

    document = await Document.findOne({
      _id: documentId,
      userId: user._id,
    });

    if (!document) {
      return Response.json(
        {
          success: false,
          message:
            "Document not found or you do not have permission to access it.",
        },
        { status: 404 }
      );
    }

    console.log(
      "Document found:",
      document.fileName
    );

    console.log(
      "Document path:",
      document.fileUrl
    );

    console.log(
      "Document type:",
      document.fileType
    );

    // --------------------------------------------------
    // 6. Check whether already scanned
    // --------------------------------------------------

    const existingScan =
      await ScanResult.findOne({
        documentId: document._id,
        userId: user._id,
      });

    if (existingScan) {
      console.log(
        "Existing scan found:",
        existingScan._id.toString()
      );

      return Response.json(
        {
          success: true,
          message:
            "Document has already been scanned.",

          scan: {
            id: existingScan._id.toString(),

            documentId:
              existingScan.documentId.toString(),

            status: existingScan.status,

            riskScore:
              existingScan.riskScore,

            detectedIssues:
              existingScan.detectedIssues,

            extractedData:
              existingScan.extractedData,

            analysis:
              existingScan.analysis,

            createdAt:
              existingScan.createdAt,
          },
        },
        { status: 200 }
      );
    }

    // --------------------------------------------------
    // 7. Mark document as processing
    // --------------------------------------------------

    document.status = "processing";

    await document.save();

    console.log(
      "Document status changed to processing"
    );

    // --------------------------------------------------
    // 8. Extract document text
    // --------------------------------------------------

    console.log(
      "Starting document extraction..."
    );

    const extractedDocument =
      await extractDocumentText(document);

    console.log(
      "Extraction completed."
    );

    console.log(
      "Extraction method:",
      extractedDocument?.method
    );

    console.log(
      "Extracted text length:",
      extractedDocument?.text?.length || 0
    );

    // --------------------------------------------------
    // 9. Analyze document
    // --------------------------------------------------

    console.log(
      "Starting document analysis..."
    );

    const analysis =
      await analyzeDocument(
        document,
        extractedDocument
      );

    console.log(
      "Analysis completed."
    );

    console.log(
      "Status:",
      analysis.status
    );

    console.log(
      "Risk score:",
      analysis.riskScore
    );

    // --------------------------------------------------
    // 10. Save scan result
    // --------------------------------------------------

    const scanResult =
      await ScanResult.create({
        documentId: document._id,

        userId: user._id,

        status: analysis.status,

        riskScore: analysis.riskScore,

        detectedIssues:
          analysis.detectedIssues,

        extractedData:
          analysis.extractedData,

        analysis:
          analysis.analysis,
      });

    console.log(
      "Scan result saved:",
      scanResult._id.toString()
    );

    // --------------------------------------------------
    // 11. Mark document completed
    // --------------------------------------------------

    document.status = "completed";

    await document.save();

    console.log(
      "Document status changed to completed"
    );

    // --------------------------------------------------
    // 12. Return result
    // --------------------------------------------------

    return Response.json(
      {
        success: true,

        message:
          "Document scanned successfully",

        scan: {
          id: scanResult._id.toString(),

          documentId:
            scanResult.documentId.toString(),

          status:
            scanResult.status,

          riskScore:
            scanResult.riskScore,

          detectedIssues:
            scanResult.detectedIssues,

          extractedData:
            scanResult.extractedData,

          analysis:
            scanResult.analysis,

          createdAt:
            scanResult.createdAt,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    // --------------------------------------------------
    // Error logging
    // --------------------------------------------------

    console.error(
      "===================================="
    );

    console.error(
      "SCAN CREATION ERROR"
    );

    console.error(
      "Message:",
      error?.message
    );

    console.error(
      "Stack:",
      error?.stack
    );

    console.error(
      "===================================="
    );

    // --------------------------------------------------
    // Mark document as failed
    // --------------------------------------------------

    if (document?._id) {
      try {
        document.status = "failed";

        await document.save();

        console.log(
          "Document status changed to failed"
        );
      } catch (statusError) {
        console.error(
          "Could not update document status:",
          statusError
        );
      }
    }

    // --------------------------------------------------
    // Return error
    // --------------------------------------------------

    return Response.json(
      {
        success: false,

        message:
          "Something went wrong while scanning the document",

        // Development only
        error:
          process.env.NODE_ENV === "development"
            ? error?.message
            : undefined,
      },
      { status: 500 }
    );
  }
}