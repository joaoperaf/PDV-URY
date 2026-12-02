# Roteiro de Execução — Issues do Pente Fino (Ordem de Prioridade)

> Guia visual simples na ordem recomendada para deixarmos o **PDV-URY (Péricles Burger)** limpo, rápido e 100% em PT-BR.

---

## 🔴 Prioridade 1 (P1) — Operação Diária Crítica (Fazer Primeiro)

- [x] **1º · Issue [#31](https://github.com/joaoperaf/PDV-URY/issues/31) — Pagamento com Centavos Exatos e Desconto em R$ (`/pos`)** *(Concluída — PR #40)*
  - **O que resolve:** Para de arredondar centavos para cima/baixo (ex.: `R$ 34,90` continua `R$ 34,90`) e libera desconto tanto em `R$` quanto em `%`.

- [x] **2º · Issue [#32](https://github.com/joaoperaf/PDV-URY/issues/32) — Venda Rápida em 1 Tela Só no PDV (`/pos`)** *(Concluída — PR #41)*
  - **O que resolve:** Coloca o botão **"Cobrar e Enviar"** direto na sacola (sem precisar mudar de aba), libera venda de Balcão sem obrigar telefone, cria campos de **Endereço + Taxa de Entrega** no Delivery, adiciona **Ponto da Carne** no PDV e pede troco inicial só em Dinheiro.

- [x] **3º · Issue [#39](https://github.com/joaoperaf/PDV-URY/issues/39) — Varredura Final 100% PT-BR (PDV, Painel e Backend)** *(Concluída — PR #42)*
  - **O que resolve:** Traduz todos os avisos, abas (`Tab 1` → `Pedido 1`), modais (`Remove Cart`), cargos e erros de API que ainda sobraram em inglês.

- [x] **4º · Issue [#33](https://github.com/joaoperaf/PDV-URY/issues/33) — Cardápio Único Sincronizado (`/ury/menu` + WhatsApp `/menu`)** *(Concluída)*
  - **O que resolve:** Junta os dois cardápios em um só: alterou preço, foto, descrição, adicional ou clicou em **"Pausar item esgotado"** no painel, atualiza na hora o PDV e o Cardápio Digital do WhatsApp (já com o número oficial da loja).

---

## 🟡 Prioridade 2 (P2) — Limpeza de Tela e Enxugamento (Fazer em Seguida)

- [x] **5º · Issue [#35](https://github.com/joaoperaf/PDV-URY/issues/35) — Limpeza dos Cadastros: Loja, Caixa e Equipe (`/ury`)** *(Concluída — PR #45)*
  - **O que resolve:** Tira Salão, Mesas e Almoxarifado da frente; inclui WhatsApp/Taxa de Entrega nos Dados da Loja; e simplifica Usuários para só **3 cargos** (*Dono*, *Caixa*, *Cozinha*) definindo a senha na hora.

- [x] **6º · Issue [#34](https://github.com/joaoperaf/PDV-URY/issues/34) — Dashboard Direto ao Ponto (`/ury/dashboard`)** *(Concluída — PR #46)*
  - **O que resolve:** Junta os gráficos repetidos de horário em um só, adiciona filtro **"Ontem"**, esconde o seletor *"Todas as Filiais"* (para 1 loja) e esconde o atalho técnico do ERP.

- [x] **7º · Issue [#37](https://github.com/joaoperaf/PDV-URY/issues/37) — Cozinha KDS Única + Desativar Módulos sem Uso** *(Concluída — PR #47)*
  - **O que resolve:** Coloca alerta sonoro e botão **Tela Cheia** no `/pos/kitchen`, e esconde de vez `/mosaic`, `/urypos`, *Dividir/Juntar Conta*, *Checklist bloqueante* e *Totem*.

- [x] **8º · Issue [#36](https://github.com/joaoperaf/PDV-URY/issues/36) — Credenciais e Vínculo de Produtos do iFood no Painel (`/ury/aggregator`)** *(Concluída — PR #48)*
  - **O que resolve:** Permite colar as chaves da API do iFood e amarrar os lanches do catálogo direto no painel `/ury`, sem nunca precisar abrir o ERPNext.

---

## 🔵 Prioridade 3 (P3) — Acabamento Final

- [x] **9º · Issue [#38](https://github.com/joaoperaf/PDV-URY/issues/38) — Relatórios Enxutos (4 Visões) + Cupom do Motoboy** *(Concluída na branch `feat/issue-38-reports-delivery-receipt`)*
  - **O que resolve:** Resume os 12 relatórios espalhados em **4 relatórios práticos** (Faturamento, Pedidos/Cancelados, Produtos/Horários e Clientes com WhatsApp) e deixa o cupom impresso com endereço, observações e troco bem grandes para a entrega.
