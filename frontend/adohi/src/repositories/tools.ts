import { api, adohiFetch } from "@/services/api/client";
import type {
  AdohiContent,
  AdohiLayoutBlock,
  CaptureRequest,
  CollectionMemberResponse,
  CollectionResponse,
  ContentMedia,
  ContentSchema,
  CreateSpaceRequest,
  DecisionResponse,
  LibraryAttachRequest,
  LibraryItem,
  ListItemResponse,
  ListResponse,
  NoteResponse,
  OwnedItemResponse,
  PlanResponse,
  PublicShareResponse,
  ReminderResponse,
  SavedItemResponse,
  ShareResponse,
  SpaceResponse,
  PublicSpaceProfile,
  InvitationResponse,
  MembershipResponse,
  RelationshipFact,
  SpaceFollower,
  TaskResponse,
  TodayResponse,
} from "@/services/api/types";

export const captureRepository = {
  create: (input: CaptureRequest, spaceId: string) => api.post<SavedItemResponse>("/capture", input, spaceId),
  list: (spaceId: string) => api.get<{ items: SavedItemResponse[] }>("/capture", spaceId),
  get: (id: string, spaceId: string) => api.get<SavedItemResponse>(`/saved/${id}`, spaceId),
  update: (id: string, body: { title?: string; state?: SavedItemResponse["state"] }, spaceId: string) =>
    api.patch<SavedItemResponse>(`/saved/${id}`, body, spaceId),
};

export const collectionRepository = {
  create: (name: string, spaceId: string) => api.post<CollectionResponse>("/collections", { name }, spaceId),
  list: (spaceId: string) => api.get<{ collections: CollectionResponse[] }>("/collections", spaceId),
  get: (id: string, spaceId: string) => api.get<CollectionResponse>(`/collections/${id}`, spaceId),
  update: (id: string, body: { name?: string; visibility?: "private" | "public" }, spaceId: string) =>
    api.patch<CollectionResponse>(`/collections/${id}`, body, spaceId),
  addMember: (id: string, memberType: "saved_item" | "external_reference", memberId: string, spaceId: string) =>
    api.post<CollectionMemberResponse>(`/collections/${id}/members`, { memberType, memberId }, spaceId),
  removeMember: (id: string, memberId: string, spaceId: string) =>
    api.delete<{ removed: true }>(`/collections/${id}/members/${memberId}`, spaceId),
  grantCollaborator: (id: string, principalId: string, spaceId: string) =>
    api.post(`/collections/${id}/collaborators`, { principalId }, spaceId),
  revokeCollaborator: (id: string, principalId: string, spaceId: string) =>
    api.delete(`/collections/${id}/collaborators/${principalId}`, spaceId),
  collaborations: () => api.get("/me/collaborations"),
};

export const listRepository = {
  create: (name: string, spaceId: string) => api.post<ListResponse>("/lists", { name }, spaceId),
  list: (spaceId: string) => api.get<{ lists: ListResponse[] }>("/lists", spaceId),
  get: (id: string, spaceId: string) => api.get<ListResponse>(`/lists/${id}`, spaceId),
  addItem: (id: string, title: string, spaceId: string, member?: { memberType: "saved_item" | "external_reference"; memberId: string }) =>
    api.post<ListItemResponse>(`/lists/${id}/items`, { title, ...member }, spaceId),
  updateItem: (id: string, itemId: string, body: { checked?: boolean; title?: string }, spaceId: string) =>
    api.patch<ListItemResponse>(`/lists/${id}/items/${itemId}`, body, spaceId),
};

export const planRepository = {
  create: (name: string, spaceId: string, context?: string) =>
    api.post<PlanResponse>("/plans", { name, context }, spaceId),
  list: (spaceId: string) => api.get<{ plans: PlanResponse[] }>("/plans", spaceId),
  get: (id: string, spaceId: string) => api.get<PlanResponse>(`/plans/${id}`, spaceId),
};

export const taskRepository = {
  create: (input: { title: string; planId?: string; dueAt?: string; subjectType?: string; subjectId?: string }, spaceId: string) =>
    api.post<TaskResponse>("/tasks", input, spaceId),
  list: (spaceId: string) => api.get<{ tasks: TaskResponse[] }>("/tasks", spaceId),
  update: (id: string, body: { title?: string; status?: string; dueAt?: string }, spaceId: string) =>
    api.patch<TaskResponse>(`/tasks/${id}`, body, spaceId),
};

export const reminderRepository = {
  create: (input: { title: string; remindAt: string; subjectType?: string; subjectId?: string }, spaceId: string) =>
    api.post<ReminderResponse>("/reminders", input, spaceId),
  list: (spaceId: string) => api.get<{ reminders: ReminderResponse[] }>("/reminders", spaceId),
};

export const todayRepository = {
  get: (spaceId: string) => api.get<TodayResponse>("/today", spaceId),
};

export const decisionRepository = {
  create: (title: string, spaceId: string) => api.post<DecisionResponse>("/decisions", { title }, spaceId),
  list: (spaceId: string) => api.get<{ decisions: DecisionResponse[] }>("/decisions", spaceId),
  get: (id: string, spaceId: string) => api.get<DecisionResponse>(`/decisions/${id}`, spaceId),
  addCandidate: (id: string, label: string, spaceId: string, member?: { memberType: "saved_item" | "external_reference"; memberId: string }) =>
    api.post(`/decisions/${id}/candidates`, { label, ...member }, spaceId),
  addCriterion: (id: string, label: string, spaceId: string, weight?: number) =>
    api.post(`/decisions/${id}/criteria`, { label, weight }, spaceId),
};

export const noteRepository = {
  create: (body: string, spaceId: string, subject?: { subjectType?: string; subjectId?: string }) =>
    api.post<NoteResponse>("/notes", { body, ...subject }, spaceId),
  list: (spaceId: string) => api.get<{ notes: NoteResponse[] }>("/notes", spaceId),
};

export const ownedRepository = {
  create: (title: string, spaceId: string, metadata?: Record<string, unknown>) =>
    api.post<OwnedItemResponse>("/owned-items", { title, metadata }, spaceId),
  list: (spaceId: string) => api.get<{ items: OwnedItemResponse[] }>("/owned-items", spaceId),
};

export const shareRepository = {
  create: (targetType: string, targetId: string, spaceId: string) =>
    api.post<ShareResponse>("/shares", { targetType, targetId }, spaceId),
  list: (spaceId: string) => api.get<{ shares: ShareResponse[] }>("/shares", spaceId),
  public: (token: string) => api.get<PublicShareResponse>(`/shares/${token}`),
};

export const libraryRepository = {
  list: (spaceId: string, q = "") =>
    api.get<{ items: LibraryItem[] }>(`/library${q ? `?q=${encodeURIComponent(q)}` : ""}`, spaceId),
  attach: (body: LibraryAttachRequest, spaceId: string) =>
    api.post<{ attached: number }>(`/library/attach`, body, spaceId),
};

export const contentRepository = {
  schema: (spaceId: string) => api.get<ContentSchema>("/content/schema", spaceId),
  create: (input: { type: string; title: string; slug?: string; layout?: AdohiLayoutBlock[] }, spaceId: string) =>
    api.post<AdohiContent>("/content", input, spaceId),
  list: (spaceId: string) => api.get<{ items: AdohiContent[] }>("/content", spaceId),
  get: (id: string, spaceId: string) => api.get<AdohiContent>(`/content/${id}`, spaceId),
  preview: (id: string, spaceId: string) => api.get<AdohiContent>(`/content/${id}/preview`, spaceId),
  published: (id: string) => api.get<AdohiContent>(`/content/published/${id}`),
  update: (id: string, body: {
    title?: string;
    slug?: string;
    layout?: AdohiLayoutBlock[];
    hero?: unknown;
    meta?: { title?: string; description?: string; image?: string | null };
    editorialState?: string;
  }, spaceId: string) => api.patch<AdohiContent>(`/content/${id}`, body, spaceId),
  publish: (id: string, spaceId: string) => api.post<AdohiContent>(`/content/${id}/publish`, {}, spaceId),
  unpublish: (id: string, spaceId: string) => api.post<AdohiContent>(`/content/${id}/unpublish`, {}, spaceId),
  duplicate: (id: string, spaceId: string) => api.post<AdohiContent>(`/content/${id}/duplicate`, {}, spaceId),
  versions: (id: string, spaceId: string) => api.get<{ items: Array<{ id: string; updatedAt: string; title?: string }> }>(`/content/${id}/versions`, spaceId),
  restore: (id: string, versionId: string, spaceId: string) => api.post<AdohiContent>(`/content/${id}/restore/${versionId}`, {}, spaceId),
  media: (spaceId: string) => api.get<{ items: ContentMedia[] }>("/content/media", spaceId),
  upload: (file: File, alt: string, spaceId: string) => {
    const body = new FormData();
    body.append("file", file);
    body.append("alt", alt);
    return adohiFetch<ContentMedia>("/content/media", { method: "POST", body, spaceId });
  },
};

export const spaceRepository = {
  create: (input: CreateSpaceRequest) => api.post<SpaceResponse>("/spaces", input),
  list: () => api.get<{ spaces: SpaceResponse[] }>("/spaces"),
  directory: () => api.get<{ spaces: SpaceResponse[] }>("/spaces/directory"),
  profile: (idOrSlug: string) => api.get<PublicSpaceProfile>(`/spaces/${idOrSlug}/profile`),
  followers: (idOrSlug: string) => api.get<{ followers: SpaceFollower[] }>(`/spaces/${idOrSlug}/followers`),
  following: () => api.get<{ spaces: SpaceResponse[] }>("/me/following"),
  update: (id: string, body: { name?: string; status?: string }, spaceId: string) =>
    api.patch<SpaceResponse>(`/spaces/${id}`, body, spaceId),
};

export const configurationRepository = {
  get: (key: string, scopeType: string, scopeId: string, spaceId: string) =>
    api.get<{ key: string; value: unknown }>(
      `/configuration?key=${encodeURIComponent(key)}&scopeType=${encodeURIComponent(scopeType)}&scopeId=${encodeURIComponent(scopeId)}`,
      spaceId,
    ),
  set: (body: { key: string; value: unknown; scopeType: string; scopeId: string }, spaceId: string) =>
    api.put("/configuration", body, spaceId),
};

export const membershipRepository = {
  list: (spaceId: string) => api.get<{ members: MembershipResponse[] }>(`/spaces/${spaceId}/members`, spaceId),
  invite: (spaceId: string, body: { inviteeEmail?: string; inviteePrincipalId?: string; role?: string }) =>
    api.post<InvitationResponse>(`/spaces/${spaceId}/invitations`, body, spaceId),
  listInvitations: (spaceId: string) => api.get<{ invitations: InvitationResponse[] }>(`/spaces/${spaceId}/invitations`, spaceId),
  mine: () => api.get<{ invitations: InvitationResponse[] }>("/invitations"),
  get: (id: string) => api.get<InvitationResponse>(`/invitations/${id}`),
  accept: (id: string) => api.post(`/invitations/${id}/accept`, {}),
  decline: (id: string) => api.post(`/invitations/${id}/decline`, {}),
  cancel: (id: string) => api.post(`/invitations/${id}/cancel`, {}),
  resend: (id: string) => api.post<InvitationResponse>(`/invitations/${id}/resend`, {}),
  follow: (spaceId: string) => api.post(`/spaces/${spaceId}/follow`, {}),
  join: (spaceId: string) => api.post<MembershipResponse>(`/spaces/${spaceId}/join`, {}),
  unfollow: (spaceId: string) => api.post(`/spaces/${spaceId}/unfollow`, {}),
  leave: (spaceId: string) => api.post(`/spaces/${spaceId}/leave`, {}, spaceId),
  remove: (membershipId: string, spaceId: string) => api.post(`/memberships/${membershipId}/remove`, {}, spaceId),
  approve: (membershipId: string, spaceId: string) =>
    api.post<MembershipResponse>(`/memberships/${membershipId}/approve`, {}, spaceId),
  relationship: (spaceId: string) =>
    api.get<{ targetId: string; relationship: string; relationships: RelationshipFact[] }>(`/spaces/${spaceId}/relationship`),
  relationships: () => api.get<{ relationships: RelationshipFact[] }>("/me/relationships"),
  transferOwnership: (spaceId: string, principalId: string) =>
    api.post<{ ok: true; ownerPrincipalId: string }>(`/spaces/${spaceId}/ownership`, { principalId }, spaceId),
  assignRole: (spaceId: string, principalId: string, role: string) =>
    api.post(`/spaces/${spaceId}/role-bindings`, { principalId, role }, spaceId),
};
