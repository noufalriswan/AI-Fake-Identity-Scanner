import { getDb, mapUser } from "@/lib/db";
import bcrypt from "bcryptjs";

function fail(message, status) {
  return Response.json({ success: false, message }, { status });
}

export async function POST(request) {
  try {
    const sql = await getDb();

    const { name, email, password } = await request.json();

    // Validate required fields
    if (!name || !email || !password) {
      return fail("Name, email and password are required", 400);
    }

    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();

    if (cleanName.length < 2) {
      return fail("Name must contain at least 2 characters", 400);
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return fail("Please enter a valid email address", 400);
    }

    if (password.length < 6) {
      return fail("Password must contain at least 6 characters", 400);
    }

    // Check whether user already exists
    const [existingUser] = await sql`SELECT id FROM users WHERE email = ${cleanEmail}`;

    if (existingUser) {
      return fail("An account with this email already exists", 409);
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    // Create user (free plan, 5 uploads)
    const [row] = await sql`
      INSERT INTO users (name, email, password)
      VALUES (${cleanName}, ${cleanEmail}, ${hashedPassword})
      RETURNING *
    `;

    const user = mapUser(row);

    return Response.json(
      {
        success: true,
        message: "Account created successfully",
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          subscription: user.subscription,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    // Unique violation (two sign-ups with the same email at once)
    if (error?.code === "23505") {
      return fail("An account with this email already exists", 409);
    }

    console.error("Registration error:", error);

    return fail("Something went wrong while creating the account", 500);
  }
}
