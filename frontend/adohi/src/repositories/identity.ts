import { api } from "@/services/api/client";
import type { MeContextResponse, PrincipalResponse } from "@/services/api/types";

export const identityRepository = {
  me: () => api.get<PrincipalResponse>("/me"),
  context: (spaceId?: string | null) => api.get<MeContextResponse>("/me/context", spaceId),
  switchSpace: (spaceId: string) => api.put<MeContextResponse>("/me/context", { spaceId }),
  completeOnboarding: () => api.post<PrincipalResponse>("/me/onboarding", {}),
};
