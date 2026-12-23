# Confeitar.app

Sistema para várias confeitarias venderem bolos sob medida, salgados e doces de pronta entrega.

**Status:** preview navegável (v0.1.0), aguardando aprovação de layout e tipografia. Ainda sem servidor, banco ou cobrança real.

## Abrir o preview
Abra `preview/index.html` no navegador. Tudo fica na memória e volta ao início ao recarregar.

## Papéis
- **Cliente:** compra sem criar conta (nome e WhatsApp).
- **Confeitaria:** pedidos, cardápio, estoque do dia, cor e letra da loja, prazo e taxa.
- **Administrador Master (Eric Filipe):** todas as confeitarias e a assinatura "by: efcsys".

## Regras
- Bolo = tamanho + recheio premium + decoração + adicionais. Até dois recheios.
- Um pedido é de uma loja só. Com bolo na sacola, tudo sai na data do bolo.
- Pagamento: Pix automático ou na entrega/retirada. O Pix só vale quando confirmado no servidor pelo aviso do provedor.
- Exemplos a trocar pela tabela real: preços por tamanho, R$ 15 do recheio premium, produtos prontos, estoque e taxas.

## Próxima etapa (depois da aprovação)
Servidor Node e Postgres na Shard Cloud, login por usuário ou e-mail, código de 6 números, PWA instalável, `.env` e criação do primeiro Admin Master.
