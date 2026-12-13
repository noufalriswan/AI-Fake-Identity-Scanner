import { cookies } from "next/headers";
import jwt from "jsonwebtoken";
import { getDb, isValidId, mapUser } from "@/lib/db";

export async function getAuthenticatedUser() {
  try {
    // 1. Get authentication token from cookies
    const cookieStore = await cookies();
    const token = cookieStore.get("auth_token")?.value;

    // No token means user is not logged in
    if (!token) {
      return null;
    }

    // 2. Check JWT secret
    if (!process.env.JWT_SECRET) {
      throw new Error("JWT_SECRET is not defined");
    }

    // 3. Verify JWT
    let decoded;

    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch (error) {
      console.error("JWT verification failed:", error);
      return null;
    }

    // 4. Token must be a normal user token with a valid id
    if (decoded?.role !== "user" || !isValidId(decoded?.userId)) {
      return null;
    }

    // 5. Find user
    const sql = await getDb();
    const [row] = await sql`SELECT * FROM users WHERE id = ${decoded.userId}`;

    const user = mapUser(row);

    if (!user) {
      return null;
    }

    delete user.password;

    return user;
  } catch (error) {
    console.error("Authentication helper error:", error);
    return null;
  }
}
