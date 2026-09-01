# Adohi

Next.js reconstruction of the Adohi frontend foundation. Visual language is ported from `frontend/adohi-frontend-foundation/adohi-app`. Data and transactions use replaceable mock adapters.

## Run

```bash
npm install
npm run dev
```

Open `http://127.0.0.1:3010`.

## Scripts

- `npm run dev` — App Router on port 3010
- `npm run build` — production build
- `npm run check-types` — strict TypeScript
- `npm run test:e2e:install` — download Chromium for Playwright
- `npm run test:e2e` — browser + visual QA suite (starts the app if needed)

See [e2e/README.md](e2e/README.md) for Playwright MCP, screenshot paths, and viewport matrix.

The normal UI does not expose infrastructure-provider names.

Default data mode is live: sign in, then Adohi talks to NestJS through same-origin `/api/v1`. Playwright visual tests set `NEXT_PUBLIC_ADOHI_DATA_MODE=fixtures` so the original foundation screens stay deterministic.

```bash
# Live (requires Platform Core)
NEXT_PUBLIC_ADOHI_DATA_MODE=live npm run dev

# Foundation screens / visual QA
NEXT_PUBLIC_ADOHI_DATA_MODE=fixtures npm run dev
```

Checkout, promotion launch and delivery confirmation remain future-ready. In live mode they do not pretend a purchase succeeded.
