// Peças do servidor EFCsys (node:http; em Express, usar as mesmas funções). Copiar para o app junto com db.mjs.
import { randomUUID } from "node:crypto";
import { normalize, join, sep } from "node:path";

/** Erro que a pessoa pode ler. Qualquer outro erro vira "Erro interno" na resposta e detalhe só no log. */
export class Erro extends Error {
  constructor(status, mensagem, extra = {}) { super(mensagem); this.status = status; this.extra = extra; }
}

/** Para o app na subida, dizendo o que falta, em vez de quebrar no meio do uso. */
export function exigirEnv(nomes, env = process.env) {
  const faltam = nomes.filter((n) => !String(env[n] ?? "").trim());
  if (faltam.length) throw new Error(`Faltam variáveis de ambiente: ${faltam.join(", ")}. Veja o .env.example.`);
}

/** Uma linha JSON por acontecimento. Mandar só ids e códigos: nunca senha, token, CPF, telefone ou o corpo inteiro. */
export function log(nivel, evento, campos = {}) {
  console[nivel === "erro" ? "error" : "log"](JSON.stringify({ em: new Date().toISOString(), nivel, evento, ...campos }));
}

// Serviço de fora (Google, mapa, Supabase) entra na diretiva certa, com o endereço exato. Nunca "*".
export const CSP = [
  "default-src 'self'", "script-src 'self'", "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob:",
  "font-src 'self' data:", "connect-src 'self'", "worker-src 'self' blob:", "object-src 'none'",
  "base-uri 'self'", "form-action 'self'", "frame-ancestors 'none'",
].join("; ");
export const SEGURANCA = {
  "Content-Security-Policy": CSP,
  "Strict-Transport-Security": "max-age=31536000", // sem includeSubDomains: o domínio é dividido entre os apps
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()", // liberar "(self)" só no app que usa
};

export function json(res, status, corpo, extra = {}) {
  res.writeHead(status, { ...SEGURANCA, "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...extra });
  res.end(JSON.stringify(corpo));
}

export async function lerCorpo(req, limite = 1_000_000) {
  const grande = () => new Erro(413, "Arquivo ou dados grandes demais.", { Connection: "close" });
  if (Number(req.headers["content-length"]) > limite) throw grande();
  const partes = [];
  let total = 0;
  for await (const p of req.iterator({ destroyOnReturn: false })) { // sem isto a conexão cai antes da resposta 413
    if ((total += p.length) > limite) throw grande();
    partes.push(p);
  }
  return Buffer.concat(partes);
}

export async function lerJson(req, limite) {
  if (!/^application\/json\b/i.test(req.headers["content-type"] ?? "")) throw new Erro(415, "Envie os dados em JSON.");
  let v;
  try { v = JSON.parse((await lerCorpo(req, limite)).toString("utf8")); }
  catch (e) { throw e instanceof Erro ? e : new Erro(400, "Dados inválidos."); }
  if (v === null || typeof v !== "object" || Array.isArray(v)) throw new Erro(400, "Dados inválidos.");
  return v;
}

/**
 * Gravação com cookie só vinda do próprio app. SameSite não basta: todo *.efcsys.com conta como o mesmo site.
 * Não usar em webhook nem em rota de bot: essas conferem assinatura ou token.
 */
export function conferirOrigem(req, appUrl = process.env.APP_URL) {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return;
  const origem = req.headers.origin;
  const ok = origem ? origem === new URL(appUrl).origin : req.headers["sec-fetch-site"] === "same-origin";
  if (!ok) throw new Erro(403, "Pedido não permitido.");
}

/**
 * IP de quem pediu. O começo do X-Forwarded-For é inventado por quem quiser; vale o que os nossos proxies
 * acrescentaram, contando do fim. `PROXIES` = quantos há na frente do app (conferir no ar, ver SKILL.md).
 */
export function ipDe(req, proxies = Number(process.env.PROXIES ?? 1)) {
  const lista = String(req.headers["x-forwarded-for"] ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  return (proxies > 0 && lista.at(-proxies)) || req.socket.remoteAddress || "?";
}

/**
 * Conta tentativas no banco (vale depois de reiniciar e com mais de uma cópia do app). Passou do limite: 429.
 * create table limites (chave text primary key, n int not null, ate timestamptz not null);
 */
export async function limitar(q, chave, maximo, segundos) {
  const { rows } = await q(
    `insert into limites as l (chave, n, ate) values ($1, 1, now() + make_interval(secs => $2))
     on conflict (chave) do update set
       n   = case when l.ate < now() then 1 else l.n + 1 end,
       ate = case when l.ate < now() then excluded.ate else l.ate end
     returning n, ceil(extract(epoch from ate - now()))::int as espera`, [chave, segundos]);
  if (rows[0].n > maximo) {
    throw new Erro(429, "Muitas tentativas. Espere um pouco e tente de novo.", { "Retry-After": String(Math.max(1, rows[0].espera)) });
  }
}

/** Caminho do arquivo dentro da pasta pública, ou null. O `sep` impede que "dist-demo" passe por "dist". */
export function arquivoSeguro(raiz, pathname) {
  let p;
  try { p = decodeURIComponent(pathname); } catch { return null; }
  if (p.includes("\0")) return null;
  const base = normalize(raiz + sep);
  const alvo = normalize(join(base, p));
  return alvo.startsWith(base) ? alvo : null;
}

/** Envolve o servidor inteiro: número do pedido, erro legível para a pessoa e detalhe só no log. */
export const tratar = (fn) => async (req, res) => {
  const pedido = randomUUID();
  const inicio = Date.now();
  const rota = `${req.method} ${String(req.url).split("?")[0]}`; // a parte depois de "?" pode ter dado pessoal
  res.setHeader("X-Request-Id", pedido);
  res.on("finish", () => {
    if (res.statusCode >= 400 || Date.now() - inicio > 1000) log("info", "pedido", { pedido, rota, status: res.statusCode, ms: Date.now() - inicio });
  });
  try {
    await fn(req, res);
  } catch (e) {
    const status = e instanceof Erro ? e.status : 500;
    if (status === 500) log("erro", "falha", { pedido, rota, codigo: e?.code, detalhe: e?.stack });
    if (res.headersSent) return res.destroy();
    const { corpo, campo, ...cabecalhos } = e instanceof Erro ? e.extra : {}; // campo: qual do formulário está errado
    json(res, status, { erro: status === 500 ? "Algo deu errado do nosso lado. Tente de novo." : e.message, campo, ...corpo, pedido }, cabecalhos);
  }
};

/** Atualização sem cortar ninguém: para de aceitar, termina o que está em andamento, fecha o banco e sai. */
export function encerrarComCalma(server, pool, { prazoMs = 10_000, sair = process.exit } = {}) {
  let saindo = false;
  const parar = async (sinal) => {
    if (saindo) return;
    saindo = true;
    log("info", "encerrando", { sinal });
    const forcar = setTimeout(() => { server.closeAllConnections(); sair(1); }, prazoMs);
    await new Promise((ok) => { server.close(ok); server.closeIdleConnections(); });
    await pool?.end().catch((e) => log("erro", "banco_ao_encerrar", { detalhe: e.message }));
    clearTimeout(forcar);
    sair(0);
  };
  for (const s of ["SIGTERM", "SIGINT"]) process.once(s, () => parar(s));
  return parar;
}
