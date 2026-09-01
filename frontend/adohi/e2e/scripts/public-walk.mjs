#!/usr/bin/env node
/**
 * Public-host walkthrough for https://adohi.benuel.dedyn.io
 * Reads Keycloak admin creds from infrastructure/.env. Never prints secrets.
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import path from "node:path";
import playwright from "/home/ubuntu/sso-test/frontend/adohi/node_modules/playwright/index.js";
const { chromium } = playwright;

const ROOT = "/home/ubuntu/sso-test";
const BASE = "https://adohi.benuel.dedyn.io";
const report = { steps: [], errors: [], notes: [] };

function parseEnv(file) {
  const values = {};
  if (!existsSync(file)) return values;
  for (const line of readFileSync(file, "utf8").split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const index = trimmed.indexOf("=");
    if (index === -1) continue;
    values[trimmed.slice(0, index)] = trimmed.slice(index + 1);
  }
  return values;
}

function log(step, extra = {}) {
  report.steps.push({ step, ...extra, at: new Date().toISOString() });
  console.log(JSON.stringify({ step, ...extra }));
}

async function adminToken(infra) {
  const hostname = (infra.KEYCLOAK_HOSTNAME || "keycloak.emma.benuel.dedyn.io").replace(/^https?:\/\//, "");
  const base = `https://${hostname}`;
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
    throw new Error(`Keycloak admin token failed ${tokenResponse.status}`);
  }
  return { base, token: (await tokenResponse.json()).access_token };
}

async function ensureWalkUser() {
  const infra = parseEnv(path.join(ROOT, "infrastructure/.env"));
  const { base, token } = await adminToken(infra);
  const auth = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
  const realm = await fetch(`${base}/admin/realms/sso-test`, { headers: auth }).then((r) => r.json());
  report.notes.push({
    registrationAllowed: Boolean(realm.registrationAllowed),
    verifyEmail: Boolean(realm.verifyEmail),
  });
  const username = "adohi-public-walk";
  const email = "adohi-public-walk@benuel.dedyn.io";
  const password = `Walk-${Date.now().toString(36)}-Adohi9`;
  const found = await fetch(
    `${base}/admin/realms/sso-test/users?username=${encodeURIComponent(username)}&exact=true`,
    { headers: auth },
  ).then((r) => r.json());
  let userId = found[0]?.id;
  if (!userId) {
    const created = await fetch(`${base}/admin/realms/sso-test/users`, {
      method: "POST",
      headers: auth,
      body: JSON.stringify({
        username,
        email,
        enabled: true,
        emailVerified: true,
        firstName: "Public",
        lastName: "Walkthrough",
        requiredActions: [],
      }),
    });
    if (!created.ok && created.status !== 409) {
      throw new Error(`create user failed ${created.status}`);
    }
    const again = await fetch(
      `${base}/admin/realms/sso-test/users?username=${encodeURIComponent(username)}&exact=true`,
      { headers: auth },
    ).then((r) => r.json());
    userId = again[0]?.id;
  } else {
    await fetch(`${base}/admin/realms/sso-test/users/${userId}`, {
      method: "PUT",
      headers: auth,
      body: JSON.stringify({
        ...found[0],
        enabled: true,
        emailVerified: true,
        requiredActions: [],
      }),
    });
  }
  const reset = await fetch(`${base}/admin/realms/sso-test/users/${userId}/reset-password`, {
    method: "PUT",
    headers: auth,
    body: JSON.stringify({ type: "password", value: password, temporary: false }),
  });
  if (!reset.ok) throw new Error(`reset password failed ${reset.status}`);
  log("keycloak-user-ready", { username, registrationAllowed: Boolean(realm.registrationAllowed) });
  return { username, password };
}

async function waitReady(page, { requireAuth = false } = {}) {
  try {
    await page.locator(".app-shell").waitFor({ state: "visible", timeout: 20000 });
    await page.locator('.app-shell[data-ready="true"]').waitFor({ timeout: 30000 });
    if (requireAuth) {
      await page.waitForFunction(() => {
        const label = document.getElementById("spaceButtonLabel")?.textContent ?? "";
        return Boolean(label && label !== "Adohi");
      }, null, { timeout: 30000 });
    }
  } catch (error) {
    const label = await page.locator("#spaceButtonLabel").innerText().catch(() => "");
    log("wait-ready-fail", { url: page.url(), label, requireAuth });
    throw error;
  }
}

async function waitPath(page, fragment, timeout = 20000) {
  try {
    await page.waitForFunction((needle) => location.pathname.includes(needle), fragment, { timeout });
  } catch (error) {
    log("wait-path-fail", { fragment, url: page.url() });
    throw error;
  }
}

async function afterCreate(page, { fragment, listPath, title }) {
  try {
    await waitPath(page, fragment, 20000);
  } catch {
    await page.goto(`${BASE}${listPath}`, { waitUntil: "domcontentloaded" });
    await waitReady(page);
    const link = page.getByRole("link", { name: title }).first();
    if (await link.count()) {
      await link.click();
    } else {
      await page.getByText(title).first().click();
    }
  }
  await waitReady(page);
}

async function recordPage(page, name) {
  const heading = await page.locator("h1").first().innerText().catch(() => "");
  const url = page.url();
  const body = await page.locator("body").innerText().catch(() => "");
  const snippet = body.replace(/\s+/g, " ").slice(0, 220);
  log("page", { name, url, heading, snippet });
  return { heading, url, snippet };
}

async function walk(creds) {
  const executablePath =
    process.env.ADOHI_CHROME ||
    "/tmp/cursor-sandbox-cache/329630916f2e2583a4617d4bdd4bdd89/playwright/chromium-1208/chrome-linux64/chrome";
  const browser = await chromium.launch({
    headless: true,
    executablePath,
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  });
  const context = await browser.newContext({
    ignoreHTTPSErrors: false,
    viewport: { width: 1280, height: 900 },
    locale: "en-US",
    serviceWorkers: "block",
  });
  const page = await context.newPage();
  page.setDefaultTimeout(25000);
  page.on("pageerror", (error) => log("pageerror", { message: String(error) }));
  page.on("response", (response) => {
    const url = response.url();
    if (/\/(api\/v1|auth\/)/.test(url)) {
      const setCookie = response.headers()["set-cookie"] ? "yes" : "no";
      log("http", { status: response.status(), setCookie, url: url.replace(/https:\/\/[^/]+/, "") });
    }
  });

  const publicRoutes = [
    ["/", /One place for what you want/i],
    ["/welcome", /Welcome|Adohi|demo/i],
    ["/login", /Sign in to Adohi/i],
    ["/discover", /Find things|Discover|Sign in/i],
    ["/creator", /Creator Spaces aren't live|coming later|Public Creator/i],
    ["/events/sample", /Events aren't connected|coming later/i],
    ["/requests/sample", /Requests aren't connected|coming later/i],
    ["/products/sample", /Products aren't connected|coming later/i],
    ["/shared/missing-token", /no longer available|Opening|Shared/i],
  ];

  for (const [pathName, expectRe] of publicRoutes) {
    const response = await page.goto(`${BASE}${pathName}`, { waitUntil: "domcontentloaded" });
    await waitReady(page);
    const rec = await recordPage(page, `anon:${pathName}`);
    const ok = expectRe.test(`${rec.heading} ${rec.snippet}`);
    if (!ok) report.errors.push({ path: pathName, heading: rec.heading, snippet: rec.snippet });
    log("anon-status", { path: pathName, status: response?.status(), matched: ok });
  }

  const loginPage = await page.goto(`${BASE}/login?next=/saved`, { waitUntil: "domcontentloaded" });
  log("login-page", { status: loginPage?.status() });
  const localSignIn = await page.getByLabel("Local sign-in name").count();
  if (localSignIn) report.errors.push({ path: "/login", issue: "public host showed local dev sign-in" });
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.locator("#username").waitFor({ timeout: 30000 });
  log("at-keycloak", { url: page.url() });
  await page.locator("#username").fill(creds.username);
  await page.locator("#password").fill(creds.password);
  await page.locator("#kc-login").click();
  await page.waitForURL(/https:\/\/adohi\.benuel\.dedyn\.io\/saved/, { timeout: 30000, waitUntil: "commit" });
  const cookies = await context.cookies();
  log("cookies-after-sso", {
    url: page.url(),
    cookies: cookies
      .filter((cookie) => cookie.name.startsWith("adohi"))
      .map((cookie) => ({
        name: cookie.name,
        domain: cookie.domain,
        path: cookie.path,
        secure: cookie.secure,
        httpOnly: cookie.httpOnly,
        sameSite: cookie.sameSite,
        valueLength: cookie.value.length,
      })),
  });
  const contextProbe = await page.request.get(`${BASE}/api/v1/me/context`);
  log("context-probe", { status: contextProbe.status() });
  await waitReady(page, { requireAuth: true });
  const afterLogin = page.url();
  log("after-sso", { url: afterLogin });
  if (!/\/saved/.test(afterLogin)) {
    report.errors.push({ issue: "SSO did not return to ?next=/saved", url: afterLogin });
  }
  await page.getByRole("heading", { name: "Saved", exact: true }).waitFor({ timeout: 20000 });

  await page.getByRole("button", { name: "＋ Save" }).click();
  await page.getByRole("heading", { name: "Save something" }).waitFor();
  const captureTitle = `Walk camera ${Date.now()}`;
  await page.getByPlaceholder("A link, idea, place, or receipt").fill(captureTitle);
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page.getByText(captureTitle).waitFor({ timeout: 20000 });
  log("capture", { title: captureTitle });

  await page.goto(`${BASE}/collections`, { waitUntil: "domcontentloaded" });
  await waitReady(page, { requireAuth: true });
  await recordPage(page, "collections");
  await page.goto(`${BASE}/create/collection`, { waitUntil: "domcontentloaded" });
  await waitReady(page, { requireAuth: true });
  const collectionTitle = `Walk collection ${Date.now()}`;
  await page.getByPlaceholder(/Name this/i).fill(collectionTitle);
  await page.getByRole("button", { name: "Save draft" }).click();
  await afterCreate(page, { fragment: "/collections/", listPath: "/collections", title: collectionTitle });
  const collectionUrl = page.url();
  log("collection", { title: collectionTitle, url: collectionUrl });

  await page.goto(`${BASE}/saved`, { waitUntil: "domcontentloaded" });
  await waitReady(page);
  await page.getByRole("button", { name: "Add to collection" }).first().click();
  await page.getByText(/Added to collection|Couldn't add/i).waitFor({ timeout: 15000 }).catch(() => {});
  log("add-to-collection");

  await page.goto(`${BASE}/lists`, { waitUntil: "domcontentloaded" });
  await waitReady(page, { requireAuth: true });
  await page.goto(`${BASE}/create/list`, { waitUntil: "domcontentloaded" });
  await waitReady(page, { requireAuth: true });
  const listTitle = `Walk list ${Date.now()}`;
  await page.getByPlaceholder(/Name this/i).fill(listTitle);
  await page.getByRole("button", { name: "Save draft" }).click();
  await afterCreate(page, { fragment: "/lists/", listPath: "/lists", title: listTitle });
  await page.getByPlaceholder("Another step").fill("Pack charger");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await page.getByText("Pack charger").waitFor({ timeout: 15000 });
  log("list", { title: listTitle });

  await page.goto(`${BASE}/plans`, { waitUntil: "domcontentloaded" });
  await waitReady(page, { requireAuth: true });
  await page.goto(`${BASE}/create/plan`, { waitUntil: "domcontentloaded" });
  await waitReady(page, { requireAuth: true });
  const planTitle = `Walk plan ${Date.now()}`;
  await page.getByPlaceholder(/Name this/i).fill(planTitle);
  await page.getByRole("button", { name: "Save draft" }).click();
  await afterCreate(page, { fragment: "/plans/", listPath: "/plans", title: planTitle });
  await page.getByPlaceholder("What needs doing?").fill("Call the venue");
  await page.getByRole("button", { name: "Add task" }).click();
  await page.getByText("Call the venue").waitFor({ timeout: 15000 });
  log("plan-task", { title: planTitle });

  await page.goto(`${BASE}/today`, { waitUntil: "domcontentloaded" });
  await waitReady(page);
  await recordPage(page, "today");
  const todayHasTask = await page.getByText("Call the venue").count();
  log("today-task", { visible: todayHasTask > 0 });

  await page.goto(`${BASE}/decisions`, { waitUntil: "domcontentloaded" });
  await waitReady(page, { requireAuth: true });
  await page.goto(`${BASE}/create/comparison`, { waitUntil: "domcontentloaded" });
  await waitReady(page, { requireAuth: true });
  const decisionTitle = `Walk decision ${Date.now()}`;
  await page.getByPlaceholder(/Name this/i).fill(decisionTitle);
  await page.getByRole("button", { name: "Save draft" }).click();
  await afterCreate(page, { fragment: "/decisions/", listPath: "/decisions", title: decisionTitle });
  await page.getByPlaceholder("An option to compare").fill("Option A");
  await page.getByRole("button", { name: "Add option" }).click();
  await page.getByText("Option A").waitFor({ timeout: 15000 });
  log("decision", { title: decisionTitle });

  await page.goto(`${BASE}/notes`, { waitUntil: "domcontentloaded" });
  await waitReady(page, { requireAuth: true });
  await page.goto(`${BASE}/create/note`, { waitUntil: "domcontentloaded" });
  await waitReady(page, { requireAuth: true });
  const noteTitle = `Walk note ${Date.now()}`;
  await page.getByPlaceholder(/Name this/i).fill(noteTitle);
  await page.getByPlaceholder("What is this for?").fill("Remember to bring the spare key.");
  await page.getByRole("button", { name: "Save draft" }).click();
  await afterCreate(page, { fragment: "/notes", listPath: "/notes", title: noteTitle });
  await page.getByText(/Remember to bring|Walk note/i).first().waitFor({ timeout: 15000 });
  log("note", { title: noteTitle });

  await page.goto(`${BASE}/remember`, { waitUntil: "domcontentloaded" });
  await waitReady(page);
  const rememberTitle = `Walk camera body ${Date.now()}`;
  await page.getByPlaceholder("Camera, receipt, warranty…").fill(rememberTitle);
  await page.getByRole("button", { name: "Keep this" }).click();
  await page.getByText(rememberTitle).first().waitFor({ timeout: 15000 });
  log("remember", { title: rememberTitle });

  await page.goto(collectionUrl, { waitUntil: "domcontentloaded" });
  await waitReady(page);
  await page.getByRole("button", { name: "Share" }).first().waitFor({ timeout: 20000 });
  await page.getByRole("button", { name: "Share" }).first().click();
  await page.locator('input[readonly]').first().waitFor({ timeout: 15000 }).catch(async () => {
    await page.getByRole("button", { name: "Share" }).nth(1).click().catch(() => {});
  });
  const shareUrl = await page.locator('input[readonly]').first().inputValue().catch(() => "");
  log("share-modal", { shareUrl: shareUrl.replace(/https?:\/\/[^/]+/, "") });

  await page.goto(`${BASE}/shares`, { waitUntil: "domcontentloaded" });
  await waitReady(page);
  await recordPage(page, "shares");
  const shareOpen = page.getByRole("link", { name: "Open" });
  if (await shareOpen.count()) {
    await shareOpen.first().click();
    await waitReady(page);
    await recordPage(page, "shared-token");
  } else if (shareUrl) {
    await page.goto(shareUrl, { waitUntil: "domcontentloaded" });
    await waitReady(page);
    await recordPage(page, "shared-token");
  }

  await page.goto(`${BASE}/content`, { waitUntil: "domcontentloaded" });
  await waitReady(page);
  await recordPage(page, "content");
  await page.getByRole("link", { name: /New|Create content/i }).first().click().catch(() => {});
  if (/\/create\/post/.test(page.url())) {
    await waitReady(page);
    await page.getByPlaceholder(/Name this/i).fill(`Walk article ${Date.now()}`);
    await page.getByRole("button", { name: "Save draft" }).click();
    await page.waitForTimeout(2500);
    await recordPage(page, "content-create");
  }

  await page.goto(`${BASE}/`, { waitUntil: "domcontentloaded" });
  await waitReady(page);
  await recordPage(page, "home-personal");
  const personalName = await page.locator("#spaceButtonLabel").innerText();
  const familyName = `Walk Family ${Date.now().toString(36)}`;
  await page.locator(".space-button").click();
  await page.getByText("Create a Space").click();
  await page.getByRole("button", { name: /Family \/ group/i }).click();
  await page.getByPlaceholder(/Family \/ group Space/i).fill(familyName);
  await page.getByRole("button", { name: "Create Space" }).click();
  await page.getByRole("heading", { name: familyName }).first().waitFor({ timeout: 20000 }).catch(() => {});
  await page.locator("dialog.modal").waitFor({ state: "hidden", timeout: 8000 }).catch(async () => {
    await page.keyboard.press("Escape");
  });
  await waitReady(page);
  const spaceAfterCreate = await page.locator("#spaceButtonLabel").innerText();
  log("space-created", { from: personalName, to: spaceAfterCreate, name: familyName });
  await page.locator(".space-button").click();
  await page.getByRole("heading", { name: "Switch Space" }).waitFor({ timeout: 10000 });
  const personalSwitch = page.locator(".modal-list button").filter({ hasText: personalName }).first();
  if (await personalSwitch.count()) {
    await personalSwitch.click();
    await page.waitForTimeout(2000);
    await waitReady(page);
  } else {
    await page.getByText(personalName, { exact: true }).first().click();
    await page.waitForTimeout(2000);
    await waitReady(page);
  }
  const back = await page.locator("#spaceButtonLabel").innerText();
  log("space-back", { space: back });
  if (back === spaceAfterCreate && back !== personalName) {
    report.notes.push({ issue: "Space switcher stayed on the new Space; Personal is still listed" });
  }

  const remaining = [
    ["/settings", /Your settings|Current scope|Sign out/i],
    ["/you", /Your settings|Current scope/i],
    ["/activity", /No activity yet|Activity/i],
    ["/notifications", /Nothing needs your attention|Notifications/i],
    ["/members", /Member list|People/i],
    ["/catalog", /Catalog isn't connected|Catalog/i],
    ["/cart", /Cart isn't connected|Cart/i],
    ["/checkout", /Checkout isn't connected|Purchases are coming/i],
    ["/orders", /No purchases yet|Orders/i],
    ["/purchases", /No purchases yet|Purchases/i],
    ["/orders/sample", /Orders aren't connected|Order isn't available/i],
    ["/affiliate", /Affiliate links aren't connected|Affiliate/i],
    ["/promote", /Promotion isn't connected|Promote/i],
    ["/analytics", /Analytics aren't connected|Analytics/i],
    ["/audience", /Audience insights aren't connected|Audience/i],
    ["/customers", /Coming later|Customers/i],
    ["/integrations", /Integrations aren't connected|Integrations/i],
    ["/offline", /Offline|synced/i],
  ];
  for (const [pathName, expectRe] of remaining) {
    await page.goto(`${BASE}${pathName}`, { waitUntil: "domcontentloaded" });
    await waitReady(page);
    const rec = await recordPage(page, `auth:${pathName}`);
    if (!expectRe.test(`${rec.heading} ${rec.snippet}`)) {
      report.errors.push({ path: pathName, heading: rec.heading, snippet: rec.snippet });
    }
  }

  await page.goto(`${BASE}/settings`, { waitUntil: "domcontentloaded" });
  await waitReady(page);
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.waitForURL(/welcome|login|adohi\.benuel\.dedyn\.io\/?$/, { timeout: 25000, waitUntil: "commit" });
  await recordPage(page, "after-signout");

  await browser.close();
}

try {
  const creds = await ensureWalkUser();
  await walk(creds);
} catch (error) {
  report.errors.push({ issue: String(error?.stack || error) });
  console.error(error);
} finally {
  writeFileSync("/tmp/adohi-walk-report.json", JSON.stringify(report, null, 2));
  console.log(JSON.stringify({ done: true, errors: report.errors.length, steps: report.steps.length }));
  process.exit(report.errors.length ? 1 : 0);
}
