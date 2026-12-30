import { q, tx } from "./db.mjs";
import { Erro, ipDe, limitar, log } from "./http.mjs";
import { avisarCliente, entregar, textoCliente } from "./bot.mjs";
import { SABORES, boloLimpo, dataOk, diaAberto, diaPronta, diasAte, horas, precoBolo } from "../public/regras.js";

const UUID = /^[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
export const eUuid = (v) => typeof v === "string" && UUID.test(v);
const inteiro = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;

export async function lerLoja() {
  return (await q(`select frase, txt, whatsapp, prazo, taxa::float8 as taxa, precos, fechados::text[] as fechados, assina from loja`)).rows[0];
}
const COLUNAS = `p.id::int as id, 'A-' || p.id as cod, p.nome, p.zap, p.tipo, p.receber, p.endereco, p.dia::text as dia, p.bolo, p.itens, p.taxa::float8 as taxa, p.total::float8 as total, p.etapa, p.pago, p.criado_em`;
const um = async (c, onde, v) => (await c.query(`select ${COLUNAS}, p.acesso from pedidos p where ${onde} = $1`, [v])).rows[0];
export async function link(p) {
  const { whatsapp } = await lerLoja();
  return whatsapp && p.etapa === 0 && !p.pago ? `https://wa.me/55${whatsapp}?text=${encodeURIComponent(textoCliente(p))}` : null;
}
const paraCliente = async (p) => { const { zap, nome, endereco, ...resto } = p; return { ...resto, zapLink: await link(p) }; };

export async function criarPedido(req, b, eu) {
  if (!eUuid(b.envio)) throw new Erro(400, "Feche e abra o app para atualizar antes de pedir.");
  const jaFoi = await um({ query: q }, "p.envio", b.envio);
  if (jaFoi) return paraCliente(jaFoi); // o celular repetiu o envio: mesmo pedido
  const nome = String(b.nome ?? "").trim().replace(/\s+/g, " "), zap = String(b.zap ?? "").replace(/\D/g, "");
  if (nome.length < 2 || nome.length > 80) throw new Erro(400, "Escreva seu nome para a loja identificar o pedido.", { campo: "nome" });
  if (!/^\d{10,11}$/.test(zap)) throw new Erro(400, "Use DDD e número, como (79) 99999-0000.", { campo: "zap" });
  await limitar(q, `pedido:ip:${ipDe(req)}`, 15, 3600);
  const loja = await lerLoja();
  const p = b.evento ? evento(b.evento, loja) : compra(b, loja);
  await limitar(q, `pedido:zap:${zap}`, 10, 3600);

  const criado = await tx(async (c) => {
    const itens = p.itens ?? [];
    let soma = p.bolo ? precoBolo(p.bolo, loja.precos) : 0;
    for (const { id, q: n } of [...(p.produtos ?? [])].sort((a, z) => a.id - z.id)) { // sempre na mesma ordem: dois pedidos juntos não travam um ao outro
      const r = (await c.query("update produtos set estoque = estoque - $2 where id = $1 and ativo and not apagado and preco is not null and estoque >= $2 returning nome, preco::float8 as preco", [id, n])).rows[0];
      if (!r) { const x = (await c.query("select nome, estoque from produtos where id = $1", [id])).rows[0]; throw new Erro(409, x ? `${x.nome}: ${x.estoque ? `só há ${x.estoque} agora` : "esgotou agora há pouco"}. Ajuste a sacola.` : "Um item da sacola saiu do cardápio."); }
      itens.push({ id, n: r.nome, q: n, p: r.preco });
      if (soma != null) soma += r.preco * n;
    }
    const taxa = p.receber === "Entrega" ? loja.taxa : p.receber === "Retirada" ? 0 : null;
    const total = p.tipo === "evento" || soma == null || taxa == null ? null : Math.round((soma + taxa) * 100) / 100;
    if (p.tipo !== "evento" && (b.total ?? null) !== total) throw new Erro(409, "O valor mudou enquanto a sacola estava aberta. Confira o novo total e envie de novo.", { corpo: { recarregar: true } });
    const r = await c.query(`insert into pedidos (envio, usuario_id, nome, zap, tipo, receber, endereco, dia, bolo, itens, taxa, total)
      values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) on conflict (envio) do nothing returning id`,
      [b.envio, eu?.papel === "cliente" ? eu.id : null, nome, zap, p.tipo, p.receber, p.endereco ?? null, p.dia, p.bolo ? JSON.stringify(p.bolo) : null, JSON.stringify(itens), taxa, total]);
    if (!r.rowCount) throw new Repetido();
    const novo = await um(c, "p.id", r.rows[0].id);
    await avisarCliente(c, novo, "novo");
    return novo;
  }).catch(async (e) => { if (e instanceof Repetido) return um({ query: q }, "p.envio", b.envio); throw e; }); // o estoque voltou com a transação
  log("info", "pedido_criado", { pedido: criado.id, tipo: criado.tipo });
  void entregar().catch(() => {});
  return paraCliente(criado);
}
class Repetido extends Error {}

function compra(b, loja) {
  const receber = b.receber === "Entrega" ? "Entrega" : "Retirada";
  const endereco = String(b.endereco ?? "").trim().slice(0, 300);
  if (receber === "Entrega" && endereco.length < 8) throw new Erro(400, "Escreva rua, número e bairro.", { campo: "end" });
  const produtos = Array.isArray(b.produtos) ? b.produtos : [];
  if (produtos.length > 20 || !produtos.every((i) => inteiro(i?.id, 1, 2 ** 31) && inteiro(i?.q, 1, 50)) || new Set(produtos.map((i) => i.id)).size !== produtos.length) throw new Erro(400, "Confira os itens da sacola.");
  const base = { receber, endereco: receber === "Entrega" ? endereco : null, produtos };
  if (!b.bolo) { if (!produtos.length) throw new Erro(400, "Sua sacola está vazia."); return { ...base, tipo: "pronta", dia: diaPronta(loja) }; }
  const bolo = boloLimpo(b.bolo);
  if (!bolo) throw new Erro(400, "Esse bolo tem uma opção que saiu do cardápio. Monte de novo.");
  if (!dataOk(b.dia) || !diaAberto(b.dia, loja)) throw new Erro(409, "Essa data não está mais disponível. Escolha outro dia para o bolo.");
  if (!horas(b.dia).includes(bolo.hora)) throw new Erro(400, "Escolha um horário de atendimento.");
  return { ...base, tipo: "bolo", bolo, dia: b.dia };
}
function evento(v, loja) {
  if (!["5x10", "10x10"].includes(v?.formato) || !SABORES.includes(v.sabor) || !inteiro(v.qtd, 10, 5000)) throw new Erro(400, "Confira formato, sabor e quantidade.");
  const faltam = dataOk(v.dia) ? diasAte(v.dia) : -1; // festa pode ser domingo ou dia fechado: a Ellen responde
  if (faltam < loja.prazo || faltam > 730) throw new Erro(400, `Escolha uma data com pelo menos ${loja.prazo} dias de antecedência.`, { campo: "data" });
  return { tipo: "evento", receber: "Evento", dia: v.dia, itens: [{ n: `fatias ${v.formato}, ${v.sabor}`, q: v.qtd, p: null }] };
}

export async function acompanhar(acesso) {
  const p = eUuid(acesso) && await um({ query: q }, "p.acesso", acesso);
  if (!p) throw new Erro(404, "Pedido não encontrado.");
  return paraCliente(p);
}
export async function meus(eu, antes) {
  const { rows } = await q(`select ${COLUNAS}, p.acesso from pedidos p where p.usuario_id = $1 and ($2::bigint is null or p.id < $2) order by p.id desc limit 20`, [eu.id, antes]);
  return Promise.all(rows.map(paraCliente));
}
/** Compra feita sem conta passa para a conta só com o link secreto guardado naquele aparelho. */
export const juntar = (c, id, acessos) => c.query("update pedidos set usuario_id = $1 where usuario_id is null and acesso = any($2::uuid[])", [id, (Array.isArray(acessos) ? acessos : []).filter(eUuid).slice(0, 50)]);

// ---------------------------------------------------------------- painel
export async function painel(eu, etapa, pag) {
  const cozinha = eu.papel === "cozinha";
  const { rows } = await q(`select ${COLUNAS}, (select count(*)::int from mensagens m where m.pedido_id = p.id and m.status = 'falhou') as avisos_falharam
    from pedidos p where p.etapa = $1 order by ${etapa === 3 || etapa === -1 ? "p.id desc" : "p.dia, p.id"} limit 21 offset $2`, [etapa, pag * 20]);
  const conta = Object.fromEntries((await q("select etapa, count(*)::int n from pedidos where etapa between 0 and 3 group by etapa")).rows.map((r) => [r.etapa, r.n]));
  const resumo = (await q(`select count(*) filter (where dia = (now() at time zone 'America/Maceio')::date)::int as hoje, count(*) filter (where visto_em is null)::int as avisos from pedidos where etapa between 0 and 2`)).rows[0];
  const prox = (await q("select nome, dia::text as dia, bolo->>'hora' as hora from pedidos where etapa between 0 and 2 order by dia, id limit 1")).rows[0] ?? null;
  return { pedidos: rows.slice(0, 20).map((p) => cozinha ? { ...p, zap: null, endereco: null } : p), mais: rows.length > 20, conta, resumo, prox };
}
export const avisos = async () => (await q(`select p.id::int as id, 'A-' || p.id as cod, p.nome, p.tipo, p.etapa, p.dia::text as dia, p.bolo, p.itens, p.criado_em, p.visto_em is not null as lido from pedidos p order by p.id desc limit 20`)).rows;
export const ver = (id) => q("update pedidos set visto_em = now() where visto_em is null and ($1::bigint is null or id = $1)", [id]);

const ACOES = {
  pagar: ["pago = true", "etapa = 0 and not pago and tipo <> 'evento'", null],
  iniciar: ["etapa = 1", "etapa = 0 and (pago or tipo = 'evento')", "producao"],
  aprontar: ["etapa = 2", "etapa = 1", "pronto"],
  entregar: ["etapa = 3", "etapa = 2", null],
  cancelar: ["etapa = -1", "etapa between 0 and 2", null],
};
/** A tela diz a ação, não "próxima etapa": dois toques em "confirmar pagamento" nunca começam a produção. */
export async function mudar(eu, id, acao) {
  const a = Object.hasOwn(ACOES, acao) && ACOES[acao];
  if (!a) throw new Erro(400, "Ação desconhecida.");
  if (eu.papel === "cozinha" && ["pagar", "cancelar"].includes(acao)) throw new Erro(403, "Só a dona da loja faz isso.");
  await tx(async (c) => {
    if (!(await c.query(`update pedidos set ${a[0]}, visto_em = coalesce(visto_em, now()) where id = $1 and ${a[1]}`, [id])).rowCount) throw new Erro(409, "Este pedido já mudou em outro aparelho. A lista foi atualizada.");
    const p = await um(c, "p.id", id);
    if (a[2]) await avisarCliente(c, p, a[2]);
    if (acao === "cancelar") for (const i of p.itens) if (i.id) await c.query("update produtos set estoque = least(999, estoque + $2) where id = $1", [i.id, i.q]);
  });
  log("info", "pedido_mudou", { pedido: id, acao, por: eu.id });
  void entregar().catch(() => {});
}
export async function reenviar(id) {
  await q("update mensagens set status = 'pendente', tentativas = 0, proxima_em = now() where pedido_id = $1 and status = 'falhou'", [id]);
  void entregar().catch(() => {});
}
