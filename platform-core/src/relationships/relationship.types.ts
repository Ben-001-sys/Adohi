import type { PlatformRole } from "../common/enums";
import type { RelationshipState } from "../common/enums";

export type ProjectedRelationshipType =
  | "FOLLOW"
  | "MEMBERSHIP"
  | "INVITATION"
  | "COLLABORATOR"
  | "CUSTOMER"
  | "SUBSCRIBER";

export type RelationshipFact = {
  type: ProjectedRelationshipType;
  state: RelationshipState | "ACTIVE" | "PENDING" | "ENDED";
  targetType: "SPACE" | "PRINCIPAL" | "OBJECT" | "ACCOUNT";
  targetId: string;
  targetKind?: string | null;
  role?: PlatformRole | null;
  source?: string;
};

export const ACTIVE_RELATIONSHIP_STATES = new Set(["ACTIVE"]);
