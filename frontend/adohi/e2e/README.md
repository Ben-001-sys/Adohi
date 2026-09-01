# Adohi browser automation

This package is a standalone npm app. Playwright here is **not** the Payload E2E project.

## Dependencies

- Node.js 20+
- npm (this package uses `package-lock.json`, not the repo pnpm workspaces)
- Chromium via Playwright

## One-time browser install

```bash
cd frontend/adohi
npm install
npm run test:e2e:install
```

On Linux this downloads Chromium into the Playwright cache. Adohi uses full Chromium (`PLAYWRIGHT_CHROMIUM_USE_HEADLESS_SHELL=0`) so a failed `chrome-headless-shell` download is not fatal. If Chromium cannot launch, install OS deps with `npx playwright install-deps chromium` (may require sudo).

## Local URL

| Variable | Default |
|---|---|
| `ADOHI_PORT` | `3010` |
| `ADOHI_BASE_URL` | `http://127.0.0.1:3010` |

`npm run dev` binds that port. Playwright starts the same server when it is not already running (`reuseExistingServer` locally).

Optional `ADOHI_CHROME` points at a Chromium binary if Playwright's cache is not used. The runner prefers full Chromium over `chrome-headless-shell`.

Do not hard-code production URLs.

## Commands

```bash
npm run dev                 # Next.js at http://127.0.0.1:3010
npm run test:e2e            # full browser suite (starts the app if needed)
npm run test:visual         # visual/ folder only
ADOHI_SKIP_SNAPSHOTS=1 npm run test:e2e   # capture + assertions, skip baseline compare
```

To approve a new implementation baseline after a deliberate design change:

```bash
npx playwright test e2e/visual/personal-home.spec.ts --update-snapshots
```

Commit baseline PNGs in `e2e/screenshots/baselines/` as their own change. Do not update baselines just because a test failed.

## Screenshot locations

| Kind | Path | Versioned? |
|---|---|---|
| Agent/inspection captures | `e2e/screenshots/captured/` | no |
| Approved Playwright baselines | `e2e/screenshots/baselines/` | yes, when intentionally updated |
| Failure artifacts | `test-results/` | no |
| Design references | `../adohi-frontend-foundation/ui-images/` | yes — never overwrite |
| Reference map | `e2e/references/ui-images.json` | yes |

Names: `personal-home--360.png`, `personal-home--1280.png`, …

## Cursor / Playwright MCP

Workspace config: `.cursor/mcp.json`  
App copy: `frontend/adohi/.mcp.json`

The server is `@playwright/mcp` (Chromium, headless, isolated, `--no-sandbox`). After cloning, reload MCP servers in Cursor. Point the agent at `http://127.0.0.1:3010` after `npm run dev`.

No extra environment variables are required beyond optional `ADOHI_PORT` / `ADOHI_BASE_URL`.
