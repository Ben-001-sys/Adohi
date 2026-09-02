import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { disableMotion, seedAdohiState } from "../helpers/state";

const live = process.env.NEXT_PUBLIC_ADOHI_DATA_MODE === "live";
const coreUrl = process.env.ADOHI_CORE_URL ?? "http://127.0.0.1:3020";

function subjectHeader(subject: string) {
  return { Authorization: `Bearer dev-subject:${subject}` };
}

async function signInLocal(page: Page, name: string) {
  const local = page.getByLabel("Local sign-in name");
  test.skip(!(await local.count()), "Local sign-in is not enabled");
  await local.fill(name);
  await page.getByRole("button", { name: /Continue locally/i }).click();
}

async function provision(request: APIRequestContext, subject: string) {
  const response = await request.get(`${coreUrl}/api/v1/me/context`, { headers: subjectHeader(subject) });
  expect(response.ok(), await response.text()).toBeTruthy();
  return response.json();
}

async function makePublic(request: APIRequestContext, owner: string, spaceId: string, joinPolicy = "anyone") {
  for (const [key, value] of [
    ["space.visibility", "public"],
    ["space.join_policy", joinPolicy],
  ] as const) {
    const response = await request.put(`${coreUrl}/api/v1/configuration`, {
      headers: { ...subjectHeader(owner), "Content-Type": "application/json", "X-Adohi-Space-Id": spaceId },
      data: { key, value, scopeType: "SPACE", scopeId: spaceId },
    });
    expect(response.ok(), await response.text()).toBeTruthy();
  }
}

test.describe("Guest conversion copy (fixtures)", () => {
  test.skip(live, "Uses foundation fixtures");

  test("login explains save continuation instead of a generic wall", async ({ page }) => {
    await seedAdohiState(page);
    await disableMotion(page);
    await page.goto("/login?next=/shared/K7mQ4x%3Fintent%3Dsave");
    await expect(page.getByRole("heading", { name: /Sign in to Adohi/i })).toBeVisible();
    await expect(page.getByText("Create an account to keep this saved and access it later.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
  });

  test("login explains follow and invitation continuation", async ({ page }) => {
    await disableMotion(page);
    await page.goto("/login?next=/space/ama-creates%3Fintent%3Dfollow");
    await expect(page.getByText(/Sign in or create an account to follow/i)).toBeVisible();
    await page.goto("/login?next=/invitations/xyz%3Fintent%3Daccept_invitation");
    await expect(page.getByText(/Create an account to accept this invitation/i)).toBeVisible();
  });
});

test.describe("Guest conversion journeys (live)", () => {
  test.skip(!live, "Set NEXT_PUBLIC_ADOHI_DATA_MODE=live and ADOHI_ALLOW_DEV_AUTH=true");

  test("shared collection save returns to the object and completes", async ({ page, request }) => {
    test.setTimeout(120_000);
    const health = await request.get(`${coreUrl}/health`).catch(() => null);
    test.skip(!health?.ok(), "Platform Core is not running");

    const stamp = Date.now();
    const owner = `gc-owner-${stamp}`;
    const guest = `gc-guest-${stamp}`;
    const ctx = await provision(request, owner);
    const spaceId = ctx.activeContext.space.id;
    const collection = await request.post(`${coreUrl}/api/v1/collections`, {
      headers: { ...subjectHeader(owner), "Content-Type": "application/json", "X-Adohi-Space-Id": spaceId },
      data: { name: "Best laptops for university" },
    });
    expect(collection.status()).toBe(201);
    const created = await collection.json();
    const share = await request.post(`${coreUrl}/api/v1/shares`, {
      headers: { ...subjectHeader(owner), "Content-Type": "application/json", "X-Adohi-Space-Id": spaceId },
      data: { targetType: "collection", targetId: created.id },
    });
    expect(share.status()).toBe(201);
    const token = (await share.json()).token as string;

    await disableMotion(page);
    await page.goto(`/shared/${token}`);
    await expect(page.getByRole("heading", { name: "Best laptops for university" })).toBeVisible();
    await page.getByRole("button", { name: /Create an account to keep this saved/i }).click();
    await expect(page).toHaveURL(/\/login\?next=/);
    await expect(page.getByText(/keep this saved/i)).toBeVisible();
    await signInLocal(page, guest);
    await expect(page).toHaveURL(new RegExp(`/shared/${token}`));
    await expect(page.getByText(/Saved to your Personal Space/i)).toBeVisible();

    const guestCtx = await provision(request, guest);
    const personal = guestCtx.spaces.find((row: { type: string }) => row.type === "PERSONAL")?.id;
    const saved = await request.get(`${coreUrl}/api/v1/capture`, {
      headers: { ...subjectHeader(guest), "X-Adohi-Space-Id": personal },
    });
    expect(saved.ok()).toBeTruthy();
    const items = ((await saved.json()) as { items: Array<{ title: string; spaceId: string }> }).items;
    expect(items.some((item) => item.title === "Best laptops for university" && item.spaceId === personal)).toBeTruthy();
  });

  test("public space follow returns to the Space", async ({ page, request }) => {
    test.setTimeout(120_000);
    const health = await request.get(`${coreUrl}/health`).catch(() => null);
    test.skip(!health?.ok(), "Platform Core is not running");
    const stamp = Date.now();
    const owner = `gc-follow-owner-${stamp}`;
    const guest = `gc-follow-guest-${stamp}`;
    const ctx = await provision(request, owner);
    const created = await request.post(`${coreUrl}/api/v1/spaces`, {
      headers: { ...subjectHeader(owner), "Content-Type": "application/json" },
      data: { accountId: ctx.accounts[0].id, name: `Follow Studio ${stamp}`, type: "CREATOR" },
    });
    expect(created.status()).toBe(201);
    const space = await created.json();
    await makePublic(request, owner, space.id, "invite_only");

    await disableMotion(page);
    await page.goto(`/space/${space.slug}`);
    await expect(page.getByRole("heading", { name: space.name })).toBeVisible();
    await page.getByRole("button", { name: "Follow" }).click();
    await expect(page).toHaveURL(/\/login\?next=/);
    await signInLocal(page, guest);
    await expect(page).toHaveURL(new RegExp(`/space/${space.slug}`));
    await expect(page.getByRole("button", { name: "Unfollow" })).toBeVisible({ timeout: 20_000 });
  });

  test("public space join returns to the Space", async ({ page, request }) => {
    test.setTimeout(120_000);
    const health = await request.get(`${coreUrl}/health`).catch(() => null);
    test.skip(!health?.ok(), "Platform Core is not running");
    const stamp = Date.now();
    const owner = `gc-join-owner-${stamp}`;
    const guest = `gc-join-guest-${stamp}`;
    const ctx = await provision(request, owner);
    const created = await request.post(`${coreUrl}/api/v1/spaces`, {
      headers: { ...subjectHeader(owner), "Content-Type": "application/json" },
      data: { accountId: ctx.accounts[0].id, name: `Join Studio ${stamp}`, type: "GROUP" },
    });
    expect(created.status()).toBe(201);
    const space = await created.json();
    await makePublic(request, owner, space.id, "anyone");

    await disableMotion(page);
    await page.goto(`/space/${space.slug}`);
    await page.getByRole("button", { name: "Join" }).click();
    await expect(page).toHaveURL(/\/login\?next=/);
    await signInLocal(page, guest);
    await expect(page).toHaveURL(new RegExp(`/space/${space.slug}`));
    await expect(page.getByText(/You're now a member|Leave/i).first()).toBeVisible({ timeout: 20_000 });
  });

  test("invitation accept returns to the Space", async ({ page, request }) => {
    test.setTimeout(120_000);
    const health = await request.get(`${coreUrl}/health`).catch(() => null);
    test.skip(!health?.ok(), "Platform Core is not running");
    const stamp = Date.now();
    const owner = `gc-inv-owner-${stamp}`;
    const guest = `gc-inv-guest-${stamp}`;
    const ctx = await provision(request, owner);
    const created = await request.post(`${coreUrl}/api/v1/spaces`, {
      headers: { ...subjectHeader(owner), "Content-Type": "application/json" },
      data: { accountId: ctx.accounts[0].id, name: `Invite Studio ${stamp}`, type: "GROUP" },
    });
    expect(created.status()).toBe(201);
    const space = await created.json();
    const invitee = await provision(request, guest);
    const invitation = await request.post(`${coreUrl}/api/v1/spaces/${space.id}/invitations`, {
      headers: { ...subjectHeader(owner), "Content-Type": "application/json", "X-Adohi-Space-Id": space.id },
      data: { inviteePrincipalId: invitee.principal.id, role: "MEMBER" },
    });
    expect(invitation.status()).toBe(201);
    const invite = await invitation.json();

    await disableMotion(page);
    await page.goto(`/invitations/${invite.id}`);
    await expect(page.getByRole("heading", { name: new RegExp(space.name) })).toBeVisible();
    await page.getByRole("button", { name: /Sign in or create account/i }).click();
    await expect(page).toHaveURL(/\/login\?next=/);
    await signInLocal(page, guest);
    await expect(page).toHaveURL(new RegExp(`/invitations/${invite.id}`));
    await expect(page.getByText(/Invitation accepted|already have access/i)).toBeVisible({ timeout: 20_000 });
  });

  test("product save returns to the product", async ({ page, request }) => {
    test.setTimeout(120_000);
    const health = await request.get(`${coreUrl}/health`).catch(() => null);
    test.skip(!health?.ok(), "Platform Core is not running");
    const catalog = await request.get(`${coreUrl}/api/v1/commerce/products`);
    test.skip(!catalog.ok(), "Commerce catalog is not available");
    const items = ((await catalog.json()) as { items: Array<{ id: string; name: string }> }).items;
    test.skip(!items.length, "No products to save");
    const product = items[0];
    const guest = `gc-product-${Date.now()}`;

    await disableMotion(page);
    await page.goto(`/products/${product.id}`);
    await expect(page.getByRole("heading", { name: product.name }).first()).toBeVisible();
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page).toHaveURL(/\/login\?next=/);
    await signInLocal(page, guest);
    await expect(page).toHaveURL(new RegExp(`/products/${product.id}`));
    await expect(page.getByRole("button", { name: /Saved|Save/ })).toBeVisible();
  });
});
