// Conversa com o bot de WhatsApp (repositório bot-whatsapp-leve). O app funciona igual com o bot fora do ar.
import { q } from "./db.mjs";
import { log } from "./http.mjs";
import { curto, descr, primeiro, rs } from "../public/regras.js";

const URL_BOT = (process.env.BOT_URL || "").replace(/\/+$/, ""), TOKEN = process.env.BOT_TOKEN || "";
export const temBot = () => Boolean(URL_BOT && TOKEN);
async function chamar(caminho, corpo) {
  if (!temBot()) throw new Error("bot_nao_configurado");
  const r = await fetch(URL_BOT + caminho, {
    method: corpo ? "POST" : "GET", signal: AbortSignal.timeout(10_000), redirect: "error",
    headers: { Authorization: `Bearer ${TOKEN}`, "Content-Type": "application/json" }, body: corpo && JSON.stringify(corpo),
  });
  if (!r.ok) throw new Error(`bot_${r.status}`);
  return r.json();
}
export const mandarCodigo = (telefone, codigo) => chamar("/integracao/codigo-senha", { telefone, codigo });
export const novoQr = () => chamar("/api/novo-qr", {});
export async function situacaoBot() {
  if (!temBot()) return { estado: "nao_configurado" };
  try { const { estado, numero, qr, envio_ligado } = await chamar("/api/status"); return { estado, numero, qr, envio_ligado }; } catch { return { estado: "fora_do_ar" }; }
}

const oQue = (p) => p.bolo ? "bolo" : "pedido";
const prazo = (p) => `${curto(p.dia)}${p.bolo ? `, das ${p.bolo.hora}` : ""}`;
const TEXTO = {
  novo: (p) => p.tipo === "evento"
    ? `*Pedido de orçamento ${p.cod}*\nOlá, ${primeiro(p.nome)}! 🦋 Recebemos o seu pedido para ${curto(p.dia)}. A Ellen vai responder com o valor e a disponibilidade.`
    : `*Novo pedido ${p.cod}*\nOlá, ${primeiro(p.nome)}! 🦋 Recebemos o seu pedido. A Ellen vai conferir a agenda e combinar o pagamento com você.\nPrazo: ${prazo(p)} (${p.receber.toLowerCase()}).`,
  producao: (p) => `*Em produção*\n${primeiro(p.nome)}, começamos o seu ${oQue(p)}! 👩‍🍳 Estamos cuidando de cada detalhe e avisamos assim que ficar pronto.`,
  pronto: (p) => `*Pronto*\n${primeiro(p.nome)}, seu ${oQue(p)} está pronto! 🎂 ${p.receber === "Retirada" ? "Você já pode combinar a retirada" : "Ele vai sair para entrega"}: ${prazo(p)}.\nLeve no chão do carro, com o ar ligado, e guarde na geladeira.`,
};
/** Texto que o próprio cliente manda para a Avelu ao finalizar. */
export const textoCliente = (p) => [`Olá, Avelu! ${p.tipo === "evento" ? "Quero um orçamento" : "Quero encomendar"} (pedido ${p.cod}):`, p.bolo && descr(p.bolo), ...p.itens.map((i) => `${i.q} × ${i.n}`),
  `Para ${prazo(p)}, ${p.receber.toLowerCase()}`, p.tipo !== "evento" && `Total: ${p.total == null ? "a combinar" : rs(p.total)}`, `Nome: ${p.nome}`].filter(Boolean).join("\n");

/** Grava na mesma transação do pedido; o envio acontece depois e nunca desfaz o pedido. */
export const avisarCliente = (c, p, qual) => c.query("insert into mensagens (pedido_id, chave, texto) values ($1, $2, $3) on conflict (chave) do nothing", [p.id, `avelu-${p.cod}-${qual}`, TEXTO[qual](p)]);

let rodando = false;
/** Entrega a fila ao bot e pergunta de novo até ele dizer "enviado": a mesma chave nunca manda duas vezes. */
export async function entregar() {
  if (rodando || !temBot()) return;
  rodando = true;
  try {
    const { rows } = await q(`select m.id, m.chave, m.texto, m.tentativas, p.zap from mensagens m join pedidos p on p.id = m.pedido_id
      where m.status = 'pendente' and m.proxima_em <= now() order by m.id limit 20`);
    for (const m of rows) {
      let estado = "falhou", detalhe;
      try { estado = (await chamar("/api/enviar", { telefone: m.zap, texto: m.texto, chave: m.chave, origem: "avelu" })).status; } catch (e) { detalhe = e.message; }
      if (estado === "enviado") { await q("update mensagens set status = 'entregue' where id = $1", [m.id]); continue; }
      const n = m.tentativas + (detalhe || estado === "falhou" ? 1 : 0); // na fila do bot não conta como tentativa
      await q("update mensagens set tentativas = $2, status = case when $2 >= 8 then 'falhou' else 'pendente' end, proxima_em = now() + make_interval(secs => $3) where id = $1", [m.id, n, n > m.tentativas ? 30 * 2 ** n : 30]);
      if (detalhe) log("erro", "bot", { mensagem: m.id, detalhe });
    }
  } finally { rodando = false; }
}
