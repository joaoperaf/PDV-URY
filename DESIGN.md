---
name: Péricles Burger (PDV-URY)
description: Sistema visual quente, tátil e de alta legibilidade para operação de hamburgueria artesanal (PDV, KDS, Gestão e Cardápio Digital).
colors:
  terracotta-grill: "#913f08"
  terracotta-bright: "#bd4f08"
  terracotta-dark-mode: "#e39754"
  mustard-amber: "#db8f00"
  cheddar-gold: "#f5b400"
  warm-paper: "#fffbf5"
  menu-paper: "#fffaf3"
  surface-card: "#ffffff"
  toasted-crumb: "#f5efe5"
  warm-line: "#e9ded3"
  espresso-ink: "#211a12"
  roasted-muted: "#665c52"
  night-canvas: "#0d1017"
  night-card: "#131720"
  kitchen-ready: "#047857"
  status-urgent: "#b91c1c"
typography:
  display:
    fontFamily: "'Inter Variable', Inter, sans-serif"
    fontSize: "2rem"
    fontWeight: 800
    lineHeight: 1.15
    letterSpacing: "-0.03em"
  headline:
    fontFamily: "'Inter Variable', Inter, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.02em"
  title:
    fontFamily: "'Inter Variable', Inter, sans-serif"
    fontSize: "1rem"
    fontWeight: 600
    lineHeight: 1.35
  body:
    fontFamily: "'Inter Variable', Inter, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "'Inter Variable', Inter, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "0.02em"
rounded:
  sm: "4px"
  md: "6px"
  lg: "8px"
  xl: "12px"
  card-public: "20px"
  pill: "999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  touch-min: "44px"
  order-panel: "384px"
components:
  button-primary:
    backgroundColor: "{colors.terracotta-grill}"
    textColor: "{colors.surface-card}"
    rounded: "{rounded.md}"
    padding: "10px 16px"
    height: "44px"
  button-outline:
    backgroundColor: "{colors.surface-card}"
    textColor: "{colors.espresso-ink}"
    rounded: "{rounded.md}"
    padding: "10px 16px"
    height: "44px"
  button-kds-serve:
    backgroundColor: "{colors.kitchen-ready}"
    textColor: "{colors.surface-card}"
    rounded: "{rounded.md}"
    padding: "12px 16px"
    height: "48px"
  chip-category-active:
    backgroundColor: "{colors.terracotta-grill}"
    textColor: "{colors.surface-card}"
    rounded: "{rounded.pill}"
    padding: "8px 16px"
    height: "40px"
  card-surface:
    backgroundColor: "{colors.surface-card}"
    textColor: "{colors.espresso-ink}"
    rounded: "{rounded.xl}"
    padding: "16px"
  kbd-hint:
    backgroundColor: "{colors.toasted-crumb}"
    textColor: "{colors.espresso-ink}"
    rounded: "{rounded.sm}"
    padding: "2px 6px"
---

# Design System: Péricles Burger (PDV-URY)

## Overview

**Creative North Star: "Balcão Artesanal de Alta Cadência"**

O sistema visual do **Péricles Burger** une o calor apetitoso de uma hamburgueria artesanal à precisão ergonômica de um terminal operacional de horário de pico. As superfícies fogem do cinza hospitalar de ERPs tradicionais usando papel creme quente, tinta café-expresso e acentos terracota de chapa selada e amarelo mostarda/cheddar herdados da marca oficial, enquanto mantêm disciplina rigorosa de contraste, alinhamento numérico tabular e alvos táteis generosos.

O sistema opera em duas atmosferas coordenadas: **Papel Artesanal Quente** (padrão claro para o cardápio público `/menu`, frente de caixa `/pos` diurno e gestão `/ury`) e **Chapa Noturna de Alto Contraste** (`ury_theme_mode = dark`, compartilhado entre `/login`, `/pos`, `/ury` e `/pos/kitchen` para turnos noturnos e leitura sem ofuscamento na cozinha). Filtros fotográficos artificiais, gradientes decorativos em texto, cartões aninhados sem função e sombras brutas sem difusão são rejeitados em favor de hierarquia tipográfica limpa e fotos reais dos produtos.

**Key Characteristics:**
- Paleta neutra aquecida (papel creme, migalha tostada e tinta expresso) sincronizada entre `/menu`, `/pos`, `/ury` e `/login`.
- Tipografia 100% auto-hospedada (`Inter Variable` em `@ury/ui`) com numerais tabulares obrigatórios para preços, quantidades, contadores e cronômetros do KDS.
- Ergonomia híbrida toque + teclado: controles interativos com mínimo de 44×44 px acompanhados de teclas `<kbd>` discretas para atalhos de pico (`F2`, `F4`, `Alt+1..9`, `1..9`, `?`).
- Modo escuro operacional de verdade: superfícies ardósia-noturna profundas com alertas semânticos recalibrados e contraste ≥ 4,5:1 auditado.

## Colors

A paleta combina tons quentes de pão tostado, brasa/terracota e mostarda dourada com cores semânticas francas de operação (fila, preparo pronto e atraso/cancelamento).

### Primary
- **Terracotta Grill** (`hsl(24 89% 30%)`, frontmatter `terracotta-grill`): ação primária no tema claro (*Cobrar e Enviar*, categoria ativa, salvar regras, foco principal), garantindo razão de contraste > 8:1 com texto branco.
- **Terracotta Bright** (frontmatter `terracotta-bright`): variante vibrante aplicada em destaques e ícones de busca da vitrine pública `/menu`.
- **Terracotta Dark Mode** (`hsl(28 72% 61%)`, frontmatter `terracotta-dark-mode`): tom âmbar-terracota luminoso assumido por `--primary` no tema escuro sobre texto expresso escuro.

### Secondary
- **Mustard Amber** (`hsl(39 100% 43%)`, frontmatter `mustard-amber`) & **Cheddar Gold** (frontmatter `cheddar-gold`): assinatura dourada do logotipo Péricles Burger, usada em filtros de *Destaques do Dia*, anéis de foco sobre fundos escuros e indicadores de atenção/observação de item.

### Tertiary
- **Kitchen Ready** (frontmatter `kitchen-ready`): verde esmeralda reservado à conclusão/despacho de comandas no KDS (*Pronto / Despachar*) e confirmação de conexão ativa.
- **Status Urgent** (frontmatter `status-urgent`): vermelho de alta visibilidade exclusivo para atrasos críticos de preparo, cancelamentos de comanda e ações destrutivas confirmadas.

### Neutral
- **Warm Paper** (`hsl(36 100% 98%)`) & **Menu Paper**: planos de fundo base aquecidos que reduzem o cansaço visual sob iluminação intensa sem parecerem amarelados demais.
- **Surface Card**: branco puro reservado a cartões elevados, painéis laterais de pedido, campos de entrada e diálogos no tema claro.
- **Toasted Crumb** (`hsl(36 45% 93%)`) & **Warm Line** (`hsl(31 34% 87%)`): superfícies secundárias, trilhos de abas, teclas `<kbd>` e divisores sutis.
- **Espresso Ink** (`hsl(30 28% 10%)`) & **Roasted Muted** (`hsl(30 11% 36%)`): texto principal e secundário tingidos pela matiz quente da marca (nunca cinza puro dessaturado sobre fundo creme).
- **Night Canvas** (`hsl(224 28% 7%)`) & **Night Card** (`hsl(224 24% 10%)`): superfícies escuras profundas para operação noturna e leitura de KDS a 2 metros.

### Named Rules
**The Unfiltered Food Rule.** Fotografias de hambúrgueres, porções e bebidas jamais recebem overlays coloridos, `sepia`, `brightness` reduzido ou máscaras circulares/poligonais; a cor real do ingrediente é intocável.

**The Semantic Restraint Rule.** Verde esmeralda e vermelho intenso pertencem estritamente a estados reais da operação (pronto/online vs. atrasado/cancelado/erro); nunca os utilize como decoração estética.

**The Inverted Dark Foreground Rule.** No modo escuro, `--primary` clareia para âmbar-terracota e seu texto (`--primary-foreground`) inverte para tinta expresso escura; badges internos como `<kbd>` devem acompanhar esse contraste em vez de fixar texto branco.

## Typography

**Display & UI Font:** `Inter Variable` (auto-hospedada via `@fontsource-variable/inter`, fallback `Inter, sans-serif`) em `/pos`, `/ury` e `/self-order`.
**Public Menu Font:** `"Trebuchet MS", Arial, sans-serif` em `/menu` para carregamento instantâneo zero-webfonts em redes móveis 3G/4G.
**Keycap / Code Font:** `ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace` exclusiva para teclas `<kbd>`, hosts técnicos (`localhost`) e identificadores.

**Character:** Direta, densa na medida certa e sem floreios; pesos fortes (`600`–`800`) ancoram totais, números de pedido e tempos de espera, enquanto o corpo em `400`–`500` preserva leitura rápida de ingredientes e observações.

### Hierarchy
- **Display** (800, `1.5rem`–`2rem`, line-height `1.15`, tracking `-0.03em`): cabeçalho da vitrine `/menu`, totais principais de fechamento (`R$`) e número `#Pedido` / cronômetro (`24px`) nos cartões do KDS.
- **Headline** (700, `1.25rem`–`1.5rem`, line-height `1.2`, tracking `-0.02em`): títulos de páginas do painel `/ury` e cabeçalhos de comandas (`18px`–`20px` nos itens do KDS para leitura a 2 metros).
- **Title** (600, `1rem`, line-height `1.35`): títulos de diálogos (`DialogTitle`), nomes de produtos nos cards e cabeçalhos de seção.
- **Body** (400–500, `0.875rem` / `14px` no app; `1rem` / `16px` no `/menu`, line-height `1.45`–`1.5`): linhas de pedido, descrições de produtos (medida limitada a 65–75 caracteres em textos corridos) e formulários.
- **Label** (600, `0.75rem` / `12px`, line-height `1.2`): selos de canal (*Entrega*, *Retirada*, *iFood*), contadores de fila e teclas `<kbd>` (`12px`).

### Named Rules
**The Tabular Money & Timer Rule.** Todo valor em `R$`, quantidade de item, contador de sacola, número de pedido e minuto decorrido no KDS deve aplicar `tabular-nums` (`font-variant-numeric: tabular-nums`) para que colunas e botões nunca tremam ao atualizar.

**The No-Eyebrow Rule.** Títulos de páginas, seções e modais falam por si mesmos; é proibido inserir rótulos pequenos em caixa-alta (*kickers/eyebrows*) acima de um título.

## Layout

- **Frente de Caixa (`/pos`):** arquitetura tripartida em telas largas (`≥ 1024px` / `lg`) — barra lateral esquerda de categorias, grade fluida central de produtos (`MenuList`) e painel direito fixo de pedido (`384px` / `24rem`, `--order-panel-width`) com abas de espera no topo e barra dupla de ação (*Enviar p/ Cozinha* + *Cobrar e Enviar*) ancorada na base. Em tablets e celulares (`< 1024px`), as categorias viram faixa horizontal rolável com chips `rounded-full` e o resumo do pedido colapsa em barra inferior fixa que abre um sheet deslizante (`max-h-[88vh]`).
- **Cozinha KDS (`/pos/kitchen`):** barra operacional compacta no topo (status de conexão, som, modo escuro, tela cheia, filtros de canal e contadores *Na fila* / *Em preparo*) seguida de grade responsiva de 1, 2 (`md`) ou 3 (`xl`) colunas com alinhamento `items-start` para que comandas longas nunca estiquem cartões vizinhos vazios.
- **Painel Gerencial (`/ury`):** cabeçalho fixo (`64px`), navegação lateral (`Sidebar` / `SideDrawer` acessível em mobile) e container centralizado com espaçamento respirável (`16px`–`24px`) e rodapé unificado (`Footer.tsx`) ligando Início, PDV, Pedidos, Cozinha KDS e Cardápio Digital.
- **Cardápio Público (`/menu`):** hero escuro tostado com status de funcionamento ao vivo e busca centralizada (`max-width: 620px`), seguido de grid de duas colunas (`236px` de navegação sticky + até `980px` de vitrine) e gaveta lateral de sacola em 2 etapas (*1. Sua sacola* → *2. Dados & Pagamento*).

## Elevation & Depth

O sistema adota **superfícies planas em repouso com camadas tonais e sombras de duas camadas de baixa opacidade** (`@ury/ui/tailwind-preset.js`). A separação cotidiana entre áreas de trabalho vem do contraste entre o fundo `Warm Paper` / `Night Canvas` e cartões `Surface Card` / `Night Card` delimitados por borda completa de `1px` (`Warm Line`). Sombras entram apenas quando um elemento realmente flutua sobre outro (menus suspensos, barra móvel do carrinho e diálogos modais).

### Shadow Vocabulary
- **Subtle Contact (`shadow-xs` / `shadow-sm`):** `0 1px 2px 0 hsl(0 0% 0% / 0.05)` — cabeçalhos fixos, abas ativas dentro de trilhos e teclas `<kbd>`.
- **Floating Control (`shadow-md` / `shadow-lg`):** `0 4px 8px -2px hsl(0 0% 0% / 0.06), 0 12px 20px -4px hsl(0 0% 0% / 0.10)` — dropdown do menu do usuário e botão flutuante *Ver pedido* no `/menu`.
- **Modal Overlay (`shadow-xl`):** `0 8px 16px -4px hsl(0 0% 0% / 0.08), 0 24px 40px -8px hsl(0 0% 0% / 0.14)` combinada a backdrop `bg-black/50 backdrop-blur-sm` e animação `dialog-in` (`200ms cubic-bezier(0.2, 0, 0, 1)`).

### Named Rules
**The Full-Border Alert Rule.** Destaques de observação do cliente, avisos operacionais e cartões de KDS usam borda completa (`1px` ou `2px` no KDS) com fundo tonal suave; nunca use barra grossa em apenas um lado de uma caixa arredondada (`border-l-4`).

## Shapes

- **Raio base (`--radius: 0.5rem` / `8px`):** controles internos e botões seguem `6px` (`rounded-md`), campos e caixas agrupadoras usam `8px` (`rounded-lg`), e cartões principais/diálogos sobem um degrau para `12px` (`rounded-xl`) para leitura clara de hierarquia.
- **Vitrine pública (`/menu`):** adota cantos mais acolhedores (`20px` nos cards de produto e categorias) e pílulas completas (`999px`) na barra de busca, status da loja e chips rápidos.
- **Teclas `<kbd>`:** retângulos compactos de `4px` (`rounded`) com borda completa de `1px` e tipografia monoespaçada, remetendo fisicamente às teclas do balcão.

## Components

### Buttons
Caráter tátil, direto e protegido contra toques acidentais em telas pequenas.
- **Shape:** cantos suavemente arredondados (`6px` no PDV/Painel; `12px`–`14px` nos CTAs principais do `/menu`), altura mínima operacional de `44px` (`48px` nas ações de conclusão do KDS).
- **Primary:** fundo `Terracotta Grill` com texto branco (`font-weight: 600`), transição de cor em `150ms cubic-bezier(0.2, 0, 0, 1)`.
- **Hover / Focus:** leve escurecimento tonal no hover e anel de foco visível de `2px` (`ring-ring` com `ring-offset-2`; `outline: 3px solid` no `/menu`).
- **Outline / Ghost / Danger:** `Outline` usa superfície branca e borda `Warm Line` para ações secundárias pareadas (*Enviar p/ Cozinha*); `Danger` aplica vermelho sólido apenas em confirmações destrutivas explícitas.

### Chips
- **Style:** pílulas (`999px`) ou botões compactos (`6px`–`8px`) com `min-h-10` (`40px`–`44px`) usados em filtros de categoria mobile, presets de taxa de entrega (`Grátis`, `R$ 5`, `R$ 8`, `R$ 10`), ponto da carne e observações rápidas (*Sem cebola*, *Pão selado*).
- **State:** inativo em `Toasted Crumb` com texto `Espresso Ink`; selecionado em `Terracotta Grill` (ou `Mustard Amber` para destaques) com `aria-pressed` / `aria-selected` explícito.

### Cards / Containers
- **Corner Style:** `12px` (`rounded-xl`) nos aplicativos React; `20px` na vitrine `/menu`.
- **Background & Border:** `Surface Card` com borda `1px solid` `Warm Line` (ou `2px` semântica nos cartões do KDS para indicar *Na Fila*, *Atrasado*, *Modificado* ou *Pronto*).
- **Internal Padding:** `14px`–`16px` em cartões operacionais; `24px` em seções de configuração do `/ury`.

### Inputs / Fields
- **Style:** altura padrão `40px`–`44px`, fundo branco (`Night Canvas` no escuro), borda `1px` `Warm Line` e texto ≥ `14px` (`16px` no `/menu` móvel para impedir zoom involuntário do iOS/Android).
- **Focus:** anel `2px` `Terracotta Grill` (ou `Cheddar Gold` sobre o hero escuro do `/menu`); enquanto qualquer campo editável detém foco, todos os atalhos globais de ação (`F2`, `F4`, `Alt+1..9`, `1..9`, `?`) ficam suspensos.

### Navigation
- **Cabeçalho Superior (`Header`):** altura fixa `64px` com logotipo Péricles Burger à esquerda, busca rápida (`Ctrl+K`) centralizada no PDV e controles de tema (`ThemeToggle`) + menu do usuário à direita (incluindo *Ajuda Rápida & Atalhos* `?` e *Limpar Cache* protegido).
- **Barra Inferior Unificada (`Footer`):** presente em `/pos` e `/ury` com 5 destinos fixos — *Início* (`/ury/dashboard`), *PDV* (`/pos/pos`), *Pedidos* (`/pos/orders`), *Cozinha KDS* (`/pos/kitchen`) e *Cardápio Digital* (`/menu`).

### Keyboard Keycaps & KDS Tickets
- **Keycaps (`<Kbd>`):** elemento `<kbd>` semântico em três variantes de contraste garantido (`default` sobre superfícies claras/escuras neutras, `onPrimary` dentro de botões `Terracotta Grill` com inversão automática no modo escuro, e `onSolid` sobre botões esmeralda/vermelhos do KDS). Exibidos em viewports com teclado físico (`lg+` no Caixa, `sm+` no KDS) e sempre documentados no modal *Ajuda Rápida & Atalhos*.
- **Cartão de Comanda KDS:** cabeçalho de leitura a 2 metros com `#Pedido` e cronômetro em `24px` extrabold tabular, subcabeçalho com cliente e badge explícito de estágio (*NOVO · NA FILA* vs. *EM PREPARO · X/Y*), checklist clicável de itens (`48px` de altura mínima) com observações em caixa âmbar destacada e rodapé de ação direta.

## Do's and Don'ts

### Do:
- **Do** usar as primitivas compartilhadas de `@ury/ui` (`Button`, `Dialog`, `Input`, `Card`, `Badge`, `Kbd`, `ThemeToggle`) ao criar ou ajustar telas em `pos/` e `frontend/`.
- **Do** manter `tabular-nums` em todos os preços, subtotais, descontos, trocos, quantidades e cronômetros.
- **Do** garantir alvos clicáveis de no mínimo `44×44 px` e testar o fluxo completo via teclado (`Tab`, `Shift+Tab`, `Escape` e aceleradores operacionais).
- **Do** executar `yarn sync-static-menu` (ou `yarn build`) sempre que alterar qualquer arquivo em `static-menu/`.

### Don't:
- **Don't** carregar fontes externas do Google Fonts por `<link>` — mantenha `Inter Variable` auto-hospedada para funcionamento local imediato mesmo sem internet.
- **Don't** disparar atalhos globais de teclado quando o foco estiver em `<input>`, `<textarea>`, `<select>`, comboboxes ou quando houver um `<Dialog>` modal aberto.
- **Don't** chamar `localStorage.clear()` diretamente sem passar por `getPendingPosTabsSummary()` / `clearAppCache()` de `@ury/core`, preservando pedidos em espera (`heldTabs`).
- **Don't** aplicar filtros CSS sobre fotos de produtos, barras laterais unilaterais (`border-l-4`) em alertas arredondados ou *eyebrows* em caixa-alta acima de títulos.
