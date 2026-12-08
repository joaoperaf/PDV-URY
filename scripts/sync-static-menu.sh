#!/usr/bin/env bash
set -euo pipefail

# Sincroniza os assets do cardápio digital estático (static-menu/)
# com a rota integrada do Frappe (ury/public/static-menu/ e ury/www/menu.html).
#
# Uso:
#   ./scripts/sync-static-menu.sh          # espelha os arquivos
#   ./scripts/sync-static-menu.sh --check  # valida se não há divergência (exit 1 se houver)

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"

SRC_DIR="${ROOT_DIR}/static-menu"
DEST_PUBLIC="${ROOT_DIR}/ury/public/static-menu"
DEST_HTML="${ROOT_DIR}/ury/www/menu.html"

CHECK_ONLY=0
if [[ "${1:-}" == "--check" ]]; then
  CHECK_ONLY=1
fi

for required in "app.js" "styles.css" "menu.json" "index.html"; do
  if [[ ! -f "${SRC_DIR}/${required}" ]]; then
    echo "Erro: arquivo obrigatório não encontrado em ${SRC_DIR}/${required}" >&2
    exit 1
  fi
done

render_frappe_menu_html() {
  python3 - "${SRC_DIR}/index.html" <<'PY'
import sys
from pathlib import Path

html = Path(sys.argv[1]).read_text(encoding="utf-8")
replacements = [
    ('href="assets/', 'href="/assets/ury/static-menu/assets/'),
    ('src="assets/', 'src="/assets/ury/static-menu/assets/'),
    ('href="styles.css"', 'href="/assets/ury/static-menu/styles.css"'),
    (
        '    <script src="app.js"></script>',
        '    <script>window.csrf_token = "{{ csrf_token }}";</script>\n'
        '    <script id="initial-menu-data" type="application/json">{{ initial_menu_json | safe }}</script>\n'
        '    <script src="/assets/ury/static-menu/app.js"></script>',
    ),
]
for old, new in replacements:
    if old not in html:
        raise SystemExit(f"Trecho esperado não encontrado em static-menu/index.html: {old}")
    html = html.replace(old, new)
sys.stdout.write(html)
PY
}

if [[ "${CHECK_ONLY}" -eq 1 ]]; then
  DRIFT=0
  for file in "app.js" "styles.css" "menu.json"; do
    if ! cmp -s "${SRC_DIR}/${file}" "${DEST_PUBLIC}/${file}"; then
      echo "Divergência detectada: static-menu/${file} != ury/public/static-menu/${file}" >&2
      DRIFT=1
    fi
  done

  if [[ -d "${SRC_DIR}/assets" ]]; then
    while IFS= read -r -d '' asset; do
      rel="${asset#"${SRC_DIR}/assets/"}"
      if [[ ! -f "${DEST_PUBLIC}/assets/${rel}" ]] || ! cmp -s "${asset}" "${DEST_PUBLIC}/assets/${rel}"; then
        echo "Divergência detectada em asset: assets/${rel}" >&2
        DRIFT=1
      fi
    done < <(find "${SRC_DIR}/assets" -type f -print0)
  fi

  TMP_HTML="$(mktemp)"
  trap 'rm -f "${TMP_HTML}"' EXIT
  render_frappe_menu_html > "${TMP_HTML}"
  if ! cmp -s "${TMP_HTML}" "${DEST_HTML}"; then
    echo "Divergência detectada: static-menu/index.html != ury/www/menu.html" >&2
    DRIFT=1
  fi

  if [[ "${DRIFT}" -ne 0 ]]; then
    echo "Execute ./scripts/sync-static-menu.sh (ou yarn sync-static-menu) para sincronizar." >&2
    exit 1
  fi

  echo "OK: static-menu/ e ury/public/static-menu/ (+ ury/www/menu.html) estão 100% sincronizados."
  exit 0
fi

mkdir -p "${DEST_PUBLIC}/assets"
cp -f "${SRC_DIR}/app.js" "${DEST_PUBLIC}/app.js"
cp -f "${SRC_DIR}/styles.css" "${DEST_PUBLIC}/styles.css"
cp -f "${SRC_DIR}/menu.json" "${DEST_PUBLIC}/menu.json"

if [[ -d "${SRC_DIR}/assets" ]]; then
  cp -rf "${SRC_DIR}/assets/." "${DEST_PUBLIC}/assets/"
fi

render_frappe_menu_html > "${DEST_HTML}"

echo "Sincronizado: static-menu/{app.js,styles.css,menu.json,assets,index.html} -> ury/public/static-menu/ e ury/www/menu.html"
