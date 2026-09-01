# Adohi production operations

Adohi uses systemd for the host application processes and Docker Compose for Traefik and supporting infrastructure. The systemd target is enabled at boot. Core, Payload, Vendure (server + worker), and the Next.js frontend use `Restart=always`. Compose services use `restart: unless-stopped`. No application process is attached to an SSH session.

## Install and start

Run this once from the repository checkout:

```bash
sudo env PATH="$PATH" infrastructure/systemd/install.sh
./scripts/adohi-service.sh start
```

Before starting in production, ensure every service has its existing `.env` file. In particular, Vendure must have a non-default `SUPERADMIN_PASSWORD`. Vendure intentionally refuses to start in production with `superadmin`. Rotate that credential in `vendure/apps/server/.env`; do not put it in git or in a unit file.

The installer enables `adohi-stack.target`, which starts:

- `adohi-infrastructure.service`: Postgres, Redis, Keycloak, NATS, and Traefik
- `adohi-core.service`: NestJS Core on port 3020
- `adohi-payload.service`: Payload on port 3000
- `adohi-vendure.service` and `adohi-vendure-worker.service`: Vendure
- `adohi-frontend.service`: Next.js on port 3010

## Operations

```bash
./scripts/adohi-service.sh start
./scripts/adohi-service.sh stop
./scripts/adohi-service.sh restart
./scripts/adohi-service.sh status
./scripts/adohi-service.sh health
./scripts/adohi-service.sh logs
```

`status` reports the Adohi systemd units and the Compose containers they need (Postgres, Keycloak, NATS, Traefik). Redis and leftover Vendure scaffold containers are not part of that check. `health` probes:

- `adohi.benuel.dedyn.io/`
- `core.adohi.benuel.dedyn.io/health`
- `payload.emma.benuel.dedyn.io/api/pages?limit=1`
- `vendureapi.emma.benuel.dedyn.io/health`

Logs are in the systemd journal and remain available after SSH disconnects:

```bash
sudo journalctl -u adohi-core.service -f
sudo journalctl -u adohi-payload.service -f
sudo journalctl -u adohi-vendure.service -f
sudo journalctl -u adohi-vendure-worker.service -f
sudo journalctl -u adohi-frontend.service -f
sudo journalctl -u adohi-infrastructure.service -f
```

## Deploying updates

Build production artifacts in their owning directories, then restart the target. Do not use `dev`, `next dev`, or watch mode on the server.

```bash
cd frontend/adohi && pnpm build
cd ../../platform-core && pnpm build
cd ../vendure/apps/server && pnpm build:server && pnpm build:worker
cd ../../../payload && pnpm build
cd .. && ./scripts/adohi-service.sh restart
./scripts/adohi-service.sh health
```

Existing named Docker volumes hold PostgreSQL, Redis, and Vendure data. The Compose service uses `stop`, not `down -v`, so routine service operations do not remove databases, media, or configuration volumes. Back up those volumes and Payload/Vendure upload directories as part of the server backup policy.

## Verification procedures

SSH disconnect test:

```bash
ssh server
cd /path/to/sso-test
./scripts/adohi-service.sh start
exit
curl -fsS https://adohi.benuel.dedyn.io/
./scripts/adohi-service.sh health
```

Crash recovery test (repeat for each application unit):

```bash
sudo systemctl kill --kill-who=all adohi-core.service
sudo systemctl reset-failed adohi-core.service
sleep 6
systemctl is-active adohi-core.service
./scripts/adohi-service.sh health
```

For reboot verification, use a maintenance window:

```bash
sudo reboot
# after reconnecting
./scripts/adohi-service.sh status
./scripts/adohi-service.sh health
```

If one service fails, inspect its journal and confirm its `.env`, production build artifact, port, and dependency health. `systemctl status` shows the restart result; Compose health is visible with `docker ps`.
