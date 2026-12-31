// O bot de WhatsApp (repositório bot-avelu) não tem página: a conversa é pelo banco, no espaço dele.
// Este app só põe mensagem na fila e lê a situação. O app funciona igual com o bot fora do ar.
import { q } from "./db.mjs";
import { log } from "./http.mjs";
import { curto, descr, primeiro, rs } from "../public/regras.js";

const BOT = process.env.BOT_SCHEMA || "";
if (BOT && !/^[a-z][a-z0-9_]*$/.test(BOT)) throw new Error("BOT_SCHEMA aceita só letras minúsculas, números e _.");
export const mandarCodigo = async (telefone, codigo) => {
  if (!BOT) throw new Error("bot_nao_configurado");
  await q(`insert into ${BOT}.saida (telefone, texto, origem, sigiloso) values ($1, $2, 'avelu', true)`,
    [telefone, `*Avelu*\nSeu código é *${codigo}*\n\nVale 10 minutos. Não passe para ninguém.\nSe não foi você que pediu, ignore esta mensagem.`]);
};
export const novoQr = () => q(`update ${BOT}.wa_estado set pedir_qr = true`);
export async function situacaoBot() {
  if (!BOT) return { estado: "nao_configurado" };
  try {
    const { vivo, ...b } = (await q(`select estado, numero, qr, envio_ligado, atualizado_em > now() - interval '90 seconds' as vivo from ${BOT}.wa_estado`)).rows[0];
    return vivo ? b : { estado: "fora_do_ar" }; // o bot dá sinal a cada 30 s; sem sinal, o QR guardado já venceu
  } catch { return { estado: "fora_do_ar" }; } // o bot ainda não subiu nenhuma vez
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
/** Passa a fila ao bot e olha de novo até ele marcar "enviado": a mesma chave nunca manda duas vezes. */
export async function entregar() {
  if (rodando || !BOT) return;
  rodando = true;
  try {
    const { rows } = await q(`select m.id, m.chave, m.texto, m.tentativas, p.zap from mensagens m join pedidos p on p.id = m.pedido_id
      where m.status = 'pendente' and m.proxima_em <= now() order by m.id limit 20`);
    for (const m of rows) {
      let r;
      try {
        r = (await q(`select status from ${BOT}.saida where chave = $1`, [m.chave])).rows[0];
        if (!r) await q(`insert into ${BOT}.saida (telefone, texto, chave, origem) values ($1, $2, $3, 'avelu') on conflict (chave) do nothing`, [m.zap, m.texto, m.chave]);
        else if (r.status === "falhou") await q(`update ${BOT}.saida set status = 'pendente', tentativas = 0, agendado_para = now() where chave = $1 and status = 'falhou'`, [m.chave]);
      } catch (e) { r = { status: "falhou" }; log("erro", "bot", { mensagem: m.id, detalhe: e.message }); }
      if (r?.status === "enviado") { await q("update mensagens set status = 'entregue' where id = $1", [m.id]); continue; }
      const n = m.tentativas + (r?.status === "falhou" ? 1 : 0); // esperando na fila do bot não conta como tentativa
      await q("update mensagens set tentativas = $2, status = case when $2 >= 8 then 'falhou' else 'pendente' end, proxima_em = now() + make_interval(secs => $3) where id = $1", [m.id, n, n > m.tentativas ? 30 * 2 ** n : 15]);
    }
  } finally { rodando = false; }
}
