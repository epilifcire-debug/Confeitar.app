import { createReadStream, readFileSync } from "node:fs";
import { stat } from "node:fs/promises";
import { createServer } from "node:http";
import { extname } from "node:path";
import { pipeline } from "node:stream/promises";
import { fileURLToPath } from "node:url";
import { SEGURANCA, arquivoSeguro, encerrarComCalma, exigirEnv, json, log, tratar } from "./server/http.mjs";

exigirEnv(["DATABASE_URL", "APP_URL", "APP_SECRET"]);
if (process.env.APP_SECRET.length < 32) throw new Error("APP_SECRET precisa de 32 caracteres ou mais.");
const { migrar, pool } = await import("./server/db.mjs");
const { api, faxina, mandarFoto } = await import("./server/api.mjs");
const { garantirMaster } = await import("./server/contas.mjs");
const { entregar } = await import("./server/bot.mjs");

const { version } = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8"));
const PUBLICO = fileURLToPath(new URL("./public", import.meta.url));
const TIPOS = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".gif": "image/gif", ".woff2": "font/woff2", ".webmanifest": "application/manifest+json", ".txt": "text/plain; charset=utf-8" };
const PAGINAS = { "/": "/index.html", "/privacidade": "/privacidade.html" };

// A versão vem só do package.json; mudou, o sw.js muda junto e o celular percebe.
const GERADOS = { "/versao.js": `export const VERSAO = '${version}';\n`, "/sw.js": readFileSync(new URL("./public/sw.js", import.meta.url), "utf8").replace("__VERSAO__", version) };

async function arquivo(req, res, caminho, status = 200) {
  const alvo = arquivoSeguro(PUBLICO, caminho), tipo = alvo && TIPOS[extname(alvo)];
  const s = tipo && await stat(alvo).catch(() => null);
  if (!s?.isFile()) return false;
  const etag = `"${version}-${s.size}-${Math.trunc(s.mtimeMs)}"`, midia = /image|font/.test(tipo);
  const cab = { ...SEGURANCA, "Content-Type": tipo, "Cache-Control": midia ? "public, max-age=86400" : "no-cache", ETag: etag };
  if (status === 200 && req.headers["if-none-match"] === etag) { res.writeHead(304, cab); res.end(); return true; }
  res.writeHead(status, { ...cab, "Content-Length": s.size });
  if (req.method === "HEAD") res.end(); else await pipeline(createReadStream(alvo), res).catch(() => {}); // a pessoa fechou a página no meio
  return true;
}

await migrar(fileURLToPath(new URL("./db/", import.meta.url)));
await garantirMaster();
const server = createServer(tratar(async (req, res) => {
  const url = new URL(req.url, "http://app");
  if (url.pathname === "/health") {
    const ok = await Promise.race([pool.query("select 1").then(() => true, () => false), new Promise((r) => setTimeout(r, 2000, false))]);
    return json(res, ok ? 200 : 503, { ok });
  }
  if (url.pathname.startsWith("/api/")) return api(req, res, url);
  if (!["GET", "HEAD"].includes(req.method)) return json(res, 405, { erro: "Não permitido." });
  if (GERADOS[url.pathname]) { res.writeHead(200, { ...SEGURANCA, "Content-Type": TIPOS[".js"], "Cache-Control": "no-cache" }); return res.end(GERADOS[url.pathname]); }
  if (url.pathname.startsWith("/foto/")) return mandarFoto(req, res, url.pathname.slice(6));
  if (await arquivo(req, res, PAGINAS[url.pathname] ?? url.pathname)) return;
  if (!(await arquivo(req, res, "/404.html", 404))) json(res, 404, { erro: "Não encontrado." });
})).listen(Number(process.env.PORT) || 80, () => log("info", "no_ar", { versao: version, porta: server.address().port }));

const falhou = (o) => (e) => log("erro", o, { detalhe: e.message });
setInterval(() => entregar().catch(falhou("fila")), 15_000).unref();
setInterval(() => faxina().catch(falhou("faxina")), 86_400_000).unref();
setTimeout(() => faxina().catch(falhou("faxina")), 60_000).unref();
encerrarComCalma(server, pool);
