# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Operador de Caixa (`/pos` e `/pos/orders`):** trabalha sob pressão nos picos noturnos de atendimento lançando pedidos de balcão/retirada, delivery próprio e apps parceiros (iFood), alternando múltiplos pedidos em espera, cobrando em dinheiro/PIX/cartão e imprimindo cupons térmicos 80mm/58mm.
- **Cozinheiro e Expedidor (`/pos/kitchen`):** acompanha a fila de preparo em monitor ou tablet a até 2 metros de distância, confere ponto da carne e observações destacadas, marca itens preparados e despacha comandas por toque ou teclado numérico (`1..9`).
- **Gestor da Loja (`/ury`):** administra o cardápio único sincronizado, pausa itens esgotados, ajusta regras do caixa/impressão, gerencia equipe (3 cargos), acompanha vínculo/eventos do iFood e consulta os 4 relatórios essenciais da operação.
- **Cliente Final (`/menu`):** acessa o cardápio digital compartilhado no celular ou desktop, monta a sacola com ponto da carne, adicionais e observações rápidas em 2 etapas, e conclui o pré-pedido enviado ao WhatsApp da loja.

## Product Purpose

Centralizar toda a operação diária do **Péricles Burger** (venda rápida de balcão, delivery via WhatsApp, integração iFood, fila de cozinha KDS e fechamento financeiro) em um único sistema local, rápido, 100% em Português do Brasil (`R$`) e sem dependência de mensalidades SaaS externas para funcionar no balcão.

## Positioning

Diferente de ERPs genéricos de salão ou cardápios SaaS desconectados do caixa, o sistema opera **100% enxuto para Delivery e Retirada** sobre Frappe/ERPNext v15 local: um único cadastro de cardápio (`/ury/menu`) alimenta simultaneamente o PDV (`/pos`), a vitrine pública (`/menu` — que também pode ser publicada como site estático independente) e o mapeamento de catálogo do iFood (`/ury/aggregator`), convertendo pré-pedidos públicos em rascunhos prontos para conferência no caixa.

## Operating Context

- **Ambiente físico:** hamburgueria artesanal operando em máquina local Ubuntu Linux com dois discos físicos — SSD de 116 GB exclusivo para o SO (`/`) e HD de 1 TB (`/mnt/hd`) abrigando código, containers Docker, banco MariaDB e backups automáticos a cada 4 horas.
- **Periféricos e leitura:** uso combinado de tela sensível ao toque/mouse, atalhos rápidos de teclado no caixa (`F2`, `F4`, `Alt+1..9`, `Ctrl+K`), monitor KDS com alerta sonoro/modo escuro de alto contraste e impressora térmica USB/Rede via QZ Tray.
- **Resiliência offline/rede local:** fontes auto-hospedadas (`@fontsource-variable/inter`) sem chamadas bloqueantes a CDNs externos no PDV/painel, persistência de abas em espera (`posOrderTabsData`) no navegador do caixa e retenção da sacola/endereço do cliente no `/menu`.

## Capabilities and Constraints

- **Operação focada em Balcão/Retirada, Entrega Própria e iFood/Apps:** módulos legados de mesas, salões, garçom de salão, divisão de conta de mesa e telas antigas (`/urypos`, `/mosaic`, `/order` público sem token) foram ocultados ou redirecionados.
- **Moeda e idioma:** 100% Português do Brasil (`pt-BR`) com cálculo monetário exato em centavos (`R$`, `flt(..., 2)`), descontos em `R$` ou `%` e troco em tempo real.
- **Proteção de dados locais:** a limpeza de cache nos cabeçalhos de `/pos` e `/ury` preserva pedidos em espera (`heldTabs`) por padrão e solicita confirmação explícita quando há rascunhos abertos no terminal.
- **Sincronização do cardápio público:** alterações em `static-menu/` são espelhadas de forma determinística para `ury/public/static-menu/` e `ury/www/menu.html` via `scripts/sync-static-menu.sh` (`yarn sync-static-menu`).

## Brand Commitments

- **Identidade Péricles Burger:** presença unificada da marca no `/login`, `/pos`, `/ury`, `/pos/kitchen` e `/menu` utilizando a arte oficial (`logo-pericles-burger.png` / `logo-pericles-burger.webp`) e favicon dedicado (`favicon-pericles-burger.png`).
- **Fotografia fiel dos lanches:** fotos reais dos produtos exibidas sem filtros de cor, vinhetas ou recortes geométricos artificiais, com placeholders semânticos limpos quando um item ainda não possui foto.
- **Tom de voz:** direto, claro e prático para rotina real de cozinha, caixa e atendimento via WhatsApp — sem jargão contábil desnecessário nas telas operacionais.

## Evidence on Hand

- Logotipos e ícones oficiais em `static-menu/assets/logo-pericles-burger.webp`, `static-menu/assets/favicon-pericles-burger.png`, `pos/public/logo-pericles-burger.png` e `frontend/Public/logo-pericles-burger.png`.
- Catálogo inicial e estrutura pública em `static-menu/menu.json` e endpoint `ury.ury_pos.api.get_public_menu` / `create_public_order`.
- Scripts operacionais reais em `scripts/abrir-pdv.sh`, `scripts/backup-db.sh`, `scripts/setup-docker-hd.sh` e `scripts/sync-static-menu.sh`.
- Nenhum depoimento de terceiros, selo externo ou métrica promocional fictícia deve ser inventado em superfícies públicas ou internas.

## Product Principles

1. **Velocidade de pico acima de cerimônia:** ações recorrentes de caixa e cozinha devem ser concluídas em uma única tela ou tecla, sem passos intermediários desnecessários.
2. **Prevenção contra perda de pedido:** rascunhos locais, sacolas de clientes e comandas da cozinha nunca devem ser descartados silenciosamente por atualização, limpeza de cache ou oscilação momentânea de rede.
3. **Fonte única de verdade operacional:** preço, disponibilidade, foto, adicionais e ponto da carne vêm do mesmo cardápio central para evitar divergência entre WhatsApp, balcão e cozinha.
4. ** Clareza à distância e sob fadiga:** hierarquia visual, números tabulares e alertas de tempo/status priorizam leitura instantânea em turnos noturnos longos.

## Accessibility & Inclusion

- Contraste mínimo **WCAG 2.1 AA** (≥ 4,5:1 para textos e placeholders; ≥ 3:1 para elementos gráficos e títulos grandes) validado tanto no tema claro quanto no modo escuro compartilhado (`ury_theme_mode`).
- Alvos de toque operacionais com no mínimo **44×44 px** no PDV, KDS e cardápio digital móvel.
- Diálogos modais com captura de foco, fechamento por `Escape`, restauração de foco ao gatilho e bloqueio (`inert`) do plano de fundo no `/menu`.
- Respeito a `prefers-reduced-motion: reduce`, neutralizando deslocamentos espaciais e rotações contínuas sem ocultar mudanças de estado.
