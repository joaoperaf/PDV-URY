#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="/mnt/hd/projetos/PDV-URY"
COMPOSE_FILE="${PROJECT_DIR}/docker/docker-compose.yml"
ICON_PATH="${PROJECT_DIR}/pos/public/logo-pericles-burger.png"
HEALTH_URL="http://localhost:8000/login"

WARMUP_ONLY=0
if [ "${1:-}" = "--warmup-only" ]; then
    WARMUP_ONLY=1
    shift
fi

ROTA="${1:-/ury/dashboard}"
URL="http://localhost:8000${ROTA}"

notify_user() {
    local title="$1"
    local msg="$2"
    local urgency="${3:-normal}"
    if [ "$WARMUP_ONLY" -eq 0 ] && command -v notify-send >/dev/null 2>&1; then
        notify-send -u "$urgency" "$title" "$msg" -i "$ICON_PATH" || true
    fi
}

# 1. Aguarda o HD secundário (/mnt/hd) terminar de montar em boot frio (até 20s)
for _ in $(seq 1 20); do
    if [ -f "$COMPOSE_FILE" ]; then
        break
    fi
    sleep 1
done

if [ ! -f "$COMPOSE_FILE" ]; then
    notify_user "Péricles Burger (PDV)" "O disco /mnt/hd ainda não foi montado. Verifique o HD secundário." "critical"
    exit 1
fi

# 2. Atalho rápido: se o servidor web já responde 200, abre na hora!
if curl -fsS -o /dev/null --max-time 2 "$HEALTH_URL" 2>/dev/null; then
    if [ "$WARMUP_ONLY" -eq 0 ]; then
        xdg-open "$URL" >/dev/null 2>&1 &
    fi
    exit 0
fi

# 3. Aguarda o serviço Docker responder (caso o notebook tenha acabado de ligar)
for _ in $(seq 1 20); do
    if docker info >/dev/null 2>&1; then
        break
    fi
    sleep 1
done

if ! docker info >/dev/null 2>&1; then
    notify_user "Péricles Burger (PDV)" "O serviço Docker não respondeu. Tente novamente em alguns segundos." "critical"
    exit 1
fi

# 4. Garante que todos os 4 containers essenciais estejam rodando
REQUIRED_CONTAINERS=("pdv-ury-mariadb" "pdv-ury-redis-cache" "pdv-ury-redis-queue" "pdv-ury-frappe")
NEED_COMPOSE_UP=0
RUNNING_NAMES="$(docker ps --format '{{.Names}}' 2>/dev/null || true)"

for cname in "${REQUIRED_CONTAINERS[@]}"; do
    if ! printf '%s\n' "$RUNNING_NAMES" | grep -qx "$cname"; then
        NEED_COMPOSE_UP=1
        break
    fi
done

if [ "$NEED_COMPOSE_UP" -eq 1 ]; then
    notify_user "Péricles Burger (PDV)" "Ligando os servidores do sistema, aguarde alguns segundos..."
    docker compose -f "$COMPOSE_FILE" up -d
else
    notify_user "Péricles Burger (PDV)" "Servidor aquecendo após ligar o computador, aguarde alguns segundos..."
fi

if [ "$WARMUP_ONLY" -eq 1 ]; then
    exit 0
fi

# 5. Aguarda o Frappe responder HTTP 200 na porta 8000 (até 90 segundos em boot frio)
SERVER_READY=0
for _ in $(seq 1 90); do
    if curl -fsS -o /dev/null --max-time 2 "$HEALTH_URL" 2>/dev/null; then
        SERVER_READY=1
        break
    fi
    sleep 1
done

if [ "$SERVER_READY" -eq 1 ]; then
    xdg-open "$URL" >/dev/null 2>&1 &
else
    notify_user "Péricles Burger (PDV)" "O servidor ainda está iniciando. Aguarde mais alguns segundos e clique novamente no atalho." "critical"
    exit 1
fi
