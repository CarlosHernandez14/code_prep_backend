const requiredVariables = ["DATABASE_URL", "SUPABASE_URL", "ADMIN_API_KEY"] as const;

function isPostgresUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "postgresql:" || url.protocol === "postgres:";
  } catch {
    return false;
  }
}

function isHttpsUrl(value: string): boolean {
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

if (process.env.VERCEL !== "1") {
  process.stdout.write(
    "[vercel-env] Local/standalone build detected; Vercel-managed environment checks skipped.\n",
  );
} else {
  const errors: string[] = [];

  for (const variable of requiredVariables) {
    if (!process.env[variable]?.trim()) {
      errors.push(`${variable} is required`);
    }
  }

  const databaseUrl = process.env.DATABASE_URL;
  if (databaseUrl && !isPostgresUrl(databaseUrl)) {
    errors.push("DATABASE_URL must be a valid PostgreSQL URL");
  }

  const supabaseUrl = process.env.SUPABASE_URL;
  if (supabaseUrl && !isHttpsUrl(supabaseUrl)) {
    errors.push("SUPABASE_URL must be a valid HTTPS URL");
  }

  const adminApiKey = process.env.ADMIN_API_KEY;
  if (adminApiKey && adminApiKey.length < 32) {
    errors.push("ADMIN_API_KEY must contain at least 32 characters");
  }

  if (process.env.LOG_PRETTY?.toLowerCase() === "true") {
    errors.push("LOG_PRETTY must be false or unset so Vercel receives structured JSON logs");
  }

  if (errors.length > 0) {
    throw new Error(`Invalid Vercel environment:\n- ${errors.join("\n- ")}`);
  }

  process.stdout.write(
    `[vercel-env] ${requiredVariables.length} required variables passed format checks.\n`,
  );
}
