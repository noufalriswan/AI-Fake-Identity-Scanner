import { getDb } from "@/lib/db";

export async function GET() {
  try {
    const sql = await getDb();
    const [{ now }] = await sql`SELECT now()`;

    return Response.json({
      success: true,
      message: "Neon database connected successfully",
      serverTime: now,
    });
  } catch (error) {
    console.error("Database connection error:", error);

    return Response.json(
      { success: false, message: "Database connection failed" },
      { status: 500 }
    );
  }
}
