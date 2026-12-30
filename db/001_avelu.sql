create table loja (
  id       int primary key default 1 check (id = 1),
  frase    text not null default 'Bolos de festa com sabor em primeiro lugar',
  txt      text not null default 'Massas feitas na casa e geleias artesanais. Monte o seu ou leve uma fatia pronta hoje.',
  whatsapp text,                                  -- só números, com DDD
  prazo    int not null default 5 check (prazo between 1 and 60),
  taxa     numeric(12,2) check (taxa >= 0),       -- nulo: a combinar
  precos   jsonb,                                 -- {"P":0,"M":0,"G":0,"premio":0}; nulo: a combinar
  fechados date[] not null default '{}',
  assina   boolean not null default true
);
insert into loja default values;

create table usuarios (
  id             uuid primary key default gen_random_uuid(),
  usuario        text not null check (usuario ~ '^[a-z0-9._-]{3,30}$'),  -- sem @: nunca se confunde com e-mail
  email          text check (email like '%_@_%'),
  nome           text not null check (length(nome) between 2 and 80),
  zap            text,
  endereco       jsonb,
  senha_hash     text not null,
  provisoria_ate timestamptz,                     -- preenchido: senha provisória, troca obrigatória
  papel          text not null default 'cliente' check (papel in ('cliente','cozinha','dona','master')),
  ativo          boolean not null default true,
  criado_em      timestamptz not null default now()
);
create unique index usuarios_usuario on usuarios (usuario);
create unique index usuarios_email on usuarios (lower(email));

create table sessoes (
  token_hash  text primary key,
  usuario_id  uuid not null references usuarios(id) on delete cascade,
  duas_etapas boolean not null default false,
  expira_em   timestamptz not null
);
create index sessoes_usuario on sessoes (usuario_id);

create table etapas (                             -- senha certa, falta o código ou a senha nova
  token_hash text primary key,
  usuario_id uuid not null references usuarios(id) on delete cascade,
  tipo       text not null check (tipo in ('codigo','cadastrar','trocar')),
  tentativas int not null default 0,
  expira_em  timestamptz not null
);
create index etapas_usuario on etapas (usuario_id);
create table duas_etapas (
  usuario_id   uuid primary key references usuarios(id) on delete cascade,
  segredo      text,                              -- cifrado no servidor
  segredo_novo text,                              -- esperando o primeiro código
  novo_de      text,                              -- etapa que gerou o segredo_novo
  ultimo_passo bigint not null default 0
);
create table codigos_reserva (
  usuario_id  uuid not null references usuarios(id) on delete cascade,
  codigo_hash text not null,
  usado_em    timestamptz,
  primary key (usuario_id, codigo_hash)
);
create table codigos_senha (
  id          bigint generated always as identity primary key,
  usuario_id  uuid not null references usuarios(id) on delete cascade,
  codigo_hash text not null,
  expira_em   timestamptz not null,
  tentativas  int not null default 0,
  usado       boolean not null default false
);
create index codigos_senha_usuario on codigos_senha (usuario_id, id desc);
create table limites (chave text primary key, n int not null, ate timestamptz not null);

create table produtos (
  id        bigint generated always as identity primary key,
  nome      text not null check (length(nome) between 2 and 80),
  categoria text not null check (length(categoria) between 2 and 30),
  preco     numeric(12,2) check (preco > 0),      -- sem preço não aparece na loja
  estoque   int not null default 0 check (estoque between 0 and 999),
  foto      text,                                 -- arquivo de public/ ou id de fotos
  ativo     boolean not null default false,
  apagado   boolean not null default false
);
create table fotos (
  id    uuid primary key default gen_random_uuid(),
  dados bytea not null check (octet_length(dados) <= 600000)
);
insert into produtos (nome, categoria, foto) values
  ('Slice cake 10x10, chocolate com brigadeiro', 'Fatias', '/img/fatia.jpg'),
  ('Slice cake 5x10, sabor Avelu', 'Fatias', '/img/fatias.jpg');

create table pedidos (
  id         bigint generated always as identity (start with 1001) primary key,
  acesso     uuid not null unique default gen_random_uuid(),  -- link secreto de quem comprou sem conta
  envio      uuid not null unique,                            -- código da tela: toque duplo não duplica
  usuario_id uuid references usuarios(id) on delete set null,
  nome       text not null,
  zap        text not null,
  tipo       text not null check (tipo in ('bolo','pronta','evento')),
  receber    text not null check (receber in ('Retirada','Entrega','Evento')),
  endereco   text,
  dia        date not null,
  bolo       jsonb,
  itens      jsonb not null default '[]',
  taxa       numeric(12,2),
  total      numeric(12,2),                                   -- nulo: a combinar
  etapa      int not null default 0 check (etapa between -1 and 3),
  pago       boolean not null default false,
  visto_em   timestamptz,                                     -- aviso lido no painel
  criado_em  timestamptz not null default now()
);
create index pedidos_usuario on pedidos (usuario_id, id desc);
create index pedidos_etapa on pedidos (etapa, dia, id);

create table mensagens (                          -- fila para o bot
  id         bigint generated always as identity primary key,
  pedido_id  bigint not null references pedidos(id) on delete cascade,
  chave      text not null unique,
  texto      text not null,
  status     text not null default 'pendente' check (status in ('pendente','entregue','falhou')),
  tentativas int not null default 0,
  proxima_em timestamptz not null default now(),
  criado_em  timestamptz not null default now()
);
create index mensagens_pedido on mensagens (pedido_id);
create index mensagens_pendentes on mensagens (proxima_em) where status = 'pendente';
