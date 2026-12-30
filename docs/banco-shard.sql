-- Rodar UMA vez no banco da Shard, com o usuário do painel. Trocar as duas senhas antes; nunca salvar as reais aqui.
-- Cada parte só enxerga o próprio espaço: o app não lê o bot, o bot não lê o app nem os outros sistemas.
create role avelu_usuario login password 'TROCAR_1' connection limit 10;
create schema avelu authorization avelu_usuario;
create role avelubot_usuario login password 'TROCAR_2' connection limit 10;
create schema avelubot authorization avelubot_usuario;
