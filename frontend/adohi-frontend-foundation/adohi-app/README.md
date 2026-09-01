# Adohi Frontend Foundation

This package is a self-contained frontend prototype built primarily with HTML, CSS and vanilla JavaScript as requested.

## What it proves

- Responsive app shell with mobile bottom navigation and denser desktop navigation
- Distinct account and Space switchers
- Context-aware navigation for Personal, Creator, Business and Group Spaces
- Universal Create and global Search/Command palette
- Personal Home, Saved, Collections and Plans
- Shared/unlisted Collection with configurable Earned Discovery threshold
- Explicit owner-controlled public publishing (never automatic)
- Discover with organic vs Sponsored distinction
- Public Creator, Event, Request and Product surfaces
- Cart, checkout shell, order, delivery confirmation and return/refund flow
- Creator affiliate dashboard with opaque public links
- Promote wizard with review/launch confirmation
- Business catalog with selection, bulk preview, progress and partial failure
- Offline/Data Saver states and simulated sync queue
- Notification vs Activity distinction
- Scoped settings
- PWA manifest and service worker
- Semantic CSS design tokens, dark mode and reduced-motion support
- Replaceable mock service adapters for search, commerce, sync and promotion

## Run locally

Because the service worker requires HTTP/HTTPS, serve this folder instead of opening the HTML file directly:

```bash
python -m http.server 8080 -d adohi-app
```

Then open:

`http://localhost:8080/#home`

The normal UI intentionally does not expose infrastructure-provider names. Mock transactions are visibly simulated and do not claim backend authority.

## Key demo flows

1. Personal Home → Collection → Share → Demo qualified views → intentionally Publish.
2. Click Online → go Offline → Save a Product → Offline screen → Reconnect → sync.
3. Product → Add to cart → Checkout → simulated order → delivery confirmation → return/refund.
4. Space switcher → Creator → Business → observe navigation/density changes.
5. Creator → Promote → complete 4-step promotion.
6. Business → Catalog → select multiple → Preview bulk action → run → partial-failure result.
7. Creator → Affiliate → create/copy opaque link.
8. `Ctrl/Cmd + K` → search both Objects and Actions.

## Architecture note

This is a frontend foundation against mock domain adapters, not a replacement backend. It is deliberately structured so real Identity, Commerce, Content, Search, Sync, Promotion, Notification, Payments and AI integrations can replace mocks without rewriting the user-facing product grammar.
