import connectDB from "@/lib/mongodb";
import { getAuthenticatedUser } from "@/lib/auth";
import Document from "@/models/Document";
import ScanResult from "@/models/ScanResult";

export async function GET() {
  try {
    // -----------------------------
    // 1. Authenticate user
    // -----------------------------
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

    // -----------------------------
    // 2. Connect MongoDB
    // -----------------------------
    await connectDB();

    // -----------------------------
    // 3. Get total documents
    // -----------------------------
    const totalDocuments = await Document.countDocuments({
      userId: user._id,
    });

    // -----------------------------
    // 4. Get scan statistics
    // -----------------------------
    const verified = await ScanResult.countDocuments({
      userId: user._id,
      status: "verified",
    });

    const suspicious = await ScanResult.countDocuments({
      userId: user._id,
      status: "suspicious",
    });

    const fakeDetected = await ScanResult.countDocuments({
      userId: user._id,
      status: "fake",
    });

    // -----------------------------
    // 5. Get recent documents
    // -----------------------------
    const recentDocuments = await Document.find({
      userId: user._id,
    })
      .sort({ createdAt: -1 })
      .limit(5)
      .lean();

    // -----------------------------
    // 6. Get recent scan results
    // -----------------------------
    const recentScans = await ScanResult.find({
      userId: user._id,
    })
      .sort({ createdAt: -1 })
      .limit(5)
      .populate("documentId", "fileName fileType")
      .lean();

    // -----------------------------
    // 7. Subscription information
    // -----------------------------
    const uploadLimit =
      user.subscription?.uploadLimit ?? 5;

    const uploadsUsed =
      user.subscription?.uploadsUsed ?? 0;

    const remainingUploads = Math.max(
      uploadLimit - uploadsUsed,
      0
    );

    // -----------------------------
    // 8. Return dashboard data
    // -----------------------------
    return Response.json(
      {
        success: true,

        user: {
          id: user._id.toString(),
          name: user.name,
          email: user.email,
        },

        statistics: {
          totalDocuments,
          verified,
          suspicious,
          fakeDetected,
        },

        subscription: {
          plan: user.subscription?.plan ?? "free",
          status: user.subscription?.status ?? "active",
          uploadLimit,
          uploadsUsed,
          remainingUploads,
        },

        recentDocuments: recentDocuments.map(
          (document) => ({
            id: document._id.toString(),
            fileName: document.fileName,
            fileType: document.fileType,
            fileSize: document.fileSize,
            status: document.status,
            createdAt: document.createdAt,
          })
        ),

        recentScans: recentScans.map((scan) => ({
          id: scan._id.toString(),

          documentId:
            scan.documentId?._id?.toString() ?? null,

          fileName:
            scan.documentId?.fileName ??
            "Unknown document",

          status: scan.status,

          riskScore: scan.riskScore,

          detectedIssues:
            scan.detectedIssues ?? [],

          createdAt: scan.createdAt,
        })),
      },
      { status: 200 }
    );
  } catch (error) {
    console.error(
      "Dashboard API error:",
      error
    );

    return Response.json(
      {
        success: false,
        message:
          "Something went wrong while loading the dashboard",
      },
      { status: 500 }
    );
  }
}