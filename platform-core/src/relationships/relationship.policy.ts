import { SpaceType } from "../common/enums";
import { forbidden, invalidState, notFound } from "../common/errors";

export function assertCanFollowSpace(input: {
  spaceType: SpaceType;
  spaceActive: boolean;
  visibility: "private" | "unlisted" | "public";
}): void {
  if (!input.spaceActive) {
    throw invalidState("This Space is not available");
  }
  if (input.spaceType === SpaceType.PERSONAL) {
    throw invalidState("Personal Spaces cannot be followed or joined this way");
  }
  if (input.visibility === "private") {
    throw notFound("Space");
  }
}

export function assertCanJoinSpace(input: {
  spaceType: SpaceType;
  spaceActive: boolean;
  visibility: "private" | "unlisted" | "public";
  joinPolicy: "invite_only" | "anyone" | "approval_required";
}): "anyone" | "approval_required" {
  assertCanFollowSpace(input);
  if (input.visibility === "private" || input.joinPolicy === "invite_only") {
    throw invalidState("This Space is invite only");
  }
  return input.joinPolicy;
}

export function assertCanGrantCollaboration(hasToolsManage: boolean): void {
  if (!hasToolsManage) {
    throw forbidden();
  }
}

export function assertMutableStoredType(type: string): void {
  if (type === "OWNERSHIP" || type === "ADMINISTRATION" || type === "MEMBERSHIP" || type === "FOLLOW") {
    throw forbidden("This relationship cannot be assigned directly");
  }
}
