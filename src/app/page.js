import Link from "next/link";

export default function HomePage() {
  return (
    <main className="home">

      <section className="hero">

        <p className="badge">AI-Powered Identity Verification</p>

        <h1>AI Fake Identity Detection</h1>

        <p className="description"> Detect suspicious or fake identity documents using AI-powered document analysis. </p>

        <div className="actions">

          <Link href="/login" className="btn btn-primary"> Login </Link>
          <Link href="/register" className="btn btn-secondary"> Register </Link>

        </div>

      </section>

    </main>
  );
}