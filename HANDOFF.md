# HANDOFF.md — Diário de Bordo e Sincronização entre LLMs (PDV-URY)

> **ATENÇÃO (LEITURA OBRIGATÓRIA PARA QUALQUER LLM / AGENTE DE IA):**
> Este projeto é desenvolvido com o auxílio de múltiplas LLMs (Antigravity, Claude, Copilot, Cursor, etc.).
> 1. **Antes de iniciar qualquer código:** Leia este arquivo por completo para entender o contexto atual, restrições da máquina e o que a última IA fez.
> 2. **Ao finalizar qualquer tarefa:** Atualize a seção **Histórico de Sessões / Últimos Passos** e **Próximos Passos** antes de realizar o commit.

---

## 1. Sobre o Projeto
- **Repositório Fork (`origin`):** `https://github.com/joaoperaf/PDV-URY.git`
- **Repositório Oficial (`upstream`):** `https://github.com/ury-erp/ury.git` (branch base: `version-2`)
- **Tag de Segurança Original:** `v0.2.1-original` (aponta para o estado 100% intocado do projeto oficial antes das nossas modificações).
- **Objetivo:** Evoluir e customizar o sistema open-source **URY** (sistema de gestão e PDV para restaurantes baseado em Frappe/ERPNext v15) para operação local em máquina própria.

---

## 2. Regras Críticas de Hardware e Armazenamento (NÃO VIOLAR)

A máquina local possui **dois discos físicos**:
1. **SSD do Sistema (`/`, `/dev/sdb2`, 116 GB):** Reservado **exclusivamente** para o sistema operacional Ubuntu rodar liso e rápido.
2. **HD Secundário (`/mnt/hd`, `/dev/sda2`, 1 TB):** Destinado a todos os arquivos pesados, código-fonte, dependências, containers Docker, volumes de banco de dados e backups.

### Regras Obrigatórias para LLMs:
- **NUNCA** instale ou armazene imagens/volumes do Docker, pacotes pesados (`node_modules`, caches de Yarn/NPM/Pip) ou backups no SSD (`/` ou `/home/pericles-burger` direto sem symlink para `/mnt/hd`).
- **Caminho Físico do Projeto:** `/mnt/hd/projetos/PDV-URY` (com atalho simbólico em `/home/pericles-burger/PDV-URY`).
- **Caminho do Docker (`data-root`):** Deve ser configurado em `/mnt/hd/docker` (via `/etc/docker/daemon.json`) para que todas as imagens, containers e volumes do MariaDB/ERPNext fiquem no HD de 1 TB.
- **Caminho de Caches (Yarn/NPM):** Devem apontar para `/mnt/hd/.cache`.
- **Caminho de Backups do Banco de Dados:** `/mnt/hd/Backups/pdv-ury/`.

---

## 3. Regras de Versionamento (Git) e Segurança

1. **Commits Atômicos e Frequentes:**
   - Faça um commit sempre que concluir uma pequena etapa funcional e testada.
   - Nunca misture várias funcionalidades diferentes em um único commit.
   - Antes de iniciar uma alteração grande ou experimental, certifique-se de que `git status` está limpo.
2. **Branches por Funcionalidade:**
   - Mantenha a branch `version-2` estável.
   - Crie branches específicas para novas implementações (ex.: `feat/nome-da-funcionalidade`, `fix/nome-da-correcao`, `chore/setup-docker`).
3. **Tags de Checkpoint:**
   - A tag `v0.2.1-original` guarda o estado original do fork.
   - A cada marco importante concluído e validado pelo usuário, crie uma nova tag anotada (`git tag -a v0.X.Y-descricao -m "..."`) e envie ao GitHub (`git push origin --tags`).

---

## 4. Estratégia de Proteção do Banco de Dados (Contra Falha da Máquina)

Como o sistema rodará localmente neste notebook via Docker:
1. **Isolamento de Disco:** Os volumes do banco (MariaDB) e arquivos do site Frappe ficam em `/mnt/hd/docker`, separados do SSD do sistema.
2. **Rotina de Backup Automático Local + Nuvem (a ser ativada no Passo 2/3):**
   - O Frappe possui backup nativo (`bench --site <site> backup --with-files`), gerando arquivos compactados `.sql.gz` leves.
   - Esses dumps serão salvos automaticamente em `/mnt/hd/Backups/pdv-ury/` e sincronizados com a nuvem (ex.: Google Drive via integração nativa do ERPNext ou `rclone`), garantindo que, mesmo se o notebook não ligar mais, todo o banco de dados (vendas, produtos, clientes, configurações) possa ser restaurado em minutos em outra máquina.

---

## 5. Estado Atual do Projeto

- **Ambiente Local (100% Operacional):**
  - `git` instalado e autenticado no GitHub (`joaoperaf`).
  - Repositório clonado fisicamente em `/mnt/hd/projetos/PDV-URY` (com symlink em `/home/pericles-burger/PDV-URY`).
  - Remotes `origin` (`joaoperaf/PDV-URY`) e `upstream` (`ury-erp/ury`) configurados.
  - Tags criadas: `v0.2.1-original` (estado original do fork), `v0.2.1-docker-ready` (ambiente Docker + backups prontos) `v0.3.0-ptbr` (sistema 100% traduzido para Português do Brasil — PT-BR) e `v0.4.0-cardapio-real` (**último ponto estável**, 2026-12-20: cardápio real, combos, melhorias do Cardápio Digital e correção do pagamento no PDV).
  - **Node.js v22.14.0 LTS** e **Yarn 1.22.22** instalados fisicamente em `/mnt/hd/tools/node` (com caches em `/mnt/hd/.cache` e `/mnt/hd/sites/common_site_config.json` criado para compilação local dos frontends).
  - **Todos os 5 frontends compilados e traduzidos para PT-BR** (`pos`, `frontend`, `self-order`, `mosaic`, `urypos`), com moeda padrão `R$` (`pt-BR`) e dicionário de backend Frappe (`ury/translations/pt-BR.csv` e `ury/translations/pt.csv`).
  - **Ambiente Docker rodando** ([`docker/docker-compose.yml`](./docker/docker-compose.yml) e [`docker/entrypoint-ury.sh`](./docker/entrypoint-ury.sh)) com volumes em `/mnt/hd/docker/volumes`:
    - `pdv-ury-frappe` (`frappe/erpnext:v15` + `ury` montado ao vivo de `/mnt/hd/projetos/PDV-URY`)
    - `pdv-ury-mariadb` (`mariadb:10.6`)
    - `pdv-ury-redis-cache` e `pdv-ury-redis-queue` (`redis:6.2-alpine`)
  - **Acesso Local ao Sistema:**
    - **URL Principal / Login:** `http://localhost:8000/login`
    - **Usuário:** `Administrator` | **Senha:** `admin`
    - **Painel Gestão URY:** `http://localhost:8000/ury`
    - **PDV v2 (React):** `http://localhost:8000/pos` (inclui aba nativa **Cozinha KDS** em `/pos/kitchen`)
    - **Cardápio Digital Público (WhatsApp):** `http://localhost:8000/menu`
    - **Cozinha KDS Standalone (Mosaic):** `http://localhost:8000/mosaic`
  - **Backup Automático do Banco de Dados:**
    - Script [`scripts/backup-db.sh`](./scripts/backup-db.sh) testado e agendado no `crontab` (a cada 4 horas), salvando em `/mnt/hd/Backups/pdv-ury/` e pronto para sincronizar com Google Drive (`rclone config` -> remote `gdrive`).

---

## 6. Histórico de Sessões / Últimos Passos

### [2026-12-20] — Tag estável `v0.4.0-cardapio-real`
- **Status:** tag anotada criada no commit `7c00ada` da `version-2` e enviada ao GitHub (`origin`), com aprovação do usuário. É o primeiro marco estável desde a `v0.3.0-ptbr` (28/10).
- **Contém:** PRs #72 (fração mínima da BRL / erro "Partial Payment"), #73 (Cardápio Digital, issues #64–#69 e #71) e #74 (botão Voltar no `/menu`, #70), além de tudo o que entrou desde outubro (cardápio real, combos, Pra Galera, iFood, KDS, relatórios).
- **Estado do repositório:** só a branch `version-2` (local e no GitHub) e nenhuma issue aberta no fork.
- **Rollback:** `git checkout v0.4.0-cardapio-real` volta o código a este ponto. Combine com o backup do banco do mesmo dia (`/mnt/hd/Backups/pdv-ury/`) para restaurar um estado completo.

### [2026-12-20] — Issue #70: botão Voltar do navegador respeita etapas e diálogos do `/menu`
- **Branch:** `fix/issue-70-menu-back-button` (a partir da `version-2` já com os PRs #72 e #73).
- **Como funciona (`static-menu/app.js`, bloco "Histórico do navegador"):** cada camada aberta (sacola → etapa "Dados & Pagamento" → diálogo do produto) ocupa uma entrada no histórico (`history.pushState` com `uryMenuDepth`). Voltar fecha a camada de cima com as mesmas funções do X/Esc (`closeItemDetails`, `setCheckoutStep('cart')`, `setCartOpen(false)`). Fechar pelo X/Esc remove as entradas com `history.go(-n)` "silencioso", sem deixar duplicatas. Avançar para uma camada já fechada não a reabre. A sincronização é disparada por `syncBodyOverlayLock()` e `setCheckoutStep()` e agrupada num microtask.
- **Comportamentos:** Voltar no diálogo de edição aberto sobre a sacola fecha só o diálogo. Voltar na oferta de combo age como o X (mantém o lanche na sacola, regra da #64). Os dados do checkout são mantidos ao voltar para a sacola. Ao recarregar com uma camada no histórico, a entrada atual vira a base (`replaceState`), sem navegar sozinha.
- **Validação:** 24 verificações em Chrome headless (Playwright) contra `http://localhost:8000/menu` (390×844): Voltar no diálogo, Esc + Voltar, checkout → sacola com nome mantido, edição sobre a sacola, X após a etapa de dados, Avançar, salvar edição e oferta de combo. Todas passaram, sem erros de JS. `yarn sync-static-menu:check`, `node --check` e `git diff --check` aprovados.
- **Fora do escopo:** os passos internos dos assistentes (combo passo a passo, Pra Galera) não viram entradas no histórico: Voltar fecha o diálogo inteiro, como o X.
- **Status:** testado manualmente pelo usuário (celular via `http://192.168.15.4:8000/menu` e desktop); PR aberto com "Closes #70".

### [2026-12-20] — Ajuste na validação do número do endereço no checkout (`/menu`, PR #73)
- **Problema (achado pelo usuário no teste da #71):** `Rua Novis Machado 350` era recusado como "sem número". Só valiam vírgula (`, 350`), `n`/`nº 350` ou `s/n`.
- **Correção (`hasStreetNumber` em `static-menu/app.js`):** também aceita um número no fim separado só por espaço quando há antes dele um nome de rua com letras, além do tipo da via (lista `STREET_TYPE_RE`: Rua, Av., Travessa...). `Rua 15` / `Avenida 25` continuam pedindo o número do imóvel, porque o número ali é o nome da rua.
- **Validação:** 22 casos de endereço testados com Node (formatos antigos preservados), `yarn sync-static-menu:check`, `node --check` e `git diff --check` aprovados.
- **Status:** testado manualmente pelo usuário no `/menu` (resumo de erros da #71 + este ajuste) e integrado na `version-2` pelo PR #73 (squash), que fecha as issues #64–#69 e #71. Segue aberta a #70 (botão Voltar no `/menu`).

### [2026-12-20] — Correção: "Partial Payment in POS Invoice is not allowed" ao finalizar pagamento (`/pos` e `/pos/orders`)
- **Causa:** a moeda BRL estava com `smallest_currency_fraction_value = 0`, então o Frappe arredondava o `rounded_total` para o real inteiro (R$ 29,90 → R$ 30,00). O `POS Invoice` do ERPNext v15 **não tem** o campo `disable_rounded_total`, então o `doc.disable_rounded_total = 1` dos hooks/`make_invoice` é ignorado. O ERPNext valida o pagamento contra `rounded_total`, o PDV paga o valor exato e dava erro. Com os preços antigos (valores redondos) o problema não aparecia.
- **Correção:** patch `ury.patches.v2_0.fix_brl_smallest_currency_fraction`, que ajusta a fração da BRL para `0.01` (também chamado no `after_install`). Com isso `rounded_total == grand_total` e relatórios, merge e split de conta, que usam `rounded_total`, continuam corretos. **Não** foi desativado o arredondamento global: isso zeraria `rounded_total` e quebraria esses pontos.
- **Aplicado no site local** `ury.localhost` via `bench execute`. Validado reproduzindo o `save` + validação de submit do INV-00023 (R$ 29,90) com rollback: `paid_amount = rounded_total = 29,90`, sem erro.
- **Status:** testado manualmente no PDV pelo usuário; PR #72 mesclado (squash) na `version-2` (`186d2f7`).
- **Arquivos:** `ury/patches/v2_0/fix_brl_smallest_currency_fraction.py`, `ury/patches.txt`, `ury/setup_customizations.py`.

### [2026-12-18] — Issue #69: aviso de itens indisponíveis na sacola restaurada
- **Status:** implementada e sincronizada para `ury/public/static-menu/` e `ury/www/menu.html`; usuário confirmou o teste manual e autorizou commit local. Sem push ou fechamento da issue.
- **Restauração da sacola:** antes de substituir a sacola salva, o cardápio agora lista em um aviso nativo os produtos, combos, adicionais e acompanhamentos que não puderam ser restaurados; os itens disponíveis continuam sendo restaurados.
- **Validação:** `node --check static-menu/app.js`, `yarn sync-static-menu:check`, teste focado da reidratação (aviso antes de persistir, itens válidos preservados, combo inválido relatado e nenhum aviso quando tudo está disponível) e `git diff --check` aprovados; teste manual confirmado pelo usuário.
- **Pendente:** integração da correção; manter a issue aberta até a conclusão do fluxo de PR/merge.

### [2026-12-18] — Continuação UI/UX do Cardápio Digital (Issues #64–#68)
- **Status:** alterações em `static-menu/` sincronizadas para `ury/public/static-menu/` e `ury/www/menu.html`; revisão manual das issues #64–#68 aprovada pelo usuário.
- **Fluxos (`static-menu/app.js`, `index.html`):** fechar a oferta opcional preserva o item; exclusões seguem protegidas; busca global tem ação de limpar; itens rápidos exibem controles de quantidade; imagens quebradas recebem placeholder; checkout orienta PIX/retirada sem inventar dados, valida número do endereço e evita reenvio depois de encaminhar ao WhatsApp.
- **Visual e acessibilidade (`static-menu/styles.css`):** rodapés dos diálogos ficam acessíveis durante a rolagem, descrições usam borda completa, preço do combo deixa de parecer um cartão aninhado, navegação de categorias indica conteúdo lateral e controles adicionados têm alvos de 44px.
- **Validação:** `node --check static-menu/app.js`, `yarn sync-static-menu:check` e `git diff --check` aprovados; teste manual em desktop/mobile aprovado pelo usuário.
- **Pendente:** integração da trilha; manter as issues abertas até PR/merge.

### [2026-12-18] — Ajustes de UX no passo a passo do Combo (`/menu`)
- **Status:** Concluída e commitada na `version-2` (`c0814ba`, `b57964f`); `static-menu/` e `ury/public/static-menu/` sincronizados (`yarn sync-static-menu:check` OK).
- **Passo 3 (Porção & Refri) — `renderSoloComboDetails()` em `static-menu/app.js`:** a porção escolhida mostra **"Incluso no combo"** (antes exibia `+R$ 14,90`, sugerindo cobrança extra). Nas demais porções, só aparece a diferença quando a troca é mais cara (ex.: Onion Rings `+ R$ 3,00`); porção mais barata fica sem linha de preço. Removido o preço riscado desses cartões. Regra validada com o usuário — **não usar "−R$" nem "Combo fica R$ X"**.
- **Passo 1 (Escolha o hambúrguer):** o lanche tocado sobe para o topo da lista; a rolagem volta ao topo (`smooth`, ou `auto` com `prefers-reduced-motion`) e o foco é devolvido ao cartão escolhido.
- **Validação:** `node --check static-menu/app.js` e `yarn sync-static-menu:check`. Comportamento aprovado pelo usuário; screenshot automatizado não foi concluído nesta sessão.

### [2026-12-18] — Rastro da auditoria UI/UX do Cardápio Digital
- **Verificação:** as issues abertas #64–#68 cobrem checkout/operação, modais e sacola, acessibilidade, descoberta e acabamento visual do `/menu`. Três achados adicionais sem cobertura específica foram registrados em #69–#71.
- **Novas issues:** #69 — aviso antes de remover itens indisponíveis da sacola restaurada; #70 — botão Voltar respeita diálogos e etapas internas; #71 — resumo acessível de todos os erros de checkout. A #65 já cobre validação de checkout em geral, mas não o resumo acessível; a #66 trata acessibilidade nos fluxos de Combo/Pra Galera, não esse resumo.
- **Avaliação pelas skills:** Assessment A atribuiu 24/40; riscos P1 incluem falha silenciosa ao registrar pré-pedido, fechamento de upsell que pode adicionar o item, anúncio prematuro de “pedido encaminhado” e ausência de navegação pelo Voltar do navegador. O UI UX Pro Max encontrou orientação pertinente para comportamento de Back. Assessment B executou `impeccable detect --json` e encontrou um alerta `dark-glow` que parece falso positivo; as capturas 390×844 e 1440×900 mostraram “Failed to fetch”, portanto não servem como validação visual do menu carregado. Não foi salvo novo snapshot do Impeccable.
- **Complemento às issues existentes:** #65 já abrange erro 4xx de `create_public_order` e estado pós-envio; #64 já cobre proteção contra perda ao fechar upsell e exclusões. Reavaliar a semântica de “Pedido encaminhado” para não afirmar que a mensagem foi enviada quando apenas abrimos o WhatsApp.
- **Relatório local:** `.impeccable/critique/2026-12-18T22-05-22Z__static-menu-index-html.md` contém a crítica completa (F1–F27), incluindo revisão mobile/desktop e detector visual; o arquivo é ignorado pelo Git e não está versionado.
- **Estado da conferência inicial de rastros:** nenhuma issue aberta #64–#68 cobria os três achados que originaram #69–#71; aquela conferência não alterou código.
- **Próximo passo:** priorizar as issues P1 #64, #65 e #69; depois seguir as trilhas P2/P3 #66–#71. Preservar/copiar o relatório local se for necessário consultá-lo noutra máquina.

### [2026-12-14 a 2026-12-16] — Cardápio real, Combos e Pra Galera com paridade no PDV
- **Cardápio real (`4ecdc61`, `ec08c47`, `58bc0f0`):** hambúrgueres, porções e bebidas definitivos com fotos otimizadas em `static-menu/assets/products/` (originais em `Dados/`, fora do Git); Onion Rings padronizada em **100g** em todo o sistema (`menu.json`, `menu_sync.py`, testes).
- **Ponto da carne (`4053c24`):** removida a opção *"Mal passado"* em `/menu`, `/pos` (`ProductDialog.tsx`) e `/ury/menu`.
- **Sugestão automática de combo (`8056296`):** upsell "Quero o Combo" no cardápio digital e no PDV (`pos-store.ts`, `OrderPanel.tsx`, `Orders.tsx`), com backend em `ury/ury/api/menu_sync.py`, `ury/ury_pos/api.py`, `ury_order.py` e testes `ury/ury/api/test_combo_offer.py`. Design em `docs/` (`2026-12-15-combo-upsell-cardapio-digital-design.md`).
- **Abas Combos e Pra Galera (`f104161`, `4a08254`):** Combos em passo a passo de 3 etapas (hambúrguer → ponto/extras → porção/refri) e Pra Galera (2 e 3 lanches com kits opcionais), com fotos `combo-*.jpg`, preço "A partir de" destacado e paridade no PDV. Design em `docs/` (`2026-12-16-aba-combos-multiplos-hamburgueres-design.md`).

### [2026-12-11] — Preparação do Cardápio Digital Estático para Cloudflare Pages (WhatsApp e Instagram oficiais)
- **Status:** Concluída, sincronizada entre banco Frappe (`ury.localhost`) e `static-menu/`, validada visualmente em desktop/mobile e enviada para `origin/version-2` para deploy contínuo no Cloudflare Pages.
- **Canais oficiais da loja (`ury/ury/api/menu_sync.py`, `static-menu/menu.json`, `ury/public/static-menu/menu.json`):** atualizado o WhatsApp oficial para `(71) 99110-1507` no banco local (`URY Restaurant` e `Company`) e incluído `instagramHandle` (`periclesburger`) no payload público para preservar o canal oficial em futuras sincronizações pelo painel `/ury`.
- **Interface e documentação (`static-menu/index.html`, `static-menu/styles.css`, `static-menu/app.js`, `ury/www/menu.html`, `ury/public/static-menu/`, `package.json`, `static-menu/README.md`):** adicionados pill do Instagram `@periclesburger` no topo do hero e rodapé `#store-footer` com links diretos de WhatsApp e Instagram (`min-height: 44px`, inert quando modal/sacola abertos), placeholder de telefone ajustado para DDD `71`, script `yarn deploy-static-menu` e instruções de publicação gratuita no Cloudflare Pages.
- **Validação:** `yarn sync-static-menu:check`, `node --check static-menu/app.js`, `python3 -m py_compile ury/ury/api/menu_sync.py`, `git diff --check`, `impeccable detect --json --changed` (`0` alertas não-advisory) e capturas `1440x900` / `390x844` em `http://localhost:8000/menu`.
- **Próximo passo:** conectar o repositório `joaoperaf/PDV-URY` (branch `version-2`, diretório `static-menu`) no painel gratuito do Cloudflare Pages e, posteriormente, substituir os itens/fotos de demonstração do cardápio pelos produtos definitivos da casa.

### [2026-12-07] — Issue #56: Atalhos de teclado no Caixa/KDS, Ajuda Rápida in-app e higiene técnica do repositório
- **Status:** Concluída, validada ao vivo no Frappe local (`http://localhost:8000`) pelo usuário e integrada na `version-2` (encerrando a trilha P1–P3 `#51` a `#56`, incluindo a revisão renderizada claro/escuro que estava pendente da `#55`).
- **Atalhos de teclado e `<Kbd>` (`packages/ui/src/lib/keyboard.ts`, `packages/ui/src/components/kbd.tsx`, `pos/src/components/OrderPanel.tsx`, `pos/src/components/OrderTabs.tsx`, `pos/src/pages/Kitchen.tsx`):** adicionados `F2` (*Cobrar e Enviar*), `F4` (*Enviar p/ Cozinha* / *Atualizar Pedido*) e `Alt+1..9` (alternar abas de pedido) no `/pos`, além de `1..9` para concluir rapidamente a comanda ativa correspondente no `/pos/kitchen` e `?` para abrir a Ajuda Rápida, com dicas `<kbd>` e suspensão automática quando o foco está em campos editáveis ou há modal aberto.
- **Ajuda Rápida & proteção do *"Limpar Cache"* (`packages/core/src/storage.ts`, `packages/ui/src/components/quick-help-dialog.tsx`, `packages/ui/src/components/clear-cache-dialog.tsx`, `pos/src/components/Header.tsx`, `frontend/src/components/layout/Header.tsx`):** adicionado item *"Ajuda Rápida & Atalhos"* no menu do usuário de `/pos` e `/ury` (com passo a passo de 3 etapas e link direto para pareamento do QZ Tray em `/ury/pos-profile`). O *"Limpar Cache"* em `/pos` e `/ury` agora inspeciona `posOrderTabsData` via `getPendingPosTabsSummary()` / `clearAppCache()`, preservando `heldTabs` por padrão e abrindo diálogo de confirmação quando existem pedidos/rascunhos abertos localmente. Também ajustado o contraste no modo escuro de `Button` primário (`text-primary-foreground`), trilho de abas e total do pedido em `OrderPanel.tsx`/`POS.tsx`.
- **Higiene do repositório, sync do `/menu` e documentação (`scripts/sync-static-menu.sh`, `package.json`, `.gitignore`, `README.md`, `PRODUCT.md`, `DESIGN.md`, `.impeccable/design.json`):** removidos os arquivos órfãos `static-menu.styles.css` e `package-lock.json` da raiz (mantendo `yarn.lock` único) e artefatos temporários `.theme-*`; criado `scripts/sync-static-menu.sh` (`yarn sync-static-menu` / `--check`, integrado ao `yarn build`); atualizado `README.md` com instruções reais (`scripts/abrir-pdv.sh`, Docker `/mnt/hd`, frontends e atalhos) e versionados `PRODUCT.md` e `DESIGN.md` (+ sidecar `.impeccable/design.json`).
- **Validação:** `yarn workspace @ury/core typecheck`, `yarn workspace @ury/ui typecheck`, builds de produção de `pos/` e `frontend/`, `yarn sync-static-menu:check`, `git diff --check` e `impeccable detect --json --changed` (`[]`, zero alertas) aprovados; testes E2E em Chrome headless contra `http://localhost:8000` validaram bloqueio em campos de busca, troca de abas `Alt+1`, modal de Ajuda Rápida (`?`), diálogo e preservação de pedidos no *Limpar Cache* após reload, além de revisão visual das capturas em tema claro e escuro (`/login`, `/pos`, `/pos/kitchen` e `/ury/dashboard`).
- **Próximo passo:** trilha de Pente Fino UI/UX (`#51` a `#56`) 100% concluída; próximos marcos operacionais: configuração/validação final de entrega parceira iFood (`Merchant ID` / `deliveredBy: IFOOD`) e operação assistida.

### [2026-12-05] — Integração da #54 e retomada da #55
- **Issue #54:** PR #60 foi squash-merged na `version-2` (commit `3375966`); a branch da #55 foi sincronizada com essa base nesta continuação.
- **PR #61 da #55:** squash-merged em `version-2` (commit `b07e28a`); issue #55 fechada. Não havia checks do GitHub configurados; a revisão renderizada ainda depende do Frappe local, indisponível neste ambiente.
- **Retomada da #55:** reduced motion agora neutraliza apenas transições/efeitos espaciais, e os botões de prévia de foto em `/ury/menu` usam a primitiva compartilhada `Button`. O link externo do Google Fonts também foi removido do `self-order`, que já recebe Inter local via `@ury/ui`.
- **Validação:** typecheck de `@ury/ui` e POS, builds de POS, painel e autoatendimento passaram. O build do painel passa; seu typecheck/lint continuam falhando em erros preexistentes fora dos trechos alterados (`DynamicForm.tsx`, relatórios e usos antigos de `any`). A varredura Impeccable por regex das fontes não retornou findings; a checagem renderizada não foi concluída porque o Frappe não está ativo em `localhost` e os caminhos absolutos de assets não resolvem no scan estático. Os contrastes do login foram medidos acima de 4.5:1.
- **Próximo passo:** prosseguir para a Issue #56 (P3); concluir a revisão visual da #55 quando o Frappe estiver disponível.

### [2026-12-05] — Issue #54: Acessibilidade e acabamento do Cardápio Digital (`/menu`)
- **Status:** PR #60 foi squash-merged na `version-2` (commit `3375966`).
- **Diálogos e teclado (`static-menu/app.js`, `styles.css`, `index.html`, `ury/www/menu.html`):** `#item-details` e `#cart-panel` mantêm o foco dentro do diálogo, movem o foco ao abrir, restauram ao fechar com `Escape`/botão e tornam o conteúdo de fundo `inert`; scroll da página continua bloqueado durante os diálogos.
- **Observações rápidas e alvos de toque:** adicionados chips sem duplicação de opções já escritas; controles relevantes elevados para pelo menos `44×44px` e foco com cores de alto contraste.
- **Categorias e imagens:** navegação, ordem, rótulos, ponto da carne e ícones usam `state.menu.categories`, preservando aliases antigos e aceitando categorias novas; placeholders usam ícones semânticos por categoria.
- **Carga inicial e identidade:** `ury/www/menu.py` injeta o payload público em JSON escapado, evitando a chamada API inicial e mantendo o fallback existente. A logo WebP foi otimizada; favicon dedicado criado e `static-menu/` sincronizado.
- **Validação:** `node --check`, parse de Python/HTML e `git diff --check` aprovados; rota Frappe `/menu` carregou 6 itens/3 categorias sem chamada client-side a `get_public_menu`; testes Chrome cobriram chips, categorias dinâmicas, `inert`, foco inicial/restaurado, Tab/Shift+Tab e `Escape`. Capturas desktop `1440×900` e mobile `390×844` revisadas.

### [2026-12-05] — Cores dos alertas operacionais no modo escuro
- **Escopo:** corrigido o contraste e a semântica de cor dos avisos do Painel Operacional em `frontend/src/pages/Dashboard/DashboardPage.tsx` e `frontend/src/index.css`, preservando a aparência do tema claro.
- **Alterações:** alertas urgentes, de atenção, erro e estado normal agora usam superfícies e bordas adequadas ao tema escuro; ícones, selos e ações também mantêm contraste legível.
- **Validação:** `yarn build` na raiz concluiu com sucesso (incluindo o frontend; avisos de chunks grandes e comentários de dependências). A captura visual, o typecheck e o lint direcionados não puderam ser executados porque o terminal negou autorização interativa.
- **Próximo passo:** conferir o dashboard em modo escuro quando a captura/ambiente estiver disponível; a correção está na branch local `feature/issue-55-brand-identity-accessibility`. Não fazer commit, push ou merge antes da avaliação final do usuário.

### [2026-12-04] — Issue #55: Identidade Péricles Burger, fotos fiéis e acessibilidade
- **Status: IMPLEMENTADO na branch local `feature/issue-55-brand-identity-accessibility`, aguardando avaliação final do usuário. Não fazer push nem merge antes da aprovação.**
- **Marca no login, POS e painel (`ury/hooks.py`, `ury/public/brand.css`, `ury/public/brand.js`, `pos/index.html`, `frontend/index.html`):** logo Péricles Burger, títulos e favicon; contraste do login ajustado e texto padrão do Frappe substituído.
- **Identidade compartilhada e offline (`packages/ui`, `pos/src/index.css`, `frontend/src/index.css`):** Inter Variable auto-hospedada via `@fontsource-variable/inter`, superfícies e cores quentes inspiradas no `/menu`, aliases de cinza/slate unificados e redução de movimento limitada a transições espaciais.
- **POS e painel (`MenuCard.tsx`, `MenuPage.tsx`, `UserPage.tsx`, `SideDrawer.tsx`):** fotos sem filtros e fallback declarativo em React, cards memoizados com lazy loading, listas móveis sem rolagem horizontal e drawer convertido para `<Dialog>` acessível. Link do histórico corrigido para `/reports/orders`.
- **Validação:** builds de `pos/` e `frontend/`, typecheck de `@ury/ui` e POS, detector Impeccable nos arquivos alterados e `/login` sem alertas. O typecheck/lint integral do frontend ainda reporta erros preexistentes em `DynamicForm.tsx`, relatórios e chamadas `any`; o build de produção do frontend passa.
- **Próximo passo:** aguardar a revisão final do usuário; somente após aprovação seguir com commit/push/merge.

### [2026-12-04] — Modo escuro acessível no login, POS, painel e KDS
- **Escopo:** preferência de tema compartilhada entre `/login`, `/pos` e `/ury`; `/menu` (cardápio digital público) permanece fora do tema. O botão do KDS continua no cabeçalho operacional e usa a mesma preferência.
- **Implementação:** `@ury/ui` fornece `ThemeProvider`, `useTheme` e `ThemeToggle`; preferência `ury_theme_mode` persiste no navegador e lê/mantém compatibilidade com `ury_kds_dark_mode`. Os cabeçalhos do POS e painel recebem controle com `aria-label`/`aria-pressed`.
- **Acessibilidade/contraste:** tokens escuros e mapeamentos de superfícies/texto atualizados em `packages/ui/src/styles/theme.css`; login Frappe ganhou botão focável, descrição acessível e estilos escuros em `ury/public/brand.js` e `brand.css`. A escala slate no tema escuro foi corrigida para manter os cartões do KDS escuros e os textos claros.
- **Validação:** `yarn workspace @ury/ui typecheck`, builds de `pos/` e `frontend/`, `node --check ury/public/brand.js` e o `git diff --check` inicial passaram. Builds reportaram alertas de chunks maiores que 500 kB. Capturas headless iniciais do login em desktop/mobile revelaram sobreposição do botão com o campo; o controle foi movido para fora do cartão, mas a recaptura final e nova verificação do diff foram bloqueadas pela autorização de terminal.
- **Próximo passo:** aguardar a verificação manual do usuário e retomar a partir dos pontos acima. Não fazer commit, push ou merge sem a avaliação final do usuário.

### [2026-12-03] — Issue #53: Evolução do Fluxo de Compra e Conversão Real do Cardápio Digital (`/menu` e `/ury/branch`)
- **Status: CONCLUÍDO E MERGEADO (2026-12-03). Validado pelo usuário e integrado na `version-2` (9 unit tests, build `frontend/`, `impeccable detect` e E2E em Chrome headless).**
- **Compra contínua sem interrupção (`static-menu/app.js`, `ury/public/static-menu/app.js`):**
  - Removida a abertura automática da sacola a cada item incluído (mantida apenas ao salvar edição de um item já na sacola), exibindo confirmação acessível e destaque pulsante na barra inferior (`Ver pedido (N) · R$ ...`).
  - Itens simples sem ponto da carne nem adicionais (ex.: bebidas) adicionam `1x` direto na sacola ao tocar em `+ Adicionar`, mantendo a abertura do modal de detalhes ao clicar no card caso o cliente queira escrever observação.
- **Checkout dividido em 2 passos, Orientação PIX e Dinheiro exclusivo no Balcão (`index.html`, `ury/www/menu.html`, `styles.css`, `app.js`, `ury_print.py`):**
  - Gaveta dividida em **1. Sua sacola** (revisão + *Continuar para entrega*) e **2. Dados & Pagamento** (*Voltar à sacola* + formulário enxuto + resumo + CTA WhatsApp).
  - **Dinheiro / Troco (ajuste para lançamento sem motoboy próprio):** no `/menu`, a opção **Dinheiro** aparece apenas em **Retirada no balcão** (oculta em **Entrega** via `ALLOW_CASH_ON_DELIVERY = false`) e o bloco *Troco para quanto?* fica desativado por flag (`ENABLE_CASH_CHANGE_PROMPT = false`), preservando todo o suporte de cálculo/validação em `app.js`, `create_public_order` e destaque **TROCO PARA** no cupom térmico (`ury_print.py`) pronto para reativação imediata quando houver entrega própria.
  - **PIX:** orienta o envio do comprovante na conversa e exibe a chave PIX cadastrada em `/ury/branch` com botão **Copiar chave** em 1 toque.
- **Persistência em `localStorage`, endereço estruturado, máscara de celular e taxa transparente (`app.js`, `menu_sync.py`, `store_settings.py`, `BranchPage.tsx`):**
  - Sacola (`ury_public_menu_cart_v1`, revalidando disponibilidade e preços atuais ao abrir) e dados do cliente recorrente (`ury_public_menu_customer_v1`, com botão *Limpar dados salvos*) salvos no navegador.
  - Entrega separada em `Rua e número *`, `Bairro *` e `Complemento`, celular exigido na entrega com máscara `(DD) 9XXXX-XXXX` e política explícita de taxa (`Taxa fixa`, `Entrega grátis` ou `A combinar conforme bairro`) configurável em `/ury/branch`.
- **Status Aberto/Fechado, transição do WhatsApp e idempotência (`menu_sync.py`, `ury_pos/api.py`, `app.js`, `test_public_menu_order.py`):**
  - Cabeçalho do `/menu` exibe status de funcionamento em tempo real e bloqueia pré-pedidos com a loja fechada (no frontend e no backend).
  - Janela auxiliar do WhatsApp exibe tela amigável *"Abrindo o WhatsApp..."* (em vez de `about:blank` branca) e `client_order_id` reaproveita/atualiza o mesmo `POS Invoice` `Draft` caso o cliente corrija endereço ou itens antes da cozinha iniciar.

### [2026-12-03] — Issue #52: Edição de Abas/Adicionais, Alvos de Toque `>= 44px`, Proteção na Sacola e Recuperação no `AuthGuard` (`/pos`)
- **Status: CONCLUÍDO E MERGEADO (2026-12-03). Validado pelo usuário e integrado na `version-2` (`tsc`, `eslint`, `impeccable detect`, builds de `pos/` e `frontend/` e verificação visual em Chrome headless).**
- **Destravamento de abas com alterações não salvas (`pos/src/components/OrderTabs.tsx`):**
  - Ao fechar (`×`) uma aba de pedido salvo com alterações pendentes (`closeActionType === 'unsaved'`), o modal agora oferece **Voltar ao pedido** e **Descartar alterações e fechar** (antes exibia apenas *Cancelar*, prendendo o operador).
- **Vínculo de adicionais pagos ao item pai (`pos-store.ts`, `ProductDialog.tsx`, `OrderPanel.tsx`):**
  - Adicionais pagos agora recebem `parentUniqueId` e `addonPerUnitQty` (inclusive ao reabrir rascunhos salvos em `openDraftOrderInNewTab`, `loadTableOrder` e hidratação do `localStorage`).
  - Editar um item pai reidrata seus adicionais no `ProductDialog`; alterar quantidade (`−`/`+`) ou remover o item pai na sacola atualiza/remove seus adicionais vinculados automaticamente sem duplicar cobrança nem deixar linhas órfãs (e remover um adicional individual também limpa o token `+Nx` do comentário do pai).
- **Alvos de toque seguros (`>= 40–44px`) e proteção em *Limpar pedido* (`OrderPanel.tsx`, `OrderTabs.tsx`, `MenuCard.tsx`, `ProductDialog.tsx`):**
  - Controles `−`/`+`, `Editar`, `Remover (Lixeira)`, `Obs.`, abas (`×` / `+`) e botão `Opções` dos cards elevados para `40–44px`, separando os botões `−`/`+` do ícone de Lixeira em linhas distintas.
  - Clicar em **Limpar pedido** exige confirmação em modal e oferece banner de **Desfazer (6s)** para restaurar a sacola em 1 toque.
- **Recuperação de acesso e builds sincronizados (`AuthGuard.tsx`, `KotAlertListener.tsx`):**
  - `AuthGuard.tsx` padronizado com `<StateMessage>`, zero emojis e botões **Tentar novamente** + **Sair / Trocar usuário** (eliminando tela presa em contas sem Perfil de PDV), e fallback traduzido em `KotAlertListener.tsx`.
  - `pos/` e `frontend/` recompilados (`ury/public/pos` + `ury/www/pos.html` e `ury/public/ury` + `ury/www/ury.html`).

### [2026-12-03] — Issue #51: Blindagem da Cozinha KDS (`/pos/kitchen`) — Cancelamento pelo Perfil Cozinha, Fim do N+1 e Escala de Leitura a 2m + Modo Escuro
- **Status: CONCLUÍDO E MERGEADO (2026-12-03). Validado pelo usuário e integrado na `version-2` (12 unit tests, TypeScript, build, detector visual e verificação em Chrome headless com `0` erros de console).**
- **Confirmação de cancelamento liberada para Cozinha (`ury/ury/api/ury_kot_display.py`, `ury/translations/pt-BR.csv`, `ury/translations/pt.csv`):**
  - `confirm_cancel_kot` agora autoriza `URY Captain` (cargo **Cozinha**) vinculado à filial do KOT (mantendo bloqueio para `URY Cashier`, filiais diferentes, usuários sem filial vinculada e KOTs não cancelados).
- **Eliminação de queries N+1, remoção de `print()` e correção de resumo (`ury/ury/api/ury_kot_display.py`, `ury/ury/api/test_ury_kot_display.py` — absorve `#6`):**
  - `kot_list` e `served_kot_list` leem as configurações do `POS Profile` em 1 única query e carregam `URY KOT`, `URY Production Unit` + `KDS Order Type`, `POS Invoice`, `URY KOT Items` e `iFood Order` em lote (`frappe.get_all` com `in` e `limit_page_length=0`), enriquecendo `order_type`, `custom_ury_order_number` e `customer_name` sem loops `frappe.get_doc` e sem `print()` em produção.
  - `build_dashboard_summary` corrigido para contabilizar `Ready For Prepare` como `pending_orders` e `Served` como `ready_orders`.
- **Semântica real de fila, leitura a 2m e Modo Escuro de Cozinha (`pos/src/pages/Kitchen.tsx`, `pos/src/i18n/locales/*.json` — absorve `#7` e `#12`):**
  - Comandas recém-chegadas sem itens iniciados nascem como **`NOVO · NA FILA`** (com botão opcional *Iniciar* e contadores vivos `Na fila` / `Em preparo` no topo) e mudam automaticamente para **`EM PREPARO · X/Y`** ao iniciar ou marcar itens.
  - Escala elevada para leitura a 2 metros na chapa: `#pedido` e cronômetro em `24px` tabular, itens em `18px–20px` negrito, ponto da carne/observações em `16px` destacado, máximo de 3 colunas em Full HD (`xl:grid-cols-3`, sem `2xl:grid-cols-4`) e botão **Alto Contraste / Modo Escuro** persistido em `localStorage` (`ury_kds_dark_mode`).
- **Validação:** 12 testes unitários passando em `test_ury_kot_display.py`, validação de schema real no MariaDB (`ury.localhost`), `npx tsc --noEmit` (`0` erros), `eslint src/pages/Kitchen.tsx` (`0` erros), `impeccable detect` (`0` alertas) e `yarn build` sincronizado.

### [2026-12-01] — Issue #38: Consolidação dos 12 Relatórios em 4 Visões Práticas (`/ury/reports`) e Cupom Térmico de Delivery (`80mm` / `58mm`)
- **Status: CONCLUÍDO E MERGEADO (PR #50, 2026-12-01). Validado pelo usuário e integrado na `version-2` (unit tests, TypeScript, build, detector visual e E2E ao vivo com `0` erros de console).** *(Antes de iniciar, o pacote `fix/ifood-return-sync` e o guia `docs/GUIA_FUNCIONALIDADES_CLIENTE.*` foram integrados na `version-2` via PR #49 e o worktree secundário foi removido).*
- **APIs Consolidadas de Relatórios (`ury/ury/api/consolidated_reports.py`, `ury/ury/api/test_consolidated_reports_and_receipt.py` — `CFG-05`, `CFG-06`):**
  - Implementados 4 endpoints gerenciais em PT-BR (`get_revenue_and_closings_report`, `get_orders_and_cancellations_report`, `get_products_channels_hours_report`, `get_customers_loyalty_report`), preservando dias sem vendas na série temporal, traduzindo meses/canais/grupos/meios de pagamento na origem, exibindo horários em 24h (`HH:mm`), filtrando cadastros técnicos (`Cliente Balcão` / `ifood`) do CRM e normalizando números brasileiros para WhatsApp (`55...`).
- **4 Visões Enxutas em `/ury/reports` (`reportsRegistry.ts`, `ReportsLayout.tsx`, `ReportPeriodBar.tsx`, `DatePicker.tsx`, `RevenueClosingsReport.tsx`, `OrdersCancellationsReport.tsx`, `ProductsChannelsReport.tsx`, `CustomersLoyaltyReport.tsx`, `App.tsx`):**
  - Substituída a lista de 12 relatórios sobrepostos por **4 visões diretas** com atalhos rápidos de período (*Hoje*, *Ontem*, *7 dias*, *30 dias*, *Este mês*), seletor em `dd/MM/yyyy` (corrigindo o formato `MMM d, yyyy` em inglês) e faixa mobile enxuta:
    1. **Faturamento e Fechamentos (`/ury/reports/revenue`):** KPIs de receita/pedidos/ticket médio real/descontos, gráfico e tabela com chave *Por Dia* | *Por Mês (6m/12m)*, participação por meio de pagamento (já descontando troco) e histórico de fechamentos de turno (`POS Closing Entry`).
    2. **Pedidos e Cancelamentos (`/ury/reports/orders`):** filtro *Todos* / *Pagos* / *Cancelados*, busca por `#pedido`/cliente/telefone, ranking dos principais motivos de perda, alerta em cancelamentos acima de `2x` a média e botão rápido **Cupom** nos pedidos pagos.
    3. **Produtos, Canais e Horários (`/ury/reports/products-channels`):** mix por canal de venda, curva horária agregada no período (`A cada 1h` / `A cada 2h`) com destaque de pico e ranking paginado de saída de itens com busca e filtro de categoria traduzida.
    4. **Clientes e Fidelidade (`/ury/reports/customers`):** carrega imediatamente o ranking de clientes reais com badges *Recorrente · Nx* / *1ª compra*, segmentos *Todos* / *Recorrentes* / *Novos*, botão de 1 clique **Copiar telefone**, atalho direto **WhatsApp** (`wa.me`) e histórico expansível **Pedidos** por cliente.
  - Redirecionadas automaticamente todas as 12 rotas antigas (`today-sales`, `daywise-sales`, `cancelled-invoices`, `customer-data`, etc.) para suas respectivas visões consolidadas.
- **Cupom Térmico de Delivery `80mm` e `58mm` (`ury/ury/api/ury_print.py`, `ury/ury/print_format/cupom_termico_80mm/`, `cupom_termico_58mm/`, `ury/ury_pos/api.py`, `store_settings.py`, `PosProfilePage.tsx`, `pos/src/lib/print.ts`, `Orders.tsx`, `PaymentDialog.tsx`, `pos/src/i18n/locales/*.json` — `PED-04`):**
  - Criados e registrados automaticamente os formatos `Cupom Térmico 80mm` (padrão automático em perfis sem formato definido) e `Cupom Térmico 58mm`, em preto puro de alto contraste para bobina térmica, destacando **PEDIDO `#Nº`**, **CANAL** (*ENTREGA (DELIVERY)* / *RETIRADA / BALCÃO* / *IFOOD / APP*), **Cliente + Telefone formatado + Quadro de Endereço de Entrega**, **Observações gerais**, **Itens + Ponto da Carne/Adicionais/Observações** (tanto `row.comment` do PDV/WhatsApp quanto `row.description` do iFood), **Taxa de Entrega** e **Forma de Pagamento / TROCO** (ou aviso *COBRAR DO CLIENTE* em pedidos `Draft` enviados para cobrar na porta).
  - Adicionado botão **Receber e Imprimir Cupom** direto no `PaymentDialog.tsx`, botão rotulado **Cupom** em `/pos/orders` (oculto em pedidos cancelados para evitar erro de impressão do Frappe) e rótulos amigáveis no seletor *Modelo de Cupom* em `/ury/pos-profile`.
- **Validação:** `py_compile` (Python 3.11/3.12), JSON válido nos 4 locales e nos 2 Print Formats, 9 testes unitários passando (`test_consolidated_reports_and_receipt.py` + `test_store_settings.py`), `npx tsc --noEmit` (`0` erros em `frontend/` e `pos/`), `yarn build` em `frontend/` e `pos/`, `impeccable detect` (`0` alertas nos 10 arquivos TSX), `git diff --check` limpo e E2E completo em Chrome headless (`1280x950`, `390x844` e `520x820` no `/printview` com `0` erros de console e `0` overflow horizontal).

### [2026-12-01] — Fluxo de status, retry e operação iFood
- **Status: IMPLEMENTADO; fluxo real de entrega própria validado; aguardando teste de retirada por entregador iFood.**
- Polling e ACK agora usam a Events API (`/events/v1.0/...`), aceitam resposta em lista ou envelope `events` e consultam o estado atual do pedido para não regredir o status por eventos atrasados.
- A proteção contra status regressivo também compara a progressão local quando a consulta de detalhe da API não retorna `orderStatus`; pedidos cancelados não são reabertos por eventos atrasados.
- Falhas em `confirm`, `startPreparation`, `readyToPickup` e `dispatch` não são gravadas como sucesso: ficam com ação pendente, tentam novamente no polling agendado e podem ser reenviadas pelo KDS.
- Eventos persistidos que falham durante o processamento agora podem ser reprocessados após 5 minutos, priorizando eventos novos e atualizando `modified` para aplicar o intervalo.
- O fluxo de preparo inicia após a confirmação/importação. O KDS informa quando há sincronização pendente e oferece retry; para entrega própria, também permite enviar `dispatch` quando o pedido está pronto. Entregadores iFood continuam sendo atualizados pela própria plataforma.
- O DocType `iFood Order` ganhou `pending_action`; `bench --site ury.localhost migrate` aplicou a alteração no site local. O polling permanece agendado a cada minuto pela resolução do scheduler do Frappe v15.
- **Validação:** 19 testes em `test_ifood_panel.py` passaram; `py_compile`, JSON e `git diff --check` passaram; TypeScript do POS e builds de POS/Painel passaram. O lint do KDS só apontou 6 avisos preexistentes; o lint do Painel continua apontando 12 usos de `any` preexistentes, fora das linhas alteradas.
- **Conexão/polling:** OAuth com as credenciais salvas passou. O pedido ativo chegou pelo evento `PLC`; após callbacks, `CFM`, `PRS`, `RTP` e `DSP` foram processados pelo polling agendado. A consulta manual seguinte retornou zero eventos novos. `Merchant ID` não está preenchido, então o polling não foi limitado por loja.
- **Pedido externo mais recente:** uma chamada manual autorizada recebeu, reconheceu e processou 1 evento (`PLC`) sem falhas. O pedido permanece `PLACED`/`Pending Mapping`, sem invoice; o payload indica `deliveredBy=MERCHANT` e os itens de teste “NÃO ENTREGAR”, portanto não valida retirada por entregador iFood.
- **Entrega própria validada:** o pedido de teste ativo usou produtos “NÃO ENTREGAR” e `deliveredBy=MERCHANT`. Foi importado como POS Invoice `AGG-00012` (Draft), gerou KOT `KOT-URY-00026`, e os endpoints reais de importação/confirm, `startPreparation`, KDS `serve_kot`/`readyToPickup` e `sync_ifood_kot`/`dispatch` responderam com sucesso. Status final local: `DISPATCHED`, sem ação pendente. Os Items de teste foram desabilitados e seus mapeamentos removidos; invoice/KOT foram preservados para auditoria.
- **Cancelamento validado:** o pedido de teste anterior já estava `CANCELLED` antes da importação e foi corretamente bloqueado. Seu evento `CAN` falhou inicialmente por um destinatário de notificação inválido; a rotina agora filtra usuários existentes e evita duplicatas. O evento foi reprocessado e consta `Processed`; não houve POS Invoice/KOT.
- **AGG-00015:** não era um pedido ativo novo nem entrega iFood: era uma invoice Draft de um pedido histórico com evento `CAN` já processado e API retornando 404. O importador agora consulta eventos `CAN` antes de importar falhas antigas; a invoice e o KOT local foram cancelados, sem novas chamadas externas.
- **Próximos passos:** criar um pedido de teste cujo `deliveredBy` seja iFood e confirmar os eventos de retirada/conclusão enviados pela plataforma. Os últimos pedidos fornecidos também eram `MERCHANT`; não compartilhar chaves no chat.
- Criado o checklist operacional de pendências exclusivamente iFood em [`docs/CHECKLIST_FINALIZACAO_IFOOD.md`](./docs/CHECKLIST_FINALIZACAO_IFOOD.md).

### [2026-11-30] — Issue #36: Credenciais Oficiais da API iFood, Vínculo de Produtos e Canais de Delivery Direto em `/ury/aggregator`
- **Status: CONCLUÍDO E MERGEADO (PR #48, 2026-11-30). Validado pelo usuário e integrado na `version-2`.**
- **APIs de Painel iFood e Canais (`ury/ury/api/ifood.py`, `ury/ury/api/dashboard.py`, `ury/ury/api/test_ifood_panel.py` — `CAD-05`, `CAD-06`):**
  - Corrigido trecho órfão ao final de `poll_ifood_events_scheduled()` e ajustado `refresh_ifood_order_mappings()` para preservar pedidos já `Imported` ou `Cancelled`.
  - Implementados os endpoints autenticados `get_ifood_panel_data`, `save_ifood_settings` (preservando `client_secret` criptografado quando em branco e invalidando cache de token OAuth), `test_ifood_connection` (validação real OAuth + consulta opcional de `Merchant ID` com mensagens claras em PT-BR), `save_ifood_item_mapping`, `save_ifood_item_mappings_batch`, `delete_ifood_item_mapping`, `sync_ifood_orders_now`, `save_branch_aggregator` e `delete_branch_aggregator` (garantindo `Customer`, `Price List` de venda em `BRL` e `Mode of Payment` com conta contábil padrão).
  - Atualizado o alerta do Dashboard (`dashboard.py`) para *Vincular Produtos iFood* levando direto para `/ury/aggregator?tab=mappings`.
- **Painel Integrado em `/ury/aggregator` (`frontend/src/pages/Dashboard/AggregatorPage.tsx`):**
  - Organizado em 3 abas diretas sem necessidade de abrir o ERPNext Desk (`/app`): **Vínculo de Produtos iFood** (lista códigos pendentes extraídos dos pedidos retidos com vínculo individual ou em lote liberando imediatamente os pedidos para o Caixa/KDS, catálogo já vinculado com busca/edição inline e últimos pedidos recebidos), **Credenciais API iFood** (`Client ID`, `Client Secret` mascarado com indicador de chave salva, `Merchant ID`, chave *Recebimento automático ativo* e botão *Testar Conexão*) e **Canais no PDV** (atalhos enxutos `iFood`, `WhatsApp`, `99Food` e rótulos em PT-BR como *Preço Padrão do Cardápio* e *Tabela Exclusiva iFood*).
- **Validação:** `py_compile`, 6 testes unitários passando em `test_ifood_panel.py`, `npx tsc --noEmit` (`0` erros), `yarn build` em `frontend/`, `impeccable detect` (`0` alertas), `git diff --check` limpo e verificação visual em Chrome headless (`1280x900` e `390x844`, `0` erros de console e `0` overflow).

### [2026-11-30] — Issue #37: Oficialização do `/pos/kitchen` como KDS Único (Alerta Sonoro + Tela Cheia) e Desativação de Módulos Legados/Sem Uso
- **Status: CONCLUÍDO (2026-11-30). Branch `feat/issue-37-single-kds-cleanup` validada de ponta a ponta (unit tests, TypeScript, build, detector visual e E2E ao vivo com `0` erros de console).**
- **KDS Oficial Único com Som e Modo Tela Cheia (`pos/src/pages/Kitchen.tsx`, `AppLayout.tsx`, `ury/ury_pos/api.py`, `i18n/locales/*.json` — `KDS-01`):**
  - Adicionado **Alerta Sonoro configurável** (`Som ativo` / `Sem som` persistido em `localStorage`, com sinal harmônico via Web Audio API sem dependência de arquivos externos) ao entrar nova comanda ou alteração urgente na fila.
  - Adicionado botão **Tela Cheia / Sair da Tela Cheia** no topo do KDS, ocultando imediatamente o cabeçalho e a barra inferior do PDV (`AppLayout.tsx`) e acionando a Fullscreen API do navegador para uso dedicado em monitores/TVs de cozinha.
  - Implementado `get_production_units_for_branch` em `ury/ury_pos/api.py`, ativando a assinatura Socket.io `kot_update_<filial>_<unidade>` sem erros no console e garantindo criação automática da unidade principal (`CFG-04`).
- **Desativação de Bloqueios e Funções de Mesa sem Uso (`POSOpeningProvider.tsx`, `Orders.tsx`, `pos/src/App.tsx`, `frontend/src/App.tsx` — `PDV-02`, `PED-06`):**
  - Removido o bloqueio de abertura de turno `ChecklistGateDialog` em `POSOpeningProvider.tsx`, garantindo abertura de caixa instantânea.
  - Ocultados o menu e os modais de *Dividir Conta* (`BillSplitDialog`) e *Juntar Contas* (`BillMergeDialog`) em `/pos/orders` (mantendo o pagamento dividido PIX + Dinheiro nativo do `PaymentDialog`), redirecionada a rota vazia `/pos/settings` para `/pos` e `/ury/production-unit` para `/ury/pos-profile`.
- **Redirecionamento das Aplicações Legadas (`ury/www/mosaic.py`, `mosaic.html`, `urypos.py`, `urypos.html`, `order.py`, `order.html` — `KDS-03`, `RET-01`, `CLI-03`):**
  - `/mosaic` e `/mosaic/*` redirecionam via HTTP 302 (e fallback JS) direto para `/pos/kitchen`; `/urypos` redireciona para `/pos`; e `/order` redireciona para o Cardápio Digital `/menu`.
- **Validação:** `py_compile`, JSON dos 4 idiomas (`pt-BR`, `en`, `fr`, `ar`), 7 testes unitários em `test_kds_and_legacy_routes.py` + `test_ury_kot_display.py`, `npx tsc --noEmit` (`0` erros), `yarn build` em `pos/` e `frontend/`, `impeccable detect` (`0` alertas), `git diff --check` limpo e E2E completo em Chrome headless (`1280x800` e `390x844`).

### [2026-11-30] — Issue #34: Dashboard Direto ao Ponto (`/ury/dashboard`), Filtro Ontem / Data Específica, Gráfico Temporal Unificado e Limpeza de Loja Única
- **Status: CONCLUÍDO (2026-11-30). Branch `feat/issue-34-streamlined-dashboard` validada de ponta a ponta (unit tests, TypeScript, build, detector visual e E2E ao vivo).**
- **Filtro `Ontem`, Data Específica e Formatação PT-BR no Backend (`ury/ury/api/dashboard.py`, `frontend/src/services/dashboard.ts` — `DASH-03`):**
  - Estendido `_resolve_period_dates` para suportar `yesterday` (*Ontem* — comparando com anteontem e exibindo curva horária real) e `custom` (*Data específica* via calendário — comparando com o dia anterior e exibindo curva horária), além de `today`, `7d` e `30d`.
  - Traduzidos na origem os nomes dos meios de pagamento (`Cash` -> `Dinheiro`, `Credit Card` -> `Cartão de Crédito`, `ifood` -> `iFood (Online)`) e grupos genéricos (`All Item Groups` -> `Cardápio`) nos gráficos do dashboard.
- **Cabeçalho Limpo para Loja Única e Restrição de Controles Técnicos (`Header.tsx`, `BranchContext.tsx`, `DashboardPage.tsx`):**
  - Ocultados automaticamente o seletor global *Todas as Filiais* no topo e o badge redundante de filial ao lado de *Painel Operacional* quando existe apenas 1 unidade cadastrada (forçando `activeBranchId` na unidade única em `BranchContext.tsx`).
  - Restringidos os botões técnicos *Ir para o ERP (Desk)* (`/app`) e *Limpar Cache* no menu de usuário exclusivamente a `Administrator` / `System Manager`.
  - Compactada a faixa verde de confirmação quando não há alertas críticos (`DASH-01`), dando mais espaço útil imediato para indicadores e gráficos.
- **Fusão dos Gráficos Temporais, Movimentações com `#Número` Curto e Barra Inferior (`AnalyticsCharts.tsx`, `ReportWidgets.tsx`, `Footer.tsx` — `DASH-07`, `DASH-08`):**
  - Fundidos *Evolução de Vendas/Pedidos* e *Horários de Maior Movimento* em um único painel temporal inteligente (curva horária direta em dias únicos destacando a barra dourada de pico; evolução diária com chave rápida `Por Dia` | `Pico de Horário` em `7d`/`30d`), acompanhado apenas de **Canais de Venda**, **Top 5 Produtos** e **Meios de Pagamento** em linhas planas (sem cards aninhados).
  - Simplificada a tabela *Movimentações Recentes* para priorizar apenas o número curto do pedido (`#12`, mantendo o código interno apenas no tooltip `title`), unificar `Consolidado`/`Pago` como **Pago** e reforçado o destaque visual da aba ativa na barra inferior global (`/ury` e `/pos`).
- **Validação:** `py_compile`, 23 testes unitários passando (`test_dashboard_periods.py`, `test_ury_dashboard.py` e `test_store_settings.py`), `npx tsc --noEmit` (`0` erros), `yarn build` em `frontend/` e `pos/`, `impeccable detect` (`0` alertas), `git diff --check` limpo e E2E completo em Chrome headless (`1280x950` e `390x844`).

### [2026-11-30] — Issue #35: Limpeza dos Cadastros de Loja (`/ury/branch`), Regras do Caixa (`/ury/pos-profile`), Equipe (`/ury/user`) e Indicador de Backup
- **Status: CONCLUÍDO (2026-11-30). Branch `feat/issue-35-clean-store-pos-team` validada de ponta a ponta (unit tests, TypeScript, build, detector visual e E2E ao vivo com operadores novos).**
- **Backend Centralizado de Configurações e Backup (`ury/ury/api/store_settings.py`, `ury/ury/doctype/ury_restaurant/ury_restaurant.json`, `ury/ury/api/menu_sync.py` — `CAD-07`, `CAD-08`, `CFG-01` a `CFG-04`, `RET-02`):**
  - Estendido `URY Restaurant` com campos próprios de texto livre (`store_display_name`, `contact_phone`, `store_address`, `tax_id`), eliminando a falha silenciosa/erro de link que ocorria ao tentar gravar endereço no DocType `Branch`.
  - Criado `ury/ury/api/store_settings.py` com endpoints autenticados para: (1) leitura/gravação direta dos dados da loja com sincronização imediata do `/menu`, (2) leitura/gravação das regras operacionais do caixa preservando intactos os campos técnicos do ERP (`warehouse`, `selling_price_list`, `company`) e criando automaticamente `Mode of Payment` com conta contábil padrão quando necessário, (3) gestão de equipe com 3 perfis reais, definição direta de senha via `update_password` e vínculo automático em `Branch.user` + `POS Profile.applicable_for_users` + `URY Production Unit` padrão, e (4) inspeção ao vivo dos snapshots em `/mnt/hd/Backups/pdv-ury/` (`get_backup_status`).
- **Dados da Loja (`/ury/branch` — `BranchPage.tsx`, `BackupStatusBanner.tsx`):**
  - Abre diretamente a ficha editável da loja quando há 1 unidade (sem tabela intermediária nem clique extra em *Editar*), oculta 100% das seções de *Salão*, *Cardápio por Salão*, *Cardápio por Tipo de Pedido*, *Séries INV-/AGG-* e *Modelo de Imposto*, inclui **WhatsApp Oficial de Pedidos**, **Telefone Secundário**, **Taxa de Entrega Padrão (R$)** com atalhos rápidos, **Endereço Completo da Loja** e **CNPJ/CPF**, além do banner **Proteção Automática do Banco de Dados** exibindo data/hora, tamanho e cópias retidas em `/mnt/hd/Backups/pdv-ury/`.
- **Regras do Caixa e Navegação (`/ury/pos-profile`, `Sidebar.tsx`, `SetupPage.tsx`, `ConfigurePage.tsx`):**
  - Renomeados os itens de menu para **Regras do Caixa** e **Equipe**, ocultado *Unid. de Produção (KDS)* do menu lateral (`CFG-04`) e removidas referências residuais a *Salões/Mesas* do wizard (`CFG-07`).
  - Reformulado `PosProfilePage.tsx` abrindo direto o perfil ativo sem menção a *Almoxarifado*, *Lista de Preços*, *Múltiplos Caixas* ou *Alerta de Mesa*, mantendo apenas os controles reais (*Habilitar Descontos*, *Exigir Fechamento Diário*, *Reiniciar Nº Diário*, *Tempo de Alerta da Cozinha*, *Formas de Pagamento Aceitas* com atalhos `+ PIX` / `+ Dinheiro` / `+ Cartão` e *Impressão / QZ Tray*) + status do último backup.
- **Equipe com 3 Cargos, Senha Direta e Abertura Imediata do `/pos` (`UserPage.tsx`, `pos/src/App.tsx`, `POSOpeningProvider.tsx`, `Header.tsx`, `Footer.tsx`):**
  - Substituída a listagem das 60+ roles técnicas do ERPNext pelos **3 cargos reais** (**Dono / Gerente**, **Caixa / Atendente** e **Cozinha**), com campo de **Definir / Redefinir Senha** no próprio drawer e vínculo automático na loja e no caixa.
  - Ajustados `pos/src/App.tsx`, `POSOpeningProvider.tsx`, `Header.tsx` e `Footer.tsx` para que operadores exclusivos de **Cozinha** acessem `/pos` indo direto para `/pos/kitchen` sem bloqueio de abertura de gaveta de caixa, enquanto novos operadores de **Caixa / Atendente** abram turno e vendam em `/pos/pos` imediatamente após o cadastro.
- **Validação:** `py_compile`, 10 testes unitários passando (`test_store_settings.py` + `test_menu_sync.py`), `npx tsc --noEmit` (`0` erros), `yarn build` em `frontend/` e `pos/`, `impeccable detect` (`0` alertas nos 9 arquivos de UI), `git diff --check` limpo e E2E completo em Chrome headless (`1280x900` e `390x844`).

### [2026-11-29] — Issue #33: Cardápio Único Sincronizado (`/ury/menu` + `/pos` + WhatsApp `/menu`), Adicionais, Ponto da Carne e Pausa Rápida
- **Status: CONCLUÍDO (2026-11-29). Branch `feat/issue-33-unified-menu` validada de ponta a ponta (unit tests, TypeScript, build, detector visual e E2E ao vivo).**
- **Modelo Unificado e Sincronização Automática (`ury/ury/api/menu_sync.py`, `ury/hooks.py`, `ury_menu.py`, `ury_menu_course.json`, `ury_menu_item.json`, `ury_restaurant.json` — `CAD-01` a `CAD-04`):**
  - Estendidos os DocTypes `URY Menu Course` (`accepts_meat_point`), `URY Menu Item` (`description`, `is_addon`) e `URY Restaurant` (`whatsapp_phone`, `default_delivery_fee`).
  - Criado o módulo `ury/ury/api/menu_sync.py` como fonte única de cardápio: qualquer alteração em produtos, preços, fotos, descrições, adicionais, categorias ou pausa rápida atualiza o banco Frappe (`URY Menu`, `Item`, `Item Price`, `Item Add On`) e regenera atomicamente `static-menu/menu.json` e `ury/public/static-menu/menu.json` (também conectado via `doc_events` em `hooks.py`).
  - Bootstrap único e idempotente (`ensure_unified_menu_bootstrap`) marca categorias de hambúrguer com `accepts_meat_point = 1` e cadastra os adicionais base (*Mais uma carne*, *Bacon*, *Cebola caramelizada*, *Mais queijo*) vinculados aos hambúrgueres.
- **Painel Gerencial `/ury/menu` e `/ury/branch` (`frontend/src/pages/Dashboard/MenuPage.tsx`, `BranchPage.tsx`):**
  - Fixado 1 cardápio principal automático da loja (removidos o seletor múltiplo de cardápio e o botão *Adicionar Cardápio* da barra principal), renomeado *Etapa* para **Categoria** e enxugada a barra para **Busca**, **Filtro de Categoria** e **Novo Produto**, com abas dedicadas para **Produtos**, **Adicionais** e **Categorias** (e importação CSV em gaveta secundária).
  - Adicionados campo **Descrição / Ingredientes**, chave rápida de 1 clique **Disponível / Esgotado** direto na listagem (em produtos e adicionais), vínculo visual de adicionais por produto, interruptor **Perguntar Ponto da Carne** por categoria e configuração rápida de **WhatsApp Oficial de Pedidos** + **Taxa de Entrega Padrão (R$)** (também espelhada em `/ury/branch`).
- **Cardápio Digital `/menu` e Integração com Fila do PDV (`/pos` e `/pos/orders` — `CLI-01`, `CLI-02`):**
  - `static-menu/app.js` + `styles.css` (espelhados em `ury/public/static-menu/`): consome `get_public_menu` em tempo real (com fallback automático para `menu.json` em hospedagem estática), exibe adicionais e ponto da carne dinamicamente por item/categoria, usa placeholder SVG limpo quando não há foto, calcula **Subtotal + Taxa de Entrega + Total** no resumo e envia o pedido para o WhatsApp oficial configurado da loja registrando simultaneamente o pré-pedido em `create_public_order` (`ury/www/menu.py` + `ury/www/menu.html`).
  - `ury/ury_pos/api.py`, `pos/src/components/ProductDialog.tsx`, `pos/src/pages/Orders.tsx`, `pos-store.ts`: `/pos` passa a receber descrições, adicionais ativos e `accepts_meat_point` direto de `getRestaurantMenu`, pré-preenche a taxa padrão de entrega da loja e exibe em `/pos/orders` o badge **Aguardando Cozinha** com botão de 1 clique **Enviar p/ Cozinha** (`send_invoice_to_kitchen`, além de disparo automático de KOT em `make_invoice` caso o pré-pedido seja pago direto).
- **Validação:** `py_compile`, 5 novos testes unitários em `test_menu_sync.py`, `npx tsc --noEmit` (`0` erros), `yarn build` em `frontend/` e `pos/`, `node --check` em `static-menu/app.js`, `impeccable detect` (`0` alertas nos 6 arquivos de UI), `git diff --check` limpo e teste E2E completo contra `http://localhost:8000`.

### [2026-11-29] — Inicialização Segura por Atalho na Área de Trabalho e Otimização de Boot (`scripts/abrir-pdv.sh`, `docker/entrypoint-ury.sh`, `ury/www/ury.py`)
- **Status: CONCLUÍDO E VALIDADO EM BOOT REAL (2026-11-29).**
- **Subida Rápida em Reboots (`docker/entrypoint-ury.sh`):** evita reinstalar `pip install -e` e reexecutar `bench list-apps` em todo boot quando `import ury` e o marcador `.ury_installed` já existem, reduzindo o tempo de aquecimento no HD secundário (`/mnt/hd`) sem alterar o comportamento em instalações novas.
- **Script de Inicialização Resiliente (`scripts/abrir-pdv.sh`):** aguarda montagem de `/mnt/hd` e disponibilidade do daemon Docker em boot frio, verifica os 4 containers essenciais (`mariadb`, `redis-cache`, `redis-queue`, `frappe`), sobe via `docker compose up -d` se necessário, aguarda HTTP 200 até 90s antes de abrir o navegador e suporta `--warmup-only` (configurado em `~/.config/autostart/pdv-ury-warmup.desktop`).
- **Atalho da Área de Trabalho (`PDV-URY.desktop`) e Redirect Pós-Login (`ury/www/ury.py`):** atalho atualizado com a logo oficial do Péricles Burger, clique principal apontando direto para `/ury/dashboard` e ações de clique direito para `/pos`, `/pos/kitchen`, `/menu` (WhatsApp) e pasta do projeto; corrigido `ury/www/ury.py` de `301 /login` para `302 /login?redirect-to=...` para não cachear redirect permanente no navegador e levar direto ao `/ury/dashboard` após o login.

### [2026-11-28] — Issue #39: Varredura Final 100% PT-BR (PDV, Painel Gerencial, Cardápio Digital e Backend Python)
- **Status: CONCLUÍDO (2026-11-28). PR #42 mergeado na `version-2` (`da3a084`) e Issue #39 encerrada.**
- Branch `feat/issue-39-full-ptbr-sweep` (a partir da `version-2`).
- **Pacotes Compartilhados (`packages/ui/src/components/dialog.tsx`, `packages/core/src/print/qz.ts`):**
  - Traduzido `aria-label` e `sr-only` de todos os modais compartilhados (`Close` -> `Fechar`) e mensagens de erro de certificado/inicialização do QZ Tray.
- **Painel Gerencial `/ury` (`MenuPage.tsx`, `BranchPage.tsx`, `PosProfilePage.tsx`, `UserPage.tsx`, `ReportSettingsPage.tsx`, `useAuth.ts`):**
  - Traduzidos 100% dos toasts, placeholders e alertas remanescentes em inglês nas telas de Cardápio, Filial, Perfil de PDV, Equipe e Configurações de Relatórios.
  - Mapeados os cargos técnicos para rótulos claros em PT-BR nos badges e seletores de `UserPage.tsx` (`URY Manager` -> `Gerente`, `URY Cashier` -> `Caixa / Atendente`, `URY Captain` -> `Atendente / Cozinha`, `System Manager` -> `Administrador`) e categorias internas em `MenuPage.tsx` (`Main Course` -> `Hambúrgueres`, `Starters` -> `Porções & Entradas`, `Beverages` -> `Bebidas`).
- **Frente de Caixa `/pos` e Cardápio Digital `/menu` (`AggregatorSelect.tsx`, `Header.tsx`, `SearchBar.tsx`, `Spotlight.tsx`, `OrderTypeSelect.tsx`, `print.ts`, `invoice-api.ts`, `customer-api.ts`, `realtime.ts`, `pos-store.ts`, `static-menu/menu.json`):**
  - Eliminados placeholders, fallbacks e `throw new Error(...)` em inglês na camada de API e componentes do PDV, mantendo paridade de chaves em `pt-BR.json`, `en.json`, `fr.json` e `ar.json`.
  - Corrigido `_lang=en` fixo em `pos/src/lib/print.ts` e `pos/src/lib/invoice-api.ts` para usar o idioma ativo (`pt-BR`), e padronizada a categoria `"Hambúrgueres"` em `static-menu/menu.json` e `ury/public/static-menu/menu.json`.
- **Backend Python e Dicionários Frappe (`ury_pos/api.py`, `pos_extend.py`, `ury_kot_reprint.py`, `ury_kot_display.py`, `ury_print.py`, `ury_menu_course_validation.py`, `ury_order.py`, `ury_item.py`, `ury_pos_closing_entry.py`, `ury/translations/pt-BR.csv`, `pt.csv`):**
  - Internacionalizados com `_()` todos os `frappe.throw` / `frappe.msgprint` remanescentes nas APIs ativas e hooks, e adicionadas as 38 traduções faltantes em `pt-BR.csv` e `pt.csv` (cobertura verificada via AST = `0` strings pendentes).
- **Validação:** `py_compile`, `npx tsc --noEmit` (`0` erros), `yarn build` em `pos/` e `frontend/`, `git diff --check` limpo e verificação HTTP ao vivo em `http://localhost:8000`.

### [2026-11-28] — Issue #32: Venda Rápida em 1 Tela Só no PDV (`/pos`)
- **Status: CONCLUÍDO (2026-11-28). PR #41 mergeado na `version-2` (`8ebc80b`) e Issue #32 encerrada.**
- Branch `feat/issue-32-pos-fast-checkout` (a partir da `version-2`).
- **Checkout Direto na Sacola (`OrderPanel.tsx`, `order-api.ts` — `PDV-08`):**
  - Substituído o botão único por duas ações lado a lado no rodapé da sacola: **Enviar p/ Cozinha** (cria/atualiza pedido em aberto para pagamento na entrega/retirada) e **Cobrar e Enviar** (sincroniza o pedido, limpa a sacola e abre imediatamente o `PaymentDialog` na própria tela `/pos/pos`, sem precisar navegar até `/pos/orders`).
- **Canais Enxutos, Cliente Balcão Opcional e Delivery Estruturado (`order-types.ts`, `CustomerPicker.tsx`, `CustomerSelect.tsx`, `OrderPanel.tsx`, `pos-store.ts`, `ury_order.py`, `ury_pos/api.py` — `PDV-06`, `PDV-07`):**
  - Consolidados os canais em **Entrega**, **Retirada / Balcão** e **iFood / App** (preservando os itens do carrinho ao alternar entre *Entrega* e *Retirada / Balcão*).
  - Em **Retirada / Balcão**, o cliente passa a ser opcional: quando omitido, `sync_order` resolve/cria automaticamente o cadastro padrão `Cliente Balcão` no ERPNext; além disso, `create_customer` aceita telefone opcional e campo `address`.
  - Em **Entrega**, exibidos campos dedicados de **Endereço de Entrega** (autopreenchido e persistido em `Customer.customer_details` / `primary_address` e gravado em `custom_comments` para KDS e cupom) e **Taxa de Entrega (R$)** com atalhos rápidos (`Grátis`, `R$ 5`, `R$ 8`, `R$ 10`), lançada como encargo `Actual` (`Taxa de Entrega`) em `POS Invoice.taxes` somando exatamente ao `grand_total`.
- **Grade Limpa, Personalização de Hambúrguer, Abertura de Caixa, Abas e Cancelamento (`POS.tsx`, `Sidebar.tsx`, `ProductDialog.tsx`, `POSOpeningPaymentTable.tsx`, `OrderTabs.tsx`, `Orders.tsx`, `i18n/locales/*.json` — `PDV-01`, `PDV-03`, `PDV-04`, `PDV-05`, `PED-01`, `PED-03`):**
  - Removida a barra superior extra de `POS.tsx`, integrando *Destaques do Dia* diretamente na `Sidebar.tsx` e na faixa mobile de categorias.
  - Reformulado `ProductDialog.tsx` em modal enxuto (`max-w-xl`) com seleção rápida de **Ponto da Carne** (*Mal passado*, *Ao ponto*, *Bem passado*), chips de observações frequentes (*Sem cebola*, *Sem picles*, *Sem molho*, *Sem salada*, *Pão selado*, *Cortar ao meio*) e seletor de quantidade por adicional.
  - Simplificada a abertura de caixa (`POSOpeningPaymentTable.tsx`) para exibir apenas **Troco Inicial em Dinheiro na Gaveta (R$)** (mantendo modos digitais zerados automaticamente no payload).
  - Renomeadas abas para `Pedido 1`, `Pedido 2` com confirmação de descarte 100% em PT-BR (`OrderTabs.tsx`), aba `Draft` renomeada para **Em Aberto / A Receber** e adicionados chips rápidos de motivo de cancelamento em `Orders.tsx` (*Cliente desistiu*, *Pedido duplicado*, *Erro de lançamento*, *Falta de insumo*), além de exibir endereço/observações e notas de itens nos detalhes do pedido.
- **Validação:** `py_compile`, testes unitários adicionados em `TestFastCheckoutWalkinAndDelivery` (`test_ury_order.py`), `npx tsc --noEmit` (`0` erros), `yarn build` em `pos/`, `git diff --check` limpo e teste E2E ao vivo em `http://localhost:8000` validando venda balcão (`Cliente Balcão`) e pedido Delivery com endereço + `Taxa de Entrega` de `R$ 7,50`.

### [2026-11-28] — Pente Fino Completo de Funcionalidades (`docs/`) + Issue #31: Centavos Exatos e Desconto em `R$` / `%` no Pagamento (`/pos`)
- **Status: CONCLUÍDO (2026-11-28). PR #40 mergeado na `version-2` (`d215bcc`) e Issue #31 encerrada.**
- Branch `fix/issue-31-payment-exact-cents-discount` (a partir da `version-2`).
- **Pente Fino Geral & Roteiro de Prioridades (`docs/`):**
  - Mapeadas todas as 45 funcionalidades da aplicação em 8 módulos nos arquivos `docs/PENTE_FINO_PDV_URY_EDITAVEL.pdf` (19 páginas com 91 campos AcroForm), `docs/PENTE_FINO_PDV_URY_INTERATIVO.html` e `docs/PENTE_FINO_PDV_URY.md`, além do roteiro visual `docs/ROTEIRO_ISSUES_PRIORIDADE.pdf` (e `.md`).
  - Criadas as issues **#31 a #39** no GitHub (`joaoperaf/PDV-URY`) cobrindo regras financeiras, fluxo de venda em 1 tela no PDV, unificação de cardápio PDV + WhatsApp, varredura 100% PT-BR, limpeza de cadastros, Dashboard, KDS único, iFood no painel e relatórios.
- **Correção de Centavos Exatos (`ury/ury/hooks/ury_pos_invoice.py`, `ury/ury_pos/api.py`, `ury/ury/doctype/ury_order/ury_order.py`, `pos/src/lib/invoice-api.ts`, `pos/src/pages/Orders.tsx`, `pos/src/components/PaymentDialog.tsx`):**
  - Definido `doc.disable_rounded_total = 1` nos hooks `before_insert`/`validate` de `POS Invoice` e em `make_invoice`, impedindo que o ERPNext arredonde centavos (ex.: `R$ 34,90` para `R$ 35,00`).
  - Removido `Math.round` / `Math.ceil` de `PaymentDialog.tsx`, `Orders.tsx` e `getCombinedOrderTotals` em `invoice-api.ts`, eliminando o ajuste artificial de arredondamento e exibindo valores exatos em 2 casas decimais.
- **Desconto em `R$` e `%` + Correção de Payload (`PaymentDialog.tsx`, `ury_order.py`, `i18n/locales/*.json`, `ury/translations/*.csv`):**
  - Adicionado seletor acessível (`role="group"`, `aria-pressed`) alternando entre **Valor (`R$`)** e **Percentual (`%`)** no `PaymentDialog`, aceitando vírgula ou ponto decimal e validando teto de `100%` ou subtotal do pedido.
  - Corrigido o envio/tratamento em `make_invoice`: agora suporta separadamente `additionalDiscount` (`%`) e `additionalDiscountAmount` (`R$`) com validação de perfil e role no servidor (antes `PaymentDialog` enviava o valor calculado em `R$` no parâmetro percentual `additionalDiscount`), além de limpar descontos anteriores quando removido.
  - Adicionados testes unitários em `TestMakeInvoiceExactCentsAndDiscount` (`ury/ury/doctype/ury_order/test_ury_order.py`).

### [2026-11-27] — Issues #5 + #16 + parte `/ury` da Issue #11 e responsividade no Dashboard Gerencial (`/ury`)
- **Status: CONCLUÍDO (2026-11-27). Validado manualmente pelo usuário; PR #30 mergeado na `version-2` (`3a7976c`), issues #5 e #16 fechadas e repositório local de volta na `version-2` limpa.** (A issue #11 segue aberta apenas para `self-order`.)
- Branch `feat/dashboard-analytics-ux` (a partir da `version-2`).
- **Backend de Analytics e Alertas Operacionais (`ury/ury/api/dashboard.py`, `ury/api/dashboard.py`, `frontend/src/services/dashboard.ts`):**
  - Substituídos os stubs zerados/vazios por consultas SQL reais parametrizadas por filial (`branch`) e janela temporal (`today`, `7d`, `30d`), com cálculo de variação percentual (`sales_delta_pct`, `orders_delta_pct`, `aov_delta_pct`) frente ao período imediatamente anterior (`vs. ontem`, `vs. 7 dias anteriores`, `vs. 30 dias anteriores`) e aplicação efetiva do filtro de filial também em `get_recent_transactions`.
  - Criado `get_dashboard_alerts` focado na operação de delivery: detecta comandas atrasadas no KDS, pedidos em aberto (`Draft`) há mais de 20 minutos, turnos de caixa abertos de dias anteriores e pedidos iFood pendentes de mapeamento de catálogo, cada um com ação direta (`Abrir Cozinha (KDS)`, `Revisar Pedidos`, `Abrir PDV`, `Ver Agregadores`).
  - Removida a supressão silenciosa de falhas em `dashboardService`, propagando mensagens tratadas via `parseFrappeError` para permitir recuperação por seção sem recarregar a página.
- **Reorganização Operacional e Analytics Reativados (`DashboardPage.tsx`, `KPIGrid.tsx`, `AnalyticsCharts.tsx`, `ReportWidgets.tsx`):**
  - Hierarquia orientada a decisão (#16): **1) Alertas acionáveis** no topo (ou faixa de confirmação quando sem pendências), **2) Indicadores do período** com comparativo anterior + **Fila Operacional Agora** (chapa + contas abertas), **3) Gráficos operacionais reativados** (#5: Evolução de Vendas/Pedidos com alternância Receita/Pedidos, Canais de Venda e Delivery com participação `%` e ticket médio, Horários de Maior Movimento destacando pico, Produtos Mais Vendidos e Meios de Pagamento) e **4) Movimentações Recentes do PDV**.
  - Estados independentes de loading (skeletons), erro (`StateMessage` + `Tentar novamente`) e vazio por seção (incluindo atalho de 1 clique `Ver últimos 30 dias` quando `Hoje` ainda não possui vendas faturadas).
- **Shell Responsivo e Estados Padronizados em `/ury` (`DashboardLayout.tsx`, `Header.tsx`, `Sidebar.tsx`, `Footer.tsx`, `App.tsx`, `RoleGuard.tsx`, `AuthGuard.tsx`):**
  - Sidebar convertida em coluna fixa apenas em desktop (`>= 1024px`) e gaveta lateral acessível (`role="dialog"`, `Escape`, backdrop) em tablet/mobile, acompanhada de seletor global de filial no `Header.tsx` e rodapé responsivo unificado.
  - Substituídos emojis (`⚠️`, `🔒`), texto em inglês (`Loading…`) e redirecionamento indevido para o setup wizard em falhas transitórias por estados padronizados com `StateMessage` e ações de recuperação.
- **Validação:** `py_compile`, `yarn build` em `frontend/` (publicado em `ury/public/ury` e `ury/www/ury.html`, `0` erros TypeScript nos 12 arquivos alterados), `git diff --check`, `impeccable detect` (`0` alertas nos 11 arquivos TSX) e inspeção em Chrome headless nas larguras `1280x950`, `820x1180` e `390x844` (sem overflow horizontal, gaveta mobile validada e falha simulada de gráficos recuperada via `Tentar novamente` sem reload).

### [2026-11-27] — Issue #2 + parte KDS da Issue #11 e responsividade em `/pos/kitchen` e `/mosaic`
- **Status: CONCLUÍDO (2026-11-27). Validado manualmente pelo usuário; PR #29 mergeado na `version-2` (`f8bcac2`), issue #2 fechada e repositório local de volta na `version-2` limpa.** (A issue #11 segue aberta apenas para `/ury` e `self-order`.)
- Branch `feat/kds-states-responsive` (a partir da `version-2`).
- **Correção de Socket.io em tempo real no ambiente local (`ury/ury/api/ury_kot_display.py`, `pos/src/lib/realtime.ts`, `mosaic/src/components/kot.vue`):**
  - `get_site_name` passa a retornar também `socketio_port` do `common_site_config.json`; quando o frontend roda em porta direta do `bench serve` (`:8000`, fora de `80`/`443`), o cliente Socket.io conecta automaticamente na porta dedicada (`:9000`), ativando `Tempo real ativo` tanto em `/pos/kitchen` quanto em `/mosaic/<setor>` sem quebrar ambientes com proxy reverso Nginx.
- **KDS Integrado no PDV (`pos/src/pages/Kitchen.tsx`, `ScreenSizeProvider.tsx`, `Footer.tsx`, `i18n/locales/*.json`):**
  - Rota `/pos/kitchen` liberada do bloqueio `< 1024px` em `ScreenSizeProvider.tsx` e internacionalizada nos 4 idiomas (`pt-BR`, `en`, `fr`, `ar`), incluindo rótulos de navegação em `Footer.tsx`.
  - Aplicados skeletons estruturais no carregamento inicial (`aria-busy`), estados padronizados via `StateMessage` diferenciando falha de API, dispositivo offline, filtro de canal vazio (`Mostrar todos os canais`) e fila sem comandas, além de indicador em tempo real no topo e banner recuperável (`Reconectar agora` / `Tentar novamente` sem recarregar a página).
  - Reforçados badges textuais explícitos (`EM PREPARO`, `ATRASADO`, `MODIFICADO`, `CANCELADO`, `CANCEL. PARCIAL`, `DESPACHADO`), `motion-safe:animate-pulse`, números tabulares (`tabular-nums`), itens marcáveis por teclado (`role="checkbox"`, `aria-checked`, `min-h-11`, persistência em `localStorage`) e ícones SVG consistentes.
- **KDS Standalone Mosaic (`mosaic/src/App.vue`, `Header.vue`, `ProductionDashboard.vue`, `ProductionCard.vue`, `kot.vue`):**
  - `ProductionDashboard.vue` e `ProductionCard.vue`: adicionados skeletons de carregamento, estados explícitos de erro/sessão/offline com `Tentar novamente` e `Fazer login`, estado vazio distinto de falha, banner de sincronização degradada, card semântico `<button>` acessível por teclado com explicação quando inativo e substituição de emoji (`🍳`) por ícone SVG.
  - `kot.vue` e `Header.vue`: botão de atualização no cabeçalho sincroniza via evento `mosaic:refresh` sem recarregar a página inteira; adicionados indicador de saúde de rede/socket, reconexão idempotente com fallback de polling quando o socket cai, estados padronizados de loading/erro/vazio, alertas de atraso com SVG + badge `ATRASADO` (sem depender de emoji `⚠️` ou cor isolada), correção do hook Vue 3 `unmounted()`, remoção do `.bg-gray-100` global não escopado e empilhamento responsivo em `< 640px` sem overflow do Masonry.
- **Validação:** `py_compile`, JSON dos 4 locales, `tsc --noEmit`, `yarn build` em `pos/` e `mosaic/` (publicados em `ury/public/pos`, `ury/www/pos.html`, `ury/public/mosaic` e `ury/www/mosaic.html`), `git diff --check`, `impeccable detect` (`0` alertas nos 7 arquivos de UI) e inspeção visual em Chrome headless nas larguras `1280x800`, `820x1180` e `390x844` (estados vazio, offline, erro 500 -> recuperação por `Tentar novamente` sem reload e cards atrasado/modificado/cancelado sem overflow horizontal).

### [2026-11-26] — Issue #3 (Pagamento) + Issue #11 e responsividade em Pedidos (`/pos/orders`)
- **Status: CONCLUÍDO (2026-11-26). Validado manualmente pelo usuário em `/pos/orders`; PR #28 mergeado na `version-2` (`a28091f`), issue #3 fechada e repositório local de volta na `version-2` limpa.** (A issue #11 segue aberta para aplicar estados padronizados nas demais superfícies: KDS, painel `/ury` e `self-order`.)
- Branch `feat/pos-payment-orders-ux` (a partir da `version-2`).
- **Issue #3 (`pos/src/components/PaymentDialog.tsx`):**
  - Associados `<label htmlFor>` e `id` em todas as formas de pagamento e no campo de desconto percentual, além de `<DialogTitle>` vinculado ao `aria-labelledby` do modal e `aria-label` no botão fechar.
  - Foco inicial direcionado automaticamente ao campo principal de pagamento ao abrir o modal, bloqueio de fechamento acidental (`Escape`/backdrop) durante processamento e retorno previsível do foco ao botão `Pagamento` ao fechar.
  - Prevenção e anúncio acessível de erros: validação separada para desconto (`aria-invalid`, `aria-describedby`, `role="alert"` + botão `Remover`) e para valores de pagamento (bloqueio de negativos, alerta de valor faltante `Faltam ...`, cálculo de `Troco: ...` com contraste WCAG AA corrigido e botão primário desabilitado enquanto insuficiente).
- **Issue #11 no PDV + polimento e responsividade de `/pos/orders` (`Orders.tsx`, `OrderStatusSidebar.tsx`, `ScreenSizeProvider.tsx`, `orders-slice.ts`):**
  - Substituídos textos hardcoded em inglês (`Failed to load orders`, `Failed to load order details`, `Qty:`, `Table`, datas `en-US` e `aria-label`s) por chaves i18n (`pt-BR`, `en`, `fr`, `ar`), `parseFrappeError` e componente compartilhado `StateMessage` com ações de recuperação (`Tentar novamente`, `Limpar busca` e `Atualizar lista`).
  - Tornada a tela `/pos/orders` responsiva e isenta do bloqueio `< 1024px`: barra horizontal de status em mobile (`< md`), sidebar ajustada sem truncar `Pagos Recentemente`, cards de pedido operáveis por teclado (`role="button"`, `tabIndex={0}`, `Enter`/`Space`, `aria-pressed`) e painel de detalhe convertido em drawer lateral no tablet e bottom sheet no mobile (com botão fechar distinto do ícone `Ban` de cancelar pedido, `Escape` e restauração de foco ao card).
- **Validação:** `tsc --noEmit`, `yarn build` (publicado em `ury/public/pos` e `ury/www/pos.html`), `git diff --check`, `impeccable detect` (`0` alertas) e inspeção visual em Chrome headless nas larguras `1280x800` (desktop), `820x1180` (tablet) e `390x844` (mobile) sem overflow horizontal.

### [2026-11-25] — Issue #23: padronização de ícones SVG e microinterações (`static-menu/`)
- **Status da trilha do cardápio (#19 a #23): CONCLUÍDO (2026-11-25). Todas validadas manualmente pelo usuário em `/menu`; PR #27 mergeado na `version-2` (`d1baeee`) e issues #19, #20, #21, #22 e #23 fechadas (junto com #17 e #18 já encerradas). Repositório local de volta na `version-2` limpa.**
- Branch `feat/issue-23-menu-microinteractions` (a partir da `feat/issue-22-menu-states`). Substituídos todos os caracteres Unicode isolados de interface (`⌕`, `×`, `+`, `−`, `→`) por ícones SVG de traço uniforme (`uiIcons` + cabeçalho/busca/ sacola flutuante/CTA WhatsApp).
- Transições suaves e rápidas aplicadas na gaveta do pedido (slide lateral no desktop e bottom sheet no mobile com saída mais rápida que entrada), no backdrop, no popup de personalização e no botão flutuante `Ver pedido`, com gerenciamento de `inert` e restauração automática de foco ao abrir/fechar.
- Feedback imediato sem atrasar a tarefa: destaque `.just-added` na linha recém-incluída/editada da sacola, rótulo contextual `Salvar alterações` ao editar, realce `.has-count` em adicionais selecionados, feedback tátil de clique (`:active`) e anúncio acessível em `#live-feedback` (`aria-live="polite"`).
- Caminho dedicado para `prefers-reduced-motion: reduce`: remove deslocamentos espaciais e animações contínuas preservando feedbacks visuais de cor, borda e estado. Alterações espelhadas em `ury/public/static-menu/` e `ury/www/menu.html`, e fluxo validado manualmente pelo usuário em `/menu`.

### [2026-11-25] — Issue #22: estados de carregamento, erro, vazio e pedido enviado (`static-menu/`)
- Branch `feat/issue-22-menu-states` (a partir da `feat/issue-21-menu-checkout`). Estados do cardápio padronizados com ícones SVG de traço uniforme, badges textuais (sem depender apenas de cor) e ações claras de recuperação:
  - **Loading estável:** skeletons para categorias e cards no HTML inicial e em `renderLoadingState()`, mantendo a geometria estável com `aria-busy`.
  - **Erro de carregamento:** estado `role="alert"` com explicação clara e botão `Tentar novamente` que refaz `loadMenu()` sem recarregar a página.
  - **Busca/filtro vazio e cardápio sem itens:** mensagens contextuais informando o termo/categoria pesquisado com ação `Limpar busca e filtros` (e estado dedicado quando não há itens `available`).
  - **Carrinho vazio:** substituído emoji isolado por ícone SVG consistente e ação `Explorar cardápio` retornando o foco para a busca.
  - **Confirmação pós-envio:** cartão `#order-sent-banner` (`role="status"`) exibido no painel ao abrir o WhatsApp, orientando a confirmar o envio na conversa, com link direto `Abrir WhatsApp novamente` e botão `Iniciar novo pedido`. Alterações espelhadas em `ury/public/static-menu/` e `ury/www/menu.html`, e fluxo validado manualmente pelo usuário em `/menu`.

### [2026-11-25] — Issue #21: reorganização visual e acessibilidade do checkout (`static-menu/`)
- Branch `feat/issue-21-menu-checkout` (a partir da `feat/issue-20-menu-sections`). Formulário do carrinho reorganizado em grupos semânticos (`<fieldset>`/`<legend>`): **Seus dados**, **Entrega ou retirada**, **Pagamento e observações**, com `<label>` visível em todos os campos e indicação explícita de campos obrigatórios (`*`) e opcionais.
- Seleção de tipo de pedido convertida em controle segmentado (`Entrega` / `Retirada no balcão`), ocultando o endereço e exibindo orientação de balcão quando retirada está ativa (além de ajustar o rótulo `Cartão na entrega` / `Cartão na retirada`).
- Adicionados validação acessível (`aria-invalid`, `aria-describedby` e mensagens `role="alert"` com foco automático no primeiro campo pendente), bloco dinâmico **Resumo antes de enviar** (`#checkout-summary`) e CTA explícito **Abrir WhatsApp e enviar pedido** com ícone SVG e texto de apoio. Alterações espelhadas em `ury/public/static-menu/` e `ury/www/menu.html`, e fluxo validado manualmente pelo usuário em `/menu`.

### [2026-11-25] — Issue #20: seções e categorias do cardápio estático (`static-menu/`)
- Branch `feat/issue-20-menu-sections` (a partir da `feat/issue-19-menu-cart`). Corpo do cardápio organizado em seções editoriais semânticas (`<section>` com título `<h2>`, subtítulo conciso, ícone SVG de traço uniforme e contagem de opções) para **Hambúrgueres**, **Entradas** e **Bebidas**, além de suporte nativo à seção/filtro **Mais pedidos** quando houver itens com `"featured": true` no `menu.json` (documentado em `static-menu/README.md`).
- Grade de produtos ajustada para `repeat(auto-fill, minmax(260px, 1fr))` para evitar cards esticados em seções com 1 ou 2 itens; adicionado indicador `X no pedido` nos cards já presentes na sacola.
- Navegação de categorias refinada: ícones SVG consistentes + contadores tabulares por categoria, foco preservado na seleção por teclado, suporte a setas (`ArrowLeft`/`ArrowRight`/`ArrowUp`/`ArrowDown`/`Home`/`End`), faixa horizontal sticky estendida até `860px` (cobrindo tablet e mobile) com rolagem automática do chip ativo e botão `Limpar filtros` no estado vazio de busca/categoria.
- Contraste ajustado para passar sem alertas de contraste/texto pequeno no detector visual, alterações espelhadas em `ury/public/static-menu/` e `ury/www/menu.html`, e fluxo validado manualmente pelo usuário em `/menu`.

### [2026-11-25] — Issue #19: carrinho do cardápio estático (`static-menu/`)
- Branch `feat/issue-19-menu-cart`. Carrinho já tinha imagem/nome/preço, rodapé fixo com total + CTA WhatsApp; refinado: categoria, ponto da carne, adicionais (chips `2x Bacon`) e observação em linhas separadas (antes saíam coladas); quebra de texto longo; estado vazio com ícone, texto e botão "Ver cardápio"; formulário oculto e CTA desabilitado com carrinho vazio; `prefers-reduced-motion`.
- Validado com Chrome headless (desktop 1280 / mobile 390) e manualmente pelo usuário em `/menu`, sem overflow horizontal, inclusive com observação longa e 3 adicionais. Servir com `python3 -m http.server 8080` em `static-menu/`.
- Corrigido o cálculo/edição de adicionais e envio ao WhatsApp (`static-menu/app.js`, sincronizado em `ury/public/static-menu/`): o item no carrinho agora preserva seu `id` e `price` base originais, calculando preço unitário e total da linha via `rowUnitPrice`/`rowTotal` (`item.price + adicionais`), eliminando a soma duplicada ao clicar em `Editar` (e permitindo voltar ao preço base ao remover adicionais) e incluindo ponto da carne, adicionais e observações de cada item na mensagem enviada ao WhatsApp.

### [2026-11-03] — Issue #1: painel do pedido responsivo no PDV
- **Status: CONCLUÍDO (2026-11-25). Validado visualmente em 1280/820/390px e manualmente pelo usuário; PR #26 mergeado na `version-2` e issue #1 fechada.** Pendentes não bloqueantes: busca do cabeçalho estreita e rótulos do rodapé truncados no mobile; `ProductDialog` e foco do painel não testados em navegador.
- Correções da validação (2026-11-25): `POS.tsx` raiz `flex-1` → `h-full` (layout não preenchia a altura em tablet/desktop, deixando faixa cinza); grade do cardápio agora `repeat(auto-fill,minmax(10rem,1fr))` (cards ficavam espremidos a 1280px por causa do painel fixo); `OrderTypeSelect` com `flex-wrap` (tipos de pedido cortados). Sem overflow horizontal nas 3 larguras; drawer (tablet) e bottom sheet (mobile) abrem com total/Enviar Pedido visíveis.
- Testes visuais feitos com Chrome headless (puppeteer-core) e usuário de teste `claudeclaudinho@gmail.com` (precisa de role URY, linha na tabela Users da Branch e em Applicable for Users do POS Profile).
- `OrderPanel`: fixo à direita em desktop (≥1024px), drawer lateral em tablet (md) e bottom sheet em mobile. Props `isOpen`/`onClose`; fecha por X, clique no fundo ou Esc; foco vai ao painel ao abrir e volta ao botão de origem ao fechar. z-index (`z-40` fundo / `z-[45]` painel) fica acima do `Footer` (`z-30`).
- `POS.tsx`: `pe-96` virou `lg:pe-96`; barra de resumo (itens + total + botão do pedido) no fluxo, acima do Footer, visível só < lg; faixa horizontal de categorias (`< md`) substitui a sidebar.
- `Sidebar`: oculta < md (`hidden md:flex`, `md:w-52 lg:w-64`); `getCategoryLabel` agora é exportado.
- `Header`: padding/margens menores < md; nome do usuário e atalho ⌘K ocultos < md.
- `Footer`: itens distribuídos igualmente em telas pequenas, rótulos menores e truncados, altura mínima 44px.
- `OrderPanel` (carrinho): botões +/−/editar/remover com 40px < lg (32px desktop); linha do item quebra em telas estreitas.
- `ScreenSizeProvider`: rota `/pos` isenta do bloqueio "Desktop Only" < 1024px (`/orders` e `/kitchen` seguem bloqueadas).
- i18n: nova chave `common.close` (pt-BR, en, fr, ar).
- Validado apenas: `tsc --noEmit` e `yarn build`. **NÃO foi validado visualmente** — o último teste manual do usuário ainda apontava que a tela "só diminuía"; os ajustes de categorias/footer/carrinho foram feitos depois e não foram testados.
- **Atenção:** o build servido é `ury/public/pos` (ignorado pelo git). Após qualquer alteração, rodar `yarn build` em `pos/` e recarregar com Ctrl+Shift+R.

#### Histórico dos passos da issue #1 (já concluídos)
1. Testar `/ury/pos` em 1280px (desktop), 820px (tablet) e 390px (mobile) e anotar o que ainda está inutilizável.
2. Ajustar o que falhar. Candidatos conhecidos: `ProductDialog`, cards do cardápio (botão de opções `min-h-8`), filtros rápidos, `OrderTabs`/`OrderTypeSelect` em telas estreitas.
3. Conferir critérios de aceite da issue: carrinho visível sem sobrepor menu (desktop), drawer (tablet), painel inferior sem overflow horizontal (mobile), total/finalizar sempre alcançáveis, foco ao abrir/fechar.
4. Atualizar esta entrada, commitar, abrir PR para `version-2` e fechar a issue #1.
5. Fora do escopo desta issue: `Orders.tsx` ainda usa `w-96 fixed` / `pe-96`; `/orders` e `/kitchen` seguem bloqueadas < 1024px.

### [2026-11-03] — iFood: base de polling implementada
- Criados os DocTypes singleton `iFood Settings` e `iFood Event Log`.
- Implementado o cliente backend OAuth Client Credentials, com `Client Secret` protegido por campo `Password` e token armazenado somente no cache do Frappe.
- Implementado polling em `GET /order/v1.0/events:polling` e ACK em `POST /order/v1.0/events/acknowledgment`, usando o header opcional `x-polling-merchants`, com execução agendada a cada minuto.
- Eventos são persistidos de forma idempotente antes do ACK em `POST /order/v1.0/events/acknowledgment`, permitindo reprocessar ACKs sem duplicar registros.
- Ainda não há criação de POS Invoice, confirmação do pedido ou envio ao KDS; esta etapa é somente o inbox confiável de eventos.
- Corrigida a normalização dos timestamps ISO do iFood para o formato aceito pelo MariaDB. O teste local recebeu e confirmou 2 eventos de teste; o scheduler continua executando sem erros.
- Criado o DocType `iFood Order` para armazenar cada pedido uma única vez, com payload completo, identificadores, tipo, status e timestamps.
- O polling agora consulta `GET /order/v1.0/orders/{orderId}` para eventos pendentes, salva os detalhes e marca o evento como `Processed`; falhas ficam registradas no próprio evento.
- Validada a busca dos detalhes dos pedidos de teste: 4 pedidos iFood foram armazenados e os 6 eventos correspondentes ficaram `Processed`.
- Analisado o payload real: itens usam `externalCode`, adicionais aparecem aninhados em `options`/`customizations`, e pedidos de teste podem estar pré-pagos online. Criado o DocType `iFood Item Mapping` para vincular códigos do catálogo iFood aos itens ERP antes da criação da POS Invoice.
- O `iFood Order` agora calcula `mapping_status`: pedidos com códigos desconhecidos ficam `Pending Mapping`; quando todos os códigos estiverem vinculados, passam a `Ready to Import`. Os códigos pendentes ficam visíveis no campo `unmapped_codes`.
- A classificação foi aplicada aos 4 pedidos de teste atuais, sem criar faturas incorretas. O próximo passo é preencher os mapeamentos do catálogo de teste ou implementar a importação automática do catálogo real.
- Para o teste ponta a ponta, foram criados mapeamentos temporários `1334 -> Burguinho` e `8849 -> Burger`; os adicionais permanecem nas observações da comanda, não viram estoque fictício.
- Implementada a importação automática dos pedidos `Ready to Import`: cria uma `POS Invoice` Draft do tipo `Aggregators`, registra o pagamento iFood online sem cobrança local e gera o KOT. O pedido de teste `1877` criou `AGG-00003` e `KOT-URY-00007`, em `Ready For Prepare`.
- O polling agora executa também a importação automática após buscar os detalhes; pedidos sem mapeamento continuam bloqueados.
- Validados `py_compile`, JSON dos DocTypes, `git diff --check`, migração/reload dos DocTypes no site `ury.localhost` e execução do polling autenticado.
- Implementado o primeiro retorno de status ao iFood: ao marcar um KOT de uma POS Invoice com `custom_aggregator_id` como `Served`, o backend chama `POST /order/v1.0/orders/{orderId}/readyToPickup`.
- O resultado da sincronização é gravado em `iFood Order` (`external_status`, `last_sync_status`, `last_sync_error` e `last_synced_at`), com proteção contra reenvio de `READY_TO_PICKUP` e registro explícito de falhas.
- Validado no pedido de teste `2128`: KOT `KOT-URY-00008` foi servido e o iFood respondeu com sucesso; o pedido ficou `READY_TO_PICKUP`.
- Implementada confirmação automática após a importação da POS Invoice (`POST /order/v1.0/orders/{orderId}/confirm`), com proteção contra reenvio e registro de falhas.
- Eventos recebidos pelo polling agora atualizam o `external_status` do `iFood Order`, incluindo cancelamentos (`CAN -> CANCELLED`), sem cancelar automaticamente a venda local antes de definir a política financeira.
- Política de cancelamento definida: pedidos iFood em rascunho são cancelados automaticamente; pedidos já enviados ao KDS cancelam a venda e os KOTs; faturas submetidas são canceladas pelo fluxo padrão do ERPNext; todos os casos geram registro e alerta para usuários com papel `URY Admin` ou `System Manager`.
- Implementado `cancel_local_ifood_order`, acionado por eventos `CAN` e por pedidos já recebidos como `CANCELLED`; o status local passa a `Cancelled` e o pedido não é importado quando o cancelamento chega antes da criação da fatura.
- Validados `py_compile`, JSON do DocType, `git diff --check`, reload do DocType e polling autenticado após a alteração.

### [2026-11-03] — Roteamento automático de novos produtos para o KDS
- Corrigida a geração de KOT para que itens cujo grupo ainda não esteja cadastrado em uma unidade de produção sejam encaminhados automaticamente à cozinha padrão da filial.
- O pedido continua registrando um aviso de configuração, mas não deixa mais o produto fora do KDS silenciosamente.
- Validada a sintaxe do backend e o `git diff --check`.

### [2026-11-03] — Aba de pedidos cancelados
- Adicionada a aba **Cancelados** em `/pos/orders`, logo abaixo de **Pagos Recentemente**.
- A lista consulta `POS Invoice` com status `Cancelled` e exibe o motivo do cancelamento no detalhe.
- Validado o build do POS, a sintaxe do backend e o `git diff --check`.

### [2026-11-01] — Auditoria de UI/UX do PDV com UI Taste e Uizze UI
- Realizada análise somente leitura das superfícies `/pos`, `/pos/kitchen`, `/mosaic`, `/ury` e `/order`, com foco em fluxo de venda, KDS, painel gerencial, acessibilidade, responsividade, estados e consistência visual.
- Principais prioridades identificadas: tornar a adição/edição de itens explícita no PDV (sem depender de duplo clique), substituir o painel de pedido fixo por comportamento responsivo, completar estados de erro/empty/retry do KDS e painel, e reativar visualizações analíticas úteis no dashboard.
- Nenhum código de produto foi alterado nesta auditoria; alterações locais pré-existentes foram preservadas.
- Criadas 9 issues no fork `joaoperaf/PDV-URY`, priorizadas de P1 a P3, cobrindo fluxo do PDV, responsividade, estados do KDS, analytics, acessibilidade de pagamento, touch targets, semântica do KDS, performance N+1 e consistência visual.
- Implementada a issue #9: removida a lógica de duplo clique do POS; cards agora têm ações semânticas separadas para `Adicionar` e `Opções`, com labels acessíveis e dica do carrinho atualizada. O build do POS passou; o lint dos arquivos alterados não tem erros, apenas warnings preexistentes de uso de elementos HTML nativos em `POS.tsx`.
- Criadas 7 novas issues de melhoria visual com UI Taste/Uizze UI: #13 (hierarquia do POS), #11 (estados visuais), #12 (leitura do KDS), #16 (dashboard operacional), #10 (cardápio digital), #14 (tipografia/densidade) e #15 (motion). A issue #8 existente continua sendo a base para tokens e linguagem visual compartilhada.
- Implementada a issue #13: o carrinho do POS ganhou resumo com contagem de itens, total com maior hierarquia tipográfica, botão de envio em tamanho destacado, ação de comentário com label acessível e feedback de quantidade nos cards do menu. Build e lint dos arquivos alterados passaram; inspeção visual em navegador ainda não foi realizada.
- Iniciada a issue #11 no POS: criado o componente compartilhado `StateMessage` em `packages/ui` e aplicados estados padronizados de erro, vazio e retry no carregamento do POS/cardápio, removendo o bloco de erro duplicado. Typecheck do `@ury/ui`, lint dos arquivos alterados, build do POS e `git diff --check` passaram; a issue permanece aberta para aplicar o padrão às demais superfícies.
- Retomado o `static-menu/` com foco em experiência mobile: carrinho convertido em bottom sheet, botão flutuante ocupa a largura útil com safe area, categorias e ações ganharam alvos de toque maiores, cards passaram a empilhar em telas estreitas, foco visível e estados ARIA foram reforçados. `node --check` e `git diff --check` passaram; inspeção visual em dispositivo/navegador ainda não foi realizada.
- Integrado o cardápio estático ao Frappe em `/menu`: os assets foram publicados em `ury/public/static-menu`, criada a página `ury/www/menu.html`, e os atalhos do painel/PDV passaram a abrir essa rota. A tela antiga sem QR em `/order` agora é clicável e direciona para o novo cardápio; build do `self-order`, rota local, JSON e script publicados foram validados.
- Ajustado o fallback de `/order` para redirecionar imediatamente para `/menu` quando não houver token de QR, tanto no bundle React quanto no HTML inicial, evitando que cache ou a mensagem antiga permaneçam visíveis. O fluxo com token continua carregando o autoatendimento.
- Refinado visualmente o cardápio digital: cabeçalho com eyebrow e busca destacada, introdução do menu com contagem de itens, categorias traduzidas e mais legíveis, cards com hierarquia de categoria/nome/descrição/preço, estados de foco e movimento reduzido, backdrop para fechamento do carrinho e checkout com ação mais evidente. As alterações foram publicadas em `/menu`; `node --check`, `git diff --check`, rota, assets e `menu.json` foram validados. Não houve captura visual real em navegador nesta etapa.
- Ajustado o carrinho lateral do cardápio: ao adicionar qualquer item, o painel abre automaticamente e permanece disponível para revisar quantidades e checkout; abertura, fechamento, backdrop e `aria-expanded`/`aria-hidden` agora usam o mesmo estado. Script publicado e validado com `node --check`.
- Adaptado o painel lateral do pedido seguindo a direção visual da referência Dribbble fornecida pelo usuário: drawer elevado com cantos amplos, cabeçalho de checkout, itens em blocos suaves, steppers compactos, área de dados separada e rodapé fixo com total e ação principal escura. Não foram inventadas imagens de produtos; o painel mantém os dados reais do menu. HTML/CSS/JS publicados em `/menu` e validações de script/diff/rota concluídas; inspeção visual real em navegador ainda não foi possível.
- Refeito o conteúdo do carrinho para o formato solicitado: cada item agora mostra imagem, nome, categoria, preço unitário, controle de quantidade e valor total da linha alinhado à direita. Imagens reais de referência culinária foram adicionadas ao contrato do `static-menu/menu.json`, reaproveitadas no cardápio e no drawer; os URLs responderam durante a validação. Alterações publicadas e `node --check`/`git diff --check` passaram.
- Criado o fluxo de personalização por produto no `static-menu`: o botão do card agora abre um card expandido na própria página, sem nova janela, com foto, descrição, ponto da carne para hambúrgueres, observações, adicionais de carne/bacon/cebola caramelizada/queijo, quantidade e subtotal em tempo real. O item só entra no carrinho após confirmação, preservando as especificações no resumo lateral. Fluxo publicado em `/menu`; `node --check`, rota e `git diff --check` passaram.
- Refinado o fluxo conforme feedback: qualquer clique no card do produto abre os detalhes; a personalização agora aparece como popup menor sobre o menu, com backdrop, animação curta, fechamento por `×`, clique fora e `Escape`. O popup mantém imagem, especificações e subtotal, sem abrir nova janela; alterações publicadas e validações de JavaScript/diff/rota concluídas.
- Corrigido o comportamento do popup ao alterar o ponto da carne: antes o `innerHTML` completo era recriado, reiniciando a animação e aparentando fechar/reabrir. Agora ponto da carne, adicionais e quantidade atualizam somente o estado visual e o subtotal, preservando popup, posição e foco. Script publicado e validado.
- Ajustado o fluxo de seleção rápida: os cards agora exibem `Adicionar`, que inclui o produto padrão diretamente no pedido; o clique em qualquer outra área do card continua abrindo o popup de personalização. O carrinho ganhou a ação `Editar`, que reabre as configurações do item e permite alterar ponto, adicionais, observações e quantidade. Fluxo publicado e validado com `node --check`/`git diff --check`.
- Adicionada quantidade individual aos adicionais no popup: cada opção agora possui controles `− / quantidade / +`, permitindo selecionar, por exemplo, 3 carnes ou 3 queijos. O subtotal considera a quantidade de cada adicional, e o carrinho preserva e exibe essas quantidades ao editar ou revisar o item. Script/CSS publicados e validações concluídas.
- Criadas as issues visuais #17 a #23 para o cardápio, priorizadas entre P1 e P3. Implementada e encerrada a #17: cabeçalho com hierarquia e acabamento refinados, cards com imagens maiores, preço/ação reorganizados, botão `Adicionar` com ícone e estados hover/focus mais consistentes. `node --check`, `git diff --check` e a rota `/menu` passaram.
- Corrigido overflow visual dos cards reportado pelo usuário: a grade agora respeita uma largura mínima adequada para o conteúdo, os textos podem quebrar sem invadir o card vizinho, e o conteúdo interno pode encolher corretamente. Ajuste publicado no CSS e validado com `git diff --check` e rota de assets.
- Reorganizada a navegação de categorias do cardápio: no desktop ela aparece como sidebar esquerda sticky, com estado ativo destacado e foco/hover consistentes; no mobile vira uma faixa horizontal rolável de chips com alvos de toque preservados. O filtro continua usando o mesmo estado e não houve duplicação de lógica. Estrutura/CSS publicados e validações de script, diff e rota concluídas.
- Atualizado somente o logo do cardápio digital com `Downloads/Foto/Logo Tipográfico Pericles Burger.png`, publicado em `static-menu/assets` e `ury/public/static-menu/assets`. Os dois arquivos ficaram com o mesmo SHA-256 e o asset servido em `/menu` foi validado; logos do restante do sistema não foram alterados.
- Redimensionado o novo logo do cardápio para o mesmo quadro do asset anterior (`1178×411`), ajustando o conteúdo visível com transparência e mantendo proporção. Os dois assets publicados têm o mesmo SHA-256; a imagem servida em `/menu` foi validada.
- Aumentada a apresentação do logo no cabeçalho do cardápio: largura máxima de `320px` no desktop e `280px` no mobile, com altura proporcional e sem alterar os demais logos do sistema. CSS publicado e validado na rota de assets.

### [2026-10-30] — Logo do dashboard atualizado
- Substituída somente a imagem do logo do cabeçalho do dashboard `/ury` em `frontend/src/components/layout/Header.tsx`.
- Atualizado `frontend/Public/logo-pericles-burger.png` com a nova arte tipográfica fornecida pelo usuário.
- Ajustado o enquadramento para compensar o espaço transparente da imagem quadrada, mantendo aproximadamente a dimensão visual padrão do cabeçalho.
- Reduzida a imagem interna de 74px para 56px para evitar o corte na parte superior do texto do logotipo.
- O build do frontend foi concluído com sucesso.
- Os logos do POS, KDS, cardápio digital e Frappe permanecem inalterados para validação gradual.

### [2026-10-30] — Ajuste de escala do logo do dashboard
- Atualizada a arte do dashboard com `Logotipo PERICLES Amarelo com Sublinhado.png`.
- Removidas as margens transparentes da imagem e ajustado o cabeçalho para 112px de largura por 40px de altura, evitando corte e mantendo o logo maior.
- O build do frontend foi concluído com sucesso; os demais logos permanecem inalterados.

### [2026-10-30] — Logo aplicado ao POS e KDS
- Aplicada a mesma logo aprovada em `pos/src/components/Header.tsx`, abrangendo o PDV e a tela de pedidos (`/pos/orders`), com asset em `pos/public/logo-pericles-burger.png`.
- Aplicada a mesma logo em `mosaic/src/components/Header.vue`, com asset em `mosaic/src/assets/logos/logo-pericles-burger.png`.
- Builds do POS e do KDS concluídos com sucesso; cardápio digital, POS legado e logos do Frappe permanecem inalterados.

### [2026-10-30] — Cardápio digital integrado ao POS
- Criado o endpoint público `ury.ury_pos.api.create_public_order`, que valida o cardápio ativo, cria/recupera o cliente e registra uma `POS Invoice` em estado `Draft`, sem pagamento confirmado.
- O checkout público continua abrindo o WhatsApp com o resumo do pedido, agora incluindo o número da fatura/pedido; a operação fica disponível na aba `Pedidos` do POS para confirmação e pagamento.
- O pedido público não gera baixa financeira nem KOT antes da confirmação no POS.
- Build do cardápio digital concluído com sucesso; o endpoint público também foi validado com rejeição correta de carrinho vazio.

### [2026-10-30] — Tradução das categorias do menu do POS
- Ajustados os rótulos exibidos na barra lateral do POS: `Beverages` → `Bebidas`, `Starters` → `Entradas` e `Main Course(s)` → `Hamburgers`.
- Os nomes internos das categorias permanecem inalterados para não afetar filtros, cardápio ou backend.
- Build do POS concluído com sucesso. O typecheck completo ainda aponta erros preexistentes em `PaymentDialog.tsx`, `ProductDialog.tsx`, `TableMergeDialog.tsx` e `Table.tsx`.

### [2026-10-30] — Novo cardápio estático econômico
- Criada a pasta `static-menu/` com HTML, CSS, JavaScript e `menu.json`, sem dependência do Frappe, Docker, banco de dados ou notebook ligado.
- O site oferece busca, categorias, carrinho, dados básicos do cliente e envio do pedido formatado para o WhatsApp.
- Copiada a logo aprovada para `static-menu/assets/logo-pericles-burger.png`; produtos e preços iniciais foram preenchidos com os itens atualmente retornados pelo cardápio local.
- A vitrine pública antiga foi desativada em `self-order/src/App.tsx` para acessos sem token; os fluxos internos com QR Code continuam preservados.
- Validados `node --check`, `git diff --check`, carregamento via servidor HTTP local e build do `self-order`.

### [2026-10-29] — Passo 5 (Etapa 1): Enxugamento para Operação 100% Delivery, KDS Integrado ao PDV e Cardápio Digital via WhatsApp (Antigravity)
- **Remoção de Mesas, Salões, Garçom e Dashboard Duplicado (`frontend/` e `pos/`):** Ocultados/removidos os módulos de Mesas (`Table`), Salões (`Room`), App de Garçom (`Captain`), contador de pessoas (`Pax`) na sacola, widgets de ocupação de mesas/garçons e o Dashboard duplicado dentro do `/pos` (mantendo apenas o Painel Principal em `/ury/dashboard`).
- **Menu Inferior Unificado (`/ury` e `/pos`):** Ativada e padronizada a barra inferior (`Footer.tsx`) tanto no Painel Principal (`/ury`) quanto no PDV (`/pos`), com o ícone de **Casinha (`Início` -> `/ury/dashboard`)** na 1ª posição, seguido de **PDV (`/pos/pos`)**, **Pedidos (`/pos/orders`)**, **Cozinha KDS (`/pos/kitchen`)** e **Cardápio Digital (`/order`)**.
- **Enxugamento de Relatórios (`/ury/reports`):** Removidos os 5 relatórios voltados a atendimento de salão/indústria (`employee-sales`, `employee-item-wise-sales`, `completed-work-orders`, `item-wise-purchase-history` e `daily-pnl` manual), mantendo os 12 relatórios essenciais de vendas, canais de delivery, ticket médio, horários de pico, produtos e clientes.
- **KDS Integrado na Barra do PDV (`/pos/kitchen`):** Criada a página [`pos/src/pages/Kitchen.tsx`](./pos/src/pages/Kitchen.tsx) acessível diretamente pelo menu inferior do PDV (`/pos`), permitindo acompanhar comandas em preparo e despachadas em tempo real sem sair do PDV.
- **Agregadores / Apps de Entrega (`AggregatorPage.tsx` e `ury/ury_pos/api.py`):** Corrigida a moeda de criação de Lista de Preços de `INR` para `BRL`, adicionados atalhos rápidos (`iFood`, `99Food`, `Rappi`, `WhatsApp`, `Aiqfome`), corrigido `getAggregatorItem` para herdar o cardápio ativo da loja com categorias/imagens e vincular automaticamente conta bancária padrão no `getAggregatorMOP`.
- **Cardápio Digital Compartilhável (`/order`):** Criado o endpoint público `ury.ury_pos.api.get_public_menu` e a vitrine digital [`self-order/src/layouts/PublicDigitalMenu.tsx`](./self-order/src/layouts/PublicDigitalMenu.tsx), permitindo compartilhar o link `/order` com clientes para montar a sacola (Delivery ou Retirada) e enviar o pedido formatado via WhatsApp.

### [2026-10-28] — Passo 4 Concluído: Tradução Completa para Português do Brasil (PT-BR) em 4 Etapas (Antigravity)
- **Etapa 1 (ERPNext Desk + PDV Principal `/pos`):** Configurado idioma padrão `pt-BR` no banco Frappe (`System Settings` e usuário `Administrator`), criado `pos/src/i18n/locales/pt-BR.json` com mais de 410 chaves traduzidas, registrado `pt-BR` como idioma padrão no i18next do PDV e formatador de moeda global em `packages/core/src/format.ts` (`pt-BR`, `R$`).
- **Etapa 2 (KDS Cozinha `/mosaic`, Autoatendimento `/order` e App Garçom Captain):** Traduzidos todos os componentes de KDS (`mosaic/src/`), Totem/QR Code/Tablet (`self-order/src/`) e interface mobile do garçom (`pos/src/captain/`).
- **Etapa 3 (Painel Gerencial, Wizard de Setup, Cadastros e 17 Relatórios `/ury`):** Traduzidos todos os schemas JSON, formulários dinâmicos, guardas de rota, páginas de cadastros do Dashboard e as 17 telas de relatórios gerenciais/DRE em `frontend/src/` e `packages/ui/src/components/data-table.tsx`.
- **Etapa 4 (Backend Frappe — DocTypes, Campos, Roles e Mensagens de API):** Criados `ury/translations/pt-BR.csv` e `ury/translations/pt.csv` com 646 traduções de DocTypes, campos, opções, permissões, scripts do Desk e mensagens de erro/validação do backend Python, além de internacionalizar os rótulos do DRE em `ury/ury/report_api/financial.py`.
- Todos os frontends recompilados, cache do Frappe limpo (`bench --site ury.localhost clear-cache`), branch `feat/traducao-ptbr` mesclada na `version-2` e tag `v0.3.0-ptbr` criada e enviada ao GitHub (`origin`).

### [2026-10-28] — Passo 3 Concluído: Subida do ERPNext v15 + URY no Docker, Build dos Frontends e Backup Automático (Antigravity)
- Atualizado Node.js em `/mnt/hd/tools/node` para `v22.14.0 LTS` (compatível com todas as dependências) e compilados todos os 5 frontends (`yarn install && yarn build`).
- Criados [`docker/docker-compose.yml`](./docker/docker-compose.yml) e [`docker/entrypoint-ury.sh`](./docker/entrypoint-ury.sh), subindo os containers `pdv-ury-mariadb`, `pdv-ury-redis-cache`, `pdv-ury-redis-queue` e `pdv-ury-frappe` com o site `ury.localhost` e os apps `frappe`, `erpnext` e `ury` instalados.
- Criado e testado o script [`scripts/backup-db.sh`](./scripts/backup-db.sh) e configurado cronjob automático a cada 4 horas salvando em `/mnt/hd/Backups/pdv-ury/`.
- Criada a tag `v0.2.1-docker-ready` e enviado tudo para o GitHub (`origin`).

### [2026-10-28] — Passo 2 Concluído: Docker em `/mnt/hd/docker`, Node/Yarn e Ferramentas (Antigravity)
- Instalado Node.js e Yarn em `/mnt/hd/tools/node` com caches globais apontando para `/mnt/hd/.cache/npm`, `/mnt/hd/.cache/yarn` e `/mnt/hd/.cache/corepack`.
- Criado e executado o script [`scripts/setup-docker-hd.sh`](./scripts/setup-docker-hd.sh), configurando `/etc/docker/daemon.json` com `"data-root": "/mnt/hd/docker"` e instalando `docker.io`, `docker-compose-v2`, `gh` e `rclone`.
- Autenticado GitHub CLI (`gh auth login`) e enviado commits + tag `v0.2.1-original` para `origin`.

### [2026-10-28] — Passo 1: Estruturação Inicial, Proteção do SSD e Protocolo Multi-LLM (Antigravity)
- Clonado o repositório `joaoperaf/PDV-URY` e movido fisicamente para `/mnt/hd/projetos/PDV-URY` (com symlink em `~/PDV-URY`) para poupar o SSD de 116 GB.
- Configurado remote `upstream` apontando para `https://github.com/ury-erp/ury.git`.
- Criada a tag `v0.2.1-original` no commit original do fork para permitir rollback seguro a qualquer momento.
- Criado este arquivo `HANDOFF.md` e atualizado o `AGENTS.MD` (além de instruções para Cursor/Copilot) com as regras de hardware (`/mnt/hd`), Git e passagem de bastão entre LLMs.

---

## 7. Próximos Passos Planejados
- [x] **Roteiro Pente Fino — 1º (#31):** Centavos exatos + desconto em `R$` e `%` no pagamento (`/pos`) — concluído e mergeado (PR #40).
- [x] **Roteiro Pente Fino — 2º (#32):** Venda rápida em 1 tela no PDV (*Cobrar e Enviar*, cliente balcão opcional, endereço/taxa no Delivery, ponto da carne, abertura só em dinheiro e chips de cancelamento) — concluído e mergeado (PR #41).
- [x] **Roteiro Pente Fino — 3º (#39):** Varredura final 100% PT-BR em pacotes compartilhados, PDV, Painel `/ury`, `/menu` e Backend Python — concluído e mergeado (PR #42).
- [x] **Roteiro Pente Fino — 4º (#33):** Cardápio Único Sincronizado (`/ury/menu` + `/pos` + WhatsApp `/menu`), adicionais, ponto da carne por categoria, pausa rápida e pré-pedido com WhatsApp/taxa da loja — concluído e mergeado (PR #44).
- [x] **Roteiro Pente Fino — 5º (#35):** Limpeza dos Cadastros: Loja, Regras do Caixa, Equipe (3 cargos + senha na hora + vínculo automático) e status de Backup — concluído e mergeado (PR #45).
- [x] **Roteiro Pente Fino — 6º (#34):** Dashboard direto ao ponto (filtro Ontem + data específica, fusão dos gráficos temporais, loja única limpa e restrição de `/app`) — concluído e mergeado (PR #46).
- [x] **Roteiro Pente Fino — 7º (#37):** KDS único (`/pos/kitchen`) com alerta sonoro + modo Tela Cheia e desativação/redirecionamento de módulos legados (`/mosaic`, `/urypos`, `/order`, Split/Merge e Checklist) — concluído e mergeado (PR #47).
- [x] **Roteiro Pente Fino — 8º (#36):** Credenciais e vínculo de produtos do iFood no painel (`/ury/aggregator`) — concluído e mergeado (PR #48).
- [x] **Roteiro Pente Fino — 9º e última etapa (#38):** 4 relatórios essenciais (`/ury/reports`) + cupom térmico Delivery (`80mm`/`58mm`) — concluído e mergeado (PR #50).
- [x] **Trilha do cardápio digital estático (Issues #17 a #23):** concluída, validada manualmente em `/menu` e mergeada na `version-2` (PR #27).
- [x] **Issue #1 (painel responsivo):** concluída e mergeada (PR #26).
- [x] **Issue #3 (acessibilidade e prevenção de erro no pagamento) + estados/responsividade de `/pos/orders` (parte POS da Issue #11):** concluídas, validadas manualmente e mergeadas na `version-2` (PR #28).
- [x] **Issue #2 + parte KDS da Issue #11 (`/pos/kitchen` e `/mosaic`):** concluídas, validadas manualmente e mergeadas na `version-2` (PR #29).
- [x] **Dashboard Gerencial (Issues #5 + #16 + parte `/ury` da Issue #11):** concluídas, validadas manualmente e mergeadas na `version-2` (PR #30).
- [x] **Pente Fino Final UI/UX (Issues `#51` a `#56`):** Trilha **P1, P2 e P3 100% concluída, validada e mergeada na `version-2`** (`#51` via PR #57, `#52` via PR #58, `#53` via PR #59, `#54` via PR #60, `#55` via PR #61 e `#56` — atalhos de teclado no Caixa/KDS, Ajuda Rápida in-app, proteção de `heldTabs` no Limpar Cache, script de sync do `/menu`, higiene da raiz e `PRODUCT.md` / `DESIGN.md`). *(As issues antigas `#4`, `#6`, `#7`, `#8`, `#10`, `#11`, `#12`, `#24` e `#25` já foram encerradas/absorvidas).*
- [x] **Cardápio estático econômico:** Criada a pasta `static-menu/`, independente do Frappe, Docker e banco de dados, com `menu.json` editável, carrinho no navegador e envio direto ao WhatsApp. A vitrine pública antiga em `/order` foi desativada para acessos sem token; fluxos internos com QR Code continuam preservados.
- [x] **Cardápio estático integrado:** Disponibilizado também em `/menu` dentro do Frappe, mantendo `/order` para fluxos antigos com QR Code e encaminhando acessos públicos sem token para o novo cardápio.
- [ ] **Cardápio digital — Issues #64–#69:** revisão manual aprovada e fontes sincronizados; integrar as alterações via PR/merge. Prosseguir depois com #70–#71.
- [ ] **Issue #71 — resumo acessível de erros no checkout `/menu`:** adicionada uma região focável com `role="alert"` que lista os erros atuais do checkout e links/botões para levar o foco ao campo correspondente; as mensagens individuais dos campos foram preservadas e o arquivo público foi sincronizado. Implementação na branch `fix/issue-71-checkout-error-summary`, sem commit e aguardando revisão.
- [x] **Passo 5 (parcial):** Substituído o logo do cabeçalho do dashboard `/ury` pela marca Péricles Burger, usando `frontend/Public/logo-pericles-burger.png`. O frontend foi recompilado com sucesso; os demais logos do sistema permanecem inalterados até validação visual.
- [x] **Passo 1:** Clonar projeto no HD (`/mnt/hd`), criar tag `v0.2.1-original` e configurar protocolo Multi-LLM (`HANDOFF.md` + `AGENTS.MD`).
- [x] **Passo 2:** Instalar e configurar o **Docker** apontando seu `data-root` para `/mnt/hd/docker` (preservando o SSD) + autenticar GitHub (`gh`).
- [x] **Passo 3:** Subir o ambiente Docker do Frappe/ERPNext v15 + URY, compilar frontends e configurar rotina automática de backup do banco de dados em `/mnt/hd/Backups/pdv-ury`.
- [x] **Passo 4:** Traduzir 100% do sistema (PDV, KDS Mosaic, Autoatendimento, Captain, Painel Gerencial, Wizard, 17 Relatórios e Backend Frappe) para Português do Brasil (`PT-BR`, tag `v0.3.0-ptbr`).
- [ ] **Passo 5:** Realizar a configuração inicial do restaurante (Péricles Burger) e iniciar novas customizações de regras de negócio / fluxo operacional.
- [ ] **iFood — próxima etapa:** validar um pedido de teste com `deliveredBy` iFood e confirmar eventos de retirada/conclusão. A entrega própria (`MERCHANT`) já foi validada ponta a ponta. OAuth com as credenciais salvas passou; `Merchant ID` ainda não está configurado. O retry automático/manual de callbacks/eventos e o feedback no KDS já estão implementados; credenciais ficam apenas no painel local.
