import mongoose from "mongoose";

import connectDB from "@/lib/mongodb";
import { getAuthenticatedUser } from "@/lib/auth";

import Document from "@/models/Document";
import ScanResult from "@/models/ScanResult";

import { extractDocumentText } from "@/lib/documentExtractor";
import { analyzeDocument } from "@/lib/scanner";

export const runtime = "nodejs";


// ======================================================
// POST /api/scans/create
// ======================================================

export async function POST(request) {
  let document = null;

  try {
    // --------------------------------------------------
    // Authentication
    // --------------------------------------------------

    const user =
      await getAuthenticatedUser();

    if (!user) {
      return Response.json(
        {
          success: false,
          message:
            "Unauthorized. Please login first.",
        },
        {
          status: 401,
        }
      );
    }


    // --------------------------------------------------
    // Database
    // --------------------------------------------------

    await connectDB();


    // --------------------------------------------------
    // Read request body
    // --------------------------------------------------

    const body =
      await request.json();

    const documentId =
      body?.documentId;


    if (!documentId) {
      return Response.json(
        {
          success: false,
          message:
            "Document ID is required.",
        },
        {
          status: 400,
        }
      );
    }


    // --------------------------------------------------
    // Validate ObjectId
    // --------------------------------------------------

    if (
      !mongoose.Types.ObjectId.isValid(
        documentId
      )
    ) {
      return Response.json(
        {
          success: false,
          message:
            "Invalid document ID.",
        },
        {
          status: 400,
        }
      );
    }


    // --------------------------------------------------
    // Find document owned by user
    // --------------------------------------------------

    document =
      await Document.findOne({
        _id: documentId,
        userId: user._id,
      });


    if (!document) {
      return Response.json(
        {
          success: false,
          message:
            "Document not found.",
        },
        {
          status: 404,
        }
      );
    }


    console.log(
      "=========================================="
    );

    console.log(
      "SCAN STARTED"
    );

    console.log(
      "Document:",
      document.fileName
    );

    console.log(
      "Document ID:",
      document._id.toString()
    );

    console.log(
      "File:",
      document.fileUrl
    );

    console.log(
      "=========================================="
    );


    // --------------------------------------------------
    // Check existing scan
    // --------------------------------------------------

    const existingScan =
      await ScanResult.findOne({
        documentId:
          document._id,

        userId:
          user._id,
      });


    if (existingScan) {
      console.log(
        "Existing scan found."
      );

      return Response.json(
        {
          success: true,

          message:
            "Document has already been scanned.",

          scan: {
            id:
              existingScan._id.toString(),

            status:
              existingScan.status,

            riskScore:
              existingScan.riskScore,

            detectedIssues:
              existingScan.detectedIssues,

            extractedData:
              existingScan.extractedData,

            analysis:
              existingScan.analysis,
          },
        },
        {
          status: 200,
        }
      );
    }


    // --------------------------------------------------
    // Mark document processing
    // --------------------------------------------------

    document.status =
      "processing";

    await document.save();


    // --------------------------------------------------
    // STEP 1
    // Extract document text
    // --------------------------------------------------

    console.log(
      "STEP 1: Extracting document text..."
    );

    const extractedDocument =
      await extractDocumentText(
        document
      );


    console.log(
      "Extraction method:",
      extractedDocument?.method
    );

    console.log(
      "Extracted text length:",
      extractedDocument?.text
        ?.length || 0
    );

    console.log(
      "Page count:",
      extractedDocument?.pageCount
    );


    // --------------------------------------------------
    // Check extraction error
    // --------------------------------------------------

    if (
      extractedDocument?.method ===
        "pdf-extraction-failed" ||
      extractedDocument?.method ===
        "docx-extraction-failed"
    ) {
      console.error(
        "Document extraction failed:",
        extractedDocument?.extractionError
      );

      document.status =
        "failed";

      await document.save();

      return Response.json(
        {
          success: false,

          message:
            "Document text extraction failed.",

          error:
            extractedDocument?.extractionError ||
            "Could not extract document text.",

          extraction:
            extractedDocument,
        },
        {
          status: 422,
        }
      );
    }


    // --------------------------------------------------
    // STEP 2
    // Analyze document
    // --------------------------------------------------

    console.log(
      "STEP 2: Analyzing document..."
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
    // STEP 3
    // Save scan result
    // --------------------------------------------------

    console.log(
      "STEP 3: Saving scan result..."
    );

    const scan =
      await ScanResult.create({
        documentId:
          document._id,

        userId:
          user._id,

        status:
          analysis.status,

        riskScore:
          analysis.riskScore,

        detectedIssues:
          analysis.detectedIssues,

        extractedData:
          analysis.extractedData,

        analysis:
          analysis.analysis,
      });


    // --------------------------------------------------
    // Mark document completed
    // --------------------------------------------------

    document.status =
      "completed";

    await document.save();


    console.log(
      "=========================================="
    );

    console.log(
      "SCAN COMPLETED SUCCESSFULLY"
    );

    console.log(
      "Scan ID:",
      scan._id.toString()
    );

    console.log(
      "=========================================="
    );


    // --------------------------------------------------
    // Return response
    // --------------------------------------------------

    return Response.json(
      {
        success: true,

        message:
          "Document scanned successfully.",

        scan: {
          id:
            scan._id.toString(),

          status:
            scan.status,

          riskScore:
            scan.riskScore,

          detectedIssues:
            scan.detectedIssues,

          extractedData:
            scan.extractedData,

          analysis:
            scan.analysis,

          createdAt:
            scan.createdAt,
        },
      },
      {
        status: 201,
      }
    );

  } catch (error) {

    console.error(
      "=========================================="
    );

    console.error(
      "SCAN ERROR"
    );

    console.error(
      error
    );

    console.error(
      "=========================================="
    );


    // --------------------------------------------------
    // Mark document failed
    // --------------------------------------------------

    if (document) {
      try {
        document.status =
          "failed";

        await document.save();
      } catch (statusError) {
        console.error(
          "Could not update document status:",
          statusError
        );
      }
    }


    // --------------------------------------------------
    // Return detailed error
    // --------------------------------------------------

    return Response.json(
      {
        success: false,

        message:
          "Something went wrong while scanning the document.",

        error:
          error?.message ||
          "Unknown scan error.",
      },
      {
        status: 500,
      }
    );
  }
}