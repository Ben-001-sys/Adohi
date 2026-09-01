export type ExternalIdentity = {
  provider: string;
  subject: string;
  existingPrincipalId?: string;
  email?: string;
  name?: string;
};

export interface IdentityProvider {
  validate(token: string): Promise<ExternalIdentity>;
}
