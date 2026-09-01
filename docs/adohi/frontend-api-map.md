# Frontend API map

UI feature → repository/service → NestJS endpoint → domain object → authorization.

Auth is the Adohi session (BFF cookie → Core `adohi_core_session` or Bearer). Space is ActiveContext / `X-Adohi-Space-Id`.

| UI feature | Frontend | NestJS | Domain | Authorization |
| --- | --- | --- | --- | --- |
| Sign in | `/auth/login` | `GET /auth/keycloak` | OIDC login state | public |
| Sign-in return | `/auth/callback` | `POST /auth/session/handoff` | Application session | public, one-time token |
| Sign out | `/auth/logout` | `GET /auth/logout` | Session revoke | public |
| Account / You | `identityRepository.context` | `GET /api/v1/me`, `GET /api/v1/me/context` | Principal, Account, Space | authenticated |
| Space switch | `identityRepository.switchSpace` | `PUT /api/v1/me/context` | ActiveContext | ACTIVE membership |
| Create Space | `spaceRepository.create` | `POST /api/v1/spaces` | Space | account owner / `account.manage` |
| Capture / Save | `captureRepository.create` | `POST /api/v1/capture` | SavedItem | `tools.manage` |
| Saved | `captureRepository.list` | `GET /api/v1/capture` | SavedItem | `tools.manage` |
| Saved detail | `captureRepository.get` | `GET /api/v1/saved/:id` | SavedItem | `tools.manage` |
| Collections | `collectionRepository` | `POST/GET /api/v1/collections` | Collection | `tools.manage` |
| Collection items | `collectionRepository.addMember` | `POST /api/v1/collections/:id/members` | CollectionMember | `tools.manage` |
| Lists | `listRepository` | `POST/GET /api/v1/lists` | List | `tools.manage` |
| List items | `listRepository.addItem` | `POST /api/v1/lists/:id/items` | ListItem | `tools.manage` |
| Plans | `planRepository` | `POST/GET /api/v1/plans` | Plan | `tools.manage` |
| Tasks | `taskRepository` | `POST/GET/PATCH /api/v1/tasks` | Task | `tools.manage` |
| Reminders | `reminderRepository` | `POST/GET /api/v1/reminders` | Reminder | `tools.manage` |
| Today | `todayRepository.get` | `GET /api/v1/today` | Task + Reminder projection | `tools.manage` |
| Decisions | `decisionRepository` | `POST/GET /api/v1/decisions` | Decision | `tools.manage` |
| Candidates / criteria | `decisionRepository.addCandidate` | `POST /api/v1/decisions/:id/candidates` | Candidate / Criterion | `tools.manage` |
| Notes | `noteRepository` | `POST/GET /api/v1/notes` | Note | `tools.manage` |
| Remember | `ownedRepository` | `POST/GET /api/v1/owned-items` | OwnedItem | `tools.manage` |
| Shares | `shareRepository` | `POST/GET /api/v1/shares` | Share | `share.create` |
| Guest link | `shareRepository.public` | `GET /api/v1/shares/:token` | Public share | public |
| Content | `contentRepository` | `POST/GET /api/v1/content` | AdohiContent | `content.view` / `content.manage` |
| Publish | `contentRepository.publish` | `POST /api/v1/content/:id/publish` | AdohiContent | `content.publish` |
| Members | `membershipRepository.list` | `GET /api/v1/spaces/:id/members` | Membership | `space.members.view` |
| Invite | `membershipRepository.invite` | `POST /api/v1/spaces/:id/invitations` | Invitation | `space.members.manage` |
| Discover products / PDP | `productRepository` | `GET /api/v1/commerce/products` | AdohiProduct | public catalog |
| Save product | `productRepository.save` | `POST /api/v1/commerce/products/:id/save` | SavedItem + ExternalReference | `tools.manage` |
| Cart | `cartRepository` | `/api/v1/commerce/cart` | AdohiCart | `commerce.enabled` |
| Checkout | `checkoutRepository` | `POST /api/v1/commerce/checkout` | AdohiOrder | `commerce.enabled` |
| Purchases | `orderRepository` | `/api/v1/commerce/orders` | AdohiOrder | `commerce.enabled` |
| Business catalog | `sellerCommerceRepository` | `/api/v1/commerce/seller/products` | AdohiProduct | `commerce.products.manage` |
| Inventory | `sellerCommerceRepository.inventory` | `GET /api/v1/commerce/inventory` | variants | `commerce.inventory.manage` |
| Seller orders | `sellerCommerceRepository.orders` | `/api/v1/commerce/seller/orders` | AdohiOrder | `commerce.orders.manage` |
| Promotions | `sellerCommerceRepository.promotions` | `/api/v1/commerce/promotions` | Vendure promotions | `commerce.promotions.manage` |
| Channels | `sellerCommerceRepository.channels` | `GET /api/v1/commerce/channels` | channel list | `commerce.channels.manage` |

Search has no production search API. The command palette searches objects already loaded for the active Space, plus actions.

Notifications and activity have no persistent API. Live mode shows empty states.

See `docs/commerce-api-map.md` for the Vendure operation behind each call. `/promote` is advertising, not coupons.
