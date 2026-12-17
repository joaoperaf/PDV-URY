# Design: Etapa 2 — Aba "Combos" (2 e 3 Hambúrgueres) no Cardápio Digital

- **Data:** 2026-12-16
- **Escopo:** Cardápio Digital (`static-menu/` + `/menu` integrado ao Frappe), sincronização e cálculo de desconto no backend (`ury/ury/api/menu_sync.py`, `ury/ury_pos/api.py`, `ury/ury/doctype/ury_order/ury_order.py`) e paridade de exibição/recálculo de pré-pedidos em `/pos` (`pos/src/`).
- **Pré-requisito integrado:** Reaproveita e estende a **Etapa 1** ([Sugestão Automática de Combo (Upsell)](./2026-12-15-combo-upsell-cardapio-digital-design.md)).

---

## 1. Intenção e Motivação (O Porquê)

Enquanto a **Etapa 1** aumenta o ticket médio quando o cliente escolhe um lanche individual (oferecendo *Acompanhamento + Bebida*), casais, amigos e famílias com 2 ou 3 pessoas em casa procuram diretamente uma aba **"Combos"** na vitrine para pedir **2 ou 3 hambúrgueres juntos com vantagem no preço**.

O objetivo desta Etapa 2 é capturar esses pedidos de grupo sem precisar cadastrar dezenas de produtos fictícios no ERPNext e sem engessar sabores: o cliente escolhe quaisquer **2 hambúrgueres** (com **-R$ 4,00** no total) ou **3 hambúrgueres** (com **-R$ 8,00** no total) dentre os lanches ativos da casa, personaliza ponto/adicionais/observação de cada um individualmente e, ao final, pode adicionar de forma flexível de **0 até N kits de Porção + Bebida** pelos mesmos preços promocionais da Etapa 1 (`+R$ 14,90` com Batata Frita ou `+R$ 17,90` com Onion Rings 100g).

Na planilha de precificação (`Precificacao_Pericles_Burguer_v2.xlsx`), mesmo na combinação mais barata possível (*2x Salada* por R$ 37,80 ou *3x Salada* por R$ 54,70), a margem líquida de contribuição no delivery permanece entre **50,0% e 53,0%** (já descontando ingredientes, papéis individuais, sacola kraft de R$ 1,06 compartilhada pelo pedido e taxa média de maquininha de 1,73%).

---

## 2. Objetivos, Não-Objetivos e Anti-Objetivos

### Objetivos
- Exibir uma nova aba/seção virtual **"Combos"** no cardápio digital (logo após *Todos* / *Mais pedidos*, antes de *Hambúrgueres*), contendo os pacotes configurados:
  - **Combo Duplo · 2 Hambúrgueres:** desconto fixo de **`-R$ 4,00`** sobre a soma dos 2 hambúrgueres escolhidos.
  - **Combo Triplo · 3 Hambúrgueres:** desconto fixo de **`-R$ 8,00`** sobre a soma dos 3 hambúrgueres escolhidos.
- Calcular dinamicamente no card da vitrine o valor *"A partir de R$ X"* (com o preço avulso mínimo riscado) com base no hambúrguer ativo de menor preço no cardápio, além do selo verde *"Economize R$ 4,00"* / *"Economize R$ 8,00"*.
- Permitir montar o combo usando o **Modelo A (Slots Expansíveis + Upsell Flexível)**:
  - Cada slot (*1º Hambúrguer*, *2º Hambúrguer*, *3º Hambúrguer*) permite escolher qualquer hambúrguer disponível (igual ou diferente), seu ponto da carne (*Ao ponto* / *Bem passado*), adicionais pagos e observação individual.
  - Ao concluir os lanches, oferecer de forma flexível de **0 até `burgerCount` kits** de *Porção + Bebida* (1 kit para dividir ou até 1 kit por lanche, cada um com escolha independente de acompanhamento e sabor da bebida).
- Manter os valores de desconto (`4.0` e `8.0`), títulos e ativação centralizados em `multiBurgerCombos` (`menu.json` e `DEFAULT_MULTI_BURGER_COMBOS` em `menu_sync.py`), fáceis de alterar em segundos.
- Agrupar o pacote como **um bloco único** na sacola e na mensagem de WhatsApp, e expandir nas linhas reais de `POS Invoice Item` no Frappe (para KDS e relatórios por produto) com desconto total validado e recalculável no servidor e no `/pos`.

### Não-Objetivos (Fora deste escopo)
- Criar produtos/SKUs "Combo Duplo" ou "Combo Triplo" na tabela `Item` do ERPNext.
- Construir painel administrativo visual em `/ury/menu` para editar regras de combo (segue declarativo no JSON/backend com preservação automática no sync, igual à Etapa 1).
- Aplicar desconto automático para quem adicionar 2 ou 3 hambúrgueres avulsos pela aba comum *Hambúrgueres* fora da aba *Combos*.

### Anti-Objetivos (O que tornaria a entrega uma falha mesmo funcionando)
- **Dar desconto indevido em lanches avulsos ou combos desmontados:** se o cliente pedir lanches soltos fora da aba *Combos*, ou se o operador de caixa remover 1 hambúrguer de um Combo Duplo no `/pos` deixando apenas 1 lanche, o desconto do pacote não pode permanecer ativo.
- **Permitir abuso de kits de Porção + Bebida:** um Combo Duplo (2 lanches) pode anexar no máximo **2 kits** promocionais; um Combo Triplo (3 lanches), no máximo **3 kits**.
- **Forçar compra de bebida/porção:** no passo final de kits, o botão *"Não, levar só os N hambúrgueres (R$ X)"* deve fechar e adicionar à sacola em 1 clique, com área de toque mínima de 44px.
- **Divergência de centavos entre Sacola, WhatsApp e `/pos`:** o total exibido ao cliente e o `grand_total` da `POS Invoice` (inclusive ao abrir para edição em `/pos` e adicionar taxa de entrega) devem bater exatamente.

---

## 3. Restrições do Projeto

1. **Operação Dual (`static-menu/` estático no Cloudflare Pages + `/menu` integrado ao Frappe):** tudo deve funcionar tanto apenas com `menu.json` + WhatsApp quanto integrado ao endpoint `ury.ury_pos.api.create_public_order`.
2. **Sincronização Obrigatória:** alterações em `static-menu/` espelhadas em `ury/public/static-menu/` e `ury/www/menu.html` via `./scripts/sync-static-menu.sh` (`--check` em paridade 100%).
3. **Preservação em `sync_public_menu_json`:** `build_public_menu_payload()` em `ury/ury/api/menu_sync.py` deve emitir `multiBurgerCombos` (preservando customizações válidas de `static-menu/menu.json` e caindo em `DEFAULT_MULTI_BURGER_COMBOS`), para que salvar um item em `/ury/menu` nunca apague a configuração da Etapa 2.
4. **Limites e permissões da `POS Invoice`:**
   - Campos de observação (`POS Invoice.custom_comments`, `POS Invoice Item.comment`, `URY KOT.comments`, `URY KOT Items.comments`) já migrados para `Small Text`, mas os marcadores de item devem continuar curtos e legíveis para o cozinheiro no KDS e na impressão térmica 80mm.
   - `make_invoice` mantém a permissão de faturar rascunhos cujo `discount_amount` foi gravado pelo servidor sem exigir permissão de desconto manual arbitrário no `POS Profile`.

---

## 4. Abordagens Consideradas

### Abordagem 1 — Pacote virtual agrupado na sacola + expansão em itens reais e desconto validado no servidor *(Escolhida)*
- **Como funciona:** `multiBurgerCombos` declara os pacotes (`combo-2` com `burgerCount: 2, discountAmount: 4.0` e `combo-3` com `burgerCount: 3, discountAmount: 8.0`). Na vitrine, `static-menu` injeta a aba virtual **Combos**. Na sacola (`row.kind = 'bundle'`), o combo fica agrupado com a lista dos `N` hambúrgueres personalizados e `0..N` kits. No envio a `create_public_order`, o item de pacote é validado no servidor e expandido em linhas reais de `POS Invoice Item` (cada hambúrguer com seus adicionais vinculados e comentário identificando o grupo `Combo Duplo (2x) #1`, mais as linhas reais das porções e bebidas dos kits), somando o desconto do pacote e o desconto dos kits em `invoice.discount_amount`.
- **Prós:** Só concede desconto a quem monta o pacote na aba *Combos*; impede remover 1 lanche na sacola mantendo desconto; KDS recebe cada hambúrguer individual com seu ponto/observação; relatórios contabilizam produtos reais.
- **Contras:** Exige suporte a linhas `kind: 'bundle'` na sacola do `static-menu` e contagem de grupos `(burgerCount, groupId)` no recálculo de desconto em `menu_sync.py` e `pos-store.ts`.

### Abordagem 2 — Inserir hambúrgueres soltos na sacola e dar desconto automático por quantidade
- **Como funciona:** O construtor apenas despeja 2 ou 3 hambúrgueres comuns na sacola e uma regra global aplica `-R$ 4` a cada 2 lanches ou `-R$ 8` a cada 3 lanches.
- **Motivo do descarte:** Canibaliza margem dando desconto automático a clientes que pedem lanches avulsos na aba *Hambúrgueres* sem buscar combo, e gera ambiguidade na sacola quando há 4+ lanches e adicionais misturados.

*(Também descartada a criação de SKUs fixos "Combo Duplo/Triplo" no ERPNext, pois impediria enviar sabores/pontos individuais ao KDS e distorceria relatórios de vendas por hambúrguer.)*

---

## 5. Decisões Fechadas com o Parceiro e Decisões Técnicas do Construtor

### Decisões fechadas na conversa
1. **Nova aba "Combos" na vitrine:** posicionada ao lado das categorias existentes, com dois pacotes usando exclusivamente os hambúrgueres já cadastrados da casa.
2. **Regra comercial de desconto (fácil de alterar depois):**
   - **Combo Duplo (2 Hambúrgueres):** **`-R$ 4,00`** no total do pacote.
   - **Combo Triplo (3 Hambúrgueres):** **`-R$ 8,00`** no total do pacote.
3. **Modelo visual de montagem — Modelo A (Slots Expansíveis + Upsell Flexível):**
   - Visão única com os slots dos 2 (ou 3) hambúrgueres onde o slot preenchido recolhe num resumo compacto com opção *Trocar/Editar* e abre o próximo slot.
   - Passo final flexível onde o cliente escolhe livremente se quer levar só os hambúrgueres ou anexar **1, 2 (ou até 3, no Triplo) kits** de *Porção + Bebida* com desconto, escolhendo acompanhamento e bebida de cada kit.
4. **Arquitetura — Abordagem 1:** pacote agrupado na sacola/WhatsApp e expandido em itens reais com desconto validado no PDV.

### Decisões técnicas definidas pelo construtor *(Builder Calls)*
1. **Ordem e visibilidade da aba "Combos":**
   - Aparece logo após `Todos` (e `Mais pedidos`, quando houver destaques), **antes de `Hambúrgueres`**, para ter visibilidade imediata no topo do celular.
   - Só é exibida quando `multiBurgerCombos.enabled === true`, houver ao menos 1 tier válido (`burgerCount >= 2`, `discountAmount > 0`) **e** existir ao menos **1 hambúrguer ativo** (`itemAcceptsMeatPoint(item) && item.available`). (Mesmo que só 1 sabor estivesse ativo no dia, o cliente ainda poderia pedir 2x ou 3x daquele sabor.)
   - Na aba `Todos`, a seção **Combos** aparece antes da seção **Hambúrgueres**; na busca por texto (`state.search`), pesquisar por `"combo"`, `"duplo"`, `"triplo"` ou palavras do título/descrição também exibe os cards correspondentes.
2. **Comportamento dos Slots Expansíveis no modal (`#item-details`):**
   - Ao clicar em *Montar Combo*, abre o modal `#item-details` em modo `bundle` (`step = 'burgers'`), com `activeSlot = 0` expandido e os demais slots recolhidos aguardando escolha.
   - Dentro do slot expandido:
     - Grade compacta com todos os hambúrgueres disponíveis (foto, nome e preço).
     - Ao tocar num hambúrguer no slot atual: marca o hambúrguer naquele slot (mantendo `Ao ponto` como padrão caso ainda não escolhido) e exibe logo abaixo, dentro do próprio slot, as pílulas de **Ponto da carne** (*Ao ponto* / *Bem passado*), um bloco expansível opcional **`+ Adicionais e observação deste lanche`** (com os adicionais ativos daquele hambúrguer e campo curto de observação) e um botão rápido **`Confirmar 1º hambúrguer ↓`** (quando ainda houver próximo slot vazio), que recolhe o slot atual e já abre o próximo slot vazio. O cliente também pode tocar diretamente no cabeçalho de qualquer slot (`1º`, `2º`, `3º`) a qualquer momento para abrir/editar sem perder nada.
   - Rodapé do passo `'burgers'`:
     - Enquanto faltar escolher hambúrguer em algum slot: botão primário desabilitado indicando *"Escolha o Xº hambúrguer para continuar"*.
     - Quando todos os `N` slots têm hambúrguer selecionado: botão primário ativo **`Continuar · R$ SUBTOTAL_COM_DESCONTO`** (mostrando `~~R$ SUBTOTAL_CHEIO~~` riscado).
3. **Passo final flexível de Kits (`step = 'kits'`):**
   - Ao clicar em *Continuar* num pacote novo (`!state.editingCartKey`), se `hasValidComboOffer(state.menu)` for verdadeiro, o modal transiciona para `step = 'kits'`. (Se não houver acompanhamento ou bebida disponível no dia, pula direto e adiciona o combo de hambúrgueres à sacola.)
   - Topo com botão `← Voltar aos lanches` e resumo compacto dos `N` hambúrgueres escolhidos.
   - Seletor rápido de quantidade de kits: abas **`+1 Kit`**, **`+2 Kits`** (e **`+3 Kits`** quando `burgerCount === 3`), iniciando com **`+1 Kit`** pré-selecionado (`Batata Frita + Coca-Cola` ou 1ª opção disponível) para permitir aceitar em 1 clique, ou tocar em `+2 Kits` / `+3 Kits` para configurar kits individuais (cada kit com seus seletores compactos de Porção e Bebida).
   - Rodapé com **dois botões claros**:
     - Botão verde principal: **`Quero com X Kit(s) (+R$ Y) · R$ TOTAL_FINAL`**
     - Botão secundário imediato (`>= 46px`): **`Não, levar só os N hambúrgueres (R$ SUBTOTAL_COM_DESCONTO)`**
4. **Edição de um pacote já presente na sacola (`Editar`):**
   - Clicar em *Editar* num pacote na sacola reabre o modal em visão única com os `N` slots já preenchidos (recolhidos em resumo, prontos para expandir qualquer um) + seção inline de **Kits de Porção + Bebida (`0` a `N`)** e botão **`Salvar alterações · R$ TOTAL`**, sem forçar popup extra ao salvar.
5. **Quantidade do pacote e persistência (`localStorage`):**
   - Um pacote na sacola suporta `quantity >= 1` (caso o cliente aumente no `+` da sacola, multiplica todo o pacote — lanches, descontos e kits — de forma uniforme).
   - Em `rehydrateAndValidateCart()`: revalida o `tierId` e cada hambúrguer/adicional/kit contra o `menu.json` vivo; se um kit tiver item pausado, remove apenas aquele kit mantendo o combo de hambúrgueres; se um dos hambúrgueres do pacote ou o próprio tier tiver sido desativado pela loja, remove o pacote inválido para nunca enviar item indisponível.
6. **Edição pelo operador de caixa no `/pos` (`sync_order` e `OrderPanel.tsx`):**
   - Cada hambúrguer expandido de um pacote recebe no `comment` o marcador legível **`Combo Duplo (2x) #1`** (ou **`Combo Triplo (3x) #1`**, incrementando `#1`, `#2`... por instância de pacote no pedido).
   - Se o pacote trouxe `K` kits (`0 <= K <= N`), os primeiros `K` hambúrgueres do pacote também recebem **`Combo: <Porção> + <Bebida>`**, e as linhas de porção/bebida recebem **`Combo c/ Combo Duplo #1`**.
   - Em `compute_invoice_combo_discount` (`menu_sync.py`) e `computeComboDiscount` (`pos-store.ts`):
     - **Desconto dos pacotes de múltiplos hambúrgueres:** agrupa os hambúrgueres pelo marcador `(burgerCount, groupNumber)`, soma as unidades (`qty`) de hambúrgueres válidos naquele grupo, calcula `pacotes_completos = unidades_no_grupo // burgerCount` e soma `pacotes_completos * tier.discountAmount` (limitado ao subtotal dos hambúrgueres do grupo). Se o caixa remover 1 hambúrguer de um Combo Duplo deixando só 1 lanche (`1 // 2 = 0`), o desconto de `-R$ 4,00` zera automaticamente; se o caixa apenas adicionar taxa de entrega ou trocar um hambúrguer mantendo a linha/comentário ou bebida, o desconto permanece exato.
     - **Desconto dos kits de Porção + Bebida:** continua calculado pela lógica de pareamento já validada na Etapa 1 (`Combo:` + acompanhamentos + bebidas elegíveis), somando-se ao desconto dos pacotes de hambúrgueres.

---

## 6. Desenho Técnico

### 6.1. Configuração `multiBurgerCombos` em `menu.json` e `ury/ury/api/menu_sync.py`

Em `menu_sync.py` (`DEFAULT_MULTI_BURGER_COMBOS`, `_normalize_multi_burger_combos`, `get_active_multi_burger_combos` e retorno de `build_public_menu_payload()`) e em `static-menu/menu.json`:

```json
"multiBurgerCombos": {
  "enabled": true,
  "categoryLabel": "Combos",
  "tiers": [
    {
      "id": "combo-2",
      "title": "Combo Duplo · 2 Hambúrgueres",
      "shortLabel": "Combo Duplo",
      "description": "Escolha quaisquer 2 hambúrgueres da casa (iguais ou diferentes), com ponto e adicionais individuais.",
      "burgerCount": 2,
      "discountAmount": 4.0
    },
    {
      "id": "combo-3",
      "title": "Combo Triplo · 3 Hambúrgueres",
      "shortLabel": "Combo Triplo",
      "description": "Perfeito para 3 pessoas! Escolha quaisquer 3 hambúrgueres do cardápio com R$ 8,00 de desconto na hora.",
      "burgerCount": 3,
      "discountAmount": 8.0
    }
  ]
}
```

- `resolve_restaurant_menu()` em `ury/ury_pos/api.py` também passa a incluir `"multi_burger_combos": get_active_multi_burger_combos()` para que o `/pos` (`menu-api.ts` → `pos-store.ts`) use exatamente a mesma tabela configurada no servidor.

### 6.2. Formato na Sacola e no WhatsApp (`static-menu/app.js`)

- **Na sacola (`renderCart`):**
  - Título da linha: `Combo Duplo · 2 Hambúrgueres` + selo verde `Economia de R$ X,XX`.
  - Lista compacta numerada:
    - `1º: Original · Ao ponto · +1x Bacon`
    - `2º: Tasty · Bem passado · Obs.: Sem cebola`
    - `Kit 1: Batata Frita + Coca-Cola (+R$ 14,90)` *(quando houver kits)*
- **Na mensagem do WhatsApp (`formatWhatsAppItem`):**
  ```text
  • 1x Combo Duplo · 2 Hambúrgueres (-R$ 4,00) — R$ 61,70
    1º: Original (Ao ponto) | Adicionais: 1x Bacon
    2º: Tasty (Bem passado) | Obs.: Sem cebola
    Kit 1: Batata Frita + Coca-Cola (+R$ 14,90)
  ```

### 6.3. Payload e Validação em `create_public_order` (`ury/ury_pos/api.py`)

Quando uma linha da sacola é `kind === 'bundle'`, `registerPublicPreOrder` envia dentro do array `items`:

```json
{
  "bundle_tier": "combo-2",
  "qty": 1,
  "burgers": [
    {
      "item": "Original",
      "meat_point": "Ao ponto",
      "notes": "Sem picles",
      "addons": [{ "item": "Bacon", "qty": 1 }]
    },
    {
      "item": "Tasty",
      "meat_point": "Bem passado",
      "notes": "",
      "addons": []
    }
  ],
  "kits": [
    { "side": "Batata Frita", "drink": "Coca-Cola" }
  ]
}
```

Em `_create_public_order_elevated`:
1. Detecta entradas com `bundle_tier` (mantendo 100% do fluxo existente para entradas normais com `item`).
2. Valida `multi_burger_combos["enabled"]`, existência do `tier` (`bundle_tier`), `qty` inteiro positivo (`1 <= qty <= 99`), `len(burgers) == tier["burgerCount"]`, elegibilidade e disponibilidade de cada hambúrguer e adicional em `menu_by_item`, `len(kits) <= tier["burgerCount"]`, e validade/disponibilidade de cada `side` e `drink` em `comboOffer` + `menu_by_item`.
3. Gera um identificador sequencial de pacote no pedido (`group_seq = 1, 2, ...`) e marcador `f"{short_label} ({burger_count}x) #{group_seq}"` (ex.: `"Combo Duplo (2x) #1"`).
4. Para cada hambúrguer `idx` (`0 .. burgerCount - 1`):
   - Compõe `comment` com ponto da carne, marcador `"Combo Duplo (2x) #1"`, `"Combo: <Side> + <Drink>"` (se `idx < len(kits)`), tokens `+Nx <Adicional>` e observação livre do slot.
   - Adiciona a linha do hambúrguer (`qty = bundle_qty`) e suas linhas vinculadas de adicionais (`qty = addon_qty * bundle_qty`, `comment = f"Adicional p/ {burger_label}"`).
5. Para cada kit em `kits`:
   - Adiciona a linha real do acompanhamento (`qty = bundle_qty`, `comment = f"Combo c/ {short_label} #{group_seq}"`) e da bebida (`qty = bundle_qty`, `comment = f"Combo c/ {short_label} #{group_seq}"`).
6. Ao final de todas as linhas do pedido, calcula `total_combo_discount = compute_invoice_combo_discount(invoice_items)` (que soma de forma unificada tanto os descontos de kits da Etapa 1 quanto os descontos de pacotes de 2/3 hambúrgueres da Etapa 2!) e grava `invoice.apply_discount_on = "Net Total"` e `invoice.discount_amount = flt(total_combo_discount, 2)`.

---

## 7. O Que Fica a Cargo do Construtor na Implementação

- Estilização visual responsiva dos cards da aba `Combos`, slots expansíveis (`.bundle-slot-*`) e seletor de kits em `static-menu/styles.css`, mantendo contraste WCAG AA, alvos de toque `>= 44px` e foco visível `:focus-visible`.
- Testes unitários cobrindo `multiBurgerCombos` em `menu_sync.py`, expansão e validação de `bundle_tier` em `create_public_order`, recálculo de desconto em `compute_invoice_combo_discount` (e `computeComboDiscount` no `/pos`) e verificação `sync-static-menu.sh --check`.
