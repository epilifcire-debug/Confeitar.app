-- Rodar UMA vez no banco da Shard, com o usuário do painel. Trocar as duas senhas antes; nunca salvar as reais aqui.
-- O bot não lê o app nem os outros sistemas. O app só alcança a fila e a situação do bot (o bot libera ao ligar), nunca a sessão do WhatsApp.
create role avelu_usuario login password 'TROCAR_1' connection limit 10;
create schema avelu authorization avelu_usuario;
create role avelubot_usuario login password 'TROCAR_2' connection limit 10;
create schema avelubot authorization avelubot_usuario;
