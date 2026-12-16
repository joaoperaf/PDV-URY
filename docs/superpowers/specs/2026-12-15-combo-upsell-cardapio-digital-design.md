# Design: Sugestão Automática de Combo (Upsell) no Cardápio Digital

- **Data:** 2026-12-15
- **Escopo:** Cardápio Digital (`static-menu/` + `/menu` integrado ao Frappe), integração de pré-pedidos no backend (`ury_pos/api.py`, `ury_order.py`, `menu_sync.py`) e exibição fiel do desconto de rascunho ao editar pré-pedido em `/pos` (`pos/src/`).

---

## 1. Intenção e Motivação (O Porquê)

Quando o cliente escolhe um hambúrguer no cardápio digital do **Péricles Burger**, a tendência natural é adicionar apenas o lanche à sacola. O objetivo desta funcionalidade é **aumentar o ticket médio e o lucro líquido por pedido** oferecendo, no momento exato de maior intenção de compra (logo após personalizar o hambúrguer e tocar em *Adicionar ao pedido*), a transformação do lanche em um **Combo (Hambúrguer + Acompanhamento + Bebida)** por um valor fechado mais vantajoso do que comprar os três itens separadamente — sem poluir a vitrine principal do cardápio com dezenas de variações de combos.

As porções atuais (`Batata Frita` a R$ 12,90 e `Onion Rings 150g` a R$ 15,90) possuem alta margem de contribuição (~R$ 10,13 e ~R$ 10,48 de sobra na planilha de precificação), permitindo conceder até R$ 4,00 de desconto percebido no trio com bebida (R$ 5,00–6,00) e ainda elevar substancialmente o ganho por pedido.

---

## 2. Objetivos, Não-Objetivos e Anti-Objetivos

### Objetivos
- Apresentar um **card único de oferta de Combo** dentro do próprio modal (`#item-details`) imediatamente após o cliente confirmar a personalização de um hambúrguer novo.
- Trabalhar com **preço fechado de upgrade por acompanhamento** (incluindo 1 bebida lata à escolha), inicialmente configurado em:
  - **Batata Frita + 1 bebida:** `+R$ 14,90` (avulso: R$ 17,90 a R$ 18,90 — economia de R$ 3,00 a R$ 4,00)
  - **Onion Rings 150g + 1 bebida:** `+R$ 17,90` (avulso: R$ 20,90 a R$ 21,90 — economia de R$ 3,00 a R$ 4,00)
- Manter esses valores centralizados e fáceis de alterar (`comboOffer` em `menu.json` e `DEFAULT_COMBO_OFFER` em `menu_sync.py`), recalculando automaticamente o preço antigo riscado e o selo *"Economize até R$ X"*.
- Manter o combo **vinculado ao hambúrguer** na sacola e na mensagem de WhatsApp, evitando acompanhamentos/bebidas "órfãos" ao alterar quantidade ou remover o item.
- Garantir **paridade total de valor e itens no PDV integrado (`/menu` → `create_public_order`)**: lançar os itens reais na `POS Invoice` (para KDS e relatórios por produto) aplicando o desconto exato do combo validado no servidor.

### Não-Objetivos (Fora deste escopo)
- Criar uma tela administrativa complexa de construtor de promoções no painel gerencial `/ury/menu` neste momento (a configuração nasce declarativa no JSON/backend com preservação automática no sync).
- Oferecer combos parciais (apenas hambúrguer + bebida sem acompanhamento, ou apenas hambúrguer + batata sem bebida).
- Alterar o fluxo de venda presencial dentro da tela de caixa `/pos` (o upsell automático é exclusivo da jornada do cliente no Cardápio Digital; o `/pos` apenas recebe e fatura corretamente os pré-pedidos com combo vindos de `/menu`).

### Anti-Objetivos (O que tornaria a entrega uma falha mesmo funcionando)
- **Sensação de armadilha ou atrito excessivo:** o botão *"Não, adicionar só o hambúrguer (R$ X)"* deve ser imediato, legível, com área de toque mínima de 44px, fechando em 1 toque sem insistência.
- **Divergência de centavos entre WhatsApp e Caixa (`/pos`):** o total enviado na mensagem do WhatsApp e o `grand_total` da `POS Invoice` em rascunho no Frappe devem bater exatamente, inclusive se o caixa abrir o pedido para incluir taxa de entrega ou finalizar pagamento sem permissão de desconto manual.
- **Oferecer item indisponível:** se uma porção ou bebida estiver com `available: false` (`disabled: 1`), ela nunca pode aparecer como opção de combo; se não restar ao menos 1 acompanhamento ativo **e** 1 bebida ativa, o modal pula o upsell e adiciona o hambúrguer direto.

---

## 3. Restrições do Projeto

1. **Operação Dual do `static-menu/`:** a mesma base HTML/CSS/JS roda 100% estática no Cloudflare Pages (lendo `menu.json` e enviando ao WhatsApp) e integrada ao Frappe em `/menu` (lendo `initial_menu_json` injetado por `ury/www/menu.py` e chamando `ury.ury_pos.api.create_public_order`).
2. **Sincronização Obrigatória:** qualquer mudança em `static-menu/` deve ser espelhada em `ury/public/static-menu/` e `ury/www/menu.html` via `./scripts/sync-static-menu.sh` (validada por `--check`).
3. **Regeneração do `menu.json` pelo Frappe (`sync_public_menu_json`):** sempre que um item é salvo/pausado no painel `/ury/menu`, `build_public_menu_payload()` reescreve `static-menu/menu.json` e `ury/public/static-menu/menu.json`. Portanto, `build_public_menu_payload()` **deve emitir `comboOffer`** para não apagar a configuração de combo ao sincronizar o banco.
4. **Regras de `sync_order` e `make_invoice` no ERPNext/URY:**
   - `price_items_for_invoice()` em `ury_order.py` sempre reprecifica linhas de `POS Invoice Item` pela `Item Price` de tabela quando o caixa edita um rascunho (ex.: para adicionar a taxa de entrega combinada no WhatsApp).
   - `make_invoice()` valida `additionalDiscountAmount` via `_authorize_discount_profile_and_role(pos_profile)`. Um pré-pedido com desconto de combo já gravado pelo servidor na `POS Invoice` em rascunho precisa poder ser faturado por qualquer operador de caixa autorizado a faturar, mesmo que seu `POS Profile` não permita criar descontos manuais arbitrários (desde que o valor do desconto não seja aumentado além do desconto já gravado no rascunho).

---

## 4. Abordagens Consideradas

### Abordagem 1 — Combo vinculado ao hambúrguer na sacola + itens reais e desconto validado no servidor *(Escolhida)*
- **Como funciona:** `comboOffer` define os acompanhamentos elegíveis com seu preço fechado de upgrade (`+R$ 14,90` / `+R$ 17,90`) e as bebidas elegíveis. Na sacola do `static-menu`, o combo fica dentro de `row.details.combo = { sideId, sideName, drinkId, drinkName, upgradePrice, regularPrice }` do próprio hambúrguer (multiplicando junto com `row.quantity`). No envio ao Frappe (`create_public_order`), cada linha pode informar `combo: { side: sideId, drink: drinkId }`; o servidor valida que o item principal aceita combo, que acompanhamento e bebida estão ativos no cardápio, adiciona as linhas reais da porção e da bebida na `POS Invoice` (com comentário `"Combo c/ <Hambúrguer>"`) e grava a soma dos descontos de combo em `invoice.apply_discount_on = "Net Total"` + `invoice.discount_amount`.
- **Prós:** Experiência limpa na sacola; KDS recebe hambúrguer e porção nos setores certos; relatórios de vendas contabilizam porções e latas reais; editar taxa de entrega no `/pos` preserva `invoice.discount_amount`.
- **Contras:** Requer coordenação entre `static-menu`, `menu_sync.py`, `create_public_order` e a trava de desconto pré-existente em `make_invoice`.

### Abordagem 2 — Lançar porção e bebida como itens soltos na sacola com desconto global
- **Como funciona:** Ao aceitar o combo, insere 3 linhas independentes no carrinho e calcula desconto por pareamento automático.
- **Motivo do descarte:** Remover o hambúrguer ou alterar quantidades quebra o combo de forma inesperada para o cliente e deixa itens avulsos órfãos na sacola.

*(Também descartada a criação de dezenas de SKUs "Combo X" no banco, pois poluiria catálogo, KDS e relatórios.)*

---

## 5. Decisões Fechadas com o Parceiro e Decisões Técnicas do Construtor

### Decisões fechadas na conversa
1. **Vitrine principal inalterada:** nenhum card novo na listagem; o convite acontece após clicar em *Adicionar* na personalização do hambúrguer.
2. **Card único (Modelo A aprovado no mockup visual):**
   - Topo com resumo compacto do hambúrguer recém-configurado (miniatura, nome, ponto/resumo e valor unitário), título *"Quer transformar em Combo?"* e selo verde *"Economize até R$ 4,00"*.
   - Seção **1. Escolha o acompanhamento (já inclui bebida):** cards grandes lado a lado com foto real (`Batata Frita` por `+R$ 14,90` e `Onion Rings` por `+R$ 17,90`, exibindo o preço avulso máximo/correspondente riscado).
   - Seção **2. Escolha a bebida do combo:** 3 cards compactos com foto real (`Coca-Cola`, `Guaraná`, `Sprite`) e indicação *"Inclusa"*.
   - Rodapé com botão principal verde *"Quero o Combo (+R$ X) · R$ TOTAL"* e botão secundário *"Não, adicionar só o hambúrguer (R$ Y)"*.
3. **Regra comercial:** preço fechado por acompanhamento valendo para qualquer lata elegível (`Batata Frita = 14.90`, `Onion Rings 150g = 17.90` inicialmente).

### Decisões técnicas definidas pelo construtor *(Builder Calls)*
1. **Gatilho de elegibilidade do hambúrguer:** disparam o convite de combo os itens com `itemAcceptsMeatPoint(item) === true` (categoria *Hambúrgueres* / `Main Course`), apenas ao **adicionar um novo item** (`!state.editingCartKey`), e somente quando houver pelo menos 1 acompanhamento de combo disponível **e** 1 bebida de combo disponível no cardápio carregado.
2. **Pré-seleção inteligente no card de combo:** ao abrir o card de combo, o 1º acompanhamento disponível (`Batata Frita`) e a 1ª bebida disponível (`Coca-Cola`) já vêm pré-selecionados (exatamente como no Modelo A aprovado), permitindo fechar o combo em **1 único clique** caso o cliente queira a combinação campeã, ou trocar porção/bebida com 1 toque antes de confirmar.
3. **Cálculo do preço riscado e economia exibida:**
   - No selo do topo: *"Economize até R$ X"*, calculado dinamicamente pelo maior desconto possível entre os acompanhamentos/bebidas ativos (com os preços atuais: `12,90 + 6,00 - 14,90 = R$ 4,00`). Se por acaso o dono configurar um preço sem desconto (`economia <= 0`), o selo verde e o preço riscado ocultam-se sozinhos.
   - Em cada card de acompanhamento: o preço riscado reflete `preço avulso daquele acompanhamento + preço avulso da bebida atualmente selecionada` (ex.: com Coca R$ 6,00 selecionada, Batata mostra `~~R$ 18,90~~ +R$ 14,90`; se o cliente tocar em Guaraná R$ 5,00, atualiza para `~~R$ 17,90~~ +R$ 14,90`). Assim o valor riscado é 100% honesto e exato para a bebida escolhida.
4. **Quantidade > 1 no modal do hambúrguer:** se o cliente escolheu `2x Original` no passo 1 e aceitar o combo, toda a linha (`quantity: 2`) vira combo (`2x Original + 2x Porção + 2x Bebida`), mantendo o modelo mental simples de 1 linha agrupada na sacola (`rowUnitPrice = preço_hambúrguer + adicionais + upgrade_combo`).
5. **Edição de um item que já está na sacola (`Editar`):**
   - Ao clicar em *Editar* numa linha da sacola que **já possui combo**, o modal de detalhes do hambúrguer exibe também uma seção/controle simples de **Combo anexado** permitindo trocar acompanhamento/bebida ou remover o combo (voltando a só hambúrguer), ou adicionar combo caso ainda não tenha — sem forçar popup surpresa ao salvar.
6. **Persistência e reidratação (`localStorage`):** `persistCartToStorage()` salva `details.combo = { sideId, drinkId }`. Ao recarregar a página (`rehydrateAndValidateCart()`), o app revalida `sideId` e `drinkId` contra o `menu.json` vivo e recalcula `upgradePrice` atualizado; se a porção ou bebida tiver sido pausada pela loja nesse meio-tempo, remove apenas o `combo` da linha (mantendo o hambúrguer intacto na sacola) para nunca enviar item indisponível.

---

## 6. Desenho Técnico

### 6.1. Estrutura `comboOffer` em `menu.json` e `ury/ury/api/menu_sync.py`

Em `menu_sync.py` (constante `DEFAULT_COMBO_OFFER` incluída no retorno de `build_public_menu_payload()`) e em `static-menu/menu.json`:

```json
"comboOffer": {
  "enabled": true,
  "title": "Quer transformar em Combo?",
  "subtitle": "Leve acompanhamento + bebida gelada com desconto:",
  "sides": [
    {
      "item": "Batata Frita",
      "comboPrice": 14.9
    },
    {
      "item": "Onion Rings 150g",
      "comboPrice": 17.9
    }
  ],
  "drinks": [
    "Coca-Cola",
    "Guaraná",
    "Sprite"
  ]
}
```

- Se no futuro `static-menu/menu.json` tiver um `comboOffer` customizado (por exemplo, preço ajustado manualmente), `menu_sync.py` pode ler/preservar `comboOffer` existente do arquivo se válido, caindo em `DEFAULT_COMBO_OFFER` como padrão seguro.
- No cliente (`normalizeMenuPayload` em `static-menu/app.js`), `comboOffer` cruza `sides` e `drinks` com `items` onde `available === true`, resolvendo nome, foto (`image`) e preço avulso (`price`) diretamente dos produtos reais do cardápio.

### 6.2. Fluxo de UI no `static-menu/app.js` + `static-menu/styles.css`

- `state.detailsStep`: `'customize' | 'combo'`.
- Em `openItemDetails`: inicia em `'customize'`, guardando `state.customization.combo` (`null` ou `{ sideId, drinkId }` se editando um item que já era combo).
- Ao clicar em `[data-confirm-item]` no passo `'customize'`:
  - Se `!state.editingCartKey`, `itemAcceptsMeatPoint(item)` e `hasValidComboOffer(state.menu)`: transiciona o mesmo modal `#item-details` para `state.detailsStep = 'combo'`, pré-selecionando o 1º acompanhamento e a 1ª bebida ativos, com foco acessível no título/fechar do card de combo e botão discreto de voltar caso queira ajustar o hambúrguer.
  - Caso contrário: grava direto na sacola como hoje.
- No passo `'combo'`:
  - Clicar em um card de acompanhamento seleciona `sideId` e atualiza o botão principal (`Quero o Combo (+R$ X) · R$ TOTAL`).
  - Clicar em uma bebida seleciona `drinkId` e atualiza o preço avulso riscado.
  - Clicar no botão primário **Quero o Combo**: grava a linha na sacola com `details.combo = { sideId, sideName, drinkId, drinkName, price: comboPrice, regularPrice }` e fecha o modal com feedback na sacola flutuante.
  - Clicar em **Não, adicionar só o hambúrguer (R$ Y)**: grava a linha na sacola com `details.combo = null` e fecha o modal imediatamente.
  - Tecla `Escape` ou botão `X` no passo `'combo'`: fecha o modal sem adicionar nada por engano (comportamento padrão de modal), enquanto o link/botão *"Voltar"* retorna ao passo `'customize'` preservando o que já foi marcado.

### 6.3. Sacola e Mensagem de WhatsApp

- **Na sacola (`renderCart`):**
  - Exibe badge/linha destacada abaixo do hambúrguer: `Combo: Batata Frita + Coca-Cola (+R$ 14,90)`.
  - `rowUnitPrice(row)` soma `row.item.price + extrasTotal + (row.details?.combo?.price || 0)`.
- **Na mensagem do WhatsApp (`formatWhatsAppItem`):**
  ```text
  • 1x Original (Combo) — R$ 37,80
    Ponto: Ao ponto
    Combo: Batata Frita + Coca-Cola (+R$ 14,90)
    Adicionais: 1x Bacon
    Obs.: Sem picles
  ```
  Claro para o atendente e para a cozinha baterem o olho no WhatsApp e saberem exatamente o lanche, o acompanhamento e a bebida.

### 6.4. Backend Frappe (`create_public_order` em `ury/ury_pos/api.py` e `make_invoice` em `ury_order.py`)

1. **Payload de `registerPublicPreOrder` (`static-menu/app.js`):**
   Cada item enviado para `create_public_order` inclui opcionalmente:
   ```json
   "combo": { "side": "Batata Frita", "drink": "Coca-Cola" }
   ```
2. **Validação e expansão em `create_public_order` (`ury/ury_pos/api.py`):**
   - Consulta a configuração ativa de `comboOffer` (via função compartilhada `get_active_combo_offer(branch)` em `menu_sync.py`).
   - Se `raw_item.get("combo")` estiver presente:
     - Valida que `comboOffer["enabled"]` é verdadeiro, que o item principal aceita combo (`accepts_meat_point`), que `side` está na tabela de `sides` do `comboOffer` e ativo em `menu_by_item`, e que `drink` está em `drinks` do `comboOffer` e ativo em `menu_by_item`.
     - Marca no `comment` do hambúrguer: `"Combo: <Porção> + <Bebida>"` junto ao ponto/observações.
     - Adiciona duas linhas reais em `invoice_items` (multiplicadas por `qty` do hambúrguer):
       - Acompanhamento (`rate = side_menu_row.rate`, `custom_course = side_menu_row.course`, `comment = f"Combo c/ {parent_label}"`)
       - Bebida (`rate = drink_menu_row.rate`, `custom_course = drink_menu_row.course`, `comment = f"Combo c/ {parent_label}"`)
     - Calcula o desconto unitário real no servidor: `unit_discount = max(0.0, flt(side_menu_row.rate + drink_menu_row.rate - configured_combo_price, 2))` e acumula `total_combo_discount += flt(unit_discount * qty, 2)`.
   - Na `POS Invoice` (tanto na criação quanto na atualização de rascunho existente):
     - Define `invoice.apply_discount_on = "Net Total"`, `invoice.additional_discount_percentage = 0` e `invoice.discount_amount = flt(total_combo_discount, 2)`.
     - Calcula `expected_grand_total = flt(items_subtotal - total_combo_discount + store_delivery_fee, 2)` antes de normalizar `Troco para`.
     - Registra em `extra_notes` (quando `total_combo_discount > 0`): `f"Desconto Combo: -R$ {total_combo_discount:.2f}".replace(".", ",")` para transparência na comanda do caixa.
3. **Compatibilidade de edição (`sync_order`) e faturamento (`make_invoice`) no PDV (`ury_order.py` + `pos/src/`):**
   - **Recálculo inteligente em `sync_order`:** como a entrega é *"a combinar"*, o operador de caixa frequentemente abre o pré-pedido de `/menu` em `/pos` (`handleEditOrder` → `sync_order`) para lançar a taxa de entrega — e eventualmente trocar uma lata (ex.: `Coca-Cola` por `Guaraná`) ou remover o combo a pedido do cliente no WhatsApp. Ao salvar via `sync_order`, se a `POS Invoice` tiver itens de hambúrguer marcados com `"Combo:"` no `comment`, o servidor recalcula `invoice.discount_amount` pareando apenas esses hambúrgueres marcados com combo (até sua `qty`) com os acompanhamentos e bebidas elegíveis presentes na comanda (priorizando linhas com `"Combo c/"` e aceitando bebida/porção substituta lançada pelo caixa). Assim:
     - Adicionar taxa de entrega mantém o desconto intacto;
     - Trocar `Coca-Cola` (R$ 6) por `Guaraná` (R$ 5) ajusta o desconto de R$ 4,00 para R$ 3,00 mantendo o preço fechado (`+R$ 14,90`);
     - Remover a porção ou a bebida zera o desconto daquele combo automaticamente;
     - Outros hambúrgueres sem `"Combo:"` no mesmo pedido nunca recebem desconto indevido.
   - **Exibição consistente na tela de edição do `/pos` (`Orders.tsx` / `pos-store.ts` / `OrderPanel.tsx`):** ao abrir um rascunho em `handleEditOrder`, o `discount_amount` do rascunho é carregado na aba para que o `OrderPanel` exiba a linha de desconto e o mesmo `Total` líquido que aparecerá no `PaymentDialog` (mantendo porção e bebida como linhas visíveis na comanda do caixa para facilitar trocas rápidas de sabor).
   - **Permissão em `make_invoice`:** ao receber `additionalDiscountAmount`, se o valor enviado for **igual** ao `discount_amount` já gravado na `POS Invoice` em rascunho (`flt(additionalDiscountAmount, 2) == flt(existing_draft_discount, 2)` e `additionalDiscount` vazio/zero), permite manter esse desconto pré-aprovado pelo sistema sem exigir que o `POS Profile` do operador tenha permissão de criar descontos manuais arbitrários. Qualquer desconto novo ou diferente do gravado continua exigindo `_authorize_discount_profile_and_role(pos_profile)`.

---

## 7. O Que Fica a Cargo do Construtor na Implementação

- Refinamento responsivo de CSS (`.combo-offer-*`) em `static-menu/styles.css` seguindo os tokens visuais existentes (`--paper`, `--orange`, `--ink`, touch targets `>= 44px`, foco visível `:focus-visible`).
- Testes automatizados cobrindo `menu_sync.py` (`comboOffer` no payload), `create_public_order` (cálculo do `discount_amount`, itens expandidos para KDS e rejeição de item inativo) e verificação de paridade `sync-static-menu.sh --check`.
