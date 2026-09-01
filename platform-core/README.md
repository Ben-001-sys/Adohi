# Adohi Platform Core

Standalone NestJS foundation spine. It owns Principal, Account, Brand, Space, Membership, authorization, entitlement, configuration, and audit. It does not own commerce, CMS, or identity-provider concerns.

## Run

```bash
# create adohi_platform and adohi_platform_test on the shared Postgres
export POSTGRES_PASSWORD=...
pnpm db:create

cp .env.example .env
# set DB_PASSWORD

pnpm start:dev
```

Listens on `0.0.0.0:$PORT` (default 3020).

```bash
pnpm test
```
