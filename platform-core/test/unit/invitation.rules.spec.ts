import { InvitationStatus } from "../../src/common/enums";
import { AppException } from "../../src/common/errors";
import { nextInvitationStatus } from "../../src/memberships/invitation.rules";

describe("invitation rules", () => {
  const future = new Date(Date.now() + 60_000);
  const past = new Date(Date.now() - 60_000);

  it("accepts a pending unexpired invitation", () => {
    expect(nextInvitationStatus(InvitationStatus.PENDING, "accept", new Date(), future)).toBe(
      InvitationStatus.ACCEPTED,
    );
  });

  it("rejects a second accept", () => {
    expect(() =>
      nextInvitationStatus(InvitationStatus.ACCEPTED, "accept", new Date(), future),
    ).toThrow(AppException);
  });

  it("rejects an expired invitation", () => {
    expect(() =>
      nextInvitationStatus(InvitationStatus.PENDING, "accept", new Date(), past),
    ).toThrow(AppException);
  });

  it("cancels and declines pending invitations", () => {
    expect(nextInvitationStatus(InvitationStatus.PENDING, "cancel", new Date(), future)).toBe(
      InvitationStatus.CANCELLED,
    );
    expect(nextInvitationStatus(InvitationStatus.PENDING, "decline", new Date(), future)).toBe(
      InvitationStatus.DECLINED,
    );
  });
});
