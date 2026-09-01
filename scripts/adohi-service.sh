#!/usr/bin/env bash
set -Eeuo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TARGET="adohi-stack.target"
SYSTEMCTL="${SYSTEMCTL:-systemctl}"
CURL="${CURL:-curl}"

app_units=(
  adohi-frontend.service
  adohi-core.service
  adohi-payload.service
  adohi-vendure.service
  adohi-vendure-worker.service
)

infra_containers=(
  sso-test-postgres
  sso-test-keycloak
  sso-test-nats
  sso-test-traefik
)

usage() {
  printf 'Usage: %s {start|stop|restart|status|logs|health|install}\n' "$0"
}

require_target() {
  if ! "$SYSTEMCTL" list-unit-files "$TARGET" --no-legend 2>/dev/null | grep -q "$TARGET"; then
    printf 'Adohi systemd units are not installed. Run: sudo %s install\n' "$0" >&2
    exit 1
  fi
}

container_state() {
  local container="$1"
  docker inspect --format '{{.State.Status}} {{if .State.Health}}{{.State.Health.Status}}{{end}}' "$container" 2>/dev/null || printf 'stopped'
}

url_ok() {
  local host="$1" path="$2"
  "$CURL" -kfsSL --max-time 10 --resolve "$host:443:127.0.0.1" "https://$host$path" >/dev/null
}

health_check() {
  local failed=0
  printf 'Adohi health checks\n'
  if url_ok adohi.benuel.dedyn.io /; then printf '  Frontend     HEALTHY\n'; else printf '  Frontend     UNHEALTHY\n'; failed=1; fi
  if url_ok core.adohi.benuel.dedyn.io /health; then printf '  NestJS Core  HEALTHY\n'; else printf '  NestJS Core  UNHEALTHY\n'; failed=1; fi
  if url_ok payload.emma.benuel.dedyn.io /api/pages?limit=1; then printf '  Payload      HEALTHY\n'; else printf '  Payload      UNHEALTHY\n'; failed=1; fi
  if url_ok vendureapi.emma.benuel.dedyn.io /health; then printf '  Vendure      HEALTHY\n'; else printf '  Vendure      UNHEALTHY\n'; failed=1; fi
  return "$failed"
}

status() {
  require_target
  printf '%-17s %s\n' 'Service' 'State'
  printf '%-17s %s\n' '-----------------' '----------------'
  for unit in "${app_units[@]}"; do
    if "$SYSTEMCTL" is-active --quiet "$unit"; then
      printf '%-17s %s\n' "$unit" RUNNING
    else
      printf '%-17s %s\n' "$unit" STOPPED
    fi
  done
  for container in "${infra_containers[@]}"; do
    read -r container_status container_health <<< "$(container_state "$container")"
    if [[ "$container_status" != 'running' ]]; then
      state=STOPPED
    elif [[ -n "$container_health" && "$container_health" != 'healthy' ]]; then
      state=UNHEALTHY
    else
      state=RUNNING
    fi
    printf '%-17s %s\n' "$container" "$state"
  done
  health_check || true
}

case "${1:-}" in
  install) exec sudo "$ROOT_DIR/infrastructure/systemd/install.sh" ;;
  start) require_target; exec sudo "$SYSTEMCTL" start "$TARGET" ;;
  stop) require_target; exec sudo "$SYSTEMCTL" stop "$TARGET" ;;
  restart) require_target; exec sudo "$SYSTEMCTL" restart "$TARGET" ;;
  status) status ;;
  health) health_check ;;
  logs) require_target; exec sudo journalctl -u adohi-core.service -u adohi-payload.service -u adohi-vendure.service -u adohi-vendure-worker.service -u adohi-frontend.service -u adohi-infrastructure.service -f ;;
  *) usage >&2; exit 2 ;;
esac
