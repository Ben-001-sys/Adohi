import { PrincipalStatus } from "../../common/enums";

export type Principal = {
  id: string;
  status: PrincipalStatus;
  createdAt: Date;
  updatedAt: Date;
  metadata: Record<string, unknown>;
};
