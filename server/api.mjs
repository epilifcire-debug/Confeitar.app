import { q, tx } from "./db.mjs";
import { Erro, conferirOrigem, ipDe, json, lerCorpo, lerJson, limitar, log } from "./http.mjs";
import * as contas from "./contas.mjs";
import * as ped from "./pedidos.mjs";
import { novoQr, situacaoBot } from "./bot.mjs";
import { dataOk, diaPronta } from "../public/regras.js";

const { exigir, publico } = contas;
const LOJA = ["dona", "master"], EQUIPE = ["cozinha", ...LOJA];
const PRODUTO = `id::int as id, nome as n, categoria as c, preco::float8 as p, estoque as e, foto, ativo as "on"`;
const id = (v) => { if (!/^\d{1,15}$/.test(v)) throw new Erro(404, "Não encontrado."); return v; };
const dinheiro = (v, max = 99999) => { if (v == null || v === "") return null; const n = Math.round(Number(v) * 100) / 100; if (!(n >= 0 && n <= max)) throw new Erro(400, "Confira os valores."); return n; };
const texto = (v, min, max, campo) => { const t = String(v ?? "").trim(); if (t.length < min || t.length > max) throw new Erro(400, `Escreva de ${min} a ${max} letras.`, { campo }); return t; };

const inicio = async (req) => {
  const [loja, prods, eu] = await Promise.all([ped.lerLoja(), q(`select ${PRODUTO} from produtos where ativo and not apagado and preco is not null order by categoria, id limit 200`), contas.sessao(req)]);
  return { loja: { ...loja, diaPronta: diaPronta(loja) }, prods: prods.rows, eu: eu && publico(eu) };
};
const produto = (b) => {
  const p = dinheiro(b.p);
  if (b.on && !p) throw new Erro(400, "Coloque o preço antes de mostrar na loja.", { campo: "pp" });
  if (!Number.isInteger(b.e) || b.e < 0 || b.e > 999) throw new Erro(400, "Confira o estoque.");
  return [texto(b.n, 2, 80, "pn"), texto(b.c, 2, 30, "pc"), p || null, b.e, Boolean(b.on)];
};
const salvo = (r) => { if (!r.rowCount) throw new Erro(404, "Não encontrado."); return r.rows?.[0] ?? {}; };

// Rota nova nasce fechada: cada linha diz quem entra. `null` = pública. Devolver { cookies } grava cookie.
const ROTAS = [
  ["GET", /^\/api\/inicio$/, null, ({ req }) => inicio(req)],
  ["POST", /^\/api\/pedidos$/, null, async ({ req, b }) => ped.criarPedido(req, b, await contas.sessao(req))],
  ["GET", /^\/api\/acompanhar\/([^/]+)$/, null, ({ m }) => ped.acompanhar(m[1])],
  ["POST", /^\/api\/entrar$/, null, async ({ req, b }) => comPedidos(await contas.entrar(req, b), b)],
  ["POST", /^\/api\/criar$/, null, async ({ req, b }) => comPedidos(await contas.criar(req, b), b)],
  ["POST", /^\/api\/sair$/, null, ({ req }) => contas.sair(req)],
  ["POST", /^\/api\/etapa\/trocar$/, null, ({ req, b }) => contas.trocarProvisoria(req, b)],
  ["POST", /^\/api\/etapa\/iniciar$/, null, ({ req }) => contas.iniciarCadastro(req)],
  ["POST", /^\/api\/etapa\/ativar$/, null, ({ req, b }) => contas.ativarCadastro(req, b)],
  ["POST", /^\/api\/etapa\/confirmar$/, null, ({ req, b }) => contas.confirmarEtapa(req, b)],
  ["POST", /^\/api\/etapa\/recuperar$/, null, ({ req, b }) => contas.recuperarAdmin(req, b)],
  ["POST", /^\/api\/senha\/pedir$/, null, ({ req, b }) => contas.pedirCodigo(req, b)],
  ["POST", /^\/api\/senha\/verificar$/, null, ({ req, b }) => contas.verificarCodigo(req, b)],
  ["POST", /^\/api\/senha\/confirmar$/, null, ({ req, b }) => contas.confirmarCodigo(req, b)],
  ["POST", /^\/api\/erro-tela$/, null, async ({ req, b }) => { await limitar(q, `erro:ip:${ipDe(req)}`, 20, 3600); log("erro", "tela", { msg: String(b.msg).slice(0, 300), onde: String(b.onde).slice(0, 300), rota: String(b.rota).slice(0, 60), versao: String(b.versao).slice(0, 12) }); return {}; }],

  ["GET", /^\/api\/meus$/, ["cliente"], ({ eu, url }) => ped.meus(eu, url.searchParams.has("antes") ? id(url.searchParams.get("antes")) : null)],
  ["PUT", /^\/api\/perfil$/, ["cliente"], async ({ eu, b }) => {
    const p = contas.pessoa(b), e = b.endereco;
    const end = e && ["rua", "num", "bairro"].some((k) => String(e[k] ?? "").trim()) ? { rua: texto(e.rua, 3, 100, "rua"), num: texto(e.num, 1, 10, "num"), bairro: texto(e.bairro, 2, 60, "bairro"), comp: texto(e.comp, 0, 100, "comp") } : null;
    return { eu: publico((await q("update usuarios set nome = $2, zap = $3, email = $4, endereco = $5 where id = $1 returning *", [eu.id, p.nome, p.zap, p.email, end && JSON.stringify(end)]).catch((x) => { throw contas.repetido(x); })).rows[0]) };
  }],
  ["GET", /^\/api\/meus-dados$/, ["cliente"], async ({ eu }) => ({ conta: publico(eu), criada_em: eu.criado_em, pedidos: (await q("select 'A-' || id as pedido, nome, zap, tipo, receber, endereco, dia::text as dia, bolo, itens, total::float8 as total, etapa, criado_em from pedidos where usuario_id = $1 order by id", [eu.id])).rows })],
  ["POST", /^\/api\/excluir-conta$/, ["cliente"], async ({ eu, b }) => {
    await contas.senhaCerta(eu, b.senha);
    await tx(async (c) => {
      if ((await c.query("select 1 from pedidos where usuario_id = $1 and etapa between 0 and 2 limit 1", [eu.id])).rowCount) throw new Erro(409, "Você tem pedido em andamento. Exclua a conta depois da entrega ou fale com a Avelu para cancelar.");
      await c.query("delete from mensagens where pedido_id in (select id from pedidos where usuario_id = $1)", [eu.id]);
      await c.query("update pedidos set nome = 'Conta excluída', zap = '', endereco = null, bolo = bolo - 'recado', acesso = gen_random_uuid() where usuario_id = $1", [eu.id]);
      await c.query("delete from usuarios where id = $1", [eu.id]);
    });
    log("info", "conta_excluida", { usuario: eu.id });
    return { cookies: (await contas.sair({ headers: {} })).cookies };
  }],

  ["GET", /^\/api\/painel\/pedidos$/, EQUIPE, ({ eu, url }) => { const e = Number(url.searchParams.get("etapa")), pag = Number(url.searchParams.get("pag")); return ped.painel(eu, [-1, 0, 1, 2, 3].includes(e) ? e : 0, Number.isInteger(pag) && pag > 0 && pag < 1000 ? pag : 0); }],
  ["POST", /^\/api\/painel\/pedidos\/(\d+)\/(pagar|iniciar|aprontar|entregar|cancelar)$/, EQUIPE, async ({ eu, m }) => { await ped.mudar(eu, id(m[1]), m[2]); return {}; }],
  ["POST", /^\/api\/painel\/pedidos\/(\d+)\/reenviar$/, LOJA, async ({ m }) => { await ped.reenviar(id(m[1])); return {}; }],
  ["GET", /^\/api\/painel\/avisos$/, EQUIPE, () => ped.avisos()],
  ["POST", /^\/api\/painel\/avisos\/(\d+|todos)$/, EQUIPE, async ({ m }) => { await ped.ver(m[1] === "todos" ? null : id(m[1])); return {}; }],
  ["GET", /^\/api\/painel\/produtos$/, LOJA, async () => (await q(`select ${PRODUTO} from produtos where not apagado order by categoria, id limit 200`)).rows],
  ["POST", /^\/api\/painel\/produtos$/, LOJA, async ({ b }) => salvo(await q(`insert into produtos (nome, categoria, preco, estoque, ativo) values ($1, $2, $3, $4, $5) returning ${PRODUTO}`, produto(b)))],
  ["PUT", /^\/api\/painel\/produtos\/(\d+)$/, LOJA, async ({ b, m }) => salvo(await q(`update produtos set nome = $1, categoria = $2, preco = $3, estoque = $4, ativo = $5 where id = $6 and not apagado returning ${PRODUTO}`, [...produto(b), id(m[1])]))],
  ["POST", /^\/api\/painel\/produtos\/(\d+)\/estoque$/, LOJA, async ({ b, m }) => { if (![1, -1].includes(b.soma)) throw new Erro(400, "Confira o estoque."); return salvo(await q("update produtos set estoque = least(999, greatest(0, estoque + $2)) where id = $1 and not apagado returning estoque as e", [id(m[1]), b.soma])); }],
  ["DELETE", /^\/api\/painel\/produtos\/(\d+)$/, LOJA, async ({ m }) => salvo(await q("update produtos set apagado = true, ativo = false where id = $1 and not apagado", [id(m[1])]))],
  ["PUT", /^\/api\/painel\/loja$/, LOJA, async ({ req, b }) => {
    const whatsapp = String(b.whatsapp ?? "").replace(/\D/g, "") || null, v = b.precos ?? {};
    if (whatsapp && !/^\d{10,11}$/.test(whatsapp)) throw new Erro(400, "Use DDD e número, como (79) 99999-0000.", { campo: "lzap" });
    if (!Number.isInteger(b.prazo) || b.prazo < 1 || b.prazo > 60) throw new Erro(400, "O prazo vai de 1 a 60 dias.");
    const precos = Object.fromEntries(["P", "M", "G", "premio"].map((k) => [k, dinheiro(v[k])])), n = Object.values(precos).filter((x) => x != null).length;
    if (n && n < 4) throw new Erro(400, "Preencha os três tamanhos e o recheio premium, ou deixe os quatro em branco para “A combinar”.", { campo: "lP" });
    if (n && !(precos.P && precos.M && precos.G)) throw new Erro(400, "O preço do tamanho precisa ser maior que zero.", { campo: "lP" });
    const fechados = [...new Set(Array.isArray(b.fechados) ? b.fechados : [])];
    if (fechados.length > 100 || !fechados.every(dataOk)) throw new Erro(400, "Confira os dias fechados.");
    await q("update loja set frase = $1, txt = $2, whatsapp = $3, prazo = $4, taxa = $5, precos = $6, fechados = $7", [texto(b.frase, 3, 90, "lfrase"), texto(b.txt, 3, 240, "ltxt"), whatsapp, b.prazo, dinheiro(b.taxa, 999), n ? JSON.stringify(precos) : null, fechados.sort()]);
    return inicio(req);
  }],

  ["GET", /^\/api\/master$/, ["master"], async () => ({ equipe: (await q("select u.id, u.usuario, u.nome, u.papel, u.ativo, u.provisoria_ate is not null as provisoria, d.segredo is not null as duas from usuarios u left join duas_etapas d on d.usuario_id = u.id where papel <> 'cliente' order by papel desc, nome limit 100")).rows, bot: await situacaoBot() })],
  ["POST", /^\/api\/master\/equipe$/, ["master"], async ({ eu, b }) => {
    if (!["cozinha", "dona"].includes(b.papel)) throw new Erro(400, "Escolha o tipo de acesso.");
    const senha = contas.provisoria(), u = await contas.inserirUsuario({ query: q }, b, senha, b.papel, 2);
    log("info", "acesso_criado", { por: eu.id, para: u.id, papel: b.papel });
    return { usuario: u.usuario, senha };
  }],
  ["POST", /^\/api\/master\/equipe\/([0-9a-f-]{36})\/(senha|zerar|ativo)$/, ["master"], async ({ eu, m, b }) => {
    if (!ped.eUuid(m[1]) || m[1] === eu.id) throw new Erro(400, "Use a tela de entrada para mudar a sua própria conta.");
    return tx(async (c) => {
      const u = salvo(await c.query("select id, usuario from usuarios where id = $1 and papel in ('cozinha','dona') for update", [m[1]]));
      log("info", "acesso_mudou", { por: eu.id, para: u.id, acao: m[2] });
      if (m[2] === "senha") return { usuario: u.usuario, senha: await contas.trocarPorProvisoria(c, u.id) };
      if (m[2] === "zerar") { await c.query("delete from duas_etapas where usuario_id = $1", [u.id]); await c.query("delete from codigos_reserva where usuario_id = $1", [u.id]); }
      else await c.query("update usuarios set ativo = $2 where id = $1", [u.id, b.ativo === true]);
      await c.query("delete from sessoes where usuario_id = $1", [u.id]);
      return {};
    });
  }],
  ["POST", /^\/api\/master\/assina$/, ["master"], async ({ b }) => { await q("update loja set assina = $1", [b.assina === true]); return {}; }],
  ["POST", /^\/api\/master\/qr$/, ["master"], async () => { await novoQr().catch(() => { throw new Erro(503, "O bot não respondeu. Confira se ele está ligado na Shard."); }); return {}; }],
];
async function comPedidos(r, b) {
  if (r.eu?.papel === "cliente") await juntar(r.eu.usuario, b.acessos);
  return r;
}
const juntar = async (usuario, acessos) => { const { rows: [u] } = await q("select id from usuarios where usuario = $1", [usuario]); await ped.juntar({ query: q }, u.id, acessos); };

export async function api(req, res, url) {
  conferirOrigem(req);
  if (/^\/api\/painel\/produtos\/\d+\/foto$/.test(url.pathname) && req.method === "POST") return foto(req, res, url);
  const achadas = ROTAS.filter((r) => r[1].test(url.pathname));
  const rota = achadas.find((r) => r[0] === req.method);
  if (!rota) throw new Erro(achadas.length ? 405 : 404, "Não encontrado.");
  const eu = rota[2] && await exigir(req, ...rota[2]);
  const b = ["POST", "PUT"].includes(req.method) ? await lerJson(req, 20_000) : {};
  const { cookies, ...corpo } = [await rota[3]({ req, url, b, eu, m: url.pathname.match(rota[1]) })].flatMap((r) => Array.isArray(r) ? [{ lista: r }] : [r])[0];
  json(res, 200, corpo, cookies ? { "Set-Cookie": cookies } : {});
}

/** Foto já reduzida no aparelho. Confere os primeiros bytes: só JPEG ou WebP. */
async function foto(req, res, url) {
  await exigir(req, ...LOJA);
  const dados = await lerCorpo(req, 600_000), jpg = dados.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])), webp = dados.subarray(0, 4).toString() === "RIFF" && dados.subarray(8, 12).toString() === "WEBP";
  if (!jpg && !webp) throw new Erro(400, "Escolha uma foto.");
  const n = url.pathname.split("/")[4];
  const r = await tx(async (c) => {
    const antes = (await c.query("select foto from produtos where id = $1 and not apagado for update", [n])).rows[0];
    if (!antes) throw new Erro(404, "Não encontrado.");
    const novo = (await c.query("insert into fotos (dados) values ($1) returning id", [dados])).rows[0].id;
    if (antes.foto?.startsWith("/foto/")) await c.query("delete from fotos where id = $1", [antes.foto.slice(6)]);
    return (await c.query("update produtos set foto = $2 where id = $1 returning foto", [n, `/foto/${novo}`])).rows[0];
  });
  json(res, 200, r);
}
export async function mandarFoto(req, res, chave) {
  const r = ped.eUuid(chave) && (await q("select dados from fotos where id = $1", [chave])).rows[0];
  if (!r) throw new Erro(404, "Foto não encontrada.");
  res.writeHead(200, { "Content-Type": r.dados[0] === 0xff ? "image/jpeg" : "image/webp", "Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff", "Content-Length": r.dados.length });
  res.end(r.dados);
}

/** Uma vez por dia: apaga o que venceu. */
export async function faxina() {
  await q("delete from sessoes where expira_em < now()");
  await q("delete from etapas where expira_em < now()");
  await q("delete from codigos_senha where expira_em < now() - interval '1 day'");
  await q("delete from limites where ate < now()");
  const r = await q("delete from mensagens where status <> 'pendente' and criado_em < now() - interval '30 days'");
  // comprou sem conta: depois de 1 ano o pedido fica só para o histórico de vendas
  const p = await q("update pedidos set nome = 'Cliente', zap = '', endereco = null, bolo = bolo - 'recado' where usuario_id is null and zap <> '' and etapa in (-1, 3) and criado_em < now() - interval '1 year'");
  log("info", "faxina", { mensagens: r.rowCount, pedidos: p.rowCount });
}
