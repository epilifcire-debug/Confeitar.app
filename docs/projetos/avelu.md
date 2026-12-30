# App da Avelu
Status: programado e testado localmente em 30/12/2026 (pedido do Eric: "o resto pode fazer como está o artefato"); falta publicar na Shard

## Problema e objetivo
A Avelu (by Ellen Lazaro) recebe encomendas soltas pelo WhatsApp. O cliente passa a montar o bolo no app e a **finalizar pelo WhatsApp**; a Ellen acompanha tudo em um painel e o bot avisa o cliente em cada etapa. Deu certo quando um pedido feito no celular aparece no painel, abre a conversa pronta no WhatsApp e gera os avisos "novo pedido", "em produção" e "pronto".

Layout, textos e animações: iguais ao preview aprovado (v0.6.0, sem Pix).

## Fora do escopo
Pix ou cartão no app; notificação push com o app fechado; várias confeitarias (o preview antigo continua em `preview/`); respostas automáticas do bot (desligadas).

## Como funciona
Papéis: visitante, cliente, cozinha, dona (Ellen), master (Eric).

| Rota | Quem | O que faz | Erro |
|---|---|---|---|
| `GET /api/inicio` | todos | loja, produtos visíveis e quem está logado | — |
| `POST /api/pedidos` | todos, com ou sem conta | calcula o preço no servidor, baixa estoque, grava, cria aviso e mensagem | "Esgotou…", "Essa data não está mais disponível." |
| `GET /api/acompanhar/:acesso` | quem tem o link secreto (uuid aleatório) | andamento de um pedido | 404 |
| `POST /api/entrar`, `/criar`, `/sair` | todos | usuário **ou** e-mail; e-mail opcional | "Usuário ou senha incorretos." |
| `POST /api/etapa/*` | dona e master | Google Authenticator: iniciar, ativar, confirmar, recuperar | "Código incorreto ou já usado." |
| `POST /api/senha/{pedir,verificar,confirmar}` | cliente e cozinha | código de 6 números pelo WhatsApp do bot | resposta sempre igual |
| `GET /api/meus`, `PUT /api/perfil`, `GET /api/meus-dados`, `POST /api/excluir-conta` | cliente | pedidos, endereço, baixar e excluir dados | "Você tem pedido em andamento." |
| `GET /api/painel/pedidos`, `POST …/:id/{pagar,iniciar,aprontar,entregar}` | cozinha, dona, master (pagar: só dona e master) | lista por etapa (20 por vez); a tela diz a ação esperada | 409 "Este pedido já mudou em outro aparelho." |
| `POST …/:id/cancelar`, `GET /api/painel/avisos` | dona, master | cancela e devolve o estoque; avisos | — |
| `/api/painel/produtos*`, `PUT /api/painel/loja` | dona, master | cardápio com foto, estoque, frase, prazo, taxa, preços, dias fechados, WhatsApp | — |
| `/api/master/equipe*`, `/api/master/bot` | master | cria acesso, senha provisória, zera duas etapas, vê QR e situação do bot | 403 |

## Regras de negócio
- R1. Preço sai de `public/regras.js`, o mesmo arquivo na tela e no servidor; o servidor refaz a conta e se o total visto pelo cliente for outro, responde 409 e a tela mostra o valor novo.
- R2. Sem tabela de preços (tamanho, premium ou taxa), o valor é "A combinar" (`total` nulo), nunca um número inventado.
- R3. Bolo: antecedência mínima (padrão 5 dias), sem domingo nem dia fechado. "Hoje" é em America/Maceio. Pronta entrega é para hoje até uma hora antes de fechar; depois, para o próximo dia aberto. Evento aceita qualquer data além do prazo.
- R4. Estoque baixa em um comando (`where estoque >= q`); faltou um item, nada é gravado.
- R5. Cada envio tem um código único criado pela tela: tocar duas vezes não duplica.
- R6. Etapas: 0 novo, 1 em produção, 2 pronto, 3 entregue, -1 cancelado. Na etapa 0, primeiro confirma o pagamento, depois começa. Evento não tem pagamento no app.
- R7. Falha do WhatsApp não desfaz o pedido: a mensagem fica em fila, com chave única por etapa. O app pergunta ao bot até ouvir "enviado"; 8 falhas mostram "Aviso não chegou" no painel, com botão de reenviar.
- R8. Dona e master só têm sessão com a segunda etapa (`DUAS_ETAPAS=obrigatoria`, o padrão).
- R9. Código de senha: 10 minutos, 5 erros, uso único, só o hash no banco; 3 pedidos por hora por conta. Pedidos: 15 por hora por IP e 10 por telefone. Login: 10 erros por conta e 20 por IP em 15 minutos.
- R10. Senha provisória: 6 números, 48 h, troca obrigatória.

## Dados e permissões
Schema `avelu` no Postgres da Shard, com usuário próprio. `docs/dados.md` lista os dados de pessoas. O bot tem o schema `avelubot` e outro usuário, que não lê o app. A conversa é pelo banco: o app põe mensagens em `avelubot.saida` e lê `avelubot.wa_estado`; a sessão do WhatsApp fica fora do alcance dele.

## Onde mexer
`server.mjs`, `server/`, `db/`, `public/`, `test/`. Variáveis: `DATABASE_URL`, `DATABASE_SSL`, `DB_SCHEMA`, `APP_URL`, `APP_SECRET`, `PROXIES`, `DUAS_ETAPAS`, `MASTER_USUARIO`, `MASTER_EMAIL`, `MASTER_SENHA`, `BOT_SCHEMA`.
No repositório `bot-avelu`: modo `SEM_WEB`: sem página, QR e situação no banco, código de senha apagado depois do envio.

## Decisões
- Bot sem página (Eric, 30/12): a página só serviria para ler o QR, que já aparece no app. Roda com 256 MB em vez de 512.
- Bot em repositório próprio, `bot-avelu` (Eric, 30/12), copiado do modelo `bot-whatsapp-leve` e sem o painel. Correção no modelo precisa ser levada para lá.
- Antes disso: bot fora do app, usando o repositório `bot-whatsapp-leve` que já existe, em uma segunda Aplicação da Shard com as variáveis da Avelu. Atualizar o app não derruba o WhatsApp e não nasce outro código de bot para manter. Descartado: bot dentro do app (toda atualização reconecta) e repositório novo (cópia do mesmo código).
- Sem framework de tela: o preview aprovado já é HTML, CSS e JS puros. Única dependência do servidor: `pg`.
- Número do bot: o que já recebe os pedidos da Avelu, com `READ_RECEIPTS=false`.
- Login, duas etapas e recuperação seguem `tecnica-gestao/server` (repositório `epilifcire-debug/tecnica-gestao`) e `skills/recuperar-senha`.

## Riscos e como voltar atrás
Repositório público: nada de senha nem dado real; as fotos da cliente ficam fora até ele virar privado (regra do `.gitignore`). Voltar: deploy anterior; a migração só cria tabelas novas.

## Testes de aceite
Cada regra R1 a R10 pela API em um Postgres local; compra, painel, login com duas etapas e telas de erro no navegador em 375 e 1280 px; memória medida.

## Revisão dos peixinhos
Três revisores, 30/12/2026:
- Crítico: número do bot e leitura das mensagens, aviso perdido sem ninguém saber, limite de pedidos, internet ruim duplicando, pagamento pulado com dois toques, valor mudando com a sacola aberta, `CREATE SCHEMA` sem permissão → todos corrigidos, com teste.
- Leitor: "A combinar" e evento sem texto próprio, fotos da cliente no repositório público, ligar pedido à conta só pelo link do aparelho → corrigidos.
- Simplificador: tabela de avisos virou uma coluna; fontes e script no próprio app; GIFs fora do cache → aceitos. Tirar o QR do app → recusado: o Eric usa assim nos outros apps. Tirar cadastro de produto → recusado: sem ele a Ellen depende de programador para vender.

## Falta
Celular real (Android e iPhone), bot com número de verdade, e a Ellen confirmar preços, prazos de `docs/dados.md` e fotos.
