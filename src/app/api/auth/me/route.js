import { getAuthenticatedUser } from "@/lib/auth";

export async function GET() {
  try {
    const user = await getAuthenticatedUser();

    if (!user) {
      return Response.json(
        {
          success: false,
          authenticated: false,
          message: "Not authenticated",
        },
        { status: 401 }
      );
    }

    return Response.json(
      {
        success: true,
        authenticated: true,
        user: {
          id: user._id.toString(),
          name: user.name,
          email: user.email,
          role: "user",

          subscription: {
            plan: user.subscription.plan,
            status: user.subscription.status,
            uploadLimit: user.subscription.uploadLimit,
            uploadsUsed: user.subscription.uploadsUsed,
          },

          createdAt: user.createdAt,
        },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Auth/me error:", error);

    return Response.json(
      {
        success: false,
        authenticated: false,
        message: "Something went wrong",
      },
      { status: 500 }
    );
  }
}