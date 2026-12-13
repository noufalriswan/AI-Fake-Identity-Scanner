import { getDb } from "@/lib/db";
import { getAuthenticatedUser } from "@/lib/auth";

export async function GET() {
  try {
    // 1. Authenticate user
    const user = await getAuthenticatedUser();

    if (!user) {
      return Response.json(
        { success: false, message: "Unauthorized. Please login first." },
        { status: 401 }
      );
    }

    const sql = await getDb();

    // 2. Statistics + recent items
    const [[docCount], [scanCounts], recentDocuments, recentScans] = await Promise.all([
      sql`SELECT COUNT(*)::int AS total FROM documents WHERE user_id = ${user.id}`,
      sql`
        SELECT
          COUNT(*) FILTER (WHERE status = 'verified')::int   AS verified,
          COUNT(*) FILTER (WHERE status = 'suspicious')::int AS suspicious,
          COUNT(*) FILTER (WHERE status = 'fake')::int       AS fake
        FROM scan_results WHERE user_id = ${user.id}
      `,
      sql`
        SELECT * FROM documents WHERE user_id = ${user.id}
        ORDER BY created_at DESC LIMIT 5
      `,
      sql`
        SELECT s.id, s.document_id, s.status, s.risk_score, s.detected_issues, s.created_at,
               d.file_name
        FROM scan_results s
        LEFT JOIN documents d ON d.id = s.document_id
        WHERE s.user_id = ${user.id}
        ORDER BY s.created_at DESC LIMIT 5
      `,
    ]);

    // 3. Subscription information
    const uploadLimit = user.subscription?.uploadLimit ?? 5;
    const uploadsUsed = user.subscription?.uploadsUsed ?? 0;

    return Response.json(
      {
        success: true,

        user: { id: user.id, name: user.name, email: user.email },

        statistics: {
          totalDocuments: docCount.total,
          verified: scanCounts.verified,
          suspicious: scanCounts.suspicious,
          fakeDetected: scanCounts.fake,
        },

        subscription: {
          plan: user.subscription?.plan ?? "free",
          status: user.subscription?.status ?? "active",
          uploadLimit,
          uploadsUsed,
          remainingUploads: Math.max(uploadLimit - uploadsUsed, 0),
        },

        recentDocuments: recentDocuments.map((d) => ({
          id: d.id,
          fileName: d.file_name,
          fileType: d.file_type,
          fileSize: d.file_size,
          status: d.status,
          createdAt: d.created_at,
        })),

        recentScans: recentScans.map((s) => ({
          id: s.id,
          documentId: s.document_id,
          fileName: s.file_name ?? "Unknown document",
          status: s.status,
          riskScore: s.risk_score,
          detectedIssues: s.detected_issues ?? [],
          createdAt: s.created_at,
        })),
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Dashboard API error:", error);

    return Response.json(
      { success: false, message: "Something went wrong while loading the dashboard" },
      { status: 500 }
    );
  }
}
