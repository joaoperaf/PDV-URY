# Checklist para finalizar a integração iFood

Este arquivo registra o que já foi comprovado e o que ainda falta para liberar a integração para um cliente. **Não inclua Client Secret, tokens ou outras chaves neste arquivo, no Git ou no chat.**

## Estado atual

- OAuth com as credenciais salvas no site local validado.
- Polling real validado: um evento `PLC` foi recebido, reconhecido (ACK) e processado.
- Fluxo de entrega própria (`deliveredBy=MERCHANT`) validado ao vivo: importação, confirmação, início de preparo, `readyToPickup` pelo KDS e `dispatch`. Resultado final: `DISPATCHED`.
- Cancelamento por evento `CAN` validado; corrigido o tratamento de destinatários inválidos e a prevenção de reimportação de pedidos cancelados.
- Retentativas automáticas/manuais e eventos fora de ordem cobertos pelos testes automatizados. **19 testes** de `test_ifood_panel.py` passaram.
- Builds do POS/Painel e TypeScript do POS passaram. O lint do Painel ainda tem 12 erros preexistentes de `any`; o lint do KDS tem 6 avisos preexistentes.
- O ambiente local está configurado com credenciais salvas e polling ativo, mas sem `Merchant ID`.
- **Ainda não validado ao vivo:** retirada/conclusão por entregador iFood (`deliveredBy=IFOOD`). Os pedidos de teste recebidos até agora eram `MERCHANT`.

## Pendências antes do cliente

### 1. Configuração da conta/loja

- [ ] Inserir no painel do ambiente do cliente o `Client ID`, o `Client Secret` e o `Merchant ID` corretos; nunca copiar esses valores para o chat ou para o repositório.
- [ ] Testar OAuth e a identificação do Merchant ID no próprio ambiente do cliente.
- [ ] Confirmar que o aplicativo iFood está autorizado para a loja correta e que o polling está limitado ao merchant esperado, especialmente se as credenciais tiverem acesso a mais de uma loja.
- [ ] Confirmar o branch, POS Profile ativo, warehouse, company, meio de pagamento iFood e configurações do canal usados na importação.

### 2. Catálogo e mapeamentos

- [ ] Mapear cada `externalCode` do catálogo iFood ao Item ERP correspondente em `/ury/aggregator`.
- [ ] Conferir produtos, combos, opções/adicionais, quantidades, preços e nomes antes de habilitar a importação automática.
- [ ] Repetir a conferência quando o catálogo iFood mudar; não presumir que nomes iguais garantem códigos iguais.
- [ ] Garantir que os códigos de teste e Items temporários não sejam usados como mapeamentos de produção.

### 3. Validação do entregador iFood

- [ ] Obter um pedido de teste ativo cujo payload confirme `deliveredBy=IFOOD`.
- [ ] Confirmar que o pedido é recebido e processado sem duplicidade, e que os eventos de retirada/conclusão atualizam o `iFood Order`.
- [ ] Confirmar que o PDV **não** envia `dispatch` de entrega própria nesse caso. Para `MERCHANT`, o fluxo validado é `readyToPickup` seguido de `dispatch`.
- [ ] Se a conta de teste não permitir simular um entregador iFood, registrar essa limitação e validar esses eventos na primeira operação supervisionada; não declarar essa parte como testada ao vivo.

### 4. Polling, falhas e operação

- [ ] Confirmar com o responsável iFood a frequência exigida para manter a operação online. O scheduler atual do Frappe v15 roda a cada minuto; a documentação iFood consultada recomenda polling a cada 30 segundos. Se 30 segundos forem obrigatórios, implementar e testar um agendamento compatível antes do go-live.
- [ ] Em um ambiente de teste, verificar que eventos persistidos com falha são reprocessados após o intervalo configurado e que callbacks falhos aparecem no KDS/Painel com ação pendente.
- [ ] Confirmar que nenhum evento permanece em `Failed`, nenhum pedido elegível fica sem mapeamento e não há callback pendente antes de ativar a operação.
- [ ] Definir quem monitora erros e retries no Painel/KDS durante o expediente.

### 5. Implantação no ambiente do cliente

- [ ] Aplicar a migration do DocType `iFood Order` no bench do cliente: `bench --site <site> migrate`.
- [ ] Publicar os assets atualizados do app conforme o processo do bench, incluindo `bench build --app ury`.
- [ ] Manter o polling desativado até conferir credenciais, Merchant ID, branch/POS Profile e mapeamentos; ativá-lo somente quando a loja estiver pronta para receber pedidos.
- [ ] Fazer um pedido controlado após a configuração e conferir o ciclo completo no iFood, PDV e KDS antes de liberar o uso normal.
- [ ] Separar/remover os registros de teste locais antes de usar o mesmo site para operação real.

## Critérios de aceite

Considerar a integração pronta para o cliente somente quando:

1. As credenciais autenticam e estão associadas ao Merchant correto.
2. O polling recebe, persiste e reconhece eventos sem duplicar pedidos.
3. Produtos mapeados geram exatamente uma invoice e o KOT correspondente.
4. Confirmação, preparo e `readyToPickup` sincronizam sem sucesso falso; retries permanecem visíveis quando falham.
5. Para `MERCHANT`, o KDS envia `dispatch` após a saída do motoboy; para `IFOOD`, a plataforma é a fonte dos eventos de retirada/conclusão.
6. Cancelamentos não criam nem reimportam invoices e o monitoramento operacional está definido.

## Registros de teste no site local

- `AGG-00012` e `KOT-URY-00026`: teste real de entrega própria; invoice Draft e KOT Servido preservados para auditoria, com status iFood `DISPATCHED`.
- `AGG-00015`: invoice histórica cancelada após detectar o evento iFood `CAN`; não representa um pedido ativo.
- Items temporários do teste foram desabilitados e seus mapeamentos removidos.
- O pedido de teste mais recente chegou por polling, mas ficou `Pending Mapping` e era `deliveredBy=MERCHANT`; não foi importado.
