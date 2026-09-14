import { cookies } from "next/headers";
import jwt from "jsonwebtoken";
import connectDB from "@/lib/mongodb";
import User from "@/models/User";

export async function getAuthenticatedUser() {
  try {
    // 1. Get cookies
    const cookieStore = await cookies();

    // 2. Get authentication token
    const token = cookieStore.get("auth_token")?.value;

    // No token means user is not logged in
    if (!token) {
      return null;
    }

    // 3. Check JWT secret
    if (!process.env.JWT_SECRET) {
      throw new Error("JWT_SECRET is not defined");
    }

    // 4. Verify JWT
    let decoded;

    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch (error) {
      console.error("JWT verification failed:", error);
      return null;
    }

    // 5. Make sure token contains userId
    if (!decoded?.userId) {
      return null;
    }

    // 6. Make sure this is a normal user token
    if (decoded.role !== "user") {
      return null;
    }

    // 7. Connect to MongoDB
    await connectDB();

    // 8. Find user
    const user = await User.findById(decoded.userId).select(
      "-password"
    );

    // User no longer exists
    if (!user) {
      return null;
    }

    // 9. Return authenticated user
    return user;
  } catch (error) {
    console.error("Authentication helper error:", error);
    return null;
  }
}