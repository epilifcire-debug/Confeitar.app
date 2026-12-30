-- Rodar no banco da Shard, com o usuário do painel. Trocar ID_DO_BANCO e as duas senhas; nunca salvar as reais aqui.
-- O proxy da Shard só aceita login com o id do banco e um ponto na frente do nome.
-- Pode rodar de novo sem estragar nada. O bot não lê o app nem os outros sistemas; o app só alcança a fila e a situação do bot.
do $$
declare p record;
begin
  for p in select * from (values ('avelu', 'ID_DO_BANCO.avelu_usuario', 'TROCAR_1'), ('avelubot', 'ID_DO_BANCO.avelubot_usuario', 'TROCAR_2')) as t(espaco, usuario, senha) loop
    if not exists (select 1 from pg_roles where rolname = p.usuario) then execute format('create role %I login connection limit 10', p.usuario); end if;
    execute format('alter role %I password %L', p.usuario, p.senha);
    execute format('grant connect on database %I to %I', current_database(), p.usuario);
    execute format('create schema if not exists %I', p.espaco);
    execute format('alter schema %I owner to %I', p.espaco, p.usuario);
  end loop;
end $$;
