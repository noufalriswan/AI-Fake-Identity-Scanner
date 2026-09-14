import { NextRequest, NextResponse } from "next/server";
import { jwtVerify } from "jose";

const JWT_SECRET = process.env.JWT_SECRET;

async function verifyToken(token: string) {
  if (!JWT_SECRET) {
    throw new Error("JWT_SECRET is not defined");
  }

  const secret = new TextEncoder().encode(JWT_SECRET);

  return await jwtVerify(token, secret);
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const token = request.cookies.get("auth_token")?.value;

  const isProtectedRoute =
    pathname.startsWith("/dashboard") ||
    pathname.startsWith("/upload") ||
    pathname.startsWith("/results");

  const isAuthRoute =
    pathname === "/login" ||
    pathname === "/register";

  // =========================
  // PROTECTED ROUTES
  // =========================

  if (isProtectedRoute) {
    if (!token) {
      return NextResponse.redirect(
        new URL("/login", request.url)
      );
    }

    try {
      await verifyToken(token);

      return NextResponse.next();
    } catch (error) {
      console.error("Invalid authentication token:", error);

      const response = NextResponse.redirect(
        new URL("/login", request.url)
      );

      response.cookies.delete("auth_token");

      return response;
    }
  }

  // =========================
  // LOGIN / REGISTER
  // =========================

  if (isAuthRoute && token) {
    try {
      await verifyToken(token);

      return NextResponse.redirect(
        new URL("/dashboard", request.url)
      );
    } catch (error) {
      console.error("Invalid authentication token:", error);

      const response = NextResponse.next();

      response.cookies.delete("auth_token");

      return response;
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/upload/:path*",
    "/results/:path*",
    "/login",
    "/register",
  ],
};