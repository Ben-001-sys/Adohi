# Frontend assumptions

Code in `platform-core/src` and `frontend/adohi/src` is the source of truth. This file records product choices that were not fully specified.

## Guest → Account conversion

Unresolved: whether guest RSVP, forms, polls, or booking should require an account.

Current implementation assumption: those flows are not implemented. Continuation can carry a future intent. Actions that already require identity (Save, Follow, Join, Accept invitation) prompt for an account. Viewing public/shared objects does not.

Architecture impact: one handoff-bound continuation primitive is reused; there is no anonymous Principal.

Unresolved: whether Buy should auto-add to cart after authentication.

Current implementation assumption: guest cart is unsupported (existing Core commerce session). Buy/Save preserve the product URL. After sign-in the user returns to the product; cart add is not executed automatically, to avoid duplicate cart lines on callback retry.

Unresolved: whether Collaborate on a shared collection should create a COLLABORATOR relationship automatically.

Current implementation assumption: no. Intent `collaborate` is preserved and explained; access still requires an authorized grant.

Cross-device continuation is not implemented. Same-browser OIDC redirect is the supported scope.
