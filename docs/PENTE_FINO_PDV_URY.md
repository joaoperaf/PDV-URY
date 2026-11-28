# Pente Fino Completo de Funcionalidades — PDV-URY (Péricles Burger)

> **Visão do Dono do Produto & Plano Diretor de Enxugamento**  
> Este documento relaciona **todas as 45 funcionalidades atuais** da aplicação, explica **como usar cada uma na prática** e define **o que manter, simplificar, corrigir ou remover** para deixar o software 100% enxuto, limpo e aderente à operação real do cliente.

## Resumo Executivo do Diagnóstico

- **Total de funcionalidades auditadas:** 45 itens em 8 módulos
- **MANTER (Essencial):** 10 itens — núcleo sólido que já resolve a operação real
- **SIMPLIFICAR (Enxugar Tela):** 19 itens — bons recursos, mas com excesso de campos, cliques ou gráficos duplicados
- **CORRIGIR (Ajuste de Regra):** 7 itens — ajustes críticos para a realidade brasileira de hamburgueria/delivery
- **OCULTAR / REMOVER (Excesso):** 9 itens — heranças de restaurante de salão, totens ou sistemas duplicados que poluem a tela

### Os 5 Grandes Cortes/Melhorias Recomendados para Deixar o Sistema Redondo:
1. **Caixa de 1 Tela Só (`/pos`):** Incluir botão **'Cobrar e Enviar'** direto na sacola do PDV (sem obrigar ir para a aba Pedidos quando o cliente paga na hora), liberar **Cliente Opcional no Balcão**, pedir **Endereço + Taxa de Entrega** no Delivery e **eliminar o arredondamento indiano de centavos** (`R$ 34,90` continuar `R$ 34,90`).
2. **Cardápio Único Sincronizado (`/ury/menu` ↔ `/menu`):** Unificar o cadastro para que alterar preço, foto, descrição, adicional ou pausar um lanche esgotado em `/ury/menu` atualize automaticamente tanto o PDV quanto o Cardápio Digital do WhatsApp (`/menu`).
3. **Dashboard Enxuto (`/ury/dashboard`):** Manter Alertas, os 4 Cards de Indicadores, Canais, Pagamentos e Top 5 Lanches; fundir os 2 gráficos repetidos de horário e ocultar seletores de 'Múltiplas Filiais' quando só existir 1 loja.
4. **Limpeza Pesada nos Cadastros (`/ury/branch`, `/ury/pos-profile`, `/ury/user`):** Esconder Salões, Mesas, Séries `INV-`/`AGG-`, Almoxarifado, Sub-caixas e as 60+ roles técnicas do ERPNext — deixando apenas 3 cargos simples (`Dono`, `Caixa`, `Cozinha`) com senha definida na hora.
5. **Fim das Duplicidades (`Mosaic`, `POS v1`, `Split/Merge de Fatura`, `Totem`):** Adotar `/pos/kitchen` como KDS oficial único (com som e tela cheia) e desativar `/mosaic`, `/urypos`, `Dividir/Juntar Fatura` e telas vazias.

---

## 1. Painel Operacional / Dashboard Principal
- **Rota(s):** `/ury/dashboard` | **Público:** Dono do Negócio / Gerente
- **Visão Geral:** É a central de comando do restaurante. Mostra se há gargalos acontecendo agora na chapa ou no caixa, quanto a loja vendeu no dia/semana/mês, de quais canais vieram os pedidos e quais lanches mais saem. Hoje já está funcional com dados reais, porém ainda exibe excesso de gráficos simultâneos e controles multi-filial desnecessários para uma operação de loja única.

### [DASH-01] Seletor Global de Filial e Identificação da Loja no Topo
- **Onde fica:** Cabeçalho superior fixo (/ury/*) e badge ao lado de 'Painel Operacional'
- **O que faz:** Permite alternar a visualização de todo o painel entre 'Todas as Filiais' ou uma filial específica (ex.: matriz vs. filial 2), recalculando indicadores, alertas, gráficos e cadastros.
- **Como fazer na prática:**
  1. No canto superior direito do painel (/ury), clique no botão com ícone de prédio ao lado do sino.
  2. Escolha 'Todas as Filiais' ou o nome da unidade desejada.
  3. Todos os números da tela e cadastros mudam automaticamente para a loja escolhida.
- **Diagnóstico (Realidade vs. Poluição):** Para a realidade atual do Péricles Burger (1 loja em operação), ter um seletor 'Todas as Filiais' no topo E outro selo repetindo o nome da filial abaixo ocupa espaço nobre e gera dúvida no operador.
- **DECISÃO (Editável):** `SIMPLIFICAR (Enxugar Tela)`
- **COMO QUEREMOS DEIXAR / ANOTAÇÕES:** Ocultar automaticamente o seletor quando houver apenas 1 loja cadastrada, exibindo apenas o nome da unidade de forma limpa.

### [DASH-02] Sino de Notificações e Menu do Usuário (Atalho ERP, Cache e Logout)
- **Onde fica:** Canto superior direito de /ury/*
- **O que faz:** O sino abre uma gaveta lateral com os últimos avisos do sistema (ex.: cancelamento vindo do iFood ou atraso). O botão do perfil mostra o usuário logado e oferece 3 ações: 'Ir para o ERP (Desk)', 'Limpar Cache' e 'Sair'.
- **Como fazer na prática:**
  • Ver avisos: clique no ícone de Sino -> leia os alertas -> clique em 'Marcar todas como lidas' ou no 'X'.
  • Limpar travamentos visuais: clique no avatar do usuário -> 'Limpar Cache' (recarrega dados limpos).
  • Encerrar acesso: clique no avatar -> 'Sair'.
- **Diagnóstico (Realidade vs. Poluição):** O botão 'Ir para o ERP (Desk)' joga o usuário dentro do ERPNext completo (/app), com centenas de menus contábeis, RH e indústria que assustam qualquer operador. Além disso, 'Limpar Cache' é jargão técnico.
- **DECISÃO (Editável):** `SIMPLIFICAR (Enxugar Tela)`
- **COMO QUEREMOS DEIXAR / ANOTAÇÕES:** Restringir 'Ir para o ERP' apenas ao perfil Administrador Técnico e renomear 'Limpar Cache' para 'Recarregar Sistema' apenas em menu de suporte.

### [DASH-03] Seletor de Período (Hoje / 7 dias / 30 dias) e Botão Atualizar
- **Onde fica:** Topo direito do Painel Operacional (/ury/dashboard)
- **O que faz:** Muda a janela de análise dos cards de faturamento e dos gráficos entre o movimento de hoje, os últimos 7 dias ou os últimos 30 dias, comparando sempre com o período imediatamente anterior.
- **Como fazer na prática:**
  1. Clique em 'Hoje', '7 dias' ou '30 dias' na barra seletora do topo.
  2. Para buscar vendas que acabaram de acontecer sem recarregar o navegador, clique em 'Atualizar'.
- **Diagnóstico (Realidade vs. Poluição):** Muito útil e direto. Faz sentido adicionar apenas um seletor simples de 'Ontem' ou data específica para conferência do fechamento da noite anterior.
- **DECISÃO (Editável):** `MANTER (Essencial)`
- **COMO QUEREMOS DEIXAR / ANOTAÇÕES:** Manter como está; opcionalmente incluir atalho 'Ontem' para conferir o turno da noite anterior.

### [DASH-04] Faixa de Alertas Operacionais Acionáveis (Topo do Dashboard)
- **Onde fica:** Primeira seção visível em /ury/dashboard
- **O que faz:** Monitora 4 problemas reais da operação: (1) comandas atrasadas na chapa além do tempo limite, (2) pedidos abertos no caixa há mais de 20 min sem pagamento, (3) turno de caixa esquecido aberto de dia anterior e (4) pedidos iFood travados sem vínculo de produto. Se tudo estiver em dia, mostra faixa verde.
- **Como fazer na prática:**
  1. Ao abrir o painel, olhe a primeira faixa colorida no topo.
  2. Se houver alerta vermelho ('Urgente') ou amarelo ('Atenção'), clique no botão à direita do alerta ('Abrir Cozinha', 'Revisar Pedidos', 'Abrir PDV' ou 'Ver Agregadores') para resolver em 1 clique.
- **Diagnóstico (Realidade vs. Poluição):** Excelente funcionalidade para dono/gerente não deixar pedido esquecido nem caixa aberto virando o dia. Quando não há alertas, a faixa verde pode ser ainda mais discreta para economizar espaço vertical.
- **DECISÃO (Editável):** `MANTER (Essencial)`
- **COMO QUEREMOS DEIXAR / ANOTAÇÕES:** Manter os 4 alertas reais; compactar a faixa verde quando não houver pendências.

### [DASH-05] Cards Principais de KPIs (Faturamento, Pedidos Concluídos e Ticket Médio)
- **Onde fica:** Segunda faixa em /ury/dashboard (3 primeiros cards)
- **O que faz:** Mostra o Faturamento bruto pago (R$), o total de Pedidos Concluídos (exibindo ao lado quantos foram cancelados) e o Ticket Médio por pedido, cada um com seta verde/vermelha de evolução percentual (ex.: +14,5% vs. ontem).
- **Como fazer na prática:**
  Leitura direta ao entrar no painel. Mude o período ('Hoje', '7 dias', '30 dias') no topo para comparar o ritmo de vendas.
- **Diagnóstico (Realidade vs. Poluição):** Essencial, limpo e direto à realidade do dono. Mostra exatamente os 3 números que todo dono de hamburgueria quer bater o olho no celular ou computador.
- **DECISÃO (Editável):** `MANTER (Essencial)`
- **COMO QUEREMOS DEIXAR / ANOTAÇÕES:** Manter integralmente no topo do Dashboard.

### [DASH-06] Card 'Fila Operacional Agora' (Na Chapa + Contas em Aberto)
- **Onde fica:** Quarto card da grade de indicadores em /ury/dashboard
- **O que faz:** Mostra em tempo real quantos pedidos estão 'na chapa' (aguardando preparo no KDS nas últimas 3h) e quantas contas estão 'em aberto' (aguardando pagamento/entrega no caixa), com link direto 'Ver KDS'.
- **Como fazer na prática:**
  Bata o olho no 4º card para saber se a cozinha está afogada. Clique em 'Ver KDS' para abrir a tela da chapa.
- **Diagnóstico (Realidade vs. Poluição):** Totalmente alinhado à realidade de delivery e balcão. Muito útil nos horários de pico (19h às 23h).
- **DECISÃO (Editável):** `MANTER (Essencial)`
- **COMO QUEREMOS DEIXAR / ANOTAÇÕES:** Manter integralmente.

### [DASH-07] Conjunto de 5 Gráficos Analíticos no Mesmo Painel
- **Onde fica:** Centro do /ury/dashboard (2 linhas grandes de gráficos)
- **O que faz:** Exibe 5 blocos visuais de uma vez: (1) Evolução de Vendas/Pedidos com chave Receita vs. Pedidos; (2) Canais de Venda e Delivery com % e ticket médio; (3) Horários de Maior Movimento; (4) Top 5 Produtos Mais Vendidos; e (5) Meios de Pagamento (PIX, Cartão, Dinheiro).
- **Como fazer na prática:**
  • No gráfico 'Evolução', clique em 'Receita (R$)' ou 'Pedidos' para alternar as barras.
  • Passe o mouse/toque sobre qualquer barra para ver o valor exato e a quantidade de pedidos.
  • Se 'Hoje' estiver sem vendas, clique no botão 'Ver últimos 30 dias' exibido no centro.
- **Diagnóstico (Realidade vs. Poluição):** AQUI HÁ EXCESSO DE INFORMAÇÃO NA TELA! Quando o filtro está em 'Hoje', o gráfico 'Evolução de Vendas por faixa horária' e o gráfico 'Horários de Maior Movimento' mostram praticamente a MESMA coisa duas vezes! São 5 painéis densos empilhados que obrigam a rolar muita tela.
- **DECISÃO (Editável):** `SIMPLIFICAR (Enxugar Tela)`
- **COMO QUEREMOS DEIXAR / ANOTAÇÕES:** Fundir 'Evolução' + 'Horários de Pico' em 1 único gráfico inteligente e deixar na tela principal apenas: Canais, Meios de Pagamento e Top 5 Lanches (movendo análises detalhadas para Relatórios).

### [DASH-08] Tabela 'Movimentações Recentes do PDV' e Barra Inferior Global
- **Onde fica:** Rodapé de /ury/dashboard e barra fixa inferior (/ury e /pos)
- **O que faz:** Lista as últimas 10 vendas/pedidos (#Número, código da fatura, cliente, canal, horário, status Pago/Em Aberto/Cancelado e valor). Abaixo dela, a barra fixa traz 5 ícones: Início, PDV, Pedidos, Cozinha (KDS) e Cardápio Digital.
- **Como fazer na prática:**
  • Confira os últimos lançamentos direto na tabela ou clique em 'Relatório de faturas' para ver o histórico.
  • Use os 5 botões da barra inferior para pular instantaneamente entre Gestão, Caixa, Pedidos e Cozinha.
- **Diagnóstico (Realidade vs. Poluição):** A tabela exibe códigos internos ('INV-00012') junto com o número do pedido ('#12'), o que polui a coluna. Já a barra inferior com 5 ícones é excelente, só precisa destacar visualmente melhor em qual módulo você está.
- **DECISÃO (Editável):** `SIMPLIFICAR (Enxugar Tela)`
- **COMO QUEREMOS DEIXAR / ANOTAÇÕES:** Destacar apenas o número curto do pedido (#12) na tabela e manter a barra inferior rápida de 5 atalhos.

---

## 2. Cadastros do Negócio: Cardápio, Agregadores e Loja
- **Rota(s):** `/ury/menu · /ury/aggregator · /ury/branch` | **Público:** Dono do Negócio / Gerente
- **Visão Geral:** Onde você cadastra os lanches, preços, fotos, canais de entrega (iFood/WhatsApp) e dados da hamburgueria. Hoje este é o ponto com MAIOR oportunidade de limpeza: há conceitos de restaurante chique de salão ('Etapas/Courses', 'Cardápio por Salão') e uma divisão técnica entre o cardápio do PDV e o cardápio digital do WhatsApp.

### [CAD-01] Listagem, Busca, Alternância Grade/Lista e Filtros de Cardápio
- **Onde fica:** Menu lateral -> Cardápio (/ury/menu)
- **O que faz:** Exibe todos os produtos cadastrados no cardápio do PDV, permitindo filtrar por qual cardápio está selecionado, filtrar por categoria ('Etapa'), buscar por nome e alternar entre visualização em tabela (Lista) ou cartões (Grade).
- **Como fazer na prática:**
  1. Acesse 'Cardápio' na barra lateral de /ury.
  2. Use a caixa 'Todas as Etapas' para filtrar (ex.: Hamburgers, Bebidas) ou digite na busca.
  3. Clique nos ícones de grade/lista ao lado dos filtros para mudar o formato da tela.
- **Diagnóstico (Realidade vs. Poluição):** A barra superior tem 2 seletores, 1 alternador de visão, 1 busca e 3 botões de cadastro — 7 controles na mesma linha! E o termo 'Etapa' (tradução de Menu Course: Entrada/Prato Principal/Sobremesa) não faz sentido em hamburgueria; o nome certo e intuitivo é 'Categoria'.
- **DECISÃO (Editável):** `SIMPLIFICAR (Enxugar Tela)`
- **COMO QUEREMOS DEIXAR / ANOTAÇÕES:** Renomear 'Etapa' para 'Categoria', fixar 1 cardápio principal automático e enxugar a barra superior para apenas: Busca + Filtro de Categoria + botão '+ Novo Produto'.

### [CAD-02] Adicionar / Editar Item do Cardápio (Foto, Preço, Destaque e Pausar)
- **Onde fica:** Gaveta lateral em /ury/menu (botão 'Adicionar Item' ou ícone de lápis)
- **O que faz:** Cadastra um produto novo ou altera um existente: Nome, Preço (R$), Categoria, Upload de Foto (até 5 MB), marcação 'Prato Especial' (destaque no PDV) e 'Desativado' (pausa o item quando acaba ingrediente).
- **Como fazer na prática:**
  1. Em /ury/menu, clique em '+ Adicionar Item' (ou no lápis de um item existente).
  2. Preencha Nome do lanche, Valor (ex.: 32.90) e selecione a Categoria (ou crie uma na hora).
  3. Envie a foto do produto, marque se quiser destacar ou pausar ('Desativado') e clique em 'Salvar'.
- **Diagnóstico (Realidade vs. Poluição):** Falta descrição do lanche (ingredientes que aparecem no cardápio digital!), botão rápido de 'Pausar/Ativar' direto na lista (sem abrir gaveta quando acaba o bacon na sexta à noite!) e algumas mensagens de aviso ainda aparecem em inglês ('Item saved').
- **DECISÃO (Editável):** `CORRIGIR (Ajuste de Regra)`
- **COMO QUEREMOS DEIXAR / ANOTAÇÕES:** Incluir campo 'Descrição/Ingredientes', adicionar chave rápida 'Disponível / Esgotado' direto na linha do produto e traduzir 100% dos avisos restantes.

### [CAD-03] Múltiplos Cardápios, Cadastro de Etapas Separado e Upload CSV em Lote
- **Onde fica:** Botões 'Adicionar Etapa' e 'Adicionar Cardápio' em /ury/menu
- **O que faz:** Permite criar vários cardápios diferentes para a mesma loja (ex.: Cardápio Almoço, Cardápio Jantar) e subir dezenas de itens de uma vez via planilha CSV.
- **Como fazer na prática:**
  • Criar cardápio extra: clique em 'Adicionar Cardápio' -> dê nome, escolha a filial e adicione linhas ou suba um CSV.
  • Criar categoria separada: clique em 'Adicionar Etapa' -> digite o nome -> Salvar.
- **Diagnóstico (Realidade vs. Poluição):** Excesso clássico de sistema grande. Uma hamburgueria opera 1 cardápio centralizado. Ter 'Adicionar Cardápio' ao lado de 'Adicionar Item' faz o usuário clicar errado achando que vai cadastrar um lanche.
- **DECISÃO (Editável):** `OCULTAR / REMOVER (Excesso)`
- **COMO QUEREMOS DEIXAR / ANOTAÇÕES:** Remover 'Adicionar Cardápio' da visão diária (manter 1 cardápio único da loja) e embutir o gerenciamento de Categorias e Importação CSV em um menu secundário discreto.

### [CAD-04] Gestão Unificada de Adicionais, Ponto da Carne e Sincronização com /menu
- **Onde fica:** Hoje dividido entre ERP (/app/item) e arquivo static-menu/menu.json
- **O que faz:** Controla os adicionais pagos (Carne extra, Bacon, Cheddar, Cebola caramelizada), opções de Ponto da Carne e sincroniza os produtos/preços do PDV com o Cardápio Digital Público (/menu).
- **Como fazer na prática:**
  • Hoje para o PDV: é preciso abrir o ERP (/app/item), ir na tabela 'POS Add-On Items' e vincular itens.
  • Hoje para o site WhatsApp (/menu): os itens vêm de static-menu/menu.json e os adicionais ficam no script.
- **Diagnóstico (Realidade vs. Poluição):** PONTO CRÍTICO DE OPERAÇÃO! O dono não pode alterar o preço do 'Duplo Cheddar' no painel /ury/menu e ter que editar código/JSON separado para atualizar o site do cliente (/menu), nem entrar no ERP para criar um adicional!
- **DECISÃO (Editável):** `CORRIGIR (Ajuste de Regra)`
- **COMO QUEREMOS DEIXAR / ANOTAÇÕES:** Unificar tudo em /ury/menu: ao salvar/pausar um lanche ou adicional no painel, atualizar automaticamente tanto o PDV quanto o Cardápio Digital (/menu)!

### [CAD-05] Cadastro de Canais / Agregadores de Delivery (iFood, 99Food, WhatsApp)
- **Onde fica:** Menu lateral -> Agregadores / Delivery (/ury/aggregator)
- **O que faz:** Registra plataformas externas de venda. Ao criar um canal (ex.: iFood), o sistema cria sozinho o Cliente comercial, a Lista de Preços própria em R$ (caso cobre preço diferente no iFood) e a Forma de Pagamento vinculada.
- **Como fazer na prática:**
  1. Acesse 'Agregadores / Delivery' em /ury.
  2. Clique em '+ Adicionar Agregador' -> toque num atalho rápido ('+ iFood', '+ WhatsApp', etc.) -> 'Salvar'.
  3. Se quiser usar tabela de preço exclusiva para o app, clique no ícone de lápis e troque a Lista de Preços.
- **Diagnóstico (Realidade vs. Poluição):** Funcionalidade enxuta e bem resolvida, mas se o cliente só trabalha com iFood (e WhatsApp próprio), não precisamos destacar Rappi/Aiqfome/99Food nem expor jargões como 'Lista de Preços Standard Selling'.
- **DECISÃO (Editável):** `SIMPLIFICAR (Enxugar Tela)`
- **COMO QUEREMOS DEIXAR / ANOTAÇÕES:** Manter focado em iFood + canais realmente usados pelo cliente, simplificando a edição de preços diferenciados.

### [CAD-06] Motor Oficial iFood API (Recebimento Automático, Vínculo e Status)
- **Onde fica:** Card informativo em /ury/aggregator + DocTypes iFood no backend (/app)
- **O que faz:** Conecta direto na API do iFood a cada 1 minuto: baixa pedidos novos, confere se os códigos externos dos itens estão vinculados aos lanches do PDV, joga na Cozinha (KDS), confirma no iFood, avisa 'Pronto para Retirada' quando o chapeiro conclui e cancela sozinho se o cliente cancelar no app.
- **Como fazer na prática:**
  • Hoje: é preciso ir ao ERP (/app/ifood-settings), colar Client ID, Client Secret e Merchant ID, ativar o polling e mapear os códigos em /app/ifood-item-mapping.
  • Depois de configurado: tudo acontece sozinho sem digitar nada no caixa.
- **Diagnóstico (Realidade vs. Poluição):** O motor por trás já está pronto e testado, mas a tela para colar as chaves do iFood e amarrar 'Código iFood -> Lanche do PDV' ainda está escondida no ERPNext Desk (/app), fora do painel /ury/aggregator!
- **DECISÃO (Editável):** `SIMPLIFICAR (Enxugar Tela)`
- **COMO QUEREMOS DEIXAR / ANOTAÇÕES:** Trazer os campos de credenciais iFood e a telinha de 'Vincular Produtos do iFood' diretamente para dentro de /ury/aggregator, eliminando qualquer ida ao ERP.

### [CAD-07] Dados da Loja / Filial (Nome, Endereço, CNPJ, Séries e Impostos)
- **Onde fica:** Menu lateral -> Dados da Loja (/ury/branch)
- **O que faz:** Permite visualizar e editar o cadastro da unidade: Nome da Filial, Endereço, CNPJ, Prefixo de Faturas (INV-), Prefixo de Agregadores (AGG-), Modelo de Imposto Padrão e Cardápio Ativo.
- **Como fazer na prática:**
  1. Acesse 'Dados da Loja' em /ury.
  2. Clique no ícone de lápis ('Editar') na linha da loja.
  3. Altere os campos desejados e clique em 'Salvar' no canto superior direito.
- **Diagnóstico (Realidade vs. Poluição):** Por que listar uma tabela de filiais antes de abrir os dados se só existe 1 loja? Além disso, campos técnicos como 'Prefixo da Série de Faturas (INV-)', 'Prefixo AGG-' e 'Modelo de Imposto Padrão' poluem a tela, enquanto faltam campos vitais da realidade do cliente: Telefone/WhatsApp do Cardápio Digital e Taxa de Entrega padrão!
- **DECISÃO (Editável):** `SIMPLIFICAR (Enxugar Tela)`
- **COMO QUEREMOS DEIXAR / ANOTAÇÕES:** Abrir direto a ficha limpa da loja (sem lista prévia se houver 1 filial), esconder séries/impostos técnicos e incluir 'WhatsApp de Pedidos' + 'Taxa de Entrega Padrão'.

### [CAD-08] Configurações de Salão Padrão, Cardápio por Salão e por Tipo de Pedido
- **Onde fica:** Metade inferior da tela Dados da Loja (/ury/branch)
- **O que faz:** Permite vincular um 'Salão Padrão' (ex.: Main Dining), ativar 'Cardápio por Salão' (preços diferentes na varanda vs. salão interno) e 'Cardápio por Tipo de Pedido'.
- **Como fazer na prática:**
  Dentro da edição de /ury/branch, rolando até as seções 'Cardápio' e 'Salão', ativando os seletores correspondentes.
- **Diagnóstico (Realidade vs. Poluição):** 100% FORA DA REALIDADE DO CLIENTE! A operação não usa salão nem preços por ambiente. Essas duas seções ocupam metade da página de Dados da Loja à toa.
- **DECISÃO (Editável):** `OCULTAR / REMOVER (Excesso)`
- **COMO QUEREMOS DEIXAR / ANOTAÇÕES:** Ocultar completamente da interface todas as subseções de Salão, Cardápio por Salão e Cardápio por Tipo.

---

## 3. Configurações Operacionais, Equipe e Relatórios
- **Rota(s):** `/ury/pos-profile · /ury/user · /ury/production-unit · /ury/reports` | **Público:** Dono do Negócio / Administrador
- **Visão Geral:** Reúne a configuração das regras do caixa, formas de pagamento aceitas, impressoras, contas de funcionários e os 12 relatórios gerenciais. Tem ótimos recursos de controle, mas ainda expõe termos de ERP industrial ('Almoxarifado', 'Múltiplos Caixas', '60+ cargos do ERP') e relatórios repetitivos.

### [CFG-01] Perfil de PDV — Aba Detalhes (Regras do Caixa, Estoque e Mesas)
- **Onde fica:** Menu lateral -> Configurações -> Perfil de PDV (/ury/pos-profile)
- **O que faz:** Define o comportamento do terminal de vendas: Empresa, Almoxarifado/Estoque, Lista de Preços, Formato de Impressão, 6 chaves liga/desliga (Descontos, Reimpressão KOT, Múltiplos Caixas, Exigir Fechamento Diário, Editar Tipo de Pedido, Reiniciar Numeração Diária) + Limite de Faturas Pagas e Tempo de Alerta de Mesa.
- **Como fazer na prática:**
  1. Vá em Configurações -> Perfil de PDV -> clique no ícone de lápis do perfil ativo.
  2. Na aba 'Detalhes', ligue/desligue as chaves desejadas (ex.: Descontos, Reiniciar senha do dia) -> 'Salvar'.
- **Diagnóstico (Realidade vs. Poluição):** Muita carga técnica para o dono: 'Almoxarifado', 'Lista de Preços Standard Selling', 'Múltiplos Caixas Simultâneos' (sub-caixa) e 'Tempo de Alerta de Mesa (minutos)' (sendo que não há mesas!) não deveriam aparecer na tela.
- **DECISÃO (Editável):** `SIMPLIFICAR (Enxugar Tela)`
- **COMO QUEREMOS DEIXAR / ANOTAÇÕES:** Transformar em uma tela direta 'Regras do Caixa' mantendo apenas os interruptores úteis: Permitir Desconto, Exigir Fechamento Diário, Reiniciar Nº do Pedido Todo Dia e Tempo Limite da Cozinha (min).

### [CFG-02] Perfil de PDV — Formas de Pagamento, Operadores e Impressão
- **Onde fica:** Abas 'Configurações de Impressão' e 'Usuários e Pagamentos' em /ury/pos-profile
- **O que faz:** Define quais meios de pagamento aparecem na hora de cobrar no caixa (Dinheiro, PIX, Crédito, Débito), qual deles vem preenchido como padrão, quais usuários podem abrir esse caixa e o formato de cupom/QZ Tray.
- **Como fazer na prática:**
  1. Dentro do Perfil de PDV, clique em 'Editar' e abra a aba 'Usuários e Pagamentos'.
  2. Em 'Formas de Pagamento', clique em '+ Adicionar Pagamento' para incluir PIX, Cartão, etc. e marque o padrão.
  3. Clique em 'Salvar'.
- **Diagnóstico (Realidade vs. Poluição):** Essencial, mas hoje exige vincular manualmente cada funcionário novo também aqui dentro (além da tela de Usuários), senão o funcionário fica bloqueado ao tentar abrir o PDV!
- **DECISÃO (Editável):** `SIMPLIFICAR (Enxugar Tela)`
- **COMO QUEREMOS DEIXAR / ANOTAÇÕES:** Manter configuração clara das Formas de Pagamento e Impressora; automatizar o vínculo dos usuários da equipe.

### [CFG-03] Gestão de Usuários e Cargos da Equipe
- **Onde fica:** Menu lateral -> Configurações -> Usuários (/ury/user)
- **O que faz:** Cria e edita logins para quem trabalha na hamburgueria (Nome, E-mail, Cargo/Perfil e status Ativo/Inativo).
- **Como fazer na prática:**
  1. Vá em Configurações -> Usuários -> clique em '+ Adicionar Usuário'.
  2. Informe Nome, E-mail e escolha o Perfil -> clique em 'Criar Usuário'.
- **Diagnóstico (Realidade vs. Poluição):** DOIS PROBLEMAS SÉRIOS HOJE: (1) O campo 'Perfil (Role)' carrega TODAS as ~60 funções do ERPNext em inglês ('Manufacturing User', 'Fleet Manager', 'Accounts User', 'URY Waiter'...). (2) Não permite definir uma senha direta na hora (tenta enviar e-mail de boas-vindas!) e não vincula sozinho o operador à Filial e ao Perfil de PDV.
- **DECISÃO (Editável):** `CORRIGIR (Ajuste de Regra)`
- **COMO QUEREMOS DEIXAR / ANOTAÇÕES:** Exibir apenas 3 perfis claros ('Dono / Gerente', 'Caixa / Atendente', 'Cozinha'), adicionar campo 'Definir Senha' direto no formulário e vincular automaticamente à loja e ao PDV ao salvar!

### [CFG-04] Unidades de Produção (Setores de Cozinha / KDS)
- **Onde fica:** Menu lateral -> Configurações -> Unid. de Produção (KDS) (/ury/production-unit)
- **O que faz:** Separa a cozinha em estações (ex.: 'Chapa' recebe Hambúrgueres, 'Copa' recebe Bebidas) para quem usa múltiplos monitores ou impressoras por setor.
- **Como fazer na prática:**
  Vá em Unid. de Produção -> '+ Adicionar Unidade' -> dê o nome, escolha a filial e os Grupos de Itens -> 'Salvar'.
- **Diagnóstico (Realidade vs. Poluição):** Se a cozinha do Péricles Burger trabalha com 1 tela única (onde a equipe vê o pedido inteiro: lanches + batata + bebida), configurar 'Grupos de Itens por Unidade de Produção' é burocracia desnecessária (o backend já tem fallback automático para a cozinha principal!).
- **DECISÃO (Editável):** `OCULTAR / REMOVER (Excesso)`
- **COMO QUEREMOS DEIXAR / ANOTAÇÕES:** Deixar 1 Cozinha Principal automática por padrão e ocultar este menu (ou deixá-lo em 'Opções Avançadas').

### [CFG-05] 8 Relatórios de Resumo de Vendas, Horários, Canais e Cancelamentos
- **Onde fica:** Menu lateral -> Relatórios (/ury/reports/* — grupo Resumo de Vendas)
- **O que faz:** Oferece 8 telas separadas: Vendas de Hoje, Vendas por Dia, Faturas por Dia, Vendas por Mês, Vendas por Horário, Vendas por Canal/Serviço, Pedidos Cancelados e Ticket Médio.
- **Como fazer na prática:**
  1. Clique em 'Relatórios' no menu lateral de /ury.
  2. Escolha o relatório desejado, selecione Data Inicial e Data Final no topo e clique em consultar/filtrar.
- **Diagnóstico (Realidade vs. Poluição):** Ter 8 relatórios separados para vendas cria uma parede de links onde vários repetem a mesma informação (ex.: 'Vendas de Hoje', 'Vendas por Dia' e 'Ticket Médio' são as mesmas colunas vistas por ângulos quase idênticos).
- **DECISÃO (Editável):** `SIMPLIFICAR (Enxugar Tela)`
- **COMO QUEREMOS DEIXAR / ANOTAÇÕES:** Consolidar os 8 em apenas 3 relatórios fortes e fáceis: (1) Faturamento e Fechamentos por Período, (2) Histórico Detalhado de Pedidos/Faturas (incluindo cancelados) e (3) Desempenho por Canal e Horário.

### [CFG-06] 4 Relatórios de Produtos Vendidos e Clientes (CRM)
- **Onde fica:** Menu lateral -> Relatórios (/ury/reports/* — grupo Clientes e Cardápio)
- **O que faz:** Oferece 4 telas: Vendas por Produto (ranking completo de saída), Base de Clientes, Clientes por Dia e Clientes Recorrentes (quem compra mais vezes).
- **Como fazer na prática:**
  Em /ury/reports, clique em 'Vendas por Produto' ou em um dos relatórios de clientes e filtre o período desejado.
- **Diagnóstico (Realidade vs. Poluição):** 'Vendas por Produto' é ótimo para saber o que manter no cardápio. Já ter 3 relatórios separados de clientes ('Base de Clientes', 'Clientes por Dia' e 'Clientes Recorrentes') pode virar 1 tela única de 'Clientes e Fidelidade' com telefone/WhatsApp fácil de copiar para mandar promoção!
- **DECISÃO (Editável):** `SIMPLIFICAR (Enxugar Tela)`
- **COMO QUEREMOS DEIXAR / ANOTAÇÕES:** Manter 'Vendas por Produto' e unificar os 3 relatórios de clientes em 1 tela prática de 'Clientes (CRM)'.

### [CFG-07] Assistente Inicial de Instalação (Setup Wizard)
- **Onde fica:** /ury/setup-wizard/0 e /ury/setup-wizard/1 (apenas na 1ª instalação)
- **O que faz:** Guia de boas-vindas quando o banco está zerado: define país/moeda/empresa no passo 1 e filial, salões, mesas, cardápio, pagamentos e equipe no passo 2.
- **Como fazer na prática:**
  Executado automaticamente apenas antes do primeiro uso; depois fica inativo e redireciona para /ury/dashboard.
- **Diagnóstico (Realidade vs. Poluição):** Como o ambiente já está instalado, não aparece mais no dia a dia — mas no código do Passo 2 ainda existem as etapas de 'Salões' e 'Mesas', que devem ser limpas caso reinstale em outra máquina no futuro.
- **DECISÃO (Editável):** `OCULTAR / REMOVER (Excesso)`
- **COMO QUEREMOS DEIXAR / ANOTAÇÕES:** Remover etapas de Salões e Mesas do wizard para futuras instalações limpas.

---

## 4. Frente de Caixa — Lançamento de Pedidos (PDV)
- **Rota(s):** `/pos/pos` | **Público:** Operador de Caixa / Atendente
- **Visão Geral:** A tela onde o caixa passa a maior parte do expediente lançando pedidos de balcão, WhatsApp/telefone, delivery próprio ou apps. Precisa ser ultra-rápida, exigir o mínimo possível de cliques e nunca travar o atendimento por burocracia.

### [PDV-01] Abertura Obrigatória de Turno / Caixa (Fundo de Troco)
- **Onde fica:** Tela inicial automática ao acessar /pos quando o caixa está fechado
- **O que faz:** Impede lançar vendas sem um turno aberto. Solicita confirmar o Perfil de PDV e digitar quanto há de fundo de troco na gaveta (ex.: R$ 150,00 em Dinheiro; R$ 0,00 nos demais).
- **Como fazer na prática:**
  1. Ao abrir /pos no início do expediente, digite o valor inicial em Dinheiro (ou deixe R$ 0,00).
  2. Clique em 'Abrir Caixa / Iniciar Turno' (se estiver R$ 0,00, confirme no segundo clique) -> o PDV libera na hora.
- **Diagnóstico (Realidade vs. Poluição):** Importante para bater a gaveta no fim da noite, mas hoje lista TODAS as formas de pagamento (PIX, Crédito, Débito, iFood) pedindo saldo de abertura — sendo que fundo de troco na vida real só existe em DINHEIRO na gaveta!
- **DECISÃO (Editável):** `SIMPLIFICAR (Enxugar Tela)`
- **COMO QUEREMOS DEIXAR / ANOTAÇÕES:** Pedir apenas 'Troco Inicial em Dinheiro na Gaveta (R$)' com 1 clique rápido para abrir o turno.

### [PDV-02] Checklist Obrigatório de Abertura e Fechamento (Bloqueio de Tela)
- **Onde fica:** Modal de bloqueio em /pos (ChecklistGateDialog)
- **O que faz:** Se houver perguntas cadastradas no perfil (ex.: 'Ligar fritadeira', 'Conferir bobina'), trava o acesso ao PDV até o operador marcar todas as caixinhas obrigatórias e digitar observações.
- **Como fazer na prática:**
  Aparece sozinho ao abrir ou fechar turno apenas se houver itens configurados no ERP; marque os itens com '*' e clique em Enviar.
- **Diagnóstico (Realidade vs. Poluição):** Funciona para grandes franquias com auditoria, mas numa operação enxuta trava o caixa na hora da correria. Além disso, se der erro de rede ao checar o checklist, hoje o código bloqueia o PDV por segurança!
- **DECISÃO (Editável):** `OCULTAR / REMOVER (Excesso)`
- **COMO QUEREMOS DEIXAR / ANOTAÇÕES:** Desativar o bloqueio de Checklist no PDV para garantir abertura de caixa instantânea e sem risco de trava.

### [PDV-03] Busca Rápida (Ctrl+K), Categorias Laterais e Filtro 'Itens Especiais'
- **Onde fica:** Topo e coluna esquerda do /pos/pos
- **O que faz:** Permite achar qualquer produto digitando parte do nome (atalho Ctrl+K no teclado), clicando nas categorias à esquerda ('Todos', 'Hamburgers', 'Entradas', 'Bebidas') ou filtrando apenas 'Itens Especiais'.
- **Como fazer na prática:**
  • Aperte Ctrl+K (ou clique na barra superior) e digite ex.: 'Cheddar'.
  • Ou clique na categoria desejada na barra esquerda (no celular, deslize as pílulas horizontais).
- **Diagnóstico (Realidade vs. Poluição):** A busca e as categorias laterais são rápidas e intuitivas. Já a faixa extra no topo só para os botões 'Todos' e 'Itens Especiais' ocupa uma barra horizontal inteira no meio da tela quase sem uso.
- **DECISÃO (Editável):** `SIMPLIFICAR (Enxugar Tela)`
- **COMO QUEREMOS DEIXAR / ANOTAÇÕES:** Manter Busca (Ctrl+K) + Categorias; mover 'Destaques/Mais Vendidos' para ser apenas a 1ª categoria, ganhando mais altura para os lanches.

### [PDV-04] Cards de Produto: Botão 'Adicionar' Rápido + Botão 'Opções' (Personalização)
- **Onde fica:** Grade central do /pos/pos + modal ProductDialog
- **O que faz:** Cada produto mostra foto, nome, preço e 2 botões claros: 'Adicionar' (joga 1 un. direto na sacola) e 'Opções' (abre janela para pôr observação especial do item, escolher adicionais/variantes e ajustar quantidade).
- **Como fazer na prática:**
  • Pedido padrão sem tirar nada: clique direto em 'Adicionar' quantas vezes quiser.
  • Pedido com adicional ou sem cebola/ponto da carne: clique em 'Opções', escolha os adicionais, digite a instrução e confirme.
- **Diagnóstico (Realidade vs. Poluição):** O card rápido ficou ótimo! Porém o modal 'Opções' (ProductDialog) hoje abre uma janela gigante de 3 colunas (foto enorme ocupando 1/3 da tela), não tem botões rápidos de Ponto da Carne (Mal passado / Ao ponto / Bem passado) e lança cada adicional como linha solta na sacola em vez de amarrado ao hambúrguer específico!
- **DECISÃO (Editável):** `CORRIGIR (Ajuste de Regra)`
- **COMO QUEREMOS DEIXAR / ANOTAÇÕES:** Deixar o modal 'Opções' compacto e igual à experiência do Cardápio Digital: botões rápidos de Ponto da Carne, adicionais com +/− vinculados ao lanche certo e observações rápidas (ex.: 'Sem cebola', 'Sem picles').

### [PDV-05] Múltiplas Abas de Pedido Simultâneas (Segurar Atendimento)
- **Onde fica:** Topo do painel direito da sacola em /pos/pos (OrderTabs)
- **O que faz:** Funciona como abas de navegador dentro da sacola: se você está montando um pedido pelo telefone e chega alguém no balcão, clica no '+' para abrir uma 'Aba 2' sem perder o carrinho da 'Aba 1'.
- **Como fazer na prática:**
  • Clique no botão '+' ao lado da aba atual no topo direito do PDV para iniciar outro atendimento.
  • Clique nas abas para alternar ou no 'X' para descartar (pede confirmação se tiver itens).
- **Diagnóstico (Realidade vs. Poluição):** Recurso útil no balcão/WhatsApp, mas o aviso ao fechar aba ainda está em inglês ('Remove Cart' / 'This cart contains items') e o visual com curvas decorativas ocupa espaço vertical precioso na sacola.
- **DECISÃO (Editável):** `SIMPLIFICAR (Enxugar Tela)`
- **COMO QUEREMOS DEIXAR / ANOTAÇÕES:** Manter de forma mais compacta (só exibir barra de abas se houver mais de 1 aba aberta ou um botão discreto '+ Espera') e traduzir o modal.

### [PDV-06] Seleção do Canal de Venda (Delivery, Agregadores, Retirada, Telefone)
- **Onde fica:** Painel direito da sacola em /pos/pos (OrderTypeSelect)
- **O que faz:** Define a modalidade do pedido: 'Delivery' (padrão), 'Agregadores' (muda o campo de cliente para escolher iFood/App), 'Retirada' (Take Away / Balcão) ou 'Telefone' (Phone In).
- **Como fazer na prática:**
  Clique em um dos 4 botões de canal no topo da sacola antes de finalizar o pedido.
- **Diagnóstico (Realidade vs. Poluição):** Ter 'Delivery' E 'Telefone' separados confunde o atendente (um pedido por telefone/WhatsApp para entregar em casa é Delivery ou Telefone?!). Na prática da hamburgueria, o que importa é: **Entrega (Delivery)**, **Retirada / Balcão** e **iFood / App**!
- **DECISÃO (Editável):** `SIMPLIFICAR (Enxugar Tela)`
- **COMO QUEREMOS DEIXAR / ANOTAÇÕES:** Reduzir de 4 para 3 opções ultra claras: 'Entrega', 'Retirada / Balcão' e 'iFood / App'.

### [PDV-07] Seleção e Cadastro Rápido de Cliente (Hoje Obrigatório em Todos os Pedidos)
- **Onde fica:** Campo de cliente logo abaixo do canal na sacola (/pos/pos)
- **O que faz:** Busca clientes já cadastrados pelo nome ou celular, ou abre mini-formulário (botão '+') para cadastrar Nome + Telefone na hora. Quando o canal é 'Agregadores', vira seletor de qual aplicativo.
- **Como fazer na prática:**
  1. Digite o nome ou WhatsApp do cliente no campo da sacola e clique no resultado.
  2. Se não existir, clique no ícone de '+' ao lado, preencha Nome e Telefone e clique em 'Adicionar'.
- **Diagnóstico (Realidade vs. Poluição):** DOIS ATRITOS GRANDES NA VIDA REAL: 1. Em venda rápida de **Balcão/Retirada**, o sistema OBRIGA cadastrar Nome + Telefone (atrasa a fila!). Deveria aceitar 'Cliente Balcão' automático ou apenas o primeiro nome para chamar na senha! 2. Em **Entrega (Delivery)**, o cadastro NÃO tem campo de **Endereço de Entrega** nem **Taxa de Motoboy**! Hoje o operador tem que improvisar o endereço dentro das observações gerais!
- **DECISÃO (Editável):** `CORRIGIR (Ajuste de Regra)`
- **COMO QUEREMOS DEIXAR / ANOTAÇÕES:** 1) Permitir 'Cliente Balcão' opcional em Retirada/Balcão; 2) Quando for 'Entrega', abrir campos claros de Endereço salvo do cliente + Taxa de Entrega somando no total!

### [PDV-08] Sacola de Itens, Observação Geral, Envio do Pedido e Fechamento de Turno
- **Onde fica:** Corpo e rodapé da sacola (/pos/pos) + Menu superior -> Fechar Turno
- **O que faz:** Lista os itens com +/−/editar/excluir, permite gravar observação geral (ícone de balão ao lado de Total), envia o pedido para a cozinha ('Criar Novo Pedido') e, no fim do dia, fecha o caixa ('Fechar Turno') conferindo os valores recebidos por meio de pagamento.
- **Como fazer na prática:**
  • Enviar pedido: confira os itens -> clique no balão se houver observação geral -> clique em 'Criar Novo Pedido'.
  • Receber na hora: hoje, após clicar em 'Criar Novo Pedido', você precisa ir na aba 'Pedidos' (/pos/orders) para pagar!
  • Fechar o caixa à noite: clique no seu nome no topo direito -> 'Fechar Turno' -> digite quanto contou em cada meio -> Confirme.
- **Diagnóstico (Realidade vs. Poluição):** MAIOR GARGALO DE CLIQUES DO CAIXA HOJE: se o cliente está na sua frente pagando no PIX ou Cartão, clicar em 'Criar Novo Pedido' apenas manda pra chapa e esvazia a tela — obrigando o operador a trocar de página (/pos/orders), clicar no card e clicar em Pagamento! Precisamos de 2 botões lado a lado: **'Enviar p/ Cozinha'** (pagar na entrega) e **'Cobrar e Enviar'** (já abre o pagamento na mesma tela!).
- **DECISÃO (Editável):** `SIMPLIFICAR (Enxugar Tela)`
- **COMO QUEREMOS DEIXAR / ANOTAÇÕES:** Adicionar botão direto 'Cobrar Agora (F2)' na própria sacola do PDV, eliminando a troca de tela em vendas pagas no ato.

---

## 5. Gestão de Pedidos em Aberto e Recebimento
- **Rota(s):** `/pos/orders · /pos/settings` | **Público:** Operador de Caixa / Expedição
- **Visão Geral:** Onde ficam os pedidos que estão sendo preparados ou aguardando o motoboy voltar/cliente pagar, além do histórico recente para reimpressão, edição ou cancelamento. Contém excelentes recursos, mas traz funções de restaurante de mesa ('Dividir Conta', 'Juntar Contas') e um erro de arredondamento de centavos no pagamento.

### [PED-01] Abas de Status de Pedidos (Em Aberto/Despachado, Pagos Recentemente, Cancelados)
- **Onde fica:** Coluna esquerda de /pos/orders (ou faixa superior no celular)
- **O que faz:** Filtra os cartões de pedido: 'Rascunho' (pedidos abertos ainda não pagos — muda o selo para 'Despachado' amarelo assim que a cozinha dá baixa no KDS!), 'Pagos Recentemente' e 'Cancelados' (e, se ativado no perfil, Pagos/Consolidados/Devolução).
- **Como fazer na prática:**
  1. Clique em 'Pedidos' na barra inferior.
  2. Escolha a aba à esquerda ('Rascunho' para contas abertas aguardando pagamento).
  3. Use a barra de busca no topo (Ctrl+K) para achar rápido pelo nome do cliente ou número.
- **Diagnóstico (Realidade vs. Poluição):** O nome 'Rascunho' (tradução literal de Draft do ERP) confunde o caixa — na prática são **'Em Andamento / A Receber'**! E os status extras ('Consolidados', 'Devolução') são termos contábeis do ERPNext que não precisam aparecer no caixa.
- **DECISÃO (Editável):** `SIMPLIFICAR (Enxugar Tela)`
- **COMO QUEREMOS DEIXAR / ANOTAÇÕES:** Renomear 'Rascunho' para 'Em Aberto / A Receber' e manter apenas 3 abas limpas: Em Aberto, Pagos e Cancelados.

### [PED-02] Edição de Pedido em Aberto (Adicionar ou Remover Lanche/Bebida)
- **Onde fica:** Botão de Lápis no topo do painel direito em /pos/orders
- **O que faz:** Permite alterar um pedido que já foi enviado (ex.: cliente ligou pedindo mais uma Coca-Cola). O sistema reabre o pedido lá no PDV e, ao salvar, avisa a cozinha apenas da diferença (KOT Modificado ou Cancelado Parcial).
- **Como fazer na prática:**
  1. Em /pos/orders, clique no cartão do pedido em aberto.
  2. No painel à direita, clique no ícone de Lápis ('Editar pedido').
  3. Adicione/remova itens na tela do PDV e clique em 'Atualizar Pedido'.
- **Diagnóstico (Realidade vs. Poluição):** Funcionalidade muito bem construída e indispensável quando o cliente pede para acrescentar bebida ou batata.
- **DECISÃO (Editável):** `MANTER (Essencial)`
- **COMO QUEREMOS DEIXAR / ANOTAÇÕES:** Manter integralmente.

### [PED-03] Cancelamento de Pedido com Motivo Obrigatório
- **Onde fica:** Botão vermelho de bloqueio (ícone Proibido) no detalhe do pedido em /pos/orders
- **O que faz:** Cancela o pedido exigindo justificativa (ex.: 'Cliente desistiu', 'Pedido duplicado'), registra auditoria para o dono ver no relatório de cancelados e avisa a cozinha na hora com alerta vermelho no KDS.
- **Como fazer na prática:**
  1. Selecione o pedido em /pos/orders -> clique no ícone vermelho de cancelar.
  2. Digite o motivo do cancelamento e confirme.
- **Diagnóstico (Realidade vs. Poluição):** Essencial para evitar fraude de caixa e impedir que a cozinha asse hambúrguer de pedido já cancelado.
- **DECISÃO (Editável):** `MANTER (Essencial)`
- **COMO QUEREMOS DEIXAR / ANOTAÇÕES:** Manter integralmente (com botões rápidos de motivos comuns + opção de digitar).

### [PED-04] Impressão de Cupom / Comanda de Entrega
- **Onde fica:** Botão 'Imprimir' no rodapé do pedido selecionado em /pos/orders
- **O que faz:** Imprime o recibo/comanda para grampear na sacola do motoboy ou entregar ao cliente, usando QZ Tray (impressora térmica USB direta), Impressora de Rede IP ou janela padrão de impressão do navegador.
- **Como fazer na prática:**
  Selecione o pedido em /pos/orders e clique no botão de Impressora ao lado do botão de Pagamento.
- **Diagnóstico (Realidade vs. Poluição):** Essencial para grampear o pedido com endereço/observações no saco kraft do delivery! Só precisamos garantir um layout de cupom 80mm/58mm bem legível com Nome, Endereço, Troco e Observações em letras grandes.
- **DECISÃO (Editável):** `MANTER (Essencial)`
- **COMO QUEREMOS DEIXAR / ANOTAÇÕES:** Manter e ajustar layout térmico focado em sacola de Delivery (endereço, telefone, pagamento/troco em destaque).

### [PED-05] Modal de Pagamento: Desconto %, Pagamento Dividido, Troco e Arredondamento
- **Onde fica:** Botão 'Pagamento' no rodapé do pedido em /pos/orders (PaymentDialog)
- **O que faz:** Liquida financeiramente a venda. Aceita desconto percentual, permite dividir o pagamento em 2 ou mais formas (ex.: R$ 20 no Dinheiro + restante no PIX preenchido automaticamente ao clicar no campo) e calcula o Troco.
- **Como fazer na prática:**
  1. Clique em 'Pagamento' no pedido aberto.
  2. O valor total já vem preenchido no meio padrão (ou clique em PIX / Cartão / Dinheiro).
  3. Se for dinheiro acima do total, confira o 'Troco' calculado em verde e aperte Enter ou clique em 'Pagar'.
- **Diagnóstico (Realidade vs. Poluição):** ATENÇÃO — BUG DE REGRA ENCONTRADO NO PENTE FINO! O código atual usa Math.round / Math.ceil para arredondar centavos para reais inteiros (ex.: um pedido de R$ 34,90 vira R$ 35,00 com 'Ajuste +R$ 0,10'!). Isso vem de costume indiano e gera reclamação imediata no Brasil! Além disso, seria ótimo aceitar desconto em R$ (não só %).
- **DECISÃO (Editável):** `CORRIGIR (Ajuste de Regra)`
- **COMO QUEREMOS DEIXAR / ANOTAÇÕES:** Remover imediatamente o arredondamento forçado para manter centavos exatos (R$ 34,90 = R$ 34,90) e permitir desconto tanto em R$ quanto em %.

### [PED-06] Dividir Conta (Split Bill), Juntar Contas (Merge Bill) e Rota /pos/settings
- **Onde fica:** Menu '...' no topo do pedido em /pos/orders + rota /pos/settings
- **O que faz:** Permite quebrar 1 pedido em várias faturas separadas por item ('Dividir Conta') ou fundir 2 pedidos em 1 só ('Juntar Contas'). Já /pos/settings mostra apenas um cartão vazio dizendo 'Configurações adicionais em breve'.
- **Como fazer na prática:**
  Em um pedido em rascunho com 2+ itens, clique no botão '...' ao lado do lápis e escolha Dividir ou Juntar Conta.
- **Diagnóstico (Realidade vs. Poluição):** Dividir e juntar faturas separadas é operação de mesa de bar com 8 amigos levantando em horas diferentes (para 2 formas de pagamento no mesmo pedido, o próprio Modal de Pagamento já divide em PIX + Cartão!). Manter Split/Merge de faturas e a rota vazia /pos/settings só adiciona complexidade sem utilidade.
- **DECISÃO (Editável):** `OCULTAR / REMOVER (Excesso)`
- **COMO QUEREMOS DEIXAR / ANOTAÇÕES:** Ocultar 'Dividir Fatura' e 'Juntar Faturas' (mantendo pagamento misto no caixa) e remover a rota vazia /pos/settings.

---

## 6. Cozinha — Sistema KDS (Tela da Chapa)
- **Rota(s):** `/pos/kitchen · /mosaic/<setor>` | **Público:** Chapeiro / Montagem / Expedição
- **Visão Geral:** Substitui ou complementa o papel térmico na cozinha: mostra os pedidos na ordem em que entraram, destaca observações ('sem cebola', 'ponto da carne'), alerta atrasos e dá baixa para a expedição. Hoje existem DOIS sistemas de KDS diferentes dentro do projeto fazendo o mesmo papel.

### [KDS-01] KDS Integrado ao PDV (/pos/kitchen) — Fila ao Vivo, Cronômetro e Checklist
- **Onde fica:** Botão 'Cozinha (KDS)' na barra inferior (/pos/kitchen)
- **O que faz:** Mostra em tempo real todos os pedidos em preparo e os já despachados. Exibe nº do pedido, canal colorido (Delivery, iFood, Retirada), cronômetro que fica vermelho pulsante ('ATRASADO') após 15 min, observações em destaque e permite ticar cada item individualmente conforme sai da chapa.
- **Como fazer na prática:**
  1. Na tela da cozinha (tablet, monitor ou PC), abra /pos/kitchen.
  2. Toque em cima de cada lanche do cartão para marcá-lo como pronto (fica riscado com check verde).
  3. Use as abas 'Em Preparo' / 'Despachados' ou filtre por canal no topo se necessário.
- **Diagnóstico (Realidade vs. Poluição):** Ficou excelente, moderno, acessível e responsivo! Só falta um botão de 'Modo Tela Cheia' (esconder cabeçalho/rodapé do PDV quando estiver numa TV na cozinha) e um sinal sonoro discreto ('ding!') quando cair pedido novo.
- **DECISÃO (Editável):** `MANTER (Essencial)`
- **COMO QUEREMOS DEIXAR / ANOTAÇÕES:** Manter como o KDS OFICIAL ÚNICO do sistema, adicionando apenas alerta sonoro opcional e botão Tela Cheia.

### [KDS-02] Botão Concluir / Despachar Comanda + Retorno Automático ao iFood
- **Onde fica:** Rodapé de cada cartão em /pos/kitchen
- **O que faz:** Retira o pedido da fila 'Em Preparo', move para 'Despachados', muda o status do pedido lá na tela do Caixa para 'Despachado' (avisando que já pode entregar ao motoboy!) e, se for iFood, avisa a API do iFood ('Pronto p/ Retirada').
- **Como fazer na prática:**
  Quando todos os itens da comanda estiverem montados e embalados, clique no botão 'Concluir / Despachar' (ou 'Confirmar Cancelamento' se o cartão for vermelho de pedido cancelado).
- **Diagnóstico (Realidade vs. Poluição):** Fluxo perfeito e integrado de ponta a ponta entre Chapa, Caixa e iFood.
- **DECISÃO (Editável):** `MANTER (Essencial)`
- **COMO QUEREMOS DEIXAR / ANOTAÇÕES:** Manter integralmente.

### [KDS-03] KDS Standalone Antigo 'Mosaic' (/mosaic e /mosaic/<unidade>)
- **Onde fica:** Aplicativo separado em Vue 3 na rota /mosaic
- **O que faz:** É a tela antiga de cozinha do URY original: seleciona uma Unidade de Produção, exibe cards coloridos em grade Masonry e exige clicar fora dos itens para 'virar' o cartão e achar o botão Servir.
- **Como fazer na prática:**
  Acessado digitando /mosaic no navegador, escolhendo a cozinha e clicando na borda do card para revelar 'Servir'.
- **Diagnóstico (Realidade vs. Poluição):** DUPLICIDADE TOTAL! É um segundo aplicativo inteiro em outra tecnologia (Vue 3) que faz menos e é mais difícil de usar que o nosso KDS novo (/pos/kitchen).
- **DECISÃO (Editável):** `OCULTAR / REMOVER (Excesso)`
- **COMO QUEREMOS DEIXAR / ANOTAÇÕES:** Desativar/redirecionar /mosaic para /pos/kitchen, mantendo apenas 1 KDS oficial no projeto.

---

## 7. Canais Digitais do Cliente Final
- **Rota(s):** `/menu · /order` | **Público:** Cliente Final da Hamburgueria (Celular / Web)
- **Visão Geral:** Onde o seu cliente vê os hambúrgueres pelo celular, monta o pedido sem erro de anotação e manda para a loja. O Cardápio Digital (/menu) já está redondo para a realidade da hamburgueria; já o módulo de Autoatendimento (/order) é voltado para totens de shopping e QR Code colado em mesa.

### [CLI-01] Cardápio Digital Público (/menu) — Vitrine, Ponto da Carne e Adicionais
- **Onde fica:** Link público /menu (ou botão 'Cardápio Digital' na barra inferior)
- **O que faz:** Site leve e rápido com a marca Péricles Burger: busca instantânea, categorias (Hambúrgueres, Entradas, Bebidas), botão 'Adicionar' direto ou popup completo para escolher Ponto da Carne, múltiplos adicionais (ex.: 2x Bacon, 3x Queijo) e observações do lanche, podendo editar qualquer item depois direto na sacola.
- **Como fazer na prática:**
  1. Envie o link /menu no WhatsApp ou Instagram da hamburgueria.
  2. O cliente clica no hambúrguer -> escolhe o ponto, marca os adicionais com +/−, escreve observação e confirma.
  3. Na sacola lateral/inferior, pode clicar em 'Editar' se quiser mudar algo antes de fechar.
- **Diagnóstico (Realidade vs. Poluição):** Está impecável visualmente e sob medida para hamburgueria artesanal! Só precisa receber automaticamente os itens/preços cadastrados no painel /ury/menu (ver CAD-04) para o dono não editar arquivo manual.
- **DECISÃO (Editável):** `MANTER (Essencial)`
- **COMO QUEREMOS DEIXAR / ANOTAÇÕES:** Manter como vitrine oficial de vendas diretas (sem taxa de iFood!), integrando o catálogo ao painel /ury/menu.

### [CLI-02] Checkout Entrega/Retirada no /menu + Envio ao WhatsApp e Pré-Pedido no PDV
- **Onde fica:** Sacola lateral / inferior de /menu + endpoint create_public_order
- **O que faz:** Coleta Nome, Telefone, chave 'Entrega' (exigindo Endereço) ou 'Retirada no balcão', Forma de Pagamento (PIX, Cartão, Dinheiro) e observações (ex.: troco), monta o resumo e abre o WhatsApp da loja com tudo formatado (além de poder registrar o rascunho direto na aba Pedidos do PDV!).
- **Como fazer na prática:**
  O cliente preenche os dados na sacola de /menu e toca em 'Abrir WhatsApp e enviar pedido' -> confirma o envio na conversa do WhatsApp da loja.
- **Diagnóstico (Realidade vs. Poluição):** DETALHE IMPORTANTE ENCONTRADO: no arquivo static-menu/menu.json o campo 'whatsappPhone' ainda está em branco (''), então precisa gravar o número oficial do WhatsApp do Péricles Burger (e exibir a Taxa de Entrega antes de enviar!).
- **DECISÃO (Editável):** `CORRIGIR (Ajuste de Regra)`
- **COMO QUEREMOS DEIXAR / ANOTAÇÕES:** Configurar o WhatsApp oficial da loja, exibir aviso/valor da Taxa de Entrega no resumo e garantir que todo pedido enviado caia pronto para aprovar em 1 clique no PDV!

### [CLI-03] Autoatendimento Totem Kiosk, Tablet de Mesa e QR Code (/order)
- **Onde fica:** Aplicativo self-order/ na rota /order (com token ?t=... ou dispositivo provisionado)
- **O que faz:** Sistema separado com 4 layouts para totens verticais/horizontais (estilo McDonald's), tablets fixos na mesa e QR Code por mesa, com chamada de garçom e pedido de fechamento de conta.
- **Como fazer na prática:**
  Hoje, quem abre /order sem token é redirecionado na hora para /menu. Para usar os totens/QR, exige configurar 'URY Self Ordering Profile' e 'URY Ordering Device' no ERP.
- **Diagnóstico (Realidade vs. Poluição):** Enquanto o cliente não tiver loja física com totem de autoatendimento ou atendimento por QR Code em mesas, esse aplicativo inteiro (e seus 4 cadastros no banco) não tem uso prático.
- **DECISÃO (Editável):** `OCULTAR / REMOVER (Excesso)`
- **COMO QUEREMOS DEIXAR / ANOTAÇÕES:** Manter desativado/oculto (preservando apenas o redirecionamento automático de /order -> /menu).

---

## 8. Sistemas Legados, Retaguarda ERP e Segurança de Dados
- **Rota(s):** `/urypos · /app · scripts/backup-db.sh` | **Público:** Infraestrutura / Administrador Técnico
- **Visão Geral:** Camada subterrânea do projeto: sobras da versão 1 do URY (que devem sair do caminho), o motor contábil do ERPNext e a blindagem automática contra perda de dados.

### [RET-01] PDV Antigo v1 (/urypos em Vue) e App Mobile de Garçom (Captain)
- **Onde fica:** Pasta urypos/ (rota /urypos) e pasta pos/src/captain/
- **O que faz:** Versão antiga do PDV baseada em cartões de mesa, transferência de mesa e transferência de garçom ('Captain').
- **Como fazer na prática:**
  Não utilizado na operação atual (acessível apenas se digitar /urypos manualmente na barra de endereço).
- **Diagnóstico (Realidade vs. Poluição):** Peso morto no projeto: aumenta o tempo de compilação, consome espaço e traz risco de alguém cair numa tela antiga de mesas por engano.
- **DECISÃO (Editável):** `OCULTAR / REMOVER (Excesso)`
- **COMO QUEREMOS DEIXAR / ANOTAÇÕES:** Bloquear a rota /urypos (redirecionando para /pos) e retirar da rotina de compilação diária.

### [RET-02] Retaguarda ERPNext (/app) e Backup Automático a Cada 4 Horas
- **Onde fica:** /app (Desk administrativo) e /mnt/hd/Backups/pdv-ury/ (via crontab)
- **O que faz:** O ERPNext guarda o banco de dados MariaDB com segurança transacional, enquanto o script automático gera cópias compactadas do banco a cada 4 horas no HD de 1 TB (pronto para sincronizar no Google Drive).
- **Como fazer na prática:**
  • Backups: rodam sozinhos a cada 4h em /mnt/hd/Backups/pdv-ury/ (ou rode ./scripts/backup-db.sh).
  • Tela de Status/Backup no Painel: hoje o dono não vê no /ury quando foi feito o último backup!
- **Diagnóstico (Realidade vs. Poluição):** O motor de banco e backup é excelente, mas o dono do restaurante NUNCA deve precisar entrar em /app para nada, e deveria ver um selo tranquilo 'Último backup salvo hoje às 12:00' + botão 'Fazer Backup Agora' dentro de /ury.
- **DECISÃO (Editável):** `SIMPLIFICAR (Enxugar Tela)`
- **COMO QUEREMOS DEIXAR / ANOTAÇÕES:** Esconder /app da operação normal e colocar indicador simples de Backup + 'Exportar Backup' nas Configurações de /ury.

---
