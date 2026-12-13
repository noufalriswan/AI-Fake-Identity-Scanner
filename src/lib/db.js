import { neon, neonConfig } from "@neondatabase/serverless";

/*
| Retry network-level failures ("fetch failed"), e.g. while a suspended
| Neon compute is waking up. SQL errors are real responses and are not retried.
*/
neonConfig.fetchFunction = async (url, options) => {
  let lastError;

  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      return await fetch(url, options);
    } catch (error) {
      lastError = error;
      await new Promise((resolve) => setTimeout(resolve, 300 * (attempt + 1)));
    }
  }

  throw lastError;
};

/*
|--------------------------------------------------------------------------
| Neon Postgres connection
|--------------------------------------------------------------------------
| Set DATABASE_URL in .env.local to the connection string from the
| Neon console (Dashboard → Connect). Tables are created automatically
| the first time the app talks to the database.
*/

const cached = globalThis.__neon || (globalThis.__neon = { sql: null, ready: null });

function getSql() {
  if (cached.sql) return cached.sql;

  const url = process.env.DATABASE_URL;

  if (!url) {
    throw new Error("Please define DATABASE_URL (Neon connection string) in .env.local");
  }

  cached.sql = neon(url);
  return cached.sql;
}

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password TEXT NOT NULL,
    plan TEXT NOT NULL DEFAULT 'free' CHECK (plan IN ('free','basic','premium')),
    subscription_status TEXT NOT NULL DEFAULT 'active' CHECK (subscription_status IN ('active','inactive','expired')),
    upload_limit INTEGER NOT NULL DEFAULT 5,
    uploads_used INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS admins (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS documents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    file_name TEXT NOT NULL,
    file_type TEXT NOT NULL,
    file_size INTEGER NOT NULL,
    file_url TEXT,
    status TEXT NOT NULL DEFAULT 'uploaded' CHECK (status IN ('uploaded','processing','completed','failed')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
  `CREATE INDEX IF NOT EXISTS documents_user_idx ON documents(user_id, created_at DESC)`,
  `CREATE TABLE IF NOT EXISTS scan_results (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    document_id UUID NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    status TEXT NOT NULL CHECK (status IN ('verified','suspicious','fake')),
    risk_score INTEGER NOT NULL CHECK (risk_score BETWEEN 0 AND 100),
    risk_level TEXT NOT NULL DEFAULT 'LOW' CHECK (risk_level IN ('LOW','MEDIUM','HIGH')),
    detected_issues JSONB NOT NULL DEFAULT '[]',
    risk_reasons JSONB NOT NULL DEFAULT '[]',
    extracted_text TEXT NOT NULL DEFAULT '',
    extraction JSONB NOT NULL DEFAULT '{}',
    extracted_data JSONB NOT NULL DEFAULT '{}',
    document_classification JSONB NOT NULL DEFAULT '{}',
    identity_validation JSONB NOT NULL DEFAULT '{}',
    text_tampering JSONB NOT NULL DEFAULT '{}',
    visual_tampering JSONB NOT NULL DEFAULT '{}',
    analysis TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (document_id, user_id)
  )`,
  `CREATE INDEX IF NOT EXISTS scan_results_user_idx ON scan_results(user_id, created_at DESC)`,
];

/**
 * Returns the Neon `sql` tagged-template function, after making sure
 * the tables exist (runs once per server process).
 */
export async function getDb() {
  const sql = getSql();

  if (!cached.ready) {
    cached.ready = (async () => {
      for (const statement of SCHEMA) {
        await sql.query(statement);
      }
    })().catch((error) => {
      cached.ready = null;
      throw error;
    });
  }

  await cached.ready;
  return sql;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidId(id) {
  return typeof id === "string" && UUID_RE.test(id);
}

/*
|--------------------------------------------------------------------------
| Row mappers: snake_case rows → the camelCase objects the app uses
|--------------------------------------------------------------------------
*/

export function mapUser(row) {
  if (!row) return null;
  return {
    _id: row.id,
    id: row.id,
    name: row.name,
    email: row.email,
    password: row.password,
    subscription: {
      plan: row.plan,
      status: row.subscription_status,
      uploadLimit: row.upload_limit,
      uploadsUsed: row.uploads_used,
    },
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapDocument(row) {
  if (!row) return null;
  return {
    _id: row.id,
    id: row.id,
    userId: row.user_id,
    fileName: row.file_name,
    fileType: row.file_type,
    fileSize: row.file_size,
    fileUrl: row.file_url,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapScan(row) {
  if (!row) return null;
  return {
    _id: row.id,
    id: row.id,
    documentId: row.document_id,
    userId: row.user_id,
    status: row.status,
    riskScore: row.risk_score,
    riskLevel: row.risk_level,
    detectedIssues: row.detected_issues ?? [],
    riskReasons: row.risk_reasons ?? [],
    extractedText: row.extracted_text ?? "",
    extraction: row.extraction ?? {},
    extractedData: row.extracted_data ?? {},
    documentClassification: row.document_classification ?? {},
    identityValidation: row.identity_validation ?? {},
    textTampering: row.text_tampering ?? {},
    visualTampering: row.visual_tampering ?? {},
    analysis: row.analysis ?? "",
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
