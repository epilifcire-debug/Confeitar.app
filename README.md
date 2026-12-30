# App da Avelu, by Ellen Lazaro

O cliente monta o bolo e **finaliza pelo WhatsApp**; a Ellen acompanha no painel; o bot avisa em cada etapa. PWA em HTML, CSS e JS puros, servidor Node e Postgres da Shard. Projeto e regras: `docs/projetos/avelu.md`. Dados de pessoas: `docs/dados.md`.

O preview antigo do Confeitar.app (várias confeitarias) continua em `preview/`.

## Papéis
- **Cliente:** compra com ou sem conta; com conta, vê os pedidos e guarda o endereço.
- **Cozinha:** pedidos e fichas, sem telefone nem endereço.
- **Dona (Ellen):** pedidos, pagamento, cardápio com foto, preços, agenda e loja.
- **Administrador Master (Eric):** tudo, mais equipe, WhatsApp do bot e assinatura.

Dona e Master entram com senha e Google Authenticator.

## Publicar na Shard Cloud
1. Rodar `docs/banco-shard.sql` no banco, com o id do banco e duas senhas novas.
2. Criar a Aplicação deste repositório, branch `main` (o `.shardcloud` já traz 512 MB, comando e subdomínio) e colar as variáveis do `.env.example`.
3. Abrir o app, entrar com `MASTER_USUARIO` e `MASTER_SENHA`, trocar a senha, cadastrar o autenticador e **guardar os 8 códigos de reserva**.
4. Em Equipe, criar o acesso da Ellen. Em Loja, preencher WhatsApp, preços e taxa: até lá o app mostra "A combinar".

As tabelas nascem sozinhas na subida (`db/`).

## Ligar o bot de WhatsApp
Outra Aplicação, **sem página nem endereço, com 256 MB**, criada a partir do repositório `bot-whatsapp-leve` (v0.5.0 ou mais nova). Comando: `node --max-semi-space-size=2 --max-old-space-size=96 src/index.js`. Variáveis:

| Variável do bot | Valor |
|---|---|
| `DATABASE_URL`, `DB_SCHEMA` | usuário `ID_DO_BANCO.avelubot_usuario`, schema `avelubot` |
| `SEM_WEB` | `true` |
| `APP_DB_ROLE` | `ID_DO_BANCO.avelu_usuario`: libera para o app só a fila e a situação |
| `BOT_NOME` | `Avelu` |
| `SEND_ENABLED` | `true` |
| `AUTO_REPLY_ENABLED` | `false`: quem responde o cliente é a Ellen |
| `READ_RECEIPTS` | `false`: senão o bot marca as mensagens como lidas e ela não vê |

Neste app, `BOT_SCHEMA=avelubot`. O QR para conectar aparece em **Equipe › WhatsApp do bot**. O número ideal é o que já recebe os pedidos da Avelu, para tudo cair na mesma conversa.

## Fotos da cliente
`public/img/` fica fora do GitHub enquanto o repositório for público (`ellen.jpg`, `caixa.jpg`, `fatia.jpg`, `fatias.jpg`). Sem elas, o app mostra desenhos e a apresentação só com texto. Fotos de produtos entram pelo painel e ficam no banco.

## Desenvolver
```bash
npm ci
DATABASE_URL=postgres://... DATABASE_SSL=false npm test   # sem DATABASE_URL, roda só as regras
```
Cada envio publicado sobe o `version` do `package.json`: ele aparece no app e avisa os celulares da atualização.

by: [efcsys](https://www.efcsys.com)
