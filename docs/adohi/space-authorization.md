# Space authorization

Core is the authority. Next.js only reflects capabilities and derived relationship labels.

## Capability catalog (as implemented)

| Capability | OWNER | ADMIN | MEMBER | Visitor |
| --- | --- | --- | --- | --- |
| space.view | yes | yes | yes | public profile only |
| space.manage | yes | yes (not archive/status) | no | no |
| space.members.view | yes | yes | yes | no |
| space.members.manage | yes | members only | no | no |
| configuration.manage | yes | yes | no | no |
| audit.view | yes | yes | no | no |
| content.view | yes | yes | yes | published/public only |
| content.manage / publish | yes | yes | no | no |
| tools.manage | yes | yes | yes | no |
| commerce.enabled | yes | yes | yes | public catalog if Space is public |
| seller commerce.* | BUSINESS OWNER/ADMIN | BUSINESS OWNER/ADMIN | no | no |

Ownership transfer, archive/suspend, inviting ADMIN, and managing ADMIN/OWNER are **role-gated**, not extra capability keys.

Collaborator is not a persisted Space role. Extra Space access uses entitlements on MEMBER. Collection collaboration is a `COLLABORATOR` relationship on the object (`docs/RELATIONSHIPS.md`) and does not create membership.

Family / community / church map to existing `GROUP` (and similar intents) rather than new Space types.

## Removal

```text
ADMIN or OWNER removes MEMBER
  → membership.status = REMOVED
  → role_bindings for that principal+space deleted
  → space_follows unchanged
  → Principal / other Spaces unchanged
  → X-Adohi-Space-Id of that Space → 403
  → public profile still 200 if visibility is public
```
