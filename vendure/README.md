# vendure

A full-stack e-commerce application built with [Vendure](https://www.vendure.io/) and [Next.js](https://nextjs.org/).

## Project Structure

This is a monorepo using pnpm workspaces:

```
vendure/
├── apps/
│   ├── server/       # Vendure backend (GraphQL API, Admin Dashboard)
│   └── storefront/   # Next.js frontend
└── package.json      # Root workspace configuration
```

## Getting Started

### Development

Start both the server and storefront in development mode:

```bash
pnpm run dev
```

Or run them individually:

```bash
# Start only the server
pnpm run dev:server

# Start only the storefront
pnpm run dev:storefront
```

### Access Points

Payload already uses host port 3000, so this Vendure server listens on **3040**.

- **Vendure Dashboard**: http://localhost:3040/dashboard
- **Shop GraphQL API**: http://localhost:3040/shop-api
- **Admin GraphQL API**: http://localhost:3040/admin-api
- **Storefront**: http://localhost:3001
- **Adohi UI** (buyers/sellers): http://127.0.0.1:3010 — do not send everyday users here to the Vendure storefront or Admin

NestJS Platform Core calls Shop/Admin GraphQL server-side. The Adohi Next.js app must not hold Vendure URLs or credentials.

### Admin Credentials

Use these credentials to log in to the Vendure Dashboard:

- **Username**: superadmin
- **Password**: superadmin

## Production Build

Build all packages:

```bash
pnpm run build
```

Start the production server:

```bash
pnpm run start
```

## Learn More

- [Vendure Documentation](https://docs.vendure.io)
- [Next.js Documentation](https://nextjs.org/docs)
- [Vendure Discord Community](https://vendure.io/community)
