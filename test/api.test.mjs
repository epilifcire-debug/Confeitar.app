// Precisa de um Postgres vazio: DATABASE_URL (e DATABASE_SSL=false no local). Usa um schema próprio e apaga no fim.
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import pg from "pg";
import { codigoTotp } from "../server/duasEtapas.mjs";
import { diaAberto, hoje, horas, somaDias } from "../public/regras.js";

const skip = !process.env.DATABASE_URL && "sem DATABASE_URL";
const SCHEMA = "avelu_teste", PORTA = 4871, BOT = "avelubot_teste", APP = `http://127.0.0.1:${PORTA}`;
let app, db;
const log = [];
const fila = async (onde = "true", v = []) => (await db.query(`select * from ${BOT}.saida where ${onde} order by id`, v)).rows;

const cliente = (ip = "10.0.0." + Math.ceil(Math.random() * 250)) => {
  const pote = new Map();
  const f = async (metodo, rota, corpo, extra = {}) => {
    const r = await fetch(APP + rota, { method: metodo, headers: { "Content-Type": "application/json", Origin: APP, "X-Forwarded-For": ip, Cookie: [...pote].map((x) => x.join("=")).join("; "), ...extra }, body: corpo && JSON.stringify(corpo) });
    for (const c of r.headers.getSetCookie()) { const [k, v] = c.split(";")[0].split("="); v ? pote.set(k, v) : pote.delete(k); }
    return { s: r.status, ...(await r.json().catch(() => ({}))) };
  };
  return Object.assign(f, { pote });
};
const totp = (chave, passo = 0) => {
  let bits = "", A = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"; for (const c of chave) bits += A.indexOf(c).toString(2).padStart(5, "0");
  return codigoTotp(Buffer.from(bits.match(/.{8}/g).map((b) => parseInt(b, 2))), Math.floor(Date.now() / 30000) + passo);
};
const loja = { prazo: 5, fechados: [] };
let dia = somaDias(hoje(), 5); while (!diaAberto(dia, loja)) dia = somaDias(dia, 1);
const bolo = { tam: "M", massa: "Red velvet", recheios: ["Ninho", "Coco"], deco: "Pétalas", cor: "Azul", add: {}, hora: horas(dia)[0], recado: "<b>oi</b>" };
const pedido = (extra) => ({ envio: randomUUID(), nome: "Marina Costa", zap: "(79) 9" + Math.floor(1e7 + Math.random() * 8e7), receber: "Retirada", total: null, ...extra });
const espera = async (fn) => { for (let i = 0; i < 40; i++) { if (await fn()) return true; await new Promise((r) => setTimeout(r, 100)); } return false; };

before(async () => {
  if (skip) return;
  db = new pg.Client({ connectionString: process.env.DATABASE_URL }); await db.connect();
  await db.query(`drop schema if exists ${SCHEMA} cascade`);
  // as mesmas tabelas que o bot-avelu cria
  await db.query(`drop schema if exists ${BOT} cascade; create schema ${BOT};
    create table ${BOT}.wa_estado (id int primary key default 1, estado text default 'aguardando_qr', numero text, qr text default '<svg/>', pedir_qr boolean not null default false, envio_ligado boolean default true, atualizado_em timestamptz not null default now()); insert into ${BOT}.wa_estado default values;
    create table ${BOT}.saida (id bigserial primary key, telefone text not null, texto text not null, chave text unique, origem text, sigiloso boolean not null default false, status text not null default 'pendente', tentativas int not null default 0, agendado_para timestamptz default now())`);
  app = spawn(process.execPath, ["server.mjs"], { env: { ...process.env, DB_SCHEMA: SCHEMA, PORT: PORTA, APP_URL: APP, APP_SECRET: "x".repeat(40), DATABASE_SSL: "false", MASTER_USUARIO: "eric", MASTER_EMAIL: "eric@exemplo.com", MASTER_SENHA: "provisoria-1", BOT_SCHEMA: BOT } });
  for (const s of [app.stdout, app.stderr]) s.on("data", (d) => log.push(String(d)));
  assert.ok(await espera(() => fetch(APP + "/health").then((r) => r.ok, () => false)), log.join(""));
  await db.query(`set search_path to ${SCHEMA}`);
});
after(async () => { if (skip) return; app.kill(); await db.query(`drop schema if exists ${SCHEMA}, ${BOT} cascade`); await db.end(); });

const master = cliente(), dona = cliente(), cozinha = cliente(), marina = cliente();
let chaveMaster, reservaMaster;

test("R8/R10: master troca a provisória, cadastra o autenticador e só então entra", { skip }, async () => {
  assert.equal((await master("POST", "/api/entrar", { login: "eric", senha: "errada" })).s, 400);
  assert.equal((await master("POST", "/api/entrar", { login: "ERIC@exemplo.com", senha: "provisoria-1" })).etapa, "trocar");
  assert.equal((await master("GET", "/api/master")).s, 401);
  assert.equal((await master("POST", "/api/etapa/trocar", { senha: "senha-do-eric" })).etapa, "cadastrar");
  assert.equal((await master("GET", "/api/master")).s, 401);
  chaveMaster = (await master("POST", "/api/etapa/iniciar", {})).chave;
  assert.equal((await master("POST", "/api/etapa/iniciar", {})).chave, chaveMaster, "recarregar mostra o mesmo QR");
  assert.equal((await master("POST", "/api/etapa/ativar", { codigo: "000000" })).s, 400);
  const r = await master("POST", "/api/etapa/ativar", { codigo: totp(chaveMaster) });
  assert.equal(r.reserva.length, 8); reservaMaster = r.reserva;
  const m = await master("GET", "/api/master");
  assert.equal(m.s, 200); assert.equal(m.bot.qr, "<svg/>");
  await db.query(`update ${BOT}.wa_estado set atualizado_em = now() - interval '5 minutes'`);
  assert.deepEqual((await master("GET", "/api/master")).bot, { estado: "fora_do_ar" }, "bot sem sinal: QR velho não aparece");
  assert.equal((await master("POST", "/api/master/qr", {})).s, 200);
  assert.equal((await db.query(`select pedir_qr from ${BOT}.wa_estado`)).rows[0].pedir_qr, true);
  const outro = cliente();
  assert.equal((await outro("POST", "/api/entrar", { login: "eric", senha: "senha-do-eric" })).etapa, "codigo");
  assert.equal((await outro("POST", "/api/etapa/confirmar", { codigo: totp(chaveMaster) })).s, 400, "o mesmo código não vale duas vezes");
  assert.equal((await outro("POST", "/api/etapa/confirmar", { codigo: reservaMaster[0] })).eu.papel, "master");
  await outro("POST", "/api/sair", {}); await outro("POST", "/api/entrar", { login: "eric", senha: "senha-do-eric" });
  assert.equal((await outro("POST", "/api/etapa/confirmar", { codigo: reservaMaster[0] })).s, 400, "reserva é de uso único");
});
test("master cria os acessos da Ellen e da cozinha", { skip }, async () => {
  for (const [c, usuario, papel] of [[dona, "ellen", "dona"], [cozinha, "cozinha", "cozinha"]]) {
    const a = await master("POST", "/api/master/equipe", { nome: "Pessoa " + usuario, usuario, zap: "79988887777", papel });
    assert.match(a.senha, /^\d{6}$/);
    assert.equal((await c("POST", "/api/entrar", { login: usuario, senha: a.senha })).etapa, "trocar");
    const t = await c("POST", "/api/etapa/trocar", { senha: "senha-" + usuario });
    if (papel === "cozinha") assert.equal(t.eu.papel, "cozinha");
    else { const k = (await c("POST", "/api/etapa/iniciar", {})).chave; assert.ok((await c("POST", "/api/etapa/ativar", { codigo: totp(k) })).eu); }
  }
  assert.equal((await master("POST", "/api/master/equipe", { nome: "Outro", usuario: "ellen", zap: "79988887777", papel: "dona" })).campo, "usuario");
  assert.equal((await master("POST", "/api/master/equipe", { nome: "Outro", usuario: "outro", zap: "79988887777", papel: "master" })).s, 400);
});
test("permissões: cada papel só no que é seu; outro subdomínio não grava", { skip }, async () => {
  for (const [m, r] of [["GET", "/api/master"], ["PUT", "/api/painel/loja"], ["GET", "/api/painel/produtos"], ["DELETE", "/api/painel/produtos/1"]]) assert.equal((await cozinha(m, r, m === "PUT" ? {} : undefined)).s, 403, r);
  assert.equal((await dona("GET", "/api/master")).s, 403);
  assert.equal((await cliente()("GET", "/api/painel/pedidos")).s, 401);
  assert.equal((await dona("POST", "/api/sair", {}, { Origin: "https://outro.efcsys.com" })).s, 403);
  assert.equal((await cliente()("GET", "/api/nada")).s, 404);
});
test("R2: sem tabela é a combinar; R1: com tabela o servidor confere o total", { skip }, async () => {
  const a = await marina("POST", "/api/pedidos", pedido({ bolo, dia }));
  assert.equal(a.s, 200, a.erro); assert.equal(a.total, null); assert.equal(a.zapLink, null);
  const l = { frase: "Bolos de festa", txt: "Texto da loja", whatsapp: "79988886666", prazo: 5, taxa: 12, precos: { P: 100, M: 150, G: 200, premio: 15 }, fechados: [] };
  assert.equal((await dona("PUT", "/api/painel/loja", { ...l, precos: { P: 100 } })).s, 400);
  assert.equal((await dona("PUT", "/api/painel/loja", l)).s, 200);
  assert.equal((await marina("POST", "/api/pedidos", pedido({ bolo, dia, total: 1 }))).s, 409);
  const b = await marina("POST", "/api/pedidos", pedido({ bolo, dia, total: 162, receber: "Entrega", endereco: "Rua das Palmeiras, 120" }));
  assert.equal(b.total, 162); assert.match(decodeURIComponent(b.zapLink), /^https:\/\/wa\.me\/5579988886666\?text=Olá, Avelu!.*Red|^https:\/\/wa\.me\/5579988886666/s);
});
test("R3: data fora do prazo, domingo e fechada não passam", { skip }, async () => {
  let dom = dia; while (new Date(dom + "T12:00Z").getUTCDay()) dom = somaDias(dom, 1);
  for (const d of [hoje(), dom, "2020-01-01", "amanhã"]) assert.equal((await marina("POST", "/api/pedidos", pedido({ bolo, dia: d, total: 150 }))).s, 409, d);
});
test("R4/R5: estoque não vende a mais e toque duplo não duplica", { skip }, async () => {
  assert.equal((await dona("PUT", "/api/painel/produtos/1", { n: "Fatia", c: "Fatias", p: null, e: 1, on: true })).s, 400, "sem preço não aparece");
  assert.equal((await dona("PUT", "/api/painel/produtos/1", { n: "Fatia", c: "Fatias", p: 18, e: 1, on: true })).s, 200);
  const envio = randomUUID(), corpo = pedido({ envio, produtos: [{ id: 1, q: 1 }], total: 18 });
  const [a, b] = await Promise.all([marina("POST", "/api/pedidos", corpo), marina("POST", "/api/pedidos", corpo)]);
  const certos = [a, b].filter((x) => x.s === 200); assert.ok(certos.length);
  const c = await marina("POST", "/api/pedidos", corpo);
  assert.equal(c.cod, certos[0].cod);
  assert.equal((await db.query("select count(*)::int n from pedidos where envio = $1", [envio])).rows[0].n, 1);
  assert.match((await marina("POST", "/api/pedidos", pedido({ produtos: [{ id: 1, q: 1 }], total: 18 }))).erro, /esgotou/);
  assert.equal((await dona("POST", `/api/painel/pedidos/${c.id}/cancelar`, {})).s, 200);
  assert.equal((await db.query("select estoque from produtos where id = 1")).rows[0].estoque, 1, "cancelar devolve o estoque");
  assert.equal((await dona("POST", `/api/painel/pedidos/${c.id}/cancelar`, {})).s, 409);
});
test("R6: pagamento antes, na ordem, um toque de cada vez; cliente recebe os três avisos", { skip }, async () => {
  const p = await cliente()("POST", "/api/pedidos", pedido({ bolo, dia, total: 150, nome: "Júlia Prado", zap: "79999991038" }));
  const faz = (c, a) => c("POST", `/api/painel/pedidos/${p.id}/${a}`, {});
  assert.equal((await faz(dona, "iniciar")).s, 409);
  assert.equal((await faz(cozinha, "pagar")).s, 403);
  const dois = await Promise.all([faz(dona, "pagar"), faz(dona, "pagar")]);
  assert.deepEqual(dois.map((x) => x.s).sort(), [200, 409]);
  assert.equal((await faz(cozinha, "iniciar")).s, 200);
  assert.equal((await faz(cozinha, "entregar")).s, 409);
  assert.equal((await faz(cozinha, "aprontar")).s, 200);
  assert.equal((await faz(cozinha, "entregar")).s, 200);
  const dela = () => fila("telefone = $1", ["79999991038"]);
  assert.ok(await espera(async () => (await dela()).length >= 3), "avisos");
  assert.deepEqual((await dela()).map((m) => m.texto.split("\n")[0]), [`*Novo pedido ${p.cod}*`, "*Em produção*", "*Pronto*"]);
  const lista = await cozinha("GET", "/api/painel/pedidos?etapa=3");
  assert.equal(lista.pedidos[0].cod, p.cod); assert.equal(lista.pedidos[0].zap, null, "cozinha não vê telefone");
});
test("R7: sem as tabelas do bot o pedido sai igual; quando ele volta a mensagem vai, e o que falhou é reenviado", { skip }, async () => {
  await db.query(`alter table ${BOT}.saida rename to saida_fora`);
  const p = await cliente()("POST", "/api/pedidos", pedido({ evento: { formato: "5x10", sabor: "Red velvet", qtd: 80, dia }, nome: "Rafael", zap: "79999991041" }));
  assert.equal(p.s, 200, p.erro); assert.equal(p.total, null);
  const ver = async () => (await db.query("select status, tentativas from mensagens where pedido_id = $1", [p.id])).rows[0];
  const ja = () => db.query("update mensagens set proxima_em = now() where pedido_id = $1", [p.id]);
  assert.ok(await espera(async () => (await ver()).tentativas === 1)); assert.equal((await ver()).status, "pendente");
  await db.query(`alter table ${BOT}.saida_fora rename to saida`);
  const passo = async (etapa, fn) => { await ja(); assert.equal((await dona("POST", `/api/painel/pedidos/${p.id}/reenviar`, {})).s, 200); assert.ok(await espera(fn), etapa); };
  const dele = async () => (await fila("telefone = $1", ["79999991041"]))[0];
  await passo("entra na fila do bot", dele);
  await db.query(`update ${BOT}.saida set status = 'falhou' where telefone = '79999991041'`);
  await passo("reenvia o que falhou", async () => (await dele()).status === "pendente");
  await db.query(`update ${BOT}.saida set status = 'enviado' where telefone = '79999991041'`);
  await passo("sabe que chegou", async () => (await ver()).status === "entregue");
  assert.equal((await fila("telefone = $1", ["79999991041"])).length, 1);
  assert.equal((await dona("POST", `/api/painel/pedidos/${p.id}/pagar`, {})).s, 409, "evento não tem pagamento no app");
  assert.equal((await dona("POST", `/api/painel/pedidos/${p.id}/iniciar`, {})).s, 200);
});
test("conta do cliente: junta a compra do aparelho, vê só o que é seu, código de senha e exclusão", { skip }, async () => {
  const v = cliente(), p = await v("POST", "/api/pedidos", pedido({ bolo, dia, total: 150 }));
  assert.equal((await cliente()("GET", `/api/acompanhar/${p.acesso}`)).cod, p.cod);
  assert.equal((await cliente()("GET", `/api/acompanhar/${randomUUID()}`)).s, 404);
  assert.equal((await v("POST", "/api/criar", { nome: "Marina", usuario: "marina", zap: "79999991042", senha: "123" })).s, 400);
  assert.equal((await v("POST", "/api/criar", { nome: "Marina", usuario: "marina", zap: "79999991042", senha: "segredo1", papel: "master", acessos: [p.acesso] })).eu.papel, "cliente");
  assert.deepEqual((await v("GET", "/api/meus")).lista.map((x) => x.cod), [p.cod]);
  const o = cliente(); await o("POST", "/api/criar", { nome: "Outra", usuario: "outra", zap: "79999991099", senha: "segredo1", acessos: [p.acesso] });
  assert.equal((await o("GET", "/api/meus")).lista.length, 0, "compra que já tem dono não muda de conta");
  assert.equal((await v("PUT", "/api/perfil", { nome: "Marina Costa", zap: "79999991042", endereco: { rua: "Rua A", num: "1", bairro: "Atalaia" } })).eu.endereco.bairro, "Atalaia");

  const n = cliente(), nada = await n("POST", "/api/senha/pedir", { login: "nao-existe" }), sim = await n("POST", "/api/senha/pedir", { login: "marina" });
  assert.deepEqual(nada, sim);
  assert.deepEqual(await n("POST", "/api/senha/pedir", { login: "ellen" }), sim); // dona não usa WhatsApp
  assert.ok(await espera(async () => (await fila("sigiloso")).length)); const cods = await fila("sigiloso"); assert.equal(cods.length, 1);
  const codigo = /\*(\d{6})\*/.exec(cods[0].texto)[1];
  assert.equal(JSON.stringify((await db.query("select * from codigos_senha")).rows).includes(codigo), false, "só o hash no banco do app");
  assert.equal((await n("POST", "/api/senha/verificar", { login: "marina", codigo: "x" })).s, 400);
  assert.equal((await n("POST", "/api/senha/verificar", { login: "marina", codigo })).s, 200);
  assert.equal((await n("POST", "/api/senha/confirmar", { login: "marina", codigo, senha: "nova-senha" })).eu.usuario, "marina");
  assert.equal((await v("GET", "/api/meus")).s, 401, "senha nova derruba as outras sessões");
  assert.equal((await n("POST", "/api/senha/confirmar", { login: "marina", codigo, senha: "outra-senha" })).s, 400, "código de uso único");

  assert.equal((await n("GET", "/api/meus-dados")).pedidos.length, 1);
  assert.equal((await n("POST", "/api/excluir-conta", { senha: "nova-senha" })).s, 409);
  await dona("POST", `/api/painel/pedidos/${p.id}/cancelar`, {});
  assert.equal((await n("POST", "/api/excluir-conta", { senha: "errada" })).s, 400);
  assert.equal((await n("POST", "/api/excluir-conta", { senha: "nova-senha" })).s, 200);
  assert.deepEqual((await db.query("select nome, zap, endereco, usuario_id, bolo ? 'recado' as recado from pedidos where id = $1", [p.id])).rows[0], { nome: "Conta excluída", zap: "", endereco: null, usuario_id: null, recado: false });
});
test("recuperar a senha do master: autenticador e reserva; login trava depois de 10 erros", { skip }, async () => {
  const n = cliente(), corpo = { login: "eric", codigo: totp(chaveMaster, 1), reserva: reservaMaster[1], senha: "outra-do-eric" };
  assert.equal((await n("POST", "/api/etapa/recuperar", { ...corpo, reserva: "AAAAA-AAAAA" })).s, 400);
  await db.query("update duas_etapas set ultimo_passo = 0");
  assert.equal((await n("POST", "/api/etapa/recuperar", corpo)).eu?.papel, "master");
  const t = []; for (let i = 0; i < 11; i++) t.push((await cliente("10.9.9." + i)("POST", "/api/entrar", { login: "alvo", senha: "x" })).s);
  assert.equal(t[9], 400); assert.equal(t[10], 429);
});
test("foto: só imagem de verdade, e arquivo fora de public não sai", { skip }, async () => {
  const manda = (b) => fetch(APP + "/api/painel/produtos/1/foto", { method: "POST", headers: { Origin: APP, Cookie: [...dona.pote].map((x) => x.join("=")).join("; ") }, body: b });
  assert.equal((await manda(Buffer.from("<svg onload=alert(1)>"))).status, 400);
  const r = await (await manda(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2]))).json();
  assert.equal((await fetch(APP + r.foto)).headers.get("content-type"), "image/jpeg");
  for (const c of ["/..%2fpackage.json", "/%2e%2e/server.mjs", "/.env"]) assert.equal((await fetch(APP + c)).status, 404, c);
  assert.doesNotMatch(log.join(""), /senha-do-eric|79999991042|nova-senha/);
});
