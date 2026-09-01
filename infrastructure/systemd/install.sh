#!/usr/bin/env bash
set -Eeuo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
INSTALL_USER="${SUDO_USER:-${USER}}"
PNPM_BIN="$(command -v pnpm || true)"
NODE_BIN_DIR="$(dirname "$(command -v node)")"

if [[ "${EUID}" -ne 0 ]]; then
  printf 'Run as root: sudo %s\n' "$0" >&2
  exit 1
fi
if [[ -z "$PNPM_BIN" ]]; then
  printf "pnpm is required in root's PATH.\n" >&2
  exit 1
fi

install -d -m 0755 /etc/systemd/system
for unit in "$ROOT_DIR"/infrastructure/systemd/adohi-*.service "$ROOT_DIR"/infrastructure/systemd/adohi-stack.target; do
  name="$(basename "$unit")"
  sed -e "s|@ROOT@|$ROOT_DIR|g" -e "s|@USER@|$INSTALL_USER|g" -e "s|@PNPM@|$PNPM_BIN|g" -e "s|@NODE_BIN_DIR@|$NODE_BIN_DIR|g" "$unit" > "/etc/systemd/system/$name"
  chmod 0644 "/etc/systemd/system/$name"
done

systemctl daemon-reload
systemctl enable adohi-stack.target
printf 'Installed Adohi systemd units for %s. Start with: %s/scripts/adohi-service.sh start\n' "$ROOT_DIR" "$ROOT_DIR"