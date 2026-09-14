import Link from "next/link";

export default function HomePage() {
  return (
    <main>
      <h1>AI Fake Identity Detection</h1>

      <p>
        Detect suspicious or fake identity documents using AI-powered
        document analysis.
      </p>

      <div>
        <Link href="/login">
          <button>Login</button>
        </Link>

        <Link href="/register">
          <button>Register</button>
        </Link>
      </div>
    </main>
  );
}