# Apresentação do Sistema & Guia Prático de Funcionalidades — PDV-URY (Péricles Burger)

> **Apresentação Comercial & Manual Prático do Usuário**  
> Este guia apresenta as **28 funcionalidades ativas** do sistema organizadas em **7 módulos operacionais** (já enxuto, sem telas legadas ou recursos fora da realidade de hamburgueria/delivery), mostrando **o que cada função faz**, **como usar passo a passo**, **o que pode ser personalizado ao gosto de cada cliente** e **o que já está na fila de evolução contínua**.

## Visão Geral do Projeto

- **Funcionalidades ativas e documentadas:** 28 recursos práticos em 7 módulos
- **100% em Português (PT-BR):** Frente de Caixa, Cozinha (KDS), Cardápio Digital e Painel Gerencial
- **Opções personalizáveis ao gosto do cliente:** 28 pontos adaptáveis por loja (marca, taxas, atalhos, regras e impressora)
- **Evoluções já mapeadas na fila de melhoria:** 17 refinamentos planejados para deixar a operação ainda mais simples

### Os 5 Grandes Diferenciais do Sistema na Operação Real
1. **Ligar e Usar em 1 Clique:** Os servidores sobem sozinhos ao ligar o computador; um clique duplo no ícone oficial da Área de Trabalho já abre o Painel ou o Caixa.
2. **Frente de Caixa em 1 Tela Só (`/pos`):** Venda de balcão sem burocracia (`Cliente Balcão` opcional), Delivery com Endereço salvo + Taxa de Entrega somando na hora, Ponto da Carne rápido, centavos exatos em R$ e botão **'Cobrar e Enviar'** direto na sacola.
3. **Cozinha Conectada ao Vivo (`/pos/kitchen`):** Pedidos do caixa e do iFood aparecem instantaneamente no monitor/tablet da chapa com cronômetro de atraso, observações em destaque e baixa sincronizada.
4. **Cardápio Digital Próprio no WhatsApp (`/menu`):** Link leve com a cara da hamburgueria para o cliente escolher ponto da carne e adicionais no celular e mandar o pedido formatado — zero comissão por venda.
5. **Gestão Clara & Dados Seguros (`/ury/dashboard`):** Alertas em tempo real, indicadores comparativos, relatórios gerenciais e backup automático local a cada 4 horas.

## Mapa Rápido das Telas — Quem Usa o Quê

| Módulo / Tela | Como Acessar | Quem Usa | Papel no Dia a Dia |
| :--- | :--- | :--- | :--- |
| **Atalho Oficial** | Ícone `Péricles Burger` na Área de Trabalho | Todos | Abre o sistema em 1 clique (botão direito abre Caixa, KDS ou Cardápio) |
| **Painel do Dono** | `/ury/dashboard` | Dono / Gerente | Alertas urgentes, faturamento, fila da chapa, canais, top lanches e cadastros |
| **Frente de Caixa (PDV)** | `/pos` | Caixa / Atendente | Lançamento rápido de Balcão, Entrega e Apps com cobrança na mesma tela |
| **Pedidos & Entregas** | `/pos/orders` | Caixa / Expedição | Acompanhar entregas na rua, editar pedidos abertos, imprimir cupom e receber |
| **Cozinha (KDS ao Vivo)** | `/pos/kitchen` | Chapeiro / Montagem | Fila em tempo real da chapa com cronômetro de atraso e despacho em 1 toque |
| **Cardápio WhatsApp** | `/menu` | Cliente Final | Vitrine mobile onde o cliente monta o lanche completo e envia no WhatsApp |

---

## 1. Inicialização Rápida & Painel do Dono (Dashboard)
- **Acesso:** `Área de Trabalho · /ury/dashboard` | **Público:** Dono do Negócio / Gerente
- **Resumo do Módulo:** Desde o momento em que o computador é ligado até a leitura dos números do dia, tudo foi pensado para funcionar sem complicação técnica: o servidor sobe sozinho em segundo plano e o Painel Principal mostra em tempo real faturamento, fila da chapa, alertas urgentes, canais de venda e produtos campeões.

### [INI-01] Inicialização Automática e Atalho Oficial na Área de Trabalho
- **Status:** `PERSONALIZÁVEL`
- **Onde acessar:** Ícone 'Péricles Burger (Gestão & PDV)' na Área de Trabalho e no Menu de Aplicativos
- **O que faz na prática:** Ao ligar o computador, o banco de dados, o servidor do sistema e a conexão em tempo real da cozinha iniciam sozinhos em segundo plano. Basta dar dois cliques no ícone da Área de Trabalho para entrar — ou clicar com o botão direito para pular direto para o Caixa, Cozinha ou Cardápio Digital.
- **Como usar passo a passo:**
  1. Ligue o computador normalmente e dê 2 cliques no ícone 'Péricles Burger (Gestão & PDV)'.
  2. Se o servidor já estiver aquecido, o navegador abre na hora em /ury/dashboard (se pedir login, entra direto no painel após a senha).
  3. Dica rápida: clique com o botão direito no ícone para abrir direto 'Frente de Caixa (/pos)', 'Cozinha (/pos/kitchen)' ou 'Cardápio WhatsApp (/menu)'.
- **🎨 Personalização a gosto do cliente:** Podemos personalizar o ícone com a logo de cada cliente, o nome do atalho e qual tela abre no clique duplo principal (por exemplo: abrir direto na Frente de Caixa /pos no computador do balcão, ou direto em /pos/kitchen num PC da cozinha).

### [DASH-01] Faixa Inteligente de Alertas Operacionais Acionáveis
- **Status:** `PERSONALIZÁVEL`
- **Onde acessar:** Topo do Painel Operacional (/ury/dashboard)
- **O que faz na prática:** Vigia automaticamente 4 pontos críticos da loja: (1) pedidos atrasados na chapa além do limite, (2) contas em aberto há mais de 20 min aguardando pagamento, (3) turno de caixa esquecido aberto de dia anterior e (4) pedidos do iFood pendentes de vínculo. Quando tudo está em ordem, exibe confirmação verde.
- **Como usar passo a passo:**
  1. Ao abrir /ury/dashboard, confira a primeira faixa colorida no topo da tela.
  2. Se surgir um aviso amarelo ou vermelho, clique no botão de ação à direita ('Abrir Cozinha', 'Revisar Pedidos', 'Abrir PDV' ou 'Ver Agregadores') para ir direto ao ponto.
- **🎨 Personalização a gosto do cliente:** Os tempos de tolerância (ex.: avisar atraso na cozinha com 15, 20 ou 25 minutos; ou alertar pedido aberto após 20 ou 40 minutos) podem ser ajustados conforme o ritmo de preparo e entrega de cada estabelecimento.
- **🚀 Fila de melhoria / Próxima evolução:** Na fila de refinamento visual: deixar a faixa verde de 'tudo em dia' ainda mais compacta para dar mais destaque aos números de venda.

### [DASH-02] Indicadores Principais (Faturamento, Pedidos, Ticket Médio e Fila Agora)
- **Status:** `PRONTO & OTIMIZADO`
- **Onde acessar:** Primeira grade de cartões em /ury/dashboard
- **O que faz na prática:** Mostra em destaque os 4 números essenciais do negócio: Faturamento Pago (R$), Pedidos Concluídos (indicando também se houve cancelamentos), Ticket Médio por cliente — todos comparados em % com o período anterior — mais o cartão ao vivo 'Fila Operacional Agora' (quantos lanches estão na chapa e quantas contas estão em aberto).
- **Como usar passo a passo:**
  1. Bata o olho nos 4 cartões logo ao abrir o painel (pelo computador ou celular).
  2. No 4º cartão ('Fila Operacional Agora'), clique em 'Ver KDS' se quiser abrir a fila da cozinha em tempo real.
- **🎨 Personalização a gosto do cliente:** As metas de acompanhamento e os indicadores destacados podem ser adaptados se o cliente quiser priorizar, por exemplo, taxa de entregas vs. retiradas.

### [DASH-03] Filtro Rápido de Período (Hoje, 7 dias, 30 dias) e Atualização Instantânea
- **Status:** `EM EVOLUÇÃO (NA FILA)`
- **Onde acessar:** Canto superior direito de /ury/dashboard
- **O que faz na prática:** Alterna instantaneamente todos os cartões e gráficos entre o movimento de Hoje, os últimos 7 dias ou os últimos 30 dias, comparando automaticamente com o período equivalente anterior.
- **Como usar passo a passo:**
  1. Clique em 'Hoje', '7 dias' ou '30 dias' no seletor do topo.
  2. Clique em 'Atualizar' para buscar vendas recém-fechadas sem precisar recarregar a página inteira.
- **🎨 Personalização a gosto do cliente:** Possibilidade de definir qual período vem selecionado por padrão ao abrir o painel ('Hoje' ou '7 dias').
- **🚀 Fila de melhoria / Próxima evolução:** Na fila de melhoria: inclusão do botão rápido 'Ontem' e escolha de data específica para facilitar a conferência do turno da noite anterior.

### [DASH-04] Gráficos de Vendas, Canais, Horários de Pico, Top 5 Lanches e Pagamentos
- **Status:** `EM EVOLUÇÃO (NA FILA)`
- **Onde acessar:** Área central de /ury/dashboard
- **O que faz na prática:** Mostra visualmente de onde vem o dinheiro e quando a cozinha mais trabalha: Evolução de Receita/Pedidos, Participação por Canal (Entrega, Balcão, iFood), Horários de Maior Movimento, Top 5 Produtos Mais Vendidos e divisão por Meio de Pagamento (PIX, Cartões, Dinheiro).
- **Como usar passo a passo:**
  1. No gráfico de evolução, alterne entre 'Receita (R$)' e 'Pedidos' nos botões do canto.
  2. Passe o mouse (ou toque no celular) sobre qualquer barra para ler o valor exato e a quantidade.
  3. Se o dia ainda não teve vendas, clique em 'Ver últimos 30 dias' no próprio aviso.
- **🎨 Personalização a gosto do cliente:** Quantidade de itens exibidos no ranking (ex.: Top 5 ou Top 10 mais vendidos) pode ser ajustada ao gosto do cliente.
- **🚀 Fila de melhoria / Próxima evolução:** Na fila de melhoria: unificação dos dois gráficos de horário em uma única visão mais limpa e direta, reduzindo a rolagem de tela.

### [DASH-05] Últimas Movimentações, Navegação Rápida Inferior, Avisos e Multi-Loja
- **Status:** `EM EVOLUÇÃO (NA FILA)`
- **Onde acessar:** Rodapé de /ury/dashboard, topo direito (Sino/Perfil) e barra fixa inferior
- **O que faz na prática:** Lista os últimos 10 pedidos com horário, cliente, canal, status e valor; oferece sino de notificações e traz uma barra inferior fixa com 5 atalhos rápidos (Início, PDV, Pedidos, Cozinha KDS e Cardápio Digital). Se a marca abrir uma 2ª unidade no futuro, o seletor de Filial no topo já está pronto.
- **Como usar passo a passo:**
  • Navegar entre módulos: clique em qualquer um dos 5 ícones da barra inferior fixa.
  • Ver avisos recentes ou sair: use o ícone de Sino ou o menu do seu usuário no canto superior direito.
- **🎨 Personalização a gosto do cliente:** Preparado tanto para operação enxuta de 1 loja quanto para redes com 2 ou mais filiais.
- **🚀 Fila de melhoria / Próxima evolução:** Na fila de melhoria: ocultar automaticamente o seletor 'Todas as Filiais' quando o cliente tiver apenas 1 loja, esconder códigos internos na tabela e restringir atalhos técnicos apenas ao suporte.

---

## 2. Frente de Caixa — Lançamento Rápido em 1 Tela (PDV)
- **Acesso:** `/pos` | **Público:** Operador de Caixa / Balcão / Atendimento WhatsApp
- **Resumo do Módulo:** Projetada para horário de pico: poucos cliques, tudo em português, venda de balcão sem burocracia, endereço e taxa de motoboy integrados na entrega, ponto da carne rápido e cobrança direta na mesma tela.

### [PDV-01] Abertura Simples de Turno (Troco Inicial na Gaveta)
- **Status:** `PERSONALIZÁVEL`
- **Onde acessar:** Tela automática ao entrar em /pos com o turno fechado
- **O que faz na prática:** Garante a organização financeira de cada expediente pedindo apenas uma informação objetiva ao iniciar os trabalhos: quanto há de fundo de troco em Dinheiro na gaveta.
- **Como usar passo a passo:**
  1. Ao abrir /pos no começo do turno, informe o valor em Dinheiro na gaveta (ex.: R$ 150,00, ou mantenha R$ 0,00).
  2. Clique em 'Abrir Caixa' e o balcão já está liberado imediatamente para vender.
- **🎨 Personalização a gosto do cliente:** Pode exigir fechamento diário obrigatório de turno ou permitir turnos contínuos, conforme a rotina do caixa do cliente.

### [PDV-02] Busca Instantânea (Ctrl+K), Categorias e Destaques do Dia
- **Status:** `PERSONALIZÁVEL`
- **Onde acessar:** Barra superior e coluna lateral esquerda do /pos (ou pílulas deslizantes no celular/tablet)
- **O que faz na prática:** Localiza qualquer hambúrguer, porção ou bebida em menos de 1 segundo digitando parte do nome ou filtrando pelas categorias laterais (incluindo a seção 'Destaques do Dia' para os carros-chefe da casa).
- **Como usar passo a passo:**
  • Pelo teclado: pressione Ctrl+K (ou clique na busca no topo) e digite ex.: 'Bacon'.
  • Pelo toque/mouse: clique em 'Destaques', 'Hambúrgueres', 'Porções & Entradas' ou 'Bebidas' na lateral.
- **🎨 Personalização a gosto do cliente:** Nomes, ordem das categorias e quais lanches aparecem em 'Destaques do Dia' ficam 100% ao gosto do cliente.

### [PDV-03] Adição em 1 Clique + Janela Rápida de Ponto da Carne, Adicionais e Observações
- **Status:** `PERSONALIZÁVEL`
- **Onde acessar:** Cartões de produto no /pos -> botões 'Adicionar' e 'Opções'
- **O que faz na prática:** Separa o pedido padrão do pedido personalizado: 'Adicionar' joga o item direto na sacola em 1 clique; 'Opções' abre uma janela limpa com botões de Ponto da Carne (Mal passado, Ao ponto, Bem passado), atalhos de observações comuns ('Sem cebola', 'Sem picles', 'Sem molho', 'Cortar ao meio', etc.) e seletor de adicionais.
- **Como usar passo a passo:**
  • Lanche sem alterações: clique direto em 'Adicionar' no cartão do produto.
  • Lanche personalizado: clique em 'Opções' -> toque no Ponto da Carne, clique nas etiquetas rápidas ou adicionais (+/−) -> confirme.
- **🎨 Personalização a gosto do cliente:** As etiquetas rápidas de observação (ex.: 'Sem maionese da casa', 'Pão australiano', 'Bem prensado') e a lista de adicionais podem ser personalizadas exatamente para o cardápio do cliente.
- **🚀 Fila de melhoria / Próxima evolução:** Na fila de melhoria: unificar o cadastro de adicionais diretamente no painel /ury/menu para o próprio dono criar novos adicionais sem suporte.

### [PDV-04] Múltiplas Abas de Atendimento Simultâneo (Pedido 1, Pedido 2...)
- **Status:** `PRONTO & OTIMIZADO`
- **Onde acessar:** Topo direito da sacola em /pos
- **O que faz na prática:** Permite segurar um pedido em andamento enquanto atende outro cliente no balcão! Se o cliente no WhatsApp demorar para escolher a bebida, basta abrir o '+' ('Pedido 2'), fechar a venda da fila e voltar ao 'Pedido 1' intacto.
- **Como usar passo a passo:**
  1. Clique no botão '+' ao lado de 'Pedido 1' no topo da sacola para abrir um segundo atendimento paralelo.
  2. Alterne clicando nas abas ou feche no 'X' (o sistema pede confirmação em português se houver itens).
- **🎨 Personalização a gosto do cliente:** Funciona tanto em monitor largo (sacola fixa à direita) quanto em tablet e celular (gaveta deslizante).

### [PDV-05] Canais Claros, Balcão Sem Burocracia e Delivery com Endereço + Taxa de Entrega
- **Status:** `PERSONALIZÁVEL`
- **Onde acessar:** Painel da sacola em /pos (seletores de canal, cliente, endereço e taxa)
- **O que faz na prática:** Trabalha com os 3 canais reais da operação: 'Entrega', 'Retirada / Balcão' e 'iFood / App' (sem apagar a sacola ao alternar!). Em Retirada/Balcão, o cliente é opcional (usa 'Cliente Balcão' automático para não travar fila). Em Entrega, abre Endereço salvo do cliente + Taxa de Entrega com atalhos rápidos (Grátis, R$ 5, R$ 8, R$ 10 ou valor livre).
- **Como usar passo a passo:**
  • Venda rápida de Balcão: selecione 'Retirada / Balcão', adicione os lanches e cobre na hora (ou informe só o nome para chamar).
  • Venda de Entrega: selecione 'Entrega', busque/cadastre o cliente pelo celular, confira o Endereço autopreenchido e toque na Taxa de Entrega.
- **🎨 Personalização a gosto do cliente:** Os botões rápidos de Taxa de Entrega (ex.: R$ 4 / R$ 7 / R$ 12 por bairro) e o canal padrão ao abrir o caixa podem ser ajustados conforme a tabela de motoboys de cada cliente.

### [PDV-06] Finalização em 1 Tela Só ('Cobrar e Enviar' vs. 'Enviar p/ Cozinha') e Fechamento de Turno
- **Status:** `PRONTO & OTIMIZADO`
- **Onde acessar:** Rodapé da sacola em /pos e menu superior ('Fechar Turno')
- **O que faz na prática:** Oferece dois caminhos claros lado a lado na própria sacola: 'Cobrar e Enviar' (para quem paga no ato — já abre o pagamento na mesma tela e manda para a chapa!) e 'Enviar p/ Cozinha' (para delivery que vai pagar na entrega, deixando a conta em aberto). No fim da noite, 'Fechar Turno' faz a conferência por forma de pagamento.
- **Como usar passo a passo:**
  • Pagamento na hora: clique em 'Cobrar e Enviar' -> confirme PIX/Cartão/Dinheiro -> pronto!
  • Pagar na entrega/retirada: clique em 'Enviar p/ Cozinha' (vai para a chapa e fica em Pedidos -> Em Aberto).
  • Fim do expediente: clique no menu superior direito -> 'Fechar Turno' e confira o resumo do dia.
- **🎨 Personalização a gosto do cliente:** Numeração dos pedidos pode reiniciar todo dia (#1, #2, #3...) ou seguir sequência contínua, conforme preferência da loja.

---

## 3. Gestão de Pedidos em Aberto, Entregas e Recebimento
- **Acesso:** `/pos/orders` | **Público:** Operador de Caixa / Expedição de Motoboys
- **Resumo do Módulo:** Central para acompanhar pedidos que estão na chapa ou na rua com o motoboy, incluir itens de última hora, imprimir o cupom da sacola, cancelar com segurança ou receber pagamento misto com centavos exatos.

### [PED-01] Painel de Pedidos ('Em Aberto / A Receber', 'Pagos Recentemente' e 'Cancelados')
- **Status:** `EM EVOLUÇÃO (NA FILA)`
- **Onde acessar:** Ícone 'Pedidos' na barra inferior (/pos/orders)
- **O que faz na prática:** Organiza todas as vendas do turno por status e destaca visualmente com selo amarelo 'Despachado' assim que o chapeiro conclui o lanche na tela da cozinha — avisando o caixa que o pedido já pode sair para entrega!
- **Como usar passo a passo:**
  1. Acesse 'Pedidos' na barra inferior.
  2. Veja em 'Em Aberto / A Receber' quem aguarda preparo ou retorno do motoboy.
  3. Pesquise pelo nome do cliente ou número do pedido usando a busca no topo (Ctrl+K).
- **🎨 Personalização a gosto do cliente:** A quantidade de faturas pagas exibidas no histórico rápido do caixa pode ser ajustada nas regras do perfil.
- **🚀 Fila de melhoria / Próxima evolução:** Na fila de limpeza visual: ocultar filtros contábeis avançados ('Consolidados'/'Devolução') para deixar apenas as 3 abas essenciais.

### [PED-02] Alterar Pedido em Andamento (Incluir ou Retirar Item com Aviso na Cozinha)
- **Status:** `PRONTO & OTIMIZADO`
- **Onde acessar:** Botão de Lápis ('Editar') ao selecionar um pedido em aberto em /pos/orders
- **O que faz na prática:** Resolve o clássico 'esqueci de pedir uma Coca-Cola!': reabre o pedido na sacola, permite adicionar ou remover itens e avisa a cozinha automaticamente apenas sobre o que mudou (etiqueta 'MODIFICADO' no KDS), sem duplicar os lanches que já estão na chapa!
- **Como usar passo a passo:**
  1. Em /pos/orders, clique no pedido desejado.
  2. Toque no ícone de Lápis no topo dos detalhes.
  3. Adicione ou remova o item na sacola e clique em 'Atualizar Pedido'.
- **🎨 Personalização a gosto do cliente:** Permissão de editar tipo de pedido após aberto pode ser habilitada ou bloqueada conforme regra do dono.

### [PED-03] Pagamento com Centavos Exatos, Desconto em R$ ou %, Pagamento Misto e Troco
- **Status:** `PERSONALIZÁVEL`
- **Onde acessar:** Botão 'Cobrar e Enviar' no PDV ou botão 'Pagamento' em /pos/orders
- **O que faz na prática:** Cobra o valor exato em Reais até os centavos (R$ 34,90 cobra exatamente R$ 34,90), permite aplicar desconto tanto em valor (R$) quanto em percentual (%), aceita dividir a conta em 2 ou mais formas (ex.: R$ 20 em Dinheiro + restante completado sozinho no PIX) e calcula o Troco em destaque verde.
- **Como usar passo a passo:**
  1. Ao abrir a janela de Pagamento, o total já vem preenchido na forma principal.
  2. Para desconto, escolha 'R$' ou '%' e informe o valor.
  3. Para pagamento dividido, digite a 1ª parte (ex.: Dinheiro) e clique no 2º campo (ex.: PIX) para autopreencher o restante -> 'Pagar'.
- **🎨 Personalização a gosto do cliente:** Quais meios de pagamento aparecem (PIX, Dinheiro, Crédito, Débito, Vale-Refeição), qual vem selecionado por padrão e se o operador de caixa tem permissão para dar desconto são 100% configuráveis por loja.

### [PED-04] Cancelamento Seguro com Motivos Rápidos e Alerta Imediato na Chapa
- **Status:** `PERSONALIZÁVEL`
- **Onde acessar:** Ícone vermelho de Cancelar nos detalhes do pedido em /pos/orders
- **O que faz na prática:** Exige informar o motivo do cancelamento (com botões de 1 clique: 'Cliente desistiu', 'Pedido duplicado', 'Erro de lançamento', 'Falta de insumo' ou texto livre), grava auditoria para o dono e dispara alerta vermelho na tela da cozinha para não desperdiçar insumo.
- **Como usar passo a passo:**
  1. Selecione o pedido em aberto -> clique no botão vermelho de cancelar.
  2. Toque em um dos motivos rápidos (ou escreva o detalhe) e confirme.
- **🎨 Personalização a gosto do cliente:** Os botões rápidos de motivo de cancelamento podem ser adaptados à realidade do cliente.

### [PED-05] Impressão de Cupom / Comanda para Sacola de Delivery e Balcão
- **Status:** `EM EVOLUÇÃO (NA FILA)`
- **Onde acessar:** Botão de Impressora nos detalhes do pedido em /pos/orders
- **O que faz na prática:** Imprime o comprovante/comanda para grampear no saco kraft de entrega ou entregar no balcão, compatível com impressoras térmicas USB diretas (via QZ Tray), impressoras de rede (IP) ou impressão direta pelo navegador.
- **Como usar passo a passo:**
  Selecione qualquer pedido (aberto ou já pago) em /pos/orders e clique no ícone de Impressora no rodapé.
- **🎨 Personalização a gosto do cliente:** Adaptável para bobinas térmicas de 80mm ou 58mm, cabeçalho com nome/CNPJ/telefone da loja e frase personalizada no rodapé.
- **🚀 Fila de melhoria / Próxima evolução:** Na fila de melhoria: novo layout térmico exclusivo 'Cupom do Motoboy', com Nome, Endereço, Observações e Troco em letras grandes.

---

## 4. Cozinha — Tela da Chapa em Tempo Real (KDS)
- **Acesso:** `/pos/kitchen` | **Público:** Chapeiro / Montagem / Expedição
- **Resumo do Módulo:** Substitui ou trabalha junto com a impressora da cozinha: exibe os pedidos ao vivo assim que saem do caixa ou do iFood, destaca ponto da carne e observações, controla o tempo de preparo e avisa quando o pedido está pronto.

### [KDS-01] Fila ao Vivo na Cozinha com Cronômetro de Atraso e Checklist por Item
- **Status:** `EM EVOLUÇÃO (NA FILA)`
- **Onde acessar:** Botão 'Cozinha (KDS)' na barra inferior (/pos/kitchen) — em PC, tablet, celular ou Smart TV
- **O que faz na prática:** Mostra os cartões de pedido na ordem de chegada em tempo real (sem precisar atualizar a página!), com selo colorido do canal (Entrega, Retirada, iFood), destaque para alterações/cancelamentos, cronômetro que fica vermelho ('ATRASADO') se passar do tempo ideal e marcação individual de cada item pronto.
- **Como usar passo a passo:**
  1. Deixe /pos/kitchen aberto no monitor ou tablet da área de preparo.
  2. Conforme cada lanche/porção ficar pronto, toque sobre o nome do item para riscá-lo com check verde.
  3. Use os filtros no topo caso queira ver apenas um canal específico ou consultar a aba 'Despachados'.
- **🎨 Personalização a gosto do cliente:** O tempo-limite para o cartão mudar para 'ATRASADO' (padrão 15 minutos) pode ser ajustado conforme o tempo médio da casa.
- **🚀 Fila de melhoria / Próxima evolução:** Na fila de melhoria: adição de botão 'Tela Cheia' (ideal para TV na parede da cozinha) e alerta sonoro opcional ('ding!') a cada novo pedido.

### [KDS-02] Despacho em 1 Toque Integrado ao Caixa e ao iFood
- **Status:** `PRONTO & OTIMIZADO`
- **Onde acessar:** Botão 'Concluir / Despachar' no rodapé de cada cartão em /pos/kitchen
- **O que faz na prática:** Quando o pedido está embalado, 1 toque tira o cartão da frente do chapeiro, atualiza na mesma hora a tela do Caixa para 'Despachado' e, se for pedido do iFood, avisa automaticamente a plataforma do iFood que está 'Pronto para Retirada'.
- **Como usar passo a passo:**
  Assim que montar todos os itens da comanda, toque no botão 'Concluir / Despachar' na base do cartão (ou 'Confirmar Cancelamento' se o pedido tiver sido cancelado).
- **🎨 Personalização a gosto do cliente:** Funciona perfeitamente em tela sensível ao toque (tablet/celular) ou com teclado/mouse simples de bancada.

---

## 5. Cardápio Digital Próprio (Vendas Diretas pelo WhatsApp)
- **Acesso:** `/menu` | **Público:** Cliente Final da Hamburgueria (Celular / Computador)
- **Resumo do Módulo:** Seu canal próprio de vendas sem comissão de aplicativos: o cliente abre o link pelo Instagram ou WhatsApp, monta o pedido completo com ponto da carne e adicionais sem erro de anotação e envia tudo formatado para a loja.

### [CLI-01] Vitrine Digital Mobile com Categorias, Busca, Ponto da Carne e Adicionais
- **Status:** `PERSONALIZÁVEL`
- **Onde acessar:** Link público /menu (acessível também pelo botão 'Cardápio Digital' na barra do sistema)
- **O que faz na prática:** Página super leve e rápida no celular com a identidade visual da marca: fotos dos lanches, busca instantânea, categorias organizadas, seção opcional 'Mais Pedidos' e janela intuitiva para o cliente escolher Ponto da Carne, quantidades de cada adicional (ex.: 2x Bacon) e observações — podendo editar qualquer item depois direto na sacola.
- **Como usar passo a passo:**
  1. Coloque o link do /menu na bio do Instagram e na mensagem automática do WhatsApp da loja.
  2. O cliente toca no lanche -> escolhe ponto da carne, adicionais e observações -> 'Adicionar ao pedido'.
  3. A sacola abre mostrando o resumo detalhado e o valor atualizado na hora.
- **🎨 Personalização a gosto do cliente:** Cores, logotipo, banner/frase de destaque, categorias, adicionais oferecidos e produtos marcados como 'Mais Pedidos' são 100% personalizáveis para a identidade visual de cada cliente.
- **🚀 Fila de melhoria / Próxima evolução:** Na fila prioritária (próxima atualização): sincronização 100% automática com o painel /ury/menu — alterou preço ou pausou item no painel, muda na hora no /menu!

### [CLI-02] Checkout Entrega ou Retirada + Envio Formatado Direto no WhatsApp da Loja
- **Status:** `EM EVOLUÇÃO (NA FILA)`
- **Onde acessar:** Gaveta de finalização do pedido dentro de /menu
- **O que faz na prática:** Organiza os dados do cliente antes de enviar: Nome, Telefone, escolha entre 'Entrega' (exigindo Endereço completo) ou 'Retirada no balcão', Forma de Pagamento (PIX, Cartão ou Dinheiro/troco) e Resumo final, abrindo o WhatsApp da loja com o pedido pronto e padronizado.
- **Como usar passo a passo:**
  1. Com os lanches na sacola de /menu, o cliente preenche Nome, WhatsApp e escolhe 'Entrega' ou 'Retirada no balcão'.
  2. Escolhe como vai pagar, confere o resumo e toca em 'Abrir WhatsApp e enviar pedido'.
- **🎨 Personalização a gosto do cliente:** Número oficial de WhatsApp da loja, texto de saudação da mensagem, formas de pagamento aceitas no online e aviso/valor de Taxa de Entrega são configurados sob medida para cada loja.
- **🚀 Fila de melhoria / Próxima evolução:** Na fila prioritária: puxar automaticamente o WhatsApp e a Taxa de Entrega cadastrados nos Dados da Loja e deixar o pré-pedido pronto para aprovar em 1 clique no PDV.

---

## 6. Cadastros do Negócio: Cardápio, Loja e Integração iFood
- **Acesso:** `/ury/menu · /ury/aggregator · /ury/branch` | **Público:** Dono do Negócio / Gerente
- **Resumo do Módulo:** Onde o dono administra seus produtos, preços, canais de delivery e dados da unidade — com foco em autonomia total para alterar preços, pausar itens esgotados e integrar pedidos do iFood.

### [CAD-01] Catálogo de Produtos do Cardápio (Busca, Categorias, Fotos, Preços e Pausar Item)
- **Status:** `EM EVOLUÇÃO (NA FILA)`
- **Onde acessar:** Painel Gerencial -> menu lateral 'Cardápio' (/ury/menu)
- **O que faz na prática:** Central para cadastrar novos lanches, bebidas e porções, atualizar preços em R$, enviar foto do produto, marcar como destaque ('Prato Especial') ou desativar temporariamente um item quando acabar algum insumo na noite.
- **Como usar passo a passo:**
  1. Em /ury/menu, use a busca ou filtre por categoria ('Hambúrgueres', 'Porções & Entradas', 'Bebidas').
  2. Clique em '+ Adicionar Item' para criar um produto novo ou no ícone de Lápis para alterar preço/foto -> 'Salvar'.
- **🎨 Personalização a gosto do cliente:** Suporta visualização em Grade (com fotos) ou Lista rápida, e importação inicial de cardápio completo caso o cliente já tenha planilha.
- **🚀 Fila de melhoria / Próxima evolução:** Na fila prioritária: botão rápido 'Disponível / Esgotado' direto na linha do produto (sem abrir formulário), campo de Descrição/Ingredientes e unificação automática com os adicionais e com o Cardápio Digital (/menu).

### [CAD-02] Canais de Delivery & Integração Automática com iFood
- **Status:** `EM EVOLUÇÃO (NA FILA)`
- **Onde acessar:** Painel Gerencial -> 'Agregadores / Delivery' (/ury/aggregator)
- **O que faz na prática:** Permite cadastrar canais externos (iFood, WhatsApp, 99Food, etc.) inclusive com tabela de preços diferenciada se desejar (ex.: preço de catálogo iFood diferente do balcão). Conta com motor oficial iFood API que busca pedidos novos a cada minuto, joga direto na Cozinha (KDS), confirma no iFood e devolve o aviso de 'Pronto para Retirada'.
- **Como usar passo a passo:**
  • Criar/ajustar canal: em /ury/aggregator, clique em '+ Adicionar Agregador', escolha o atalho (ex.: '+ iFood') e salve.
  • Operação diária integrada: com as credenciais ativas, os pedidos do iFood entram sozinhos no KDS e no Caixa sem redigitação.
- **🎨 Personalização a gosto do cliente:** O cliente escolhe quais aplicativos utiliza e se deseja praticar o mesmo preço da loja ou uma tabela de preços própria por aplicativo.
- **🚀 Fila de melhoria / Próxima evolução:** Na fila de melhoria: trazer os campos de chaves da API do iFood e a tela visual de 'Vincular Produto iFood <-> Lanche do PDV' diretamente para dentro de /ury/aggregator, eliminando qualquer configuração técnica externa.

### [CAD-03] Dados da Loja / Unidade (Identificação, Endereço e CNPJ)
- **Status:** `EM EVOLUÇÃO (NA FILA)`
- **Onde acessar:** Painel Gerencial -> 'Dados da Loja' (/ury/branch)
- **O que faz na prática:** Guarda as informações oficiais da unidade (Nome comercial, Endereço, CNPJ e Cardápio ativo) usadas nos relatórios e impressões.
- **Como usar passo a passo:**
  1. Acesse 'Dados da Loja' no menu lateral de /ury.
  2. Clique em Editar (lápis), atualize os dados da unidade e clique em 'Salvar'.
- **🎨 Personalização a gosto do cliente:** Adaptável para operação de loja única ou múltiplas unidades da mesma marca.
- **🚀 Fila de melhoria / Próxima evolução:** Na fila de melhoria: abrir direto a ficha limpa da loja (quando houver apenas 1 unidade), remover campos contábeis técnicos e incluir ali mesmo o 'WhatsApp Oficial de Pedidos' e a 'Taxa de Entrega Padrão'.

---

## 7. Regras do Caixa, Equipe, Relatórios e Segurança (Backups)
- **Acesso:** `/ury/pos-profile · /ury/user · /ury/reports` | **Público:** Dono do Negócio / Administrador
- **Resumo do Módulo:** Controle total na mão do dono: defina quem pode dar desconto, quais formas de pagamento o caixa aceita, cadastre atendentes com permissões separadas, consulte relatórios de vendas/clientes e conte com backup automático.

### [CFG-01] Regras do Caixa, Formas de Pagamento Aceitas e Configuração de Impressora
- **Status:** `EM EVOLUÇÃO (NA FILA)`
- **Onde acessar:** Painel Gerencial -> Configurações -> 'Perfil de PDV' (/ury/pos-profile)
- **O que faz na prática:** Centraliza as permissões e meios de recebimento do terminal: liberar ou bloquear descontos no caixa, exigir fechamento diário, reiniciar numeração diária de pedidos, cadastrar as Formas de Pagamento aceitas (PIX, Dinheiro, Crédito, Débito) e ajustar a impressora térmica (QZ Tray ou Rede).
- **Como usar passo a passo:**
  1. Vá em Configurações -> 'Perfil de PDV' e clique no ícone de Lápis.
  2. Na aba 'Detalhes', ligue/desligue as regras desejadas.
  3. Na aba 'Usuários e Pagamentos', adicione/remova formas de pagamento, marque a padrão e clique em 'Salvar'.
- **🎨 Personalização a gosto do cliente:** Totalmente ajustável ao estilo de gestão do cliente: caixa mais livre (com desconto e reimpressão liberados) ou mais rígido.
- **🚀 Fila de melhoria / Próxima evolução:** Na fila de melhoria: ocultar campos técnicos herdados do ERP (como 'Almoxarifado') e vincular novos usuários ao caixa automaticamente.

### [CFG-02] Gestão da Equipe e Níveis de Acesso (Gerente, Caixa e Cozinha)
- **Status:** `EM EVOLUÇÃO (NA FILA)`
- **Onde acessar:** Painel Gerencial -> Configurações -> 'Usuários' (/ury/user)
- **O que faz na prática:** Cria logins individuais para cada membro da equipe em português ('Gerente', 'Caixa / Atendente', 'Atendente / Cozinha'), garantindo que operadores de caixa e cozinha acessem apenas o que precisam, enquanto relatórios financeiros ficam restritos à gerência.
- **Como usar passo a passo:**
  1. Vá em Configurações -> 'Usuários' -> clique em '+ Adicionar Usuário'.
  2. Preencha Nome, E-mail/Login, selecione o perfil em português e salve (podendo ativar/desativar funcionários a qualquer momento).
- **🎨 Personalização a gosto do cliente:** É possível criar quantos usuários quiser sem custo adicional por licença ou por operador.
- **🚀 Fila de melhoria / Próxima evolução:** Na fila de melhoria: exibir apenas os 3 cargos essenciais na lista, permitir definir a senha na mesma tela (sem depender de e-mail) e vincular o funcionário automaticamente à Loja e ao PDV ao salvar.

### [CFG-03] Central de Relatórios: Faturamento, Canais, Horários, Produtos e Clientes (CRM)
- **Status:** `EM EVOLUÇÃO (NA FILA)`
- **Onde acessar:** Painel Gerencial -> 'Relatórios' (/ury/reports)
- **O que faz na prática:** Conjunto completo de consultas por período (data inicial e final): Vendas do Dia, Vendas por Dia/Mês, Faturas emitidas, Vendas por Horário, Desempenho por Canal, Pedidos Cancelados (com motivo), Ticket Médio, Ranking Completo de Produtos Vendidos e Base de Clientes / Clientes Recorrentes (quem mais compra na loja).
- **Como usar passo a passo:**
  1. No menu lateral de /ury, clique em 'Relatórios'.
  2. Escolha a visão desejada (ex.: 'Vendas por Produto' ou 'Clientes Recorrentes').
  3. Selecione o intervalo de datas no topo para visualizar os totais detalhados.
- **🎨 Personalização a gosto do cliente:** Ideal para fechamento semanal/mensal, descoberta dos lanches mais lucrativos e ações de fidelização no WhatsApp com os melhores clientes.
- **🚀 Fila de melhoria / Próxima evolução:** Na fila de melhoria: consolidar os 12 relatórios atuais em 4 visões super diretas (Faturamento, Pedidos/Cancelados, Produtos/Horários e Clientes CRM com botão rápido para copiar o WhatsApp).

### [CFG-04] Operação Local Sem Mensalidade de Nuvem + Backup Automático a Cada 4 Horas
- **Status:** `PERSONALIZÁVEL`
- **Onde acessar:** Servidor local Docker no computador da loja + pasta automática /mnt/hd/Backups/pdv-ury/
- **O que faz na prática:** O sistema roda direto no computador da loja (rápido, sem depender de servidor externo para abrir o caixa) e gera cópias de segurança compactadas de todo o banco de dados automaticamente a cada 4 horas no disco de 1 TB, mantendo histórico rotativo pronto para espelhamento em nuvem (Google Drive / pendrive).
- **Como usar passo a passo:**
  • Automático: os backups acontecem sozinhos em segundo plano a cada 4h.
  • Manual a qualquer momento: basta executar o utilitário de backup na pasta scripts/backup-db.sh.
- **🎨 Personalização a gosto do cliente:** A frequência dos backups (a cada 2h, 4h ou no fechamento da noite) e o destino extra (sincronização automática com Google Drive do dono) podem ser ajustados conforme preferência do cliente.
- **🚀 Fila de melhoria / Próxima evolução:** Na fila de melhoria: exibir dentro do painel /ury o selo 'Último backup realizado hoje às HH:MM' junto com um botão 'Fazer Backup Agora' em 1 clique.

---
