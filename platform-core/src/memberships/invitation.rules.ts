import { InvitationStatus } from "../common/enums";
import { invalidState } from "../common/errors";

const TERMINAL: InvitationStatus[] = [
  InvitationStatus.ACCEPTED,
  InvitationStatus.DECLINED,
  InvitationStatus.CANCELLED,
  InvitationStatus.EXPIRED,
];

export function assertInvitationPending(status: InvitationStatus, now: Date, expiresAt: Date): void {
  if (status !== InvitationStatus.PENDING) {
    throw invalidState(`Invitation cannot be changed from ${status}`);
  }
  if (expiresAt.getTime() <= now.getTime()) {
    throw invalidState("Invitation has expired");
  }
}

export function nextInvitationStatus(
  current: InvitationStatus,
  action: "accept" | "decline" | "cancel" | "expire",
  now: Date,
  expiresAt: Date,
): InvitationStatus {
  if (action === "expire") {
    if (current !== InvitationStatus.PENDING) {
      throw invalidState(`Invitation cannot expire from ${current}`);
    }
    return InvitationStatus.EXPIRED;
  }
  assertInvitationPending(current, now, expiresAt);
  if (action === "accept") {
    return InvitationStatus.ACCEPTED;
  }
  if (action === "decline") {
    return InvitationStatus.DECLINED;
  }
  return InvitationStatus.CANCELLED;
}

export function isTerminalInvitation(status: InvitationStatus): boolean {
  return TERMINAL.includes(status);
}
