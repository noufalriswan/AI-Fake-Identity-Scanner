import connectDB from "@/lib/mongodb";
import { getAuthenticatedUser } from "@/lib/auth";
import ScanResult from "@/models/ScanResult";

export async function GET(request, { params }) {
  try {
    const user = await getAuthenticatedUser();

    if (!user) {
      return Response.json(
        {
          success: false,
          message: "Unauthorized. Please login first.",
        },
        { status: 401 }
      );
    }

    await connectDB();

    const { id } = await params;

    const scan = await ScanResult.findOne({
      _id: id,
      userId: user._id,
    })
      .populate(
        "documentId",
        "fileName fileType fileSize status createdAt"
      )
      .lean();

    if (!scan) {
      return Response.json(
        {
          success: false,
          message: "Scan result not found",
        },
        { status: 404 }
      );
    }

    return Response.json(
      {
        success: true,

        scan: {
          id: scan._id.toString(),

          document: scan.documentId
            ? {
                id: scan.documentId._id.toString(),
                fileName: scan.documentId.fileName,
                fileType: scan.documentId.fileType,
                fileSize: scan.documentId.fileSize,
                status: scan.documentId.status,
                createdAt: scan.documentId.createdAt,
              }
            : null,

          status: scan.status,

          riskScore: scan.riskScore,

          detectedIssues:
            scan.detectedIssues || [],

          extractedData:
            scan.extractedData || {},

          analysis: scan.analysis || "",

          createdAt: scan.createdAt,
        },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Get scan result error:", error);

    return Response.json(
      {
        success: false,
        message: "Failed to load scan result",
      },
      { status: 500 }
    );
  }
}