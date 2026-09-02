import { expect, test, type APIRequestContext } from "@playwright/test";
import { disableMotion, seedAdohiState } from "../helpers/state";

const live = process.env.NEXT_PUBLIC_ADOHI_DATA_MODE === "live";
const coreUrl = process.env.ADOHI_CORE_URL ?? "http://127.0.0.1:3020";

function subjectHeader(subject: string) {
  return { Authorization: `Bearer dev-subject:${subject}` };
}

async function provision(request: APIRequestContext, subject: string) {
  const response = await request.get(`${coreUrl}/api/v1/me/context`, { headers: subjectHeader(subject) });
  expect(response.ok(), await response.text()).toBeTruthy();
  return response.json();
}

async function createTypedSpace(
  request: APIRequestContext,
  subject: string,
  type: "CREATOR" | "GROUP" | "BUSINESS",
) {
  const ctx = await provision(request, subject);
  const created = await request.post(`${coreUrl}/api/v1/spaces`, {
    headers: { ...subjectHeader(subject), "Content-Type": "application/json" },
    data: { accountId: ctx.accounts[0].id, name: `${subject}-${type}`, type },
  });
  expect(created.status()).toBe(201);
  return { ctx, space: await created.json() };
}

async function makePublic(
  request: APIRequestContext,
  owner: string,
  spaceId: string,
  joinPolicy = "invite_only",
) {
  const visibility = await request.put(`${coreUrl}/api/v1/configuration`, {
    headers: {
      ...subjectHeader(owner),
      "Content-Type": "application/json",
      "X-Adohi-Space-Id": spaceId,
    },
    data: { key: "space.visibility", value: "public", scopeType: "SPACE", scopeId: spaceId },
  });
  expect(visibility.ok(), await visibility.text()).toBeTruthy();
  const policy = await request.put(`${coreUrl}/api/v1/configuration`, {
    headers: {
      ...subjectHeader(owner),
      "Content-Type": "application/json",
      "X-Adohi-Space-Id": spaceId,
    },
    data: { key: "space.join_policy", value: joinPolicy, scopeType: "SPACE", scopeId: spaceId },
  });
  expect(policy.ok(), await policy.text()).toBeTruthy();
}

test.describe("Public Spaces (fixtures)", () => {
  test.skip(live, "Uses foundation fixtures");

  test("discover and public space remain reachable", async ({ page }) => {
    await seedAdohiState(page);
    await disableMotion(page);
    await page.goto("/discover");
    await expect(page.getByRole("heading", { name: /Find things worth acting on/i })).toBeVisible();
    await page.goto("/creator");
    await expect(page.getByRole("heading", { name: "Ama Creates" })).toBeVisible();
  });
});

test.describe("Public Spaces and invitations (live)", () => {
  test.skip(!live, "Set NEXT_PUBLIC_ADOHI_DATA_MODE=live and ADOHI_ALLOW_DEV_AUTH=true");

  test("public space follow, join, invitation, and isolation", async ({ page, request }) => {
    test.setTimeout(150_000);
    const health = await request.get(`${coreUrl}/health`).catch(() => null);
    test.skip(!health?.ok(), "Platform Core is not running");

    const stamp = Date.now();
    const owner = `pw-owner-${stamp}`;
    const follower = `pw-follow-${stamp}`;
    const joiner = `pw-join-${stamp}`;
    const member = `pw-member-${stamp}`;
    const invitee = `pw-invitee-${stamp}`;
    const otherOwner = `pw-other-${stamp}`;

    const a = await createTypedSpace(request, owner, "GROUP");
    const b = await createTypedSpace(request, otherOwner, "GROUP");
    await makePublic(request, owner, a.space.id, "anyone");
    await makePublic(request, otherOwner, b.space.id, "invite_only");

    const directory = await request.get(`${coreUrl}/api/v1/spaces/directory`);
    expect(directory.ok()).toBeTruthy();
    const listed = await directory.json();
    expect(listed.spaces.some((row: { id: string }) => row.id === a.space.id)).toBeTruthy();

    const profile = await request.get(`${coreUrl}/api/v1/spaces/${a.space.slug}/profile`);
    expect(profile.ok()).toBeTruthy();
    const publicProfile = await profile.json();
    expect(publicProfile.visibility).toBe("public");
    expect(publicProfile.joinPolicy).toBe("anyone");

    const privateProfile = await request.get(`${coreUrl}/api/v1/spaces/${b.space.id}/profile`);
    // invite_only public space B is public, so profile is allowed; create a private C
    await request.put(`${coreUrl}/api/v1/configuration`, {
      headers: {
        ...subjectHeader(otherOwner),
        "Content-Type": "application/json",
        "X-Adohi-Space-Id": b.space.id,
      },
      data: { key: "space.visibility", value: "private", scopeType: "SPACE", scopeId: b.space.id },
    });
    const hidden = await request.get(`${coreUrl}/api/v1/spaces/${b.space.slug}/profile`);
    expect(hidden.status()).toBe(404);
    expect(privateProfile.ok()).toBeTruthy();

    await provision(request, follower);
    const followed = await request.post(`${coreUrl}/api/v1/spaces/${a.space.id}/follow`, {
      headers: subjectHeader(follower),
    });
    expect(followed.status()).toBe(201);
    const following = await request.get(`${coreUrl}/api/v1/me/following`, { headers: subjectHeader(follower) });
    expect((await following.json()).spaces.some((row: { id: string }) => row.id === a.space.id)).toBeTruthy();
    const followerSpaces = await request.get(`${coreUrl}/api/v1/spaces`, { headers: subjectHeader(follower) });
    expect((await followerSpaces.json()).spaces.some((row: { id: string }) => row.id === a.space.id)).toBeFalsy();
    const followerRel = await request.get(`${coreUrl}/api/v1/spaces/${a.space.id}/relationship`, {
      headers: subjectHeader(follower),
    });
    expect(followerRel.ok()).toBeTruthy();
    expect((await followerRel.json()).relationship).toBe("FOLLOWER");
    expect((await followerRel.json()).relationships.some((row: { type: string }) => row.type === "FOLLOW")).toBeTruthy();
    expect((await followerRel.json()).relationships.some((row: { type: string; state: string }) => row.type === "MEMBERSHIP" && row.state === "ACTIVE")).toBeFalsy();
    const joinDenied = await request.post(`${coreUrl}/api/v1/spaces/${b.space.id}/join`, {
      headers: subjectHeader(follower),
    });
    expect(joinDenied.status()).toBeGreaterThanOrEqual(400);

    await provision(request, joiner);
    const joined = await request.post(`${coreUrl}/api/v1/spaces/${a.space.id}/join`, {
      headers: subjectHeader(joiner),
    });
    expect(joined.status()).toBe(201);
    expect((await joined.json()).spaceId).toBe(a.space.id);
    const joinerRel = await request.get(`${coreUrl}/api/v1/spaces/${a.space.id}/relationship`, {
      headers: subjectHeader(joiner),
    });
    expect((await joinerRel.json()).relationship).toBe("MEMBER");
    const joinedSpaces = await request.get(`${coreUrl}/api/v1/spaces`, { headers: subjectHeader(joiner) });
    expect((await joinedSpaces.json()).spaces.some((row: { id: string }) => row.id === a.space.id)).toBeTruthy();
    expect((await joinedSpaces.json()).spaces.some((row: { id: string }) => row.id === b.space.id)).toBeFalsy();

    const crossInvite = await request.post(`${coreUrl}/api/v1/spaces/${b.space.id}/invitations`, {
      headers: {
        ...subjectHeader(joiner),
        "Content-Type": "application/json",
        "X-Adohi-Space-Id": a.space.id,
      },
      data: { inviteeEmail: "cross@example.com" },
    });
    expect(crossInvite.status()).toBe(403);

    await provision(request, member);
    const memberInvite = await request.post(`${coreUrl}/api/v1/spaces/${a.space.id}/invitations`, {
      headers: {
        ...subjectHeader(owner),
        "Content-Type": "application/json",
        "X-Adohi-Space-Id": a.space.id,
      },
      data: { inviteePrincipalId: (await provision(request, member)).principal.id, role: "MEMBER" },
    });
    expect(memberInvite.status()).toBe(201);
    const memberInviteBody = await memberInvite.json();
    expect(
      (
        await request.post(`${coreUrl}/api/v1/invitations/${memberInviteBody.id}/accept`, {
          headers: subjectHeader(member),
        })
      ).status(),
    ).toBe(201);
    expect(
      (
        await request.post(`${coreUrl}/api/v1/spaces/${a.space.id}/invitations`, {
          headers: {
            ...subjectHeader(member),
            "Content-Type": "application/json",
            "X-Adohi-Space-Id": a.space.id,
          },
          data: { inviteeEmail: "other@example.com" },
        })
      ).status(),
    ).toBe(403);

    const inviteeCtx = await provision(request, invitee);
    expect(
      (
        await request.post(`${coreUrl}/api/v1/spaces/${a.space.id}/invitations`, {
          headers: {
            ...subjectHeader(owner),
            "Content-Type": "application/json",
            "X-Adohi-Space-Id": a.space.id,
          },
          data: { inviteePrincipalId: inviteeCtx.principal.id, role: "OWNER" },
        })
      ).status(),
    ).toBe(403);

    const invitation = await request.post(`${coreUrl}/api/v1/spaces/${a.space.id}/invitations`, {
      headers: {
        ...subjectHeader(owner),
        "Content-Type": "application/json",
        "X-Adohi-Space-Id": a.space.id,
      },
      data: { inviteePrincipalId: inviteeCtx.principal.id, role: "MEMBER" },
    });
    expect(invitation.status()).toBe(201);
    const invitationBody = await invitation.json();
    expect(invitationBody.acceptUrl).toContain("/invitations/");
    const accepted = await request.post(`${coreUrl}/api/v1/invitations/${invitationBody.id}/accept`, {
      headers: subjectHeader(invitee),
    });
    expect(accepted.status()).toBe(201);
    const reused = await request.post(`${coreUrl}/api/v1/invitations/${invitationBody.id}/accept`, {
      headers: subjectHeader(invitee),
    });
    expect(reused.status()).toBe(201);

    const cancelled = await request.post(`${coreUrl}/api/v1/spaces/${a.space.id}/invitations`, {
      headers: {
        ...subjectHeader(owner),
        "Content-Type": "application/json",
        "X-Adohi-Space-Id": a.space.id,
      },
      data: { inviteeEmail: `revoked-${stamp}@example.com` },
    });
    const cancelledBody = await cancelled.json();
    expect(
      (
        await request.post(`${coreUrl}/api/v1/invitations/${cancelledBody.id}/cancel`, {
          headers: { ...subjectHeader(owner), "X-Adohi-Space-Id": a.space.id },
        })
      ).status(),
    ).toBe(201);
    expect(
      (
        await request.post(`${coreUrl}/api/v1/invitations/${cancelledBody.id}/accept`, {
          headers: subjectHeader(invitee),
        })
      ).status(),
    ).toBe(403);

    const inviteeSpaces = await request.get(`${coreUrl}/api/v1/spaces`, { headers: subjectHeader(invitee) });
    expect((await inviteeSpaces.json()).spaces.some((row: { id: string }) => row.id === a.space.id)).toBeTruthy();
    expect((await inviteeSpaces.json()).spaces.some((row: { id: string }) => row.id === b.space.id)).toBeFalsy();

    const memberCtx = await provision(request, member);
    const listedMembers = await request.get(`${coreUrl}/api/v1/spaces/${a.space.id}/members`, {
      headers: { ...subjectHeader(owner), "X-Adohi-Space-Id": a.space.id },
    });
    const memberRow = (await listedMembers.json()).members.find(
      (row: { principalId: string }) => row.principalId === memberCtx.principal.id,
    );
    expect(
      (
        await request.post(`${coreUrl}/api/v1/memberships/${memberRow.id}/remove`, {
          headers: { ...subjectHeader(owner), "X-Adohi-Space-Id": a.space.id },
        })
      ).status(),
    ).toBe(201);
    expect(
      (
        await request.get(`${coreUrl}/api/v1/spaces/${a.space.id}/members`, {
          headers: { ...subjectHeader(member), "X-Adohi-Space-Id": a.space.id },
        })
      ).status(),
    ).toBe(403);
    const publicAfterRemoval = await request.get(`${coreUrl}/api/v1/spaces/${a.space.slug}/profile`, {
      headers: subjectHeader(member),
    });
    expect(publicAfterRemoval.ok()).toBeTruthy();
    expect((await publicAfterRemoval.json()).member).toBeFalsy();

    await disableMotion(page);
    await page.goto(`/space/${a.space.slug}`);
    await expect(page.getByRole("heading", { name: a.space.name }).first()).toBeVisible({ timeout: 20_000 });
    await expect(page.getByRole("button", { name: "Follow" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Join" })).toBeVisible();

    const guestInvitee = `pw-guest-invitee-${stamp}`;
    const guestInviteeCtx = await provision(request, guestInvitee);
    const guestInvite = await request.post(`${coreUrl}/api/v1/spaces/${a.space.id}/invitations`, {
      headers: {
        ...subjectHeader(owner),
        "Content-Type": "application/json",
        "X-Adohi-Space-Id": a.space.id,
      },
      data: { inviteePrincipalId: guestInviteeCtx.principal.id, role: "MEMBER" },
    });
    expect(guestInvite.status()).toBe(201);
    const guestInviteBody = await guestInvite.json();
    await page.goto(`/invitations/${guestInviteBody.id}`);
    await expect(page.getByRole("heading", { name: new RegExp(a.space.name, "i") })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole("button", { name: /Sign in/i })).toBeVisible();

    await page.goto("/login?next=/discover");
    if (!(await page.getByLabel("Local sign-in name").count())) {
      test.skip(true, "Local sign-in is not enabled");
    }
    await page.getByLabel("Local sign-in name").fill(follower);
    await page.getByRole("button", { name: /Continue locally/i }).click();
    await expect.poll(() => new URL(page.url()).pathname, { timeout: 20_000 }).toBe("/discover");
    await expect(page.locator(".app-shell")).toHaveAttribute("data-ready", "true", { timeout: 20_000 });
    await page.getByRole("tab", { name: "Spaces" }).click();
    await expect(page.getByRole("heading", { name: "Public Spaces", exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { name: a.space.name })).toBeVisible({ timeout: 20_000 });
    await page.goto(`/space/${a.space.slug}`);
    await expect(page.getByRole("heading", { name: a.space.name }).first()).toBeVisible({ timeout: 20_000 });
    await expect(page.getByRole("button", { name: "Unfollow" })).toBeVisible();
    await expect(page.getByText("You're following")).toBeVisible();
    await expect(page.getByRole("button", { name: "Join" })).toBeVisible();
    await page.goto("/following");
    await expect(page.getByText(a.space.name, { exact: true })).toBeVisible({ timeout: 15_000 });
    await page.goto(`/space/${a.space.slug}`);
    await page.getByRole("button", { name: "Unfollow" }).click();
    await expect(page.getByRole("button", { name: "Follow" })).toBeVisible({ timeout: 15_000 });

    await page.goto(`/invitations/${cancelledBody.id}`);
    await expect(page.getByRole("heading", { name: /revoked/i })).toBeVisible({ timeout: 15_000 });

    await page.context().clearCookies();
    await page.goto(`/login?next=/invitations/${guestInviteBody.id}`);
    await page.getByLabel("Local sign-in name").fill(guestInvitee);
    await page.getByRole("button", { name: /Continue locally/i }).click();
    await expect.poll(() => new URL(page.url()).pathname, { timeout: 20_000 }).toBe(`/invitations/${guestInviteBody.id}`);
    await expect(page.locator(".app-shell")).toHaveAttribute("data-ready", "true", { timeout: 20_000 });
    await expect(page.getByRole("button", { name: /^Accept$/ })).toBeVisible({ timeout: 20_000 });
    await page.getByRole("button", { name: /^Accept$/ }).click();
    await expect(page.getByRole("heading", { name: /You're in|already have access/i })).toBeVisible({ timeout: 15_000 });
    await page.getByRole("button", { name: new RegExp(`Open ${a.space.name}`) }).click();
    await expect.poll(() => new URL(page.url()).pathname, { timeout: 20_000 }).toBe("/");
  });
});
