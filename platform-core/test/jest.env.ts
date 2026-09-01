import "reflect-metadata";
import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";

function applyEnvFile(path: string): void {
  if (!existsSync(path)) {
    return;
  }
  for (const line of readFileSync(path, "utf8").split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#") || !trimmed.includes("=")) {
      continue;
    }
    const index = trimmed.indexOf("=");
    const key = trimmed.slice(0, index);
    const value = trimmed.slice(index + 1);
    if (!process.env[key]) {
      process.env[key] = value;
    }
  }
}

applyEnvFile(resolve(__dirname, "../.env"));
applyEnvFile(resolve(__dirname, "../../infrastructure/.env"));

process.env.NODE_ENV = "test";
process.env.AUTH_MODE = "dev";
process.env.SESSION_SECRET = process.env.SESSION_SECRET || "test-session-secret";
process.env.CORE_PUBLIC_URL = process.env.CORE_PUBLIC_URL || "http://127.0.0.1:3020";
process.env.KEYCLOAK_CLIENT_ID = process.env.KEYCLOAK_CLIENT_ID || "adohi-core";
process.env.DB_SYNC = "true";
process.env.DB_NAME = "adohi_platform_test";
process.env.DB_HOST = process.env.DB_HOST ?? "127.0.0.1";
process.env.DB_PORT = process.env.DB_PORT ?? "5432";
process.env.DB_USERNAME = process.env.DB_USERNAME ?? process.env.POSTGRES_USER ?? "postgres";
process.env.DB_PASSWORD =
  process.env.DB_PASSWORD ?? process.env.POSTGRES_PASSWORD ?? "";
