# Dados de pessoas

Controladora: Avelu (Ellen Lazaro). Operadora: EFCsys. Falta preencher com ela: nome da empresa, CNPJ e contato para pedidos de titular.

| Dado | Para quê | Base legal | Quem vê | Vai para onde | Apaga quando |
|---|---|---|---|---|---|
| Nome, WhatsApp, itens e recado do pedido | produzir, entregar e avisar | execução de contrato | dona e master (cozinha não vê WhatsApp nem endereço) | Shard; WhatsApp pelo bot | sem conta: 1 ano; com conta: na exclusão |
| Endereço | entrega | execução de contrato | dona e master | Shard | igual ao pedido |
| Usuário, e-mail (opcional), senha com hash | conta | execução de contrato | master vê nome e usuário da equipe | Shard | na exclusão |
| Mensagens enviadas pelo bot | avisar o andamento | execução de contrato | master | Shard, WhatsApp | 30 dias |
| Código de senha | recuperar acesso | execução de contrato | ninguém: só o hash fica no banco | WhatsApp | 1 dia |
| IP | limitar tentativas | legítimo interesse | ninguém: chave temporária | Shard | até 1 dia depois de vencer |

Prazos são ponto de partida: a Ellen confirma. Exclusão: Meu perfil › Excluir minha conta (bloqueada só com pedido em andamento).
