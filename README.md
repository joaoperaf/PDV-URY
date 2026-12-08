# Péricles Burger — PDV, KDS, Cardápio Digital e Gestão (PDV-URY)

Sistema local de frente de caixa, cozinha (KDS), cardápio digital público e gestão operacional customizado para o **Péricles Burger** sobre o [URY](https://github.com/ury-erp/ury) + **Frappe / ERPNext v15** (`PT-BR`, `R$`).

---

## 1. Execução Rápida no Computador Local

O script [`scripts/abrir-pdv.sh`](./scripts/abrir-pdv.sh) valida a montagem do HD secundário (`/mnt/hd`), sobe automaticamente os containers Docker caso estejam desligados, aguarda o Frappe responder HTTP 200 e abre o navegador na rota desejada:

```bash
# Abre o Painel Operacional (/ury/dashboard)
./scripts/abrir-pdv.sh

# Abre direto o Frente de Caixa (/pos) ou a Cozinha KDS (/pos/kitchen)
./scripts/abrir-pdv.sh /pos
./scripts/abrir-pdv.sh /pos/kitchen

# Apenas aquece os containers em background (ex.: inicialização do sistema)
./scripts/abrir-pdv.sh --warmup-only
```

### Principais Rotas Locais (`http://localhost:8000`)

| Rota | Função |
|---|---|
| `http://localhost:8000/login` | Login unificado Péricles Burger (suporta modo claro e escuro) |
| `http://localhost:8000/pos` | Frente de Caixa (PDV v2 em React 19 — Balcão, Entrega e iFood/Apps) |
| `http://localhost:8000/pos/orders` | Pedidos em aberto, recebimento, cupom térmico e cancelamento |
| `http://localhost:8000/pos/kitchen` | Cozinha KDS em tempo real com alerta sonoro e modo Tela Cheia |
| `http://localhost:8000/ury/dashboard` | Painel Operacional, Cardápio Único (`/ury/menu`), Regras do Caixa (`/ury/pos-profile`), Equipe, iFood (`/ury/aggregator`) e 4 Relatórios (`/ury/reports`) |
| `http://localhost:8000/menu` | Cardápio Digital Público (sacola em 2 etapas, pré-pedido e envio ao WhatsApp) |

---

## 2. Infraestrutura Docker e Armazenamento (`/mnt/hd`)

> **Regra de Hardware:** O SSD principal (`/`) é exclusivo para o sistema operacional Ubuntu. Todo o projeto (`/mnt/hd/projetos/PDV-URY`, com symlink em `~/PDV-URY`), volumes do Docker (`/mnt/hd/docker`), caches (`/mnt/hd/.cache`) e backups (`/mnt/hd/Backups/pdv-ury/`) residem no HD secundário de 1 TB.

### Gerenciar Containers Manualmente

```bash
# Subir ou verificar os 4 serviços (pdv-ury-frappe, pdv-ury-mariadb, pdv-ury-redis-cache, pdv-ury-redis-queue)
docker compose -f docker/docker-compose.yml up -d
docker compose -f docker/docker-compose.yml ps

# Acompanhar logs do Frappe
docker logs -f pdv-ury-frappe

# Limpar cache do site Frappe após alterações de backend/templates
docker exec pdv-ury-frappe bench --site ury.localhost clear-cache
```

### Backup do Banco de Dados

O script [`scripts/backup-db.sh`](./scripts/backup-db.sh) executa `bench --site ury.localhost backup --with-files` (agendado a cada 4h no `crontab`), armazena os dumps compactados em `/mnt/hd/Backups/pdv-ury/` e sincroniza automaticamente com `gdrive:` caso o `rclone` esteja configurado:

```bash
./scripts/backup-db.sh
```

---

## 3. Desenvolvimento e Build dos Frontends

O repositório utiliza **Yarn Classic (`1.22.22`) Workspaces** (`yarn.lock` único na raiz para `packages/*`, `pos`, `frontend` e `self-order`).

```bash
# Instalar dependências (Node.js v22 LTS em /mnt/hd/tools/node)
yarn install

# Compilar todos os frontends + espelhar static-menu/ para ury/public/static-menu/
yarn build

# Compilar apenas uma aplicação específica
yarn ury-posv2-build       # Frente de Caixa e KDS (/pos -> ury/public/pos/)
yarn ury-frontend-build    # Painel de Gestão (/ury -> ury/public/ury/)

# Sincronizar o Cardápio Digital Estático (static-menu/ -> ury/public/static-menu/ + ury/www/menu.html)
yarn sync-static-menu
yarn sync-static-menu:check

# Checagem de tipos dos pacotes compartilhados e do PDV
yarn workspace @ury/core typecheck
yarn workspace @ury/ui typecheck
yarn workspace pos exec tsc --noEmit
```

---

## 4. Atalhos de Teclado e Impressão Térmica (QZ Tray)

### Atalhos Operacionais (pausados automaticamente em campos de digitação)

- **Caixa (`/pos`):**
  - `F2` — *Cobrar e Enviar* (abre o recebimento imediato e despacha)
  - `F4` — *Enviar p/ Cozinha* / *Atualizar Pedido*
  - `Alt+1` a `Alt+9` — Alternar entre abas de pedidos em espera
  - `Ctrl+K` — Focar busca rápida de produtos ou pedidos (`Esc` sai da busca)
  - `?` — Abrir *Ajuda Rápida & Atalhos* (também disponível no menu do usuário)
- **Cozinha KDS (`/pos/kitchen`):**
  - `1` a `9` — Concluir / despachar a comanda ativa correspondente
  - `Esc` — Sair do modo Tela Cheia

### Pareamento Rápido do QZ Tray
1. Abra o **QZ Tray** na máquina do caixa com a impressora térmica definida como padrão do sistema.
2. Em `http://localhost:8000/ury/pos-profile`, ative **Impressão Térmica Direta (QZ Tray)**, selecione **Cupom Térmico 80mm** (ou **58mm**), mantenha o host `localhost` e clique em **Salvar Regras**.
3. Na primeira impressão pelo `/pos`, marque **"Remember this decision"** e clique em **"Allow"** na janela do QZ Tray.

---

## 5. Documentação do Projeto

- [`HANDOFF.md`](./HANDOFF.md) — Diário de bordo, regras de hardware/versionamento e histórico completo de sessões.
- [`PRODUCT.md`](./PRODUCT.md) — Contexto durável do produto, perfis de uso, fluxos e compromissos de marca do Péricles Burger.
- [`DESIGN.md`](./DESIGN.md) — Sistema visual, tokens normativos de cor/tipografia/espaçamento e diretrizes de componentes.
- [`AGENTS.MD`](./AGENTS.MD) — Mapa técnico de arquitetura backend Frappe e pacotes React compartilhados (`@ury/core`, `@ury/ui`).
- [`TERMS.md`](./TERMS.md) & [`LICENSE`](./LICENSE) — Termos de uso e licença MIT (base open-source por Tridz Technologies Pvt. Ltd).
