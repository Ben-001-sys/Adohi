#!/usr/bin/env node
/**
 * Creates the Adohi Platform Core Keycloak client if it does not exist.
 * Reads admin credentials from infrastructure/.env. Never prints secrets.
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import path from "node:path";

const infraEnv = path.join(import.meta.dirname, "../../infrastructure/.env");
const coreEnv = path.join(import.meta.dirname, "../.env");

function parseEnv(file) {
  const values = {};
  if (!existsSync(file)) {
    return values;
  }
  for (const line of readFileSync(file, "utf8").split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const index = trimmed.indexOf("=");
    if (index === -1) continue;
    values[trimmed.slice(0, index)] = trimmed.slice(index + 1);
  }
  return values;
}

function upsertEnv(file, updates) {
  const raw = existsSync(file) ? readFileSync(file, "utf8") : "";
  let next = raw;
  for (const [key, value] of Object.entries(updates)) {
    const pattern = new RegExp(`^${key}=.*$`, "m");
    if (pattern.test(next)) {
      next = next.replace(pattern, `${key}=${value}`);
    } else {
      next = `${next.trimEnd()}\n${key}=${value}\n`;
    }
  }
  writeFileSync(file, next);
}

const infra = parseEnv(infraEnv);
const hostname = (infra.KEYCLOAK_HOSTNAME || "keycloak.emma.benuel.dedyn.io").replace(/^https?:\/\//, "");
const base = `https://${hostname}`;
const realm = "sso-test";

const tokenResponse = await fetch(`${base}/realms/master/protocol/openid-connect/token`, {
  method: "POST",
  headers: { "Content-Type": "application/x-www-form-urlencoded" },
  body: new URLSearchParams({
    grant_type: "password",
    client_id: "admin-cli",
    username: infra.KEYCLOAK_ADMIN_USERNAME,
    password: infra.KEYCLOAK_ADMIN_PASSWORD,
  }),
});

if (!tokenResponse.ok) {
  console.error("Keycloak admin token request failed", tokenResponse.status);
  process.exit(1);
}

const token = (await tokenResponse.json()).access_token;
const auth = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };

const definition = {
  clientId: "adohi-core",
  name: "Adohi Platform Core",
  protocol: "openid-connect",
  publicClient: false,
  standardFlowEnabled: true,
  implicitFlowEnabled: false,
  directAccessGrantsEnabled: false,
  serviceAccountsEnabled: false,
  redirectUris: [
    "https://core.adohi.benuel.dedyn.io/auth/keycloak/callback",
    "http://127.0.0.1:3020/auth/keycloak/callback",
  ],
  attributes: {
    "post.logout.redirect.uris": [
      "https://adohi.benuel.dedyn.io",
      "https://adohi.benuel.dedyn.io/",
      "https://adohi.benuel.dedyn.io/*",
      "http://127.0.0.1:3010",
      "http://127.0.0.1:3010/",
      "http://127.0.0.1:3010/*",
    ].join("##"),
  },
  webOrigins: ["https://core.adohi.benuel.dedyn.io", "http://127.0.0.1:3020"],
  defaultClientScopes: ["openid", "profile", "email"],
  optionalClientScopes: [],
};

async function ensureClient() {
  const list = await fetch(
    `${base}/admin/realms/${realm}/clients?clientId=${encodeURIComponent(definition.clientId)}`,
    { headers: auth },
  );
  const existing = await list.json();
  if (existing[0]) {
    await fetch(`${base}/admin/realms/${realm}/clients/${existing[0].id}`, {
      method: "PUT",
      headers: auth,
      body: JSON.stringify({
        ...existing[0],
        ...definition,
        id: existing[0].id,
      }),
    });
    const secretResponse = await fetch(
      `${base}/admin/realms/${realm}/clients/${existing[0].id}/client-secret`,
      { headers: auth },
    );
    return (await secretResponse.json()).value;
  }
  const created = await fetch(`${base}/admin/realms/${realm}/clients`, {
    method: "POST",
    headers: auth,
    body: JSON.stringify(definition),
  });
  if (!created.ok && created.status !== 201) {
    console.error("Failed to create adohi-core", created.status);
    process.exit(1);
  }
  const located = await fetch(
    `${base}/admin/realms/${realm}/clients?clientId=${encodeURIComponent(definition.clientId)}`,
    { headers: auth },
  ).then((response) => response.json());
  const secret = await fetch(`${base}/admin/realms/${realm}/clients/${located[0].id}/client-secret`, {
    headers: auth,
  }).then((response) => response.json());
  return secret.value;
}

const secret = await ensureClient();
upsertEnv(coreEnv, {
  KEYCLOAK_CLIENT_ID: "adohi-core",
  KEYCLOAK_CLIENT_SECRET: secret,
  KEYCLOAK_ISSUER: `${base}/realms/${realm}`,
  KEYCLOAK_REALM: realm,
});

console.log("Keycloak client adohi-core is present.");
console.log("Client secret was written to platform-core/.env only.");
