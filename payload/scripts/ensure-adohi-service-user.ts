import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { randomBytes } from "node:crypto";
import "dotenv/config";
import { getPayload } from "payload";
import config from "@payload-config";

function upsertEnv(file: string, updates: Record<string, string>) {
  const path = resolve(file);
  let text = existsSync(path) ? readFileSync(path, "utf8") : "";
  if (text && !text.endsWith("\n")) text += "\n";
  for (const [key, value] of Object.entries(updates)) {
    const line = `${key}=${value}`;
    const re = new RegExp(`^${key}=.*$`, "m");
    if (re.test(text)) text = text.replace(re, line);
    else text += `${line}\n`;
  }
  writeFileSync(path, text);
}

const email = "adohi-core-service@example.com";
const payload = await getPayload({ config: await config });
const found = await payload.find({
  collection: "users",
  where: { email: { equals: email } },
  limit: 1,
  overrideAccess: true,
});
const existingToken = process.env.PAYLOAD_SERVICE_TOKEN?.trim();
const apiKey = existingToken && existingToken.length >= 16 ? existingToken : randomBytes(32).toString("hex");
const password = randomBytes(24).toString("hex");
const data = {
  email,
  name: "Adohi Core",
  roles: ["admin", "service"] as ["admin", "service"],
  enableAPIKey: true,
  apiKey,
};

if (found.docs[0]) {
  await payload.update({
    collection: "users",
    id: found.docs[0].id,
    data,
    overrideAccess: true,
  });
} else {
  await payload.create({
    collection: "users",
    data: { ...data, password },
    overrideAccess: true,
  });
}

const coreEnv = resolve(process.cwd(), "../platform-core/.env");
upsertEnv(coreEnv, {
  PAYLOAD_API_URL: "http://127.0.0.1:3000",
  PAYLOAD_SERVICE_TOKEN: apiKey,
});
upsertEnv(resolve(process.cwd(), ".env"), {
  PAYLOAD_SERVICE_TOKEN: apiKey,
});
process.stdout.write("payload-service-user: ready\n");
if (typeof payload.destroy === "function") {
  await payload.destroy();
}
process.exit(0);
