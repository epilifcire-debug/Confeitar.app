// Senha, sessão, segunda etapa (Google Authenticator) e código de recuperar senha.
import { createHash, createHmac, randomBytes, randomInt, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { q, tx } from "./db.mjs";
import { Erro, ipDe, limitar, log } from "./http.mjs";
import { base32, cifrar, conferirTotp, decifrar, enderecoOtp, limparReserva, novaReserva, novoSegredo } from "./duasEtapas.mjs";
import { mandarCodigo } from "./bot.mjs";

const SEGREDO = process.env.APP_SECRET ?? "";
const MODO = process.env.DUAS_ETAPAS || "obrigatoria";
if (!["obrigatoria", "opcional", "desligada"].includes(MODO)) throw new Error("DUAS_ETAPAS aceita só: obrigatoria, opcional ou desligada.");
const SEGURO = String(process.env.APP_URL).startsWith("https:");
const NOME = SEGURO ? "__Host-avelu_" : "avelu_"; // __Host-: o navegador recusa cookie vindo de outro subdomínio
const DIAS = 30;

const scryptA = promisify(scrypt);
const sha = (v) => createHash("sha256").update(v).digest("hex");
const hmac = (v) => createHmac("sha256", SEGREDO).update(v).digest("hex");
const token = () => randomBytes(32).toString("base64url");
export const provisoria = () => String(randomInt(1_000_000)).padStart(6, "0");

export async function hashSenha(senha) {
  const sal = randomBytes(16);
  return `${sal.toString("base64")}.${(await scryptA(senha, sal, 32)).toString("base64")}`;
}
const FALSO = await hashSenha(token()); // conta que não existe gasta o mesmo tempo
async function conferirSenha(senha, guardado = FALSO) {
  const [sal, hash] = guardado.split(".").map((x) => Buffer.from(x, "base64"));
  return timingSafeEqual(await scryptA(String(senha).slice(0, 200), sal, 32), hash);
}
export function senhaNova(v) {
  if (typeof v !== "string" || v.length < 6 || v.length > 200) throw new Erro(400, "Use pelo menos 6 caracteres na senha.");
  return v;
}

const cookie = (nome, valor, segundos) => `${NOME}${nome}=${valor}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${segundos}${SEGURO ? "; Secure" : ""}`;
const lerCookie = (req, nome) => {
  const v = String(req.headers.cookie ?? "").split(";").map((x) => x.trim()).find((x) => x.startsWith(`${NOME}${nome}=`));
  return v ? sha(v.slice(NOME.length + nome.length + 1).slice(0, 100)) : null;
};
const LIMPA = () => [cookie("sessao", "", 0), cookie("etapa", "", 0)];
export const publico = (u) => ({ usuario: u.usuario, nome: u.nome, email: u.email, zap: u.zap, endereco: u.endereco, papel: u.papel });

const ADMIN = ["dona", "master"];
/** A segunda etapa é conferida aqui, o único caminho de toda rota: admin sem ela não tem sessão. */
export async function sessao(req) {
  const t = lerCookie(req, "sessao");
  if (!t) return null;
  const u = (await q(`select u.*, s.token_hash, s.duas_etapas, d.segredo is not null as cadastrado from sessoes s join usuarios u on u.id = s.usuario_id
    left join duas_etapas d on d.usuario_id = u.id where s.token_hash = $1 and s.expira_em > now() and u.ativo and u.provisoria_ate is null`, [t])).rows[0];
  return !u || (cobrado(u) && !u.duas_etapas) ? null : u;
}
const cobrado = (u) => ADMIN.includes(u.papel) && MODO !== "desligada" && (u.cadastrado || MODO === "obrigatoria");
export async function exigir(req, ...papeis) {
  const u = await sessao(req);
  if (!u) throw new Erro(401, "Entre na sua conta para continuar.");
  if (papeis.length && !papeis.includes(u.papel)) throw new Erro(403, "Sua conta não tem acesso a esta parte.");
  return u;
}
async function novaSessao(c, id, duas = false) {
  const t = token();
  await c.query("insert into sessoes (token_hash, usuario_id, duas_etapas, expira_em) values ($1, $2, $3, now() + make_interval(days => $4))", [sha(t), id, duas, DIAS]);
  return cookie("sessao", t, DIAS * 86400);
}
async function novaEtapa(c, id, tipo) {
  const t = token();
  await c.query("insert into etapas (token_hash, usuario_id, tipo, expira_em) values ($1, $2, $3, now() + interval '10 minutes')", [sha(t), id, tipo]);
  return cookie("etapa", t, 600);
}
const ACABOU = () => new Erro(400, "O tempo acabou. Entre de novo com a sua senha.");
const ERRADO = () => new Erro(400, "Código incorreto ou já usado. Espere o próximo código.");
async function lerEtapa(c, req, tipo) {
  const e = (await c.query(`select e.token_hash, u.*, d.segredo is not null as cadastrado from etapas e join usuarios u on u.id = e.usuario_id left join duas_etapas d on d.usuario_id = u.id
    where e.token_hash = $1 and e.tipo = $2 and e.expira_em > now() and e.tentativas < 5 and u.ativo for update of e`, [lerCookie(req, "etapa") ?? "", tipo])).rows[0];
  if (!e) throw ACABOU();
  return e;
}
const erroEtapa = (c, e) => c.query("update etapas set tentativas = tentativas + 1 where token_hash = $1", [e.token_hash]);
const fimEtapa = (c, e) => c.query("delete from etapas where usuario_id = $1", [e.id]);

/** Decide o que falta depois da senha certa: senha nova, segunda etapa ou nada. */
async function seguir(c, u, cookies = []) {
  if (u.provisoria_ate) return { etapa: "trocar", cookies: [await novaEtapa(c, u.id, "trocar")] };
  if (cobrado(u)) { const tipo = u.cadastrado ? "codigo" : "cadastrar"; return { etapa: tipo, cookies: [await novaEtapa(c, u.id, tipo)] }; }
  return { eu: publico(u), cookies: [await novaSessao(c, u.id), cookie("etapa", "", 0), ...cookies] };
}
const porLogin = async (login) => (await q(`select u.*, d.segredo is not null as cadastrado from usuarios u left join duas_etapas d on d.usuario_id = u.id
  where u.usuario = $1 or lower(u.email) = $1`, [String(login ?? "").trim().toLowerCase().slice(0, 200)])).rows[0];

export async function entrar(req, b) {
  const login = String(b.login ?? "").trim().toLowerCase().slice(0, 200);
  await limitar(q, `entrar:ip:${ipDe(req)}`, 20, 900);
  await limitar(q, `entrar:conta:${sha(login)}`, 10, 900);
  const u = await porLogin(login);
  const certa = await conferirSenha(b.senha ?? "", u?.senha_hash);
  if (!u || !certa || !u.ativo) throw new Erro(400, "Usuário ou senha incorretos.");
  if (u.provisoria_ate && u.provisoria_ate < new Date()) throw new Erro(400, "Sua senha provisória venceu. Peça outra ao administrador.");
  await q("delete from limites where chave = $1", [`entrar:conta:${sha(login)}`]);
  return tx((c) => seguir(c, u));
}
export const sair = async (req) => { await q("delete from sessoes where token_hash = $1", [lerCookie(req, "sessao") ?? ""]); return { cookies: LIMPA() }; };

/** Campos de cadastro usados por cliente, equipe e perfil. */
export function pessoa(b) {
  const nome = String(b.nome ?? "").trim().replace(/\s+/g, " "), zap = String(b.zap ?? "").replace(/\D/g, ""), email = String(b.email ?? "").trim().toLowerCase() || null;
  if (nome.length < 2 || nome.length > 80) throw new Erro(400, "Escreva o nome.", { campo: "nome" });
  if (!/^\d{10,11}$/.test(zap)) throw new Erro(400, "Use DDD e número, como (79) 99999-0000.", { campo: "zap" });
  if (email && (email.length > 200 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email))) throw new Erro(400, "Confira o e-mail ou deixe em branco.", { campo: "email" });
  return { nome, zap, email };
}
export async function inserirUsuario(c, b, senha, papel, dias = null) {
  const p = pessoa(b), usuario = String(b.usuario ?? "").trim().toLowerCase();
  if (!/^[a-z0-9._-]{3,30}$/.test(usuario)) throw new Erro(400, "Usuário: de 3 a 30 letras sem acento, números, ponto ou traço.", { campo: "usuario" });
  try {
    return (await c.query(`insert into usuarios (usuario, email, nome, zap, senha_hash, papel, provisoria_ate) values ($1, $2, $3, $4, $5, $6, now() + make_interval(days => $7)) returning *`,
      [usuario, p.email, p.nome, p.zap, await hashSenha(senha), papel, dias])).rows[0];
  } catch (e) { throw repetido(e); }
}
export const repetido = (e) => e.code !== "23505" ? e : e.constraint === "usuarios_email" ? new Erro(409, "Este e-mail já está em uso.", { campo: "email" }) : new Erro(409, "Este nome de usuário já existe. Escolha outro.", { campo: "usuario" });
export async function criar(req, b) {
  await limitar(q, `criar:ip:${ipDe(req)}`, 10, 3600);
  senhaNova(b.senha);
  return tx(async (c) => seguir(c, await inserirUsuario(c, b, b.senha, "cliente")));
}

/** Senha nova derruba sessões e etapas abertas. */
async function gravarSenha(c, id, senha) {
  await c.query("update usuarios set senha_hash = $2, provisoria_ate = null where id = $1", [id, await hashSenha(senha)]);
  await c.query("delete from sessoes where usuario_id = $1", [id]);
  await c.query("delete from etapas where usuario_id = $1", [id]);
}
export async function trocarProvisoria(req, b) {
  senhaNova(b.senha);
  return tx(async (c) => { const e = await lerEtapa(c, req, "trocar"); await gravarSenha(c, e.id, b.senha); return seguir(c, { ...e, provisoria_ate: null }); });
}

// ---------------------------------------------------------------- Google Authenticator
/** Trava a pessoa, confere e conta o erro. Devolve o passo ou null; quem chama não lança dentro da transação, para a contagem ficar. */
async function autenticador(c, id, campo, codigo) {
  await c.query("select pg_advisory_xact_lock(hashtext($1))", [`2fa:${id}`]);
  const d = (await c.query("select * from duas_etapas where usuario_id = $1", [id])).rows[0];
  if (!d?.[campo]) return null;
  const passo = conferirTotp(decifrar(d[campo], id, SEGREDO), limparReserva(codigo), campo === "segredo" ? Number(d.ultimo_passo) : 0);
  if (passo !== null) await c.query("update duas_etapas set ultimo_passo = $2 where usuario_id = $1", [id, passo]);
  return passo;
}
const reserva = async (c, id, codigo) => (await c.query("update codigos_reserva set usado_em = now() where usuario_id = $1 and codigo_hash = $2 and usado_em is null", [id, hmac(`reserva:${id}:${limparReserva(codigo)}`)])).rowCount === 1;
const freio2fa = (id) => limitar(q, `2fa:${id}`, 10, 900);

export async function confirmarEtapa(req, b) {
  const soNumeros = /^\d{6}$/.test(limparReserva(b.codigo));
  const { rows: [quem] } = await q("select usuario_id from etapas where token_hash = $1", [lerCookie(req, "etapa") ?? ""]);
  if (quem && soNumeros) await freio2fa(quem.usuario_id); // a reserva continua valendo: ninguém tranca o admin de fora
  const r = await tx(async (c) => {
    const e = await lerEtapa(c, req, "codigo");
    if (!(soNumeros ? (await autenticador(c, e.id, "segredo", b.codigo)) !== null : await reserva(c, e.id, b.codigo))) { await erroEtapa(c, e); return null; }
    await fimEtapa(c, e);
    return { eu: publico(e), cookies: [await novaSessao(c, e.id, true), cookie("etapa", "", 0)] };
  });
  if (!r) throw ERRADO();
  return r;
}
export const iniciarCadastro = (req) => tx(async (c) => {
  const e = await lerEtapa(c, req, "cadastrar");
  if (e.cadastrado) throw ACABOU();
  const d = (await c.query("select segredo_novo, novo_de from duas_etapas where usuario_id = $1", [e.id])).rows[0];
  // a página recarregou no meio (ida ao autenticador): mesma etapa, mesmo QR
  const segredo = d?.novo_de === e.token_hash ? decifrar(d.segredo_novo, e.id, SEGREDO) : novoSegredo();
  await c.query(`insert into duas_etapas (usuario_id, segredo_novo, novo_de) values ($1, $2, $3)
    on conflict (usuario_id) do update set segredo_novo = excluded.segredo_novo, novo_de = excluded.novo_de`, [e.id, cifrar(segredo, e.id, SEGREDO), e.token_hash]);
  return { endereco: enderecoOtp(segredo, e.usuario), chave: base32(segredo) };
});
export async function ativarCadastro(req, b) {
  const r = await tx(async (c) => {
    const e = await lerEtapa(c, req, "cadastrar");
    const d = (await c.query("select novo_de, segredo from duas_etapas where usuario_id = $1", [e.id])).rows[0];
    if (!d || d.segredo || d.novo_de !== e.token_hash) throw ACABOU();
    if ((await autenticador(c, e.id, "segredo_novo", b.codigo)) === null) { await erroEtapa(c, e); return null; }
    await c.query("update duas_etapas set segredo = segredo_novo, segredo_novo = null, novo_de = null where usuario_id = $1", [e.id]);
    await c.query("delete from sessoes where usuario_id = $1", [e.id]);
    const lista = Array.from({ length: 8 }, novaReserva);
    await c.query("delete from codigos_reserva where usuario_id = $1", [e.id]);
    await c.query("insert into codigos_reserva (usuario_id, codigo_hash) select $1, unnest($2::text[])", [e.id, lista.map((x) => hmac(`reserva:${e.id}:${x}`))]);
    await fimEtapa(c, e);
    return { eu: publico(e), reserva: lista.map((x) => `${x.slice(0, 5)}-${x.slice(5)}`), cookies: [await novaSessao(c, e.id, true), cookie("etapa", "", 0)] };
  });
  if (!r) throw ERRADO();
  log("info", "duas_etapas_ativadas", { usuario: r.eu.usuario });
  return r;
}
/** Dona ou master que esqueceu a senha: autenticador + código de reserva, sem WhatsApp. */
export async function recuperarAdmin(req, b) {
  senhaNova(b.senha);
  await limitar(q, `recadm:ip:${ipDe(req)}`, 10, 900);
  const u = await porLogin(b.login);
  const vale = u?.ativo && cobrado(u) && u.cadastrado;
  if (vale) await freio2fa(u.id);
  const r = vale && await tx(async (c) => {
    if ((await autenticador(c, u.id, "segredo", b.codigo)) === null || !(await reserva(c, u.id, b.reserva))) return null;
    await gravarSenha(c, u.id, b.senha);
    return { eu: publico(u), cookies: [await novaSessao(c, u.id, true)] };
  });
  if (!r) throw new Erro(400, "Os dados não conferem. Espere o próximo código do autenticador e tente de novo.");
  return r;
}

// ---------------------------------------------------------------- código de 6 números pelo WhatsApp
export async function pedirCodigo(req, b) {
  const login = String(b.login ?? "").trim().toLowerCase().slice(0, 200);
  await limitar(q, `codigo:ip:${ipDe(req)}`, 10, 3600);
  await limitar(q, `codigo:conta:${sha(login)}`, 3, 3600);
  const u = await porLogin(login);
  if (u?.ativo && u.zap && !ADMIN.includes(u.papel)) {
    const codigo = provisoria();
    await tx(async (c) => {
      await c.query("update codigos_senha set usado = true where usuario_id = $1 and not usado", [u.id]);
      await c.query("insert into codigos_senha (usuario_id, codigo_hash, expira_em) values ($1, $2, now() + interval '10 minutes')", [u.id, hmac(`${u.id}:${codigo}`)]);
    });
    mandarCodigo(u.zap, codigo).catch((e) => log("erro", "codigo_nao_saiu", { usuario: u.id, detalhe: e.message })); // sem esperar: o tempo não revela se a conta existe
  }
  return {}; // resposta igual, exista ou não a conta
}
async function acharCodigo(c, b) {
  const u = await porLogin(b.login);
  const k = u && (await c.query("select * from codigos_senha where usuario_id = $1 and not usado and expira_em > now() and tentativas < 5 order by id desc limit 1 for update", [u.id])).rows[0];
  if (!k) return null;
  if (timingSafeEqual(Buffer.from(k.codigo_hash), Buffer.from(hmac(`${u.id}:${String(b.codigo ?? "")}`)))) return { k, u };
  await c.query("update codigos_senha set tentativas = tentativas + 1 where id = $1", [k.id]);
  return null;
}
const CODIGO_RUIM = () => new Erro(400, "Código incorreto ou vencido. Confira ou peça um novo.");
export async function verificarCodigo(req, b) {
  await limitar(q, `verificar:ip:${ipDe(req)}`, 30, 900);
  if (!(await tx((c) => acharCodigo(c, b)))) throw CODIGO_RUIM();
  return {};
}
export async function confirmarCodigo(req, b) {
  senhaNova(b.senha);
  await limitar(q, `verificar:ip:${ipDe(req)}`, 30, 900);
  const r = await tx(async (c) => {
    const a = await acharCodigo(c, b);
    if (!a || ADMIN.includes(a.u.papel)) return null;
    await c.query("update codigos_senha set usado = true where id = $1", [a.k.id]);
    await gravarSenha(c, a.u.id, b.senha);
    return seguir(c, { ...a.u, provisoria_ate: null });
  });
  if (!r) throw CODIGO_RUIM();
  return r;
}

/** Primeiro acesso do Eric: a senha do .env vale como provisória e é trocada na entrada. */
export async function garantirMaster({ MASTER_USUARIO: usuario, MASTER_EMAIL: email, MASTER_SENHA: senha } = process.env) {
  if ((await q("select 1 from usuarios where papel = 'master' limit 1")).rowCount) return;
  if (!usuario || !senha) return log("info", "sem_master", { aviso: "Preencha MASTER_USUARIO e MASTER_SENHA para criar o Administrador Master." });
  await q("insert into usuarios (usuario, email, nome, senha_hash, papel, provisoria_ate) values ($1, $2, 'Eric Filipe', $3, 'master', now() + interval '2 days') on conflict do nothing",
    [usuario.trim().toLowerCase(), email?.trim().toLowerCase() || null, await hashSenha(senhaNova(senha))]);
  log("info", "master_criado");
}
export const trocarPorProvisoria = async (c, id) => {
  const senha = provisoria();
  await gravarSenha(c, id, senha);
  await c.query("update usuarios set provisoria_ate = now() + interval '2 days' where id = $1", [id]);
  return senha;
};
export const senhaCerta = async (u, senha) => { await limitar(q, `senha:${u.id}`, 10, 900); if (!(await conferirSenha(senha ?? "", u.senha_hash))) throw new Erro(400, "Senha incorreta.", { campo: "senha" }); };
