import fs from "fs";
import path from "path";

/**
 * Settings for the pre-deploy suite. Locally they come from .env.local; in
 * GitHub Actions from repository secrets (same names). Nothing here is
 * printed.
 *
 *   TEST_LOGIN_PASSWORD      password of the four test logins
 *                            (scripts/create-test-logins.mjs sets it)
 *   TEST_LOGIN_EMAIL_BASE    the Gmail name before "+director@gmail.com" etc.
 *   NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY
 *                            public values, used for the data-isolation check
 */
function loadDotEnvLocal(): Record<string, string> {
  const file = path.resolve(__dirname, "..", "..", ".env.local");
  if (!fs.existsSync(file)) return {};
  return Object.fromEntries(
    fs
      .readFileSync(file, "utf8")
      .split(/\r?\n/)
      .filter((l) => /^[A-Z0-9_]+=/.test(l))
      .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim().replace(/^["']|["']$/g, "")]),
  );
}

const fileEnv = loadDotEnvLocal();
export function env(name: string): string {
  const v = process.env[name] || fileEnv[name];
  if (!v) throw new Error(`Missing ${name}: add it to .env.local (local) or the repository secrets (GitHub Actions).`);
  return v;
}

export type Role = "director" | "2ic" | "staff" | "parent";
export const ROLES: Role[] = ["director", "2ic", "staff", "parent"];
export const emailFor = (role: Role) => `${env("TEST_LOGIN_EMAIL_BASE")}+${role}@gmail.com`;
export const authFile = (role: Role) => path.resolve(__dirname, "..", ".auth", `suite-${role}.json`);
