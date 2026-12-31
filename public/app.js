import * as R from './regras.js';
import { VERSAO } from './versao.js';
import * as M from './anima.js';
const { rs, valor, primeiro, descr, curto, diasAte } = R;

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const COMBOS = [
  { n: 'Sabor Avelu', t: 'Chiffon de cacau black, torta búlgara no centro, creme branco e brigadeiro', k: { massa: 'Cacau black', recheios: ['Sabor Avelu'], deco: 'Choco cake', cor: 'Azul' } },
  { n: 'Abacaxi com coco', t: 'Massa amanteigada e geleia artesanal de abacaxi com coco', k: { massa: 'Amanteigada baunilha', recheios: ['Geleia de abacaxi', 'Coco'], deco: 'Petit poá', cor: 'Azul' } },
  { n: 'Red velvet', t: 'Massa red velvet, geleia de morango e ninho', k: { massa: 'Red velvet', recheios: ['Geleia de morango', 'Ninho'], deco: 'Corações', cor: 'Vinho' } },
  { n: 'Limão e mirtilo', t: 'Massa de limão siciliano, geleia de mirtilo e ninho', k: { massa: 'Limão siciliano', recheios: ['Geleia de mirtilo', 'Ninho'], deco: 'Pétalas', cor: 'Lilás' } }];
const HEROI = { massa: 'Cacau black', recheios: ['Ninho', 'Brigadeiro belga'], deco: 'Semi vintage', cor: 'Azul', add: { 'Frutas vermelhas': 1 } };
const PASSOS = ['Data', 'Tamanho', 'Massa', 'Recheio', 'Decoração', 'Adicionais'];
const ETAPAS = ['Novos', 'Em produção', 'Prontos', 'Entregues'], PAINEL = ['pedidos', 'avisos', 'cardapio', 'produto', 'minha-loja', 'master'];
const novoBolo = () => ({ tam: 'M', massa: 'Red velvet', recheios: ['Ninho', 'Geleia de morango'], deco: 'Semi vintage', cor: 'Azul', add: {}, dia: null, hora: '12h às 15h', recado: '' });

// ---- estado. A sacola, o bolo e os links dos pedidos ficam guardados neste aparelho.
const S = { loja: null, prods: [], eu: null, passo: 0, cat: 'Todos', sacola: [], bolo: novoBolo(), form: { nome: '', zap: '', receber: 'Retirada', end: '' }, acessos: [], envio: null, ev: { formato: '10x10', sabor: 'Sabor Avelu', qtd: 50, data: '' },
  login: 'entrar', rec: '', codigo: '', volta: '', erros: {}, falha: '', aba: 0, aberto: null, d: {} };
const GUARDA = ['sacola', 'bolo', 'form', 'acessos', 'envio'];
try { const g = JSON.parse(localStorage.getItem('avelu') || '{}'); for (const k of GUARDA) if (g[k]) S[k] = g[k]; if (!R.boloLimpo(S.bolo)) S.bolo = novoBolo(); S.sacola = S.sacola.filter(i => !i.bolo || R.boloLimpo(i.bolo)); } catch { /* aparelho sem armazenamento: vale só nesta visita */ }
const guarda = () => { try { localStorage.setItem('avelu', JSON.stringify(Object.fromEntries(GUARDA.map(k => [k, S[k]])))); localStorage[S.eu ? 'setItem' : 'removeItem']('avelu-conta', '1'); } catch { /* idem */ } };

class Falha extends Error {}
async function api(metodo, rota, corpo) {
  let r, j; const cru = corpo instanceof Blob;
  try { r = await fetch('/api/' + rota, { method: metodo, headers: corpo && !cru ? { 'Content-Type': 'application/json' } : {}, body: cru ? corpo : corpo && JSON.stringify(corpo), signal: AbortSignal.timeout(cru ? 60000 : 20000) }); j = await r.json(); }
  catch { throw Object.assign(new Falha('Sem conexão com a Avelu. Confira a internet e tente de novo.'), { rede: true }); }
  if (r.status === 401 && S.eu) { S.eu = null; guarda(); }
  if (!r.ok) throw Object.assign(new Falha(j.erro || 'Algo deu errado. Tente de novo.'), { status: r.status, campo: j.campo, recarregar: j.recarregar, pedido: j.pedido });
  return j;
}

const rota = () => location.hash.slice(1) || 'inicio';
const ir = r => { S.erros = {}; S.falha = ''; $('.toast').classList.remove('on'); if (rota() === r) return navega(); location.hash = r; };
const avisa = t => { const e = $('.toast'); e.textContent = t; e.classList.add('on'); clearTimeout(avisa.t); avisa.t = setTimeout(() => e.classList.remove('on'), Math.max(2400, t.length * 65)); };
const equipe = () => S.eu && S.eu.papel !== 'cliente', casa = () => S.eu?.papel === 'master' ? 'master' : equipe() ? 'pedidos' : 'meus';
const sac = () => S.sacola, temBolo = () => sac().find(i => i.bolo);
const precoItem = i => i.bolo ? R.precoBolo(i.bolo, S.loja.precos) : S.prods.find(p => p.id === i.id)?.p ?? null;
const totalSac = () => sac().reduce((s, i) => { const p = precoItem(i); return s == null || p == null ? null : s + p * i.q; }, 0);
const frete = () => S.form.receber === 'Entrega' ? S.loja.taxa : 0;
const totalPedido = () => { const t = totalSac(), f = frete(); return t == null || f == null ? null : Math.round((t + f) * 100) / 100; };
const endereco = e => e ? `${e.rua}, ${e.num}, ${e.bairro}${e.comp ? ', ' + e.comp : ''}` : '';
const quando = d => { const n = diasAte(d); return n === 0 ? 'hoje' : n === 1 ? 'amanhã' : curto(d); };
const prazoDe = p => `${quando(p.dia)}${p.bolo ? `, das ${p.bolo.hora}` : ''}`;
const titulo = p => p.bolo ? 'Bolo ' + p.bolo.deco : p.tipo === 'evento' ? 'Slice cake para evento' : 'Pronta entrega';
const total = p => p.tipo === 'evento' ? 'A combinar' : valor(p.total);
const situacao = p => p.etapa < 0 ? 'Cancelado' : p.etapa ? ['', 'Em produção', p.receber === 'Entrega' ? 'Pronto, saindo para entrega' : 'Pronto para retirar', 'Entregue'][p.etapa] : p.tipo === 'evento' ? 'Orçamento pedido' : p.pago ? `${p.bolo ? 'Bolo' : 'Pedido'} na agenda` : 'Esperando a Avelu confirmar';
const itens = p => p.itens.map(i => `${i.q} ${p.tipo === 'evento' ? '' : '× '}${esc(i.n)}`).join('<br>');

const bt = (a, v, txt, cls = 'btn') => `<button type="button" class="${cls}" data-a="${a}" data-v="${esc(v)}">${txt}</button>`;
const op = (a, v, on, dentro) => `<button type="button" class="op" data-a="${a}" data-v="${esc(v)}" aria-pressed="${!!on}">${dentro}</button>`;
const qt = (a, id, n, nome) => `<span class="qt"><button type="button" data-a="${a}" data-v="${esc(id)}|-1" aria-label="Tirar um: ${esc(nome)}">−</button><span class="num">${n}</span><button type="button" data-a="${a}" data-v="${esc(id)}|1" aria-label="Pôr mais um: ${esc(nome)}">+</button></span>`;
const arte = p => p.foto ? `<img src="${esc(p.foto)}" alt="" loading="lazy" data-alt="fatia">` : ill('fatia');
const assina = () => `<div class="assina">${S.loja?.assina === false ? '' : '<a href="https://www.efcsys.com">by: efcsys</a>'}<small>v${VERSAO}</small></div>`;
const campo = (id, rot, val, extra = '') => `<label class="campo ${S.erros[id] ? 'ruim' : ''}">${rot}<input id="${id}" value="${esc(val)}" ${extra} ${S.erros[id] ? `aria-invalid="true" aria-describedby="e-${id}"` : ''}>${S.erros[id] ? `<span class="erro" id="e-${id}">${esc(S.erros[id])}</span>` : ''}</label>`;
const area = (id, rot, val, extra = '') => `<label class="campo">${rot}<textarea id="${id}" rows="3" ${extra}>${esc(val)}</textarea></label>`;
const falha = () => `<p class="erro-geral" role="alert">${esc(S.falha)}</p>`;
const senhaC = (id, rot, novo) => campo(id, rot, '', `type="password" autocomplete="${novo ? 'new' : 'current'}-password"`);
const zapC = (id, rot, val) => campo(id, rot, val, 'data-zap inputmode="tel" placeholder="(79) 99999-0000" autocomplete="tel-national"');
const fone = v => { const n = String(v ?? '').replace(/\D/g, '').slice(0, 11); return n.length > 2 ? `(${n.slice(0, 2)}) ${n.length > 6 ? n.slice(2, -4) + '-' + n.slice(-4) : n.slice(2)}` : n; };
const logo = () => `${borboleta()}${palavra()}`;
const gif = (n, alt, cls) => `<picture><source media="(prefers-reduced-motion:reduce)" srcset="/gif/${n}.png"><img class="${cls}" src="/gif/${n}.gif" alt="${alt}"></picture>`;
const topoLoja = () => { const n = sac().reduce((s, i) => s + i.q, 0); return `<header class="topo"><div class="wrap"><button class="marca" data-ir="inicio" aria-label="Avelu, início">${logo()}</button><div class="fim"><button class="link" data-ir="evento">Eventos</button><button class="conta" data-ir="${S.eu ? casa() : 'entrar'}" aria-label="${S.eu ? 'Minha conta' : 'Entrar na minha conta'}"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/></svg><span>${equipe() ? 'Painel' : S.eu ? 'Meus pedidos' : 'Entrar'}</span></button><button class="btn min" data-ir="sacola">Sacola${n ? ` (${n})` : ''}</button></div></div></header>`; };
const rodape = () => `<footer class="rodape wrap"><p style="text-align:center"><a href="/privacidade">Privacidade</a></p>${assina()}</footer>`;
const otp = () => `<div class="otp otp--entrada"><input class="otp-input" id="otp" inputmode="numeric" autocomplete="one-time-code" maxlength="6" aria-label="Código de 6 números">${[[-34, 2], [-22, 13], [-10, 24], [6, 9], [22, -6], [38, -22]].map((q, i) => `<div class="otp-caixa" aria-hidden="true" style="--i:${i};--dx:${q[0] - (i - 2.5) * 52}px;--dy:${q[1]}px"></div>`).join('')}<svg class="otp-visto" viewBox="0 0 92 64" aria-hidden="true"><path d="M12 34 L36 56 L84 10"/></svg></div>`;
const espera = () => '<div class="espera" role="status" aria-label="Carregando"><i></i><i></i><i></i></div>';
const mais = (tem, a) => tem ? `<p style="margin-top:20px">${bt(a, '', 'Carregar mais', 'btn sec')}</p>` : '';

const T = {
  inicio: () => { const l = S.loja, ps = S.prods, cats = ['Todos', ...new Set(ps.map(p => p.c))]; if (!cats.includes(S.cat)) S.cat = 'Todos'; const amanha = diasAte(l.diaPronta) > 0; return `${topoLoja()}<section class="heroi"><div class="wrap"><div><h1>${esc(l.frase)}</h1><p>${esc(l.txt)}</p><div class="acoes">${bt('montar', '', 'Montar meu bolo')}${bt('ir', 'evento', 'Pedir para evento', 'btn sec')}</div></div><div class="bolo-hero">${cake(HEROI)}<div class="pousa" id="borbo">${borboleta()}</div></div></div></section>
  <main><div class="wrap"><h2 style="margin-top:48px">Combinações da casa</h2><div class="combos">${COMBOS.map((c, i) => `<article class="combo"><div class="arcof">${cake({ ...c.k, add: {} })}</div><h3>${c.n}</h3><p>${c.t}</p>${bt('combo', i, 'Montar com este sabor', 'btn sec min')}</article>`).join('')}</div>
  ${ps.length ? `<h2>Pronta entrega ${amanha ? 'para ' + quando(l.diaPronta) : 'de hoje'}</h2><div class="cats" style="margin-top:12px">${cats.map(c => `<button data-a="cat" data-v="${esc(c)}" aria-pressed="${S.cat === c}">${esc(c)}</button>`).join('')}</div>
  <div class="prods">${ps.filter(p => S.cat === 'Todos' || p.c === S.cat).map(p => { const i = sac().find(x => x.id === p.id); return `<article class="prod ${p.e ? '' : 'fora'}"><div class="foto">${arte(p)}</div><h3>${esc(p.n)}</h3><p class="suave">${p.e ? (p.e <= 2 ? `Só ${p.e}` : `${p.e} disponíveis`) : 'Esgotado'}</p><div class="pe"><span class="preco num">${rs(p.p)}</span>${!p.e ? '' : i ? qt('qtd', p.id, i.q, p.n) : bt('por', p.id, 'Pôr na sacola', 'btn sec min')}</div></article>`; }).join('')}</div>` : ''}</div>
  <section class="como"><div class="wrap"><div><h2>Como fazer seu pedido</h2><p>Pedidos com antecedência mínima de ${l.prazo} ${l.prazo > 1 ? 'dias' : 'dia'}. A disponibilidade depende da agenda de produção.</p>${bt('montar', '', 'Começar pela data')}</div><ol>${['Informe a data da encomenda', 'Defina o tamanho e o sabor', 'Escolha a decoração', 'Finalize pelo WhatsApp'].map(t => `<li>${t}</li>`).join('')}</ol></div></section>
  <section class="wrap sobre"><img src="/img/ellen.jpg" alt="Ellen Lázaro, criadora da Avelu, sentada e sorrindo" loading="lazy" data-some=".sobre"><div><h2>Olá! Seja muito bem-vinda(o)!</h2><p>Eu sou <b>Ellen Lázaro</b>, criadora das combinações que você encontra neste cardápio.</p><p>Minha paixão pela confeitaria começou há 6 anos e hoje tenho o privilégio de participar dos momentos mais especiais dos meus clientes, com doces feitos com carinho, dedicação e muito amor.</p><p>Cada encomenda recebe atenção aos mínimos detalhes, para que sua experiência seja tão especial quanto a sua comemoração.</p><p>Com carinho,</p>${palavra()}</div></section>
  <section class="evento"><div class="wrap"><div class="foto ${S.semCaixa ? 'sem-foto' : ''}" role="img" aria-label="Slice cakes da Avelu">${S.semCaixa ? ill('fatia') : ''}</div><div class="txt"><h2>Slice cake para a sua festa</h2><p>Fatias embaladas uma a uma, com a etiqueta da Avelu. No tamanho 5x10 para casamentos e eventos corporativos, no 10x10 para aniversários e debutantes.</p>${bt('ir', 'evento', 'Pedir para evento')}</div></div></section>
  <section class="wrap cuidados"><div><h2>Consumo e conservação</h2><p>Consuma em até 2 dias após a fabricação e guarde na geladeira depois da festa. Congelado, dura até 30 dias contados da fabricação.</p></div><div><h2>Transporte e cuidados</h2><p>Leve no chão do carro, com o ar-condicionado ligado, e dirija com cuidado. Mantenha refrigerado, na caixa, até a hora da festa, longe do sol e do calor.</p></div><div><h2>Atendimento</h2><p>De segunda a sexta, das 9h às 19h.<br>Sábado, das 9h às 14h.</p></div></section></main>${rodape()}`; },

  evento: () => { const v = S.ev; return `${topoLoja()}<main class="wrap duas"><div><h1>Slice cake para eventos</h1><p style="margin:12px 0 26px;max-width:52ch">Conte o básico da festa. A Avelu responde pelo WhatsApp com valor e disponibilidade.</p><h3>Formato</h3><div class="ops d2">${[['5x10', 'Casamentos e corporativos'], ['10x10', 'Aniversários e debutantes']].map(f => op('evf', f[0], v.formato === f[0], `<span>${f[0]} cm<small>${f[1]}</small></span>`)).join('')}</div><h3>Sabor</h3><div class="ops d2">${R.SABORES.map(c => op('evs', c, v.sabor === c, `<span>${c}</span>`)).join('')}</div><div class="lin" style="align-items:center;margin-bottom:16px"><span style="font-weight:500">Quantas fatias?</span>${qt('evq', 'x', v.qtd, 'fatias')}</div>${campo('data', 'Data do evento', v.data, `type="date" min="${R.somaDias(R.hoje(), S.loja.prazo)}"`)}${campo('nome', 'Seu nome', S.form.nome, 'autocomplete="name" maxlength="80"')}${zapC('zap', 'WhatsApp', S.form.zap)}${falha()}${bt('pedeev', '', 'Pedir orçamento pelo WhatsApp', 'btn larga')}</div><aside class="resumo">${ill('fatia')}<p style="margin-top:16px">${v.qtd} fatias ${v.formato}, ${v.sabor}</p></aside></main>`; },

  monte: () => { const c = S.bolo, v = S.passo, l = S.loja, pr = l.precos; let o = '';
    if (v === 1) o = `<h2>Que tamanho?</h2><div class="ops">${R.TAM.map(t => op('tam', t[0], c.tam === t[0], `<span>Tamanho ${t[0]}<small>${t[1]}</small></span><span class="v num">${pr ? rs(pr[t[0]]) : 'A combinar'}</span>`)).join('')}</div>`;
    if (v === 2) o = `<h2>Qual massa?</h2><div class="ops d2">${Object.entries(MASSAS).map(([n, k]) => op('massa', n, c.massa === n, `<span class="bola" style="background:${k}"></span>${n}`)).join('')}</div>`;
    if (v === 3) { const lst = (ns, ex) => `<div class="ops d2">${ns.map(n => op('rec', n, c.recheios.includes(n), `<span class="bola" style="background:${RECHEIOS[n]}"></span><span>${n}${ex && pr?.premio ? `<small class="num">+ ${rs(pr.premio)}</small>` : ''}</span>`)).join('')}</div>`; o = `<h2>Escolha até dois recheios</h2>${lst(R.RECHEIOS)}<h3>Recheios premium</h3>${lst(R.PREMIUM, 1)}`; }
    if (v === 4) o = `<h2>Como ele vai vestido?</h2>${R.SEMCOR.includes(c.deco) ? '' : `<p style="margin-top:14px;font-weight:500">Cor: ${c.cor}</p><div class="cores">${Object.entries(CORES).map(([n, k]) => `<button data-a="cor" data-v="${n}" aria-label="${n}" aria-pressed="${c.cor === n}" style="background:${k};border:1px solid #0003"></button>`).join('')}</div>`}${R.DECO.map(g => `${g[1] ? `<p class="faixa">${g[0]}</p>` : ''}<div class="arcos">${g[2].map(d => `<button class="arco" data-a="deco" data-v="${d}" aria-pressed="${c.deco === d}">${cake({ ...c, deco: d, add: {} }, false)}<span>${d}</span></button>`).join('')}</div>`).join('')}`;
    if (v === 5) o = `<h2>Quer algo por cima?</h2><div class="ops">${R.ADD.map(([n, p, un]) => un ? `<div class="op"><span>${n}<small class="num">${rs(p)} cada</small></span><span style="margin-left:auto">${qt('add', n, c.add[n] || 0, n)}</span></div>` : op('addon', n, c.add[n], `<span>${n}</span><span class="v num">+ ${rs(p)}</span>`)).join('')}</div><label class="campo">Recado na plaquinha (opcional)<input id="recado" maxlength="30" value="${esc(c.recado)}" placeholder="Parabéns, Lia"></label>`;
    if (v === 0) o = `<h2>Para quando?</h2><p class="suave" style="margin-top:6px">Antecedência mínima de ${l.prazo} ${l.prazo > 1 ? 'dias' : 'dia'}, conforme a agenda de produção. Dias riscados estão fechados.</p><div class="dias">${[...Array(28)].map((_, i) => { const d = R.somaDias(R.hoje(), i + l.prazo), [s, n] = curto(d).split(', '); return `<button class="dia" data-a="dia" data-v="${d}" aria-pressed="${c.dia === d}" ${R.diaAberto(d, l) ? '' : 'disabled'}><small>${s}</small>${n}</button>`; }).join('')}</div>${S.erros.dia ? `<p class="erro" role="alert" style="color:#A3122B;margin:-12px 0 18px">${S.erros.dia}</p>` : ''}<label class="campo">Horário<select id="hora">${R.horas(c.dia).map(h => `<option ${c.hora === h ? 'selected' : ''}>${h}</option>`).join('')}</select></label>`;
    return `${topoLoja()}<main class="wrap monte"><div class="palco"><div class="pilha bolo-vt">${cake(c)}<div class="pousa" id="borbo">${borboleta()}</div></div><p class="leg">${c.massa}, ${c.recheios.join(' e ').toLowerCase()}</p></div><div><div class="passos">${PASSOS.map((p, i) => `<button data-a="passo" data-v="${i}" ${i === v ? 'aria-current="step"' : ''} class="${i < v ? 'ok' : ''}">${p}</button>`).join('')}</div>${o}</div></main><div class="barra"><div class="wrap"><span><span class="suave">Seu bolo</span><strong class="num">${valor(R.precoBolo(c, pr))}</strong></span>${v ? bt('passo', v - 1, 'Voltar', 'link') : ''}${v < 5 ? bt('passo', v + 1, 'Escolher ' + PASSOS[v + 1].toLowerCase()) : bt('fechabolo', '', 'Pôr na sacola')}</div></div>`; },

  sacola: () => { const f = S.form, b = temBolo(), l = S.loja; if (!sac().length) return `${topoLoja()}<main class="wrap"><div class="vazio">${gif('sacola', 'Sacola vazia balançando', 'gif')}<h1 style="margin-top:20px">Sua sacola está vazia</h1><p>O que você escolher na Avelu aparece aqui, com o total e a forma de receber.</p>${bt('ir', 'inicio', 'Ver o cardápio')}</div></main>`;
    return `${topoLoja()}<main class="wrap duas"><div><h1>Sacola</h1>${sac().map(i => { const p = S.prods.find(x => x.id === i.id), v = precoItem(i); return `<div class="item">${i.bolo ? `<div class="bolo-vt">${cake(i.bolo)}</div>` : arte(p ?? {})}<div><h3>${esc(i.bolo ? 'Bolo ' + i.bolo.deco : p?.n ?? 'Este item saiu do cardápio')}</h3>${i.bolo ? `<p class="suave">${descr(i.bolo)}</p>` : ''}<span class="linhas">${i.bolo ? bt('montar', '', 'Mudar', 'link') : ''}${bt('tira', i.id, 'Tirar', 'link')}</span></div><div class="num" style="text-align:right"><b style="font-weight:600">${v == null ? 'A combinar' : rs(v * i.q)}</b><p class="suave">${i.q} un.</p></div></div>`; }).join('')}
    <h2 style="margin:34px 0 4px">Como quer receber?</h2><div class="ops d2" id="receber">${op('receber', 'Retirada', f.receber === 'Retirada', '<span>Retirar na loja<small>Sem taxa</small></span>')}${op('receber', 'Entrega', f.receber === 'Entrega', `<span>Receber em casa<small class="num">Taxa ${l.taxa == null ? 'a combinar' : l.taxa ? 'de ' + rs(l.taxa) : 'grátis'}</small></span>`)}</div>
    ${f.receber === 'Entrega' ? campo('end', 'Endereço de entrega', f.end, 'autocomplete="street-address" maxlength="300"') : ''}${campo('nome', 'Seu nome', f.nome, 'autocomplete="name" maxlength="80"')}${zapC('zap', 'WhatsApp', f.zap)}
    <p style="margin-top:20px">Você finaliza pelo WhatsApp: a Ellen confere a agenda, confirma o pedido e combina o pagamento por lá.</p><p class="suave" style="margin-top:8px">Usamos seu nome, WhatsApp e endereço só para este pedido. <a href="/privacidade">Privacidade</a></p></div>
    <aside class="resumo"><h2>Resumo</h2><p class="suave" style="margin:4px 0 14px">${b ? `${curto(b.bolo.dia)}, ${b.bolo.hora}. Tudo sai junto com o bolo.` : 'Para ' + quando(l.diaPronta)}</p><div class="lin"><span>Produtos</span><span class="num">${valor(totalSac())}</span></div><div class="lin"><span>${f.receber}</span><span class="num">${frete() === 0 ? 'Grátis' : valor(frete())}</span></div><div class="lin tot"><span>Total</span><span class="num">${valor(totalPedido())}</span></div>${falha()}${bt('pedir', '', 'Finalizar pelo WhatsApp', 'btn larga')}${S.eu ? '' : '<p style="margin-top:14px;font-size:15px">Quer acompanhar pelo app? ' + bt('entraCli', 'sacola', 'Entrar ou criar conta', 'link') + '</p>'}</aside></main>`; },

  pedido: () => { const p = S.d.pedido; if (!p) return `${topoLoja()}<main class="wrap">${espera()}</main>`; const ev = p.tipo === 'evento';
    const et = [ev ? 'Orçamento pedido' : 'Pedido recebido', 'Na cozinha', p.receber === 'Entrega' ? 'Saindo para entrega' : 'Pronto para retirar', 'Entregue'], g = [['comanda', 'Comanda saindo da impressora'], ['forno', 'Bolo crescendo no forno'], ['caixa', 'Pedido na caixa, com laço'], ['prato', 'Garfo levando a primeira garfada']];
    if (p.etapa < 0) return `${topoLoja()}<main class="wrap"><div class="vazio"><h1>Pedido cancelado</h1><p>O pedido ${p.cod} foi cancelado. Se foi engano, chame a Avelu no WhatsApp.</p>${bt('ir', 'inicio', 'Ver o cardápio')}</div></main>`;
    return `${topoLoja()}<main class="wrap duas"><div><h1>${p.etapa ? ['', 'Seu pedido está na cozinha', 'Tudo pronto e na caixa', 'Bom apetite!'][p.etapa] : p.zapLink ? 'Falta só enviar pelo WhatsApp' : ev ? 'Pedido de orçamento feito' : 'Pedido feito, agora é com a Avelu'}</h1><p style="margin-top:12px">${p.cod}, ${ev ? 'evento' : p.receber.toLowerCase()} ${prazoDe(p)}</p>
    ${p.etapa || p.pago ? '' : p.zapLink ? `<div class="caixinha"><p>Seu pedido já está anotado. Envie a mensagem pronta para a Ellen confirmar e combinar o pagamento.</p><a class="btn larga" href="${esc(p.zapLink)}" target="_blank" rel="noopener">Abrir o WhatsApp</a></div>` : '<p class="caixinha">A Ellen vai chamar você no WhatsApp informado para confirmar e combinar o pagamento.</p>'}
    ${gif(...g[p.etapa], 'gif')}<ol class="trilha">${et.map((e, i) => `<li class="${i <= p.etapa ? 'foi' : ''}">${e}</li>`).join('')}</ol></div><aside class="resumo">${p.bolo ? `<div class="bolo-vt">${cake(p.bolo)}</div><p class="suave" style="margin:10px 0">${descr(p.bolo)}</p>` : ''}${p.itens.length ? `<p>${itens(p)}</p>` : ''}<div class="lin tot"><span>Total</span><b class="num" style="font-weight:600">${total(p)}</b></div>${p.bolo ? '<p class="suave" style="margin-top:10px">Transporte no chão do carro com o ar ligado e guarde na geladeira. Consuma em até 2 dias.</p>' : ''}</aside></main>`; },

  meus: () => { const ps = S.d.meus, x = ps?.filter(p => p.etapa >= 0 && p.etapa < 3).sort((a, b) => a.dia < b.dia ? -1 : 1)[0];
    return `${topoLoja()}<main class="wrap area conta-cli">${faixa(primeiro(S.eu.nome), x ? `${situacao(x)}.` : 'Que tal montar um bolo hoje?', x ? `${titulo(x)}: ${prazoDe(x)}` : '')}<h2 class="tit-painel">Minha conta</h2>${abasCli('meus')}${S.eu.endereco ? '' : `<p style="margin:14px 0 4px">Cadastre seu endereço para pedir com entrega mais rápido. ${bt('ir', 'perfil', 'Completar perfil', 'link')}</p>`}${!ps ? espera() : ps.map(p => `<article class="ped"><div class="l1">${p.bolo ? cake(p.bolo) : ill('fatia')}<div><h3>${titulo(p)}</h3><p class="suave">${p.cod}, ${prazoDe(p)}</p><p style="font-weight:600;font-size:15px;margin-top:3px">${situacao(p)}</p></div><b class="num" style="font-weight:600">${total(p)}</b><span class="acao">${bt('acompanha', p.acesso, 'Acompanhar', 'btn min')}</span></div>${p.etapa < 0 ? '' : `<div class="barrinha" role="img" aria-label="Etapa ${p.etapa + 1} de 4">${[0, 1, 2, 3].map(n => `<i class="${n <= p.etapa ? 'foi' : ''}"></i>`).join('')}</div>`}</article>`).join('') + mais(S.d.meusMais, 'maisMeus') || `<div class="vazio">${gif('sacola', 'Sacola vazia balançando', 'gif')}<h2 style="margin-top:20px">Nenhum pedido ainda</h2><p>Quando você pedir, o andamento aparece aqui e no seu WhatsApp.</p>${bt('montar', '', 'Montar meu bolo')}</div>`}<div style="margin-top:26px">${bt('sair', '', 'Sair da conta', 'link')}</div></main>${rodape()}`; },
  perfil: () => { const c = S.eu, e = c.endereco || {};
    return `${topoLoja()}<main class="wrap area conta-cli"><h1>Meu perfil</h1>${abasCli('perfil')}<form id="fperfil" novalidate style="max-width:560px;margin-top:26px"><h2>Contato</h2><div style="margin-top:16px">${campo('nome', 'Nome', c.nome, 'autocomplete="name" maxlength="80"')}${zapC('zap', 'WhatsApp', fone(c.zap))}<p class="suave" style="margin:-8px 0 18px">Os avisos do pedido e o código para recuperar a senha chegam neste número.</p>${campo('email', 'E-mail (opcional)', c.email, 'type="email" placeholder="nome@empresa.com" autocomplete="email"')}</div><h2 style="margin-top:28px">Endereço de entrega</h2><div style="margin-top:16px"><div class="par">${campo('rua', 'Rua ou avenida', e.rua, 'autocomplete="address-line1" maxlength="100"')}${campo('num', 'Número', e.num, 'maxlength="10"')}</div>${campo('bairro', 'Bairro', e.bairro, 'autocomplete="address-level3" maxlength="60"')}${campo('comp', 'Complemento ou referência (opcional)', e.comp, 'maxlength="100"')}</div>${falha()}<button class="btn">Salvar perfil</button></form><h2 style="margin-top:44px">Meus dados</h2><p class="suave" style="margin:8px 0">Baixe tudo o que a Avelu guarda sobre você ou exclua a conta. <a href="/privacidade">Privacidade</a></p><div class="linhas">${bt('baixar', '', 'Baixar meus dados', 'link')}${bt('excluir', '', 'Excluir minha conta', 'link')}</div></main>${rodape()}`; },

  entrar: () => { const m = S.login, volta = bt('login', 'entrar', 'Voltar para entrar', 'link'), email = campo('email', 'E-mail (opcional)', S.form.email ?? '', 'type="email" placeholder="nome@empresa.com" autocomplete="email"'), usuario = campo('usuario', 'Usuário ou e-mail', S.rec, 'autocomplete="username" autocapitalize="none" maxlength="200"'), b = t => `${falha()}<button class="btn larga">${t}</button>`;
    const f = {
      entrar: ['Entrar', `${usuario}${senhaC('senha', 'Senha')}${b('Entrar')}`, bt('login', 'criar', 'Criar conta', 'link') + bt('login', 'esqueci', 'Esqueci a senha', 'link')],
      criar: ['Criar conta', `${campo('nome', 'Seu nome', S.form.nome, 'autocomplete="name" maxlength="80"')}${zapC('zap', 'WhatsApp, para receber os avisos', S.form.zap)}${campo('usuario', 'Nome de usuário', S.rec, 'autocomplete="username" autocapitalize="none" maxlength="30"')}${email}${senhaC('senha', 'Senha, com 6 caracteres ou mais', 1)}<p class="suave" style="margin-bottom:14px">Seus dados servem para os pedidos e os avisos. <a href="/privacidade">Privacidade</a></p>${b('Criar minha conta')}`, bt('login', 'entrar', 'Já tenho conta', 'link')],
      esqueci: ['Recuperar senha', `<p style="margin-bottom:20px">Enviamos um código de 6 números para o WhatsApp da sua conta.</p>${usuario}${b('Enviar código')}`, volta + bt('login', 'recadm', 'Sou da equipe da Avelu', 'link')],
      codigo: ['Digite o código', `<p style="margin-bottom:22px">Se a conta tiver WhatsApp cadastrado, o código chega em instantes. Ele vale 10 minutos.</p>${otp()}<div style="margin-top:18px">${falha()}</div>`, bt('reenvia', '', 'Reenviar código', 'link') + volta],
      nova: ['Crie a nova senha', `${senhaC('senha', 'Nova senha, com 6 caracteres ou mais', 1)}${senhaC('senha2', 'Repita a nova senha', 1)}${b('Salvar e entrar')}`, ''],
      trocar: ['Crie a sua senha', `<p style="margin-bottom:20px">A senha que você recebeu era provisória. Escolha a sua.</p>${senhaC('senha', 'Nova senha, com 6 caracteres ou mais', 1)}${senhaC('senha2', 'Repita a nova senha', 1)}${b('Salvar e continuar')}`, volta],
      etapa: ['Confirme que é você', `<p style="margin-bottom:22px">Digite o código que aparece no Google Authenticator.</p>${otp()}<div style="margin-top:18px">${falha()}</div>`, bt('login', 'reserva', 'Usar código de reserva', 'link') + volta],
      reserva: ['Código de reserva', `<p style="margin-bottom:20px">Use um dos códigos que você guardou. Cada um serve uma vez.</p>${campo('reserva', 'Código de reserva', '', 'autocomplete="off" autocapitalize="characters" maxlength="12"')}${b('Entrar')}`, volta],
      cadastrar: ['Proteja o seu acesso', S.d.chave ? `<ol style="padding-left:20px;margin:0">${['Instale o Google Authenticator no celular.', 'Nele, toque em + e leia este QR. No mesmo celular, use o botão ou copie a chave.', 'Digite aqui os 6 números que aparecerem.'].map(x => `<li>${x}</li>`).join('')}</ol><canvas class="qr2" id="qr2" role="img" aria-label="QR para o Google Authenticator"></canvas><div class="linhas" style="justify-content:center;margin-bottom:18px"><a class="link" style="display:inline-flex;align-items:center" href="${esc(S.d.chave.endereco)}">Abrir no autenticador</a>${bt('copia', S.d.chave.chave, 'Copiar chave', 'link')}</div>${otp()}<div style="margin-top:18px">${falha()}</div>` : falha() + (S.falha ? '' : espera()), volta],
      guardar: ['Guarde estes códigos', `<p>Se você perder o celular, cada um serve para entrar uma vez. Eles não aparecem de novo: anote no papel, fora deste celular.</p><ul class="reservas">${(S.d.reserva ?? []).map(c => `<li>${c}</li>`).join('')}</ul>${bt('copia', (S.d.reserva ?? []).join('\n'), 'Copiar códigos', 'btn sec larga')}<div style="height:10px"></div>${bt('entrou', '', 'Já guardei, entrar', 'btn larga')}`, ''],
      recadm: ['Recuperar acesso da equipe', `<p style="margin-bottom:20px">Você precisa do Google Authenticator e de um código de reserva. Sem eles, peça uma senha provisória ao administrador.</p>${usuario}${campo('cod', 'Código do autenticador', '', 'inputmode="numeric" autocomplete="one-time-code" maxlength="6"')}${campo('reserva', 'Código de reserva', '', 'autocomplete="off" autocapitalize="characters" maxlength="12"')}${senhaC('senha', 'Nova senha, com 6 caracteres ou mais', 1)}${b('Trocar senha e entrar')}`, volta]
    }[m];
    return `<main class="tela-login"><div class="card"><div class="lado"><div class="logo-cheia"><div id="borbo">${borboleta()}</div>${palavra()}<small>BY <b>ELLEN LAZARO</b></small></div></div><div class="form"><h1 style="font-size:34px">${f[0]}</h1>${m === 'entrar' ? '<p class="suave" style="margin-top:6px">Acompanhe seus pedidos e receba os avisos.</p>' : ''}<form id="flogin" novalidate>${f[1]}</form><div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:0 16px;margin-top:10px;font-size:15px">${f[2]}</div><p style="text-align:center;margin-top:14px;font-size:15px">${bt('ir', 'inicio', 'Ver o cardápio', 'link')}</p></div></div>${assina()}</main>`; },

  pedidos: () => { const d = S.d.painel, dona = S.eu.papel !== 'cozinha';
    return casca('pedidos', `${faixaPainel()}<h2 class="tit-painel">Pedidos</h2><div class="cats" style="margin-top:14px">${ETAPAS.map((e, i) => `<button data-a="aba" data-v="${i}" aria-pressed="${S.aba === i}">${e} (${d?.conta[i] ?? 0})</button>`).join('')}</div>${!d || d.etapa !== S.aba ? espera() : d.pedidos.map(p => { const acao = ['iniciar', 'aprontar', 'entregar'][p.etapa], pagar = !p.etapa && !p.pago && p.tipo !== 'evento', velho = pagar && Date.now() - Date.parse(p.criado_em) > 864e5; return `<article class="ped"><div class="l1">${p.bolo ? cake(p.bolo) : ill('fatia')}<div><h3>${esc(p.nome)}</h3><p class="suave">${p.cod}, ${prazoDe(p)}</p><p class="suave">${p.receber}, ${p.tipo === 'evento' ? 'orçamento a responder' : p.pago ? 'pagamento confirmado' : 'combinar no WhatsApp'}</p>${velho ? '<p class="parado">Parado há mais de um dia</p>' : ''}${p.avisos_falharam ? '<p class="parado">Aviso não chegou no WhatsApp</p>' : ''}${bt('ficha', p.id, S.aberto === p.id ? 'Fechar ficha' : 'Abrir ficha', 'link')}</div><b class="num" style="font-weight:600">${total(p)}</b>${p.etapa > 2 || (pagar && !dona) ? '' : `<span class="acao">${bt('muda', `${p.id}|${pagar ? 'pagar' : acao}`, pagar ? 'Confirmar pagamento' : p.tipo === 'evento' && !p.etapa ? 'Orçamento aprovado' : ['Iniciar produção', 'Marcar bolo pronto', 'Marcar como entregue'][p.etapa].replace('bolo ', p.bolo ? 'bolo ' : ''), 'btn min')}</span>`}</div>${S.aberto === p.id ? ficha(p) + (dona ? `<div class="linhas" style="margin-top:12px">${p.zap ? `<a class="link" style="display:inline-flex;align-items:center" href="https://wa.me/55${p.zap}" target="_blank" rel="noopener">Chamar no WhatsApp</a>` : ''}${p.avisos_falharam ? bt('reenviar', p.id, 'Enviar aviso de novo', 'link') : ''}${p.etapa < 3 ? bt('muda', `${p.id}|cancelar`, 'Cancelar pedido', 'link') : ''}</div>` : '') : ''}</article>`; }).join('') + mais(d.mais, 'maisPedidos') || `<div class="vazio">${gif('comanda', 'Comanda saindo da impressora', 'gif')}<h2 style="margin-top:20px">${['Nenhum pedido novo', 'Nada em produção', 'Nenhum pedido pronto', 'Nada entregue ainda'][S.aba]}</h2><p>Os pedidos aparecem aqui assim que mudam de etapa.</p>${bt('ir', 'inicio', 'Abrir a loja', 'btn sec')}</div>`}`); },
  avisos: () => { const l = S.d.avisos; return casca('avisos', `<div class="cab"><h1>Avisos</h1>${l?.some(a => !a.lido) ? bt('lidos', '', 'Marcar todos como lidos', 'link') : ''}</div>${!l ? espera() : l.map(a => `<button class="aviso ${a.lido ? '' : 'novo'}" data-a="abreaviso" data-v="${a.id}|${a.etapa}"><span><b>${a.tipo === 'evento' ? 'Pedido de orçamento' : 'Pedido novo'} ${a.cod}</b><span>${esc(a.nome)}, ${a.bolo ? descr(a.bolo) : itens(a).replaceAll('<br>', ', ')}. Prazo: ${prazoDe(a)}.</span></span><small>${a.lido ? '' : 'Novo, '}${new Date(a.criado_em).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</small></button>`).join('') || `<div class="vazio">${gif('comanda', 'Comanda saindo da impressora', 'gif')}<h2 style="margin-top:20px">Nenhum aviso por enquanto</h2><p>Cada pedido novo aparece aqui, com o app aberto.</p></div>`}`); },
  cardapio: () => { const l = S.d.produtos; return casca('cardapio', `<div class="cab"><h1>Pronta entrega</h1>${bt('produto', '', 'Novo produto', 'btn min')}</div><p style="margin:8px 0 22px">O que você mudar aqui aparece na loja na mesma hora. Produto sem preço não aparece.</p>${!l ? espera() : l.map(p => `<div class="reg">${arte(p)}<div><h3 style="font-size:17px">${esc(p.n)}</h3><p class="suave num">${p.p ? rs(p.p) : 'Sem preço'}</p>${bt('produto', p.id, 'Editar', 'link')}</div>${qt('estoque', p.id, p.e, 'estoque de ' + p.n)}<button class="sw" role="switch" aria-checked="${p.on}" aria-label="Mostrar na loja: ${esc(p.n)}" data-a="mostra" data-v="${p.id}"></button></div>`).join('') || '<p>Nenhum produto ainda. Comece por “Novo produto”.</p>'}`); },
  produto: () => { const p = S.d.produto; if (!p) return T.cardapio(); return casca('cardapio', `<h1>${p.id ? 'Editar produto' : 'Novo produto'}</h1><form id="fprod" novalidate style="max-width:520px;margin-top:22px"><div class="fotop">${p.previa ? `<img src="${p.previa}" alt="Foto escolhida">` : arte(p)}</div><label class="campo">Foto<input id="pfoto" type="file" accept="image/*"></label>${campo('pn', 'Nome', p.n, 'maxlength="80"')}${campo('pc', 'Categoria', p.c, 'maxlength="30" placeholder="Fatias, Bolos, Doces"')}<div class="tres">${campo('pp', 'Preço (R$)', p.p == null ? '' : p.p.toFixed(2).replace('.', ','), 'inputmode="decimal" placeholder="18,00"')}${campo('pe', 'Estoque', p.e, 'type="number" min="0" max="999" inputmode="numeric"')}</div>${falha()}<button class="btn">Salvar produto</button> ${bt('ir', 'cardapio', 'Voltar', 'link')}${p.id ? `<p style="margin-top:20px">${bt('apagaProd', p.id, 'Apagar produto', 'link')}</p>` : ''}</form>`); },
  'minha-loja': () => { const l = S.d.loja, pr = l.precos ?? {}, v = x => typeof x === 'number' ? x.toFixed(2).replace('.', ',') : ''; return casca('minha-loja', `<h1>Minha loja</h1><form id="floja" novalidate style="max-width:560px;margin-top:22px">${zapC('lzap', 'WhatsApp que recebe os pedidos', fone(l.whatsapp))}${campo('lfrase', 'Frase da vitrine', l.frase, 'maxlength="90"')}${area('ltxt', 'Texto da vitrine', l.txt, 'maxlength="240"')}
    <h2>Preço dos bolos</h2><p class="suave" style="margin:6px 0 14px">Em branco, o app mostra “A combinar”.</p><div class="tres">${campo('lP', 'Tamanho P (R$)', v(pr.P), 'inputmode="decimal"')}${campo('lM', 'Tamanho M (R$)', v(pr.M), 'inputmode="decimal"')}${campo('lG', 'Tamanho G (R$)', v(pr.G), 'inputmode="decimal"')}${campo('lpremio', 'Recheio premium (R$)', v(pr.premio), 'inputmode="decimal"')}</div>${campo('ltaxa', 'Taxa de entrega (R$)', v(l.taxa), 'inputmode="decimal" placeholder="Em branco: a combinar"')}
    <h2>Agenda</h2><div class="lin" style="align-items:center;margin:8px 0"><span>Dias para preparar um bolo</span>${qt('prazo', 'x', l.prazo, 'dias de preparo')}</div><label class="campo">Fechar um dia<input id="lfecha" type="date" min="${R.hoje()}"></label><div class="fichas">${l.fechados.filter(d => d >= R.hoje()).map(d => bt('abreDia', d, `${curto(d)} <span aria-label="abrir de novo">×</span>`, '')).join('') || '<span class="suave">Nenhum dia fechado além dos domingos.</span>'}</div>${falha()}<button class="btn">Salvar loja</button> ${bt('ir', 'inicio', 'Ver a loja', 'link')}</form>`); },
  master: () => { const d = S.d.master, b = d?.bot, N = { nao_configurado: 'Bot ainda não ligado', fora_do_ar: 'O bot está desligado', conectado: 'Conectado', aguardando_qr: 'Esperando a leitura do QR', qr_expirado: 'O QR venceu', conectando: 'Conectando', reconectando: 'Reconectando', iniciando: 'Iniciando', desconectado: 'Desconectado', bloqueado: 'O WhatsApp recusou este número' };
    return casca('master', `${faixaPainel()}<h2 class="tit-painel">WhatsApp do bot</h2>${!d ? espera() : `<div class="caixinha"><p><b style="font-weight:600">${N[b.estado] ?? 'Com erro'}</b>${b.numero ? `, ${esc(fone(String(b.numero).replace(/^55/, '')))}` : ''}</p>${b.estado === 'nao_configurado' ? '<p class="suave">Preencha BOT_SCHEMA nas variáveis do app na Shard. Sem o bot, os pedidos funcionam; só os avisos automáticos ficam na fila.</p>' : ''}${b.estado === 'fora_do_ar' ? '<p class="suave">Ligue o app bot-avelu na Shard. O QR aparece aqui sozinho.</p>' : ''}${b.envio_ligado === false ? '<p class="parado">O envio está desligado no bot (SEND_ENABLED).</p>' : ''}${b.qr ? `<img class="qr-bot" src="data:image/svg+xml;utf8,${encodeURIComponent(b.qr)}" alt="QR para conectar o WhatsApp do bot"><p class="suave">No celular: WhatsApp, Aparelhos conectados, Conectar aparelho. O QR troca sozinho a cada 20 segundos.</p>` : ''}${['qr_expirado', 'desconectado', 'erro'].includes(b.estado) ? bt('qr', '', 'Gerar QR novo', 'btn min') : ''}</div>`}
    <h2>Equipe</h2>${!d ? espera() : d.equipe.map(p => `<div class="reg" style="grid-template-columns:minmax(0,1fr)"><div><h3>${esc(p.nome)}</h3><p class="suave">${{ master: 'Administrador Master', dona: 'Dona da loja', cozinha: 'Cozinha: só pedidos e fichas' }[p.papel]}, usuário ${esc(p.usuario)}${p.ativo ? '' : ', acesso desligado'}${p.provisoria ? ', ainda com senha provisória' : ''}</p>${p.papel === 'master' ? '' : `<div class="linhas">${bt('eq', `${p.id}|senha`, 'Nova senha', 'link')}${p.duas ? bt('eq', `${p.id}|zerar`, 'Zerar autenticador', 'link') : ''}${bt('eq', `${p.id}|ativo|${!p.ativo}`, p.ativo ? 'Desligar acesso' : 'Ligar acesso', 'link')}</div>`}</div></div>`).join('')}
    <form id="fequipe" novalidate class="caixinha" style="max-width:520px"><h3>Criar acesso</h3><div class="ops d2" style="margin:12px 0">${op('eqp', 'dona', S.eqp !== 'cozinha', '<span>Dona da loja<small>Pedidos, cardápio e loja</small></span>')}${op('eqp', 'cozinha', S.eqp === 'cozinha', '<span>Cozinha<small>Só pedidos e fichas</small></span>')}</div>${campo('nome', 'Nome', '', 'autocomplete="off" maxlength="80"')}${campo('usuario', 'Nome de usuário', '', 'autocomplete="off" autocapitalize="none" maxlength="30"')}${zapC('zap', 'WhatsApp', '')}${falha()}<button class="btn">Criar acesso</button></form>
    <h2>Assinatura</h2><div class="lin" style="max-width:440px;align-items:center"><span>Mostrar “by: efcsys” nas telas</span><button class="sw" role="switch" aria-checked="${S.loja.assina}" aria-label="Mostrar assinatura" data-a="assina"></button></div>`); },

  'nao-achou': () => sis('Essa fatia não está na vitrine', 'O endereço mudou ou a página foi retirada. O cardápio continua no lugar de sempre.', bt('ir', 'inicio', 'Voltar ao início'), gif('vitrine', 'Redoma se abrindo sobre um prato só com farelos', 'gif-grande')),
  atualizar: () => sis('Saiu uma fornada nova', `O app da Avelu tem uma atualização${S.nova ? `: <b class="num" style="font-weight:600">v${VERSAO} → v${esc(S.nova)}</b>` : ''}. Sua sacola fica guardada.`, `${bt('atual', '', 'Atualizar agora')}${bt('ir', 'inicio', 'Depois', 'btn sec')}`, gif('monta', 'Bolo sendo montado camada por camada', 'gif-grande')),
  offline: () => sis('Você está sem conexão', 'O cardápio e os pedidos precisam de internet. Confira o Wi-Fi ou os dados do celular; sua sacola continua salva.', bt('denovo', '', 'Tentar novamente'), gif('biscoito', 'Biscoito com o símbolo de Wi-Fi em glacê, rachado ao meio', 'gif-grande')),
  erro: () => sis('Essa receita desandou', 'A tela não carregou. Tente de novo; sua sacola continua salva.', bt('denovo', '', 'Tentar novamente'), gif('biscoito', 'Biscoito rachado ao meio', 'gif-grande'))
};
const abasCli = r => `<div class="cats" style="margin:12px 0 0">${[['meus', 'Meus pedidos'], ['perfil', 'Perfil']].map(([k, n]) => `<button data-ir="${k}" aria-pressed="${k === r}">${n}</button>`).join('')}</div>`;
const ficha = p => { const dl = l => `<dl>${l.filter(x => x[1]).map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl>`, contato = [['Endereço', esc(p.endereco)], ['WhatsApp', esc(fone(p.zap))]], b = p.bolo;
  return b ? `<div class="ficha">${cake(b)}${dl([['Tamanho', `${b.tam}, ${R.TAM.find(t => t[0] === b.tam)?.[1]}`], ['Massa', b.massa], ['Recheio', b.recheios.join(' e ')], ['Decoração', b.deco + (R.SEMCOR.includes(b.deco) ? '' : ', ' + b.cor.toLowerCase())], ['Adicionais', Object.entries(b.add).map(([n, q]) => R.ADD.find(a => a[0] === n)?.[2] ? `${q} ${n.toLowerCase()}` : n).join(', ') || 'Nenhum'], ['Plaquinha', esc(b.recado) || 'Sem recado'], ['Junto', itens(p)], ...contato])}</div>` : `<div class="ficha" style="grid-template-columns:1fr">${dl([['Itens', itens(p)], ...contato])}</div>`; };
const faixa = (nome, l1, l2) => { const h = new Date().getHours(); return `<section class="ola"><div><h1>${h < 5 || h > 17 ? 'Boa noite' : h < 12 ? 'Bom dia' : 'Boa tarde'}, ${esc(nome)}!</h1><p>${esc(l1)}</p>${l2 ? `<p class="prox">${esc(l2)}</p>` : ''}</div><div id="borbo">${borboleta()}</div></section>`; };
const faixaPainel = () => { const d = S.d.painel, n = d?.conta[0], h = d?.resumo.hoje, r = [n && `${n} ${n > 1 ? 'pedidos novos' : 'pedido novo'}`, h && `${h} para sair hoje`].filter(Boolean).join(' e '); return faixa(primeiro(S.eu.nome), !d ? 'Buscando os pedidos.' : r ? r[0].toUpperCase() + r.slice(1) + '.' : 'Nenhum pedido esperando por você.', d?.prox ? `Próximo: ${d.prox.nome}, ${quando(d.prox.dia)}${d.prox.hora ? ', das ' + d.prox.hora : ''}` : ''); };
const casca = (at, dentro) => { const n = S.d.painel?.resumo.avisos, p = S.eu.papel, itensMenu = [p === 'master' && ['master', 'Equipe'], ['pedidos', 'Pedidos'], ['avisos', 'Avisos'], p !== 'cozinha' && ['cardapio', 'Cardápio'], p !== 'cozinha' && ['minha-loja', 'Loja']].filter(Boolean);
  return `<div class="painel"><nav class="menu" aria-label="Painel"><span class="marca">${logo()}</span>${itensMenu.map(([r, t]) => `<button class="it" data-ir="${r}" ${r === at ? 'aria-current="page"' : ''}>${t}${r === 'avisos' && n ? `<b class="conta-av" aria-label="${n} novos">${n}</b>` : ''}</button>`).join('')}<button class="it" data-a="sair">Sair</button>${assina()}</nav><main class="area">${dentro}${innerWidth <= 800 ? assina() : ''}</main></div>`; };
const sis = (t, p, b, k) => `<main class="wrap sis"><div><h1>${t}</h1><p>${p}</p><div class="acoes">${b}</div><div style="text-align:left">${assina().replace('class="assina"', 'class="assina" style="text-align:left"')}</div></div>${k}</main>`;

function pinta() {
  let r = rota().split('/')[0]; if (!Object.hasOwn(T, r)) r = 'nao-achou';
  const e = document.activeElement, foco = e?.dataset?.a ? [e.dataset.a, e.dataset.v] : null, rol = [...document.querySelectorAll('.passos,.cats')].map(x => x.scrollLeft);
  $('#app').innerHTML = T[S.loja || ['atualizar', 'erro', 'nao-achou'].includes(r) ? r : 'offline']();
  document.querySelectorAll('.passos,.cats').forEach((x, i) => { x.scrollLeft = rol[i] || 0; const a = x.querySelector('[aria-current],[aria-pressed=true]'); if (a && (a.offsetLeft + a.offsetWidth > x.scrollLeft + x.clientWidth + x.offsetLeft || a.offsetLeft - x.offsetLeft < x.scrollLeft)) x.scrollLeft = a.offsetLeft - x.offsetLeft - 20; });
  document.querySelectorAll('img[data-alt]').forEach(i => i.onerror = () => i.outerHTML = ill(i.dataset.alt));
  document.querySelectorAll('img[data-some]').forEach(i => i.onerror = () => { i.closest(i.dataset.some).classList.add('sem-foto'); i.remove(); }); // loja sem a foto: a seção fica só com o texto
  if (foco) [...document.querySelectorAll(`[data-a="${foco[0]}"]`)].find(x => x.dataset.v === foco[1])?.focus({ preventScroll: true });
  if ($('#qr2')) desenhaQR($('#qr2'), S.d.chave.endereco);
  guarda();
}
function desenhaQR(c, texto) { const { n, cells } = encodeQR(texto), x = c.getContext('2d'); c.width = c.height = (n + 8) * 6; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#000040'; cells.forEach((v, j) => v && x.fillRect((j % n + 4) * 6, ((j / n | 0) + 4) * 6, 6, 6)); }

// ---- buscar dados de cada tela
const BUSCA = {
  pedido: async () => { S.d.pedido = await api('GET', 'acompanhar/' + encodeURIComponent(S.acesso ?? '')); },
  meus: async () => { const l = (await api('GET', 'meus')).lista; S.d.meus = l; S.d.meusMais = l.length === 20; },
  pedidos: () => buscaPainel(), avisos: async () => { [S.d.avisos] = await Promise.all([api('GET', 'painel/avisos').then(r => r.lista), buscaPainel()]); },
  cardapio: async () => { S.d.produtos = (await api('GET', 'painel/produtos')).lista; },
  master: async () => { [S.d.master] = await Promise.all([api('GET', 'master'), buscaPainel()]); }
};
async function buscaPainel(pag = 0) { const etapa = S.aba, d = await api('GET', `painel/pedidos?etapa=${etapa}&pag=${pag}`), antes = S.d.painel; if (etapa !== S.aba) return; d.etapa = etapa; if (pag && antes?.etapa === etapa) { const ja = new Set(antes.pedidos.map(p => p.id)); d.pedidos = [...antes.pedidos, ...d.pedidos.filter(p => !ja.has(p.id))]; } S.d.painel = d; S.d.pag = pag; }
const recebe = r => { S.loja = r.loja; S.prods = r.prods; S.eu = r.eu; if (S.eu?.papel === 'cliente') { S.form.nome ||= S.eu.nome; S.form.zap ||= fone(S.eu.zap); S.form.end ||= endereco(S.eu.endereco); }
  S.sacola = sac().filter(i => { if (i.bolo) return true; const p = S.prods.find(x => x.id === i.id); i.q = Math.min(i.q, p?.e ?? 0); return i.q > 0; }); };
const inicio = async () => recebe(await api('GET', 'inicio'));
async function busca() {
  const r = rota(), f = BUSCA[r.split('/')[0]]; if (!f || !S.loja) return;
  try { await f(); if (rota() === r) pinta(); } catch (e) { if (rota() !== r) return; trataErro(e); }
}
function trataErro(e) {
  if (!(e instanceof Falha)) { avisaErro(e); return avisa('Algo deu errado. Tente de novo.'); }
  if (e.status === 401 && precisa(rota())) { S.volta = rota(); S.login = 'entrar'; return ir('entrar'); }
  if (e.status === 404 && rota().startsWith('pedido')) return ir('nao-achou');
  avisa(e.message);
}
const precisa = r => PAINEL.includes(r) || r === 'meus' || r === 'perfil';

const zona = x => PAINEL.includes(x) ? 1 : S.eu && (x === 'meus' || x === 'perfil') ? 2 : 0;
let anterior = '';
function navega() {
  let r = rota(); const [nome, chave] = r.split('/');
  if (nome === 'pedido') { if (S.acesso !== chave) { S.acesso = chave; if (S.d.pedido?.acesso !== chave) S.d.pedido = null; } }
  if (S.loja && precisa(r) && (!S.eu || equipe() !== PAINEL.includes(r) || (S.eu.papel === 'cozinha' && !['pedidos', 'avisos'].includes(r)) || (r === 'master' && S.eu.papel !== 'master'))) { if (!S.eu) S.volta = r; history.replaceState(null, '', '#' + (S.eu ? casa() : 'entrar')); r = rota(); }
  if (r === 'entrar' && S.eu && S.login !== 'guardar') { history.replaceState(null, '', '#' + casa()); r = rota(); }
  if (r === 'minha-loja') S.d.loja = structuredClone(S.loja);
  const muda = () => { pinta(); scrollTo(0, 0); if (zona(r) && zona(r) !== zona(anterior)) M.entraPainel(); else if (!zona(r) && anterior && anterior !== r) M.chega(); anterior = r; };
  document.startViewTransition && !M.calmo() && !M.cobrindo() ? document.startViewTransition(muda) : muda();
  return busca();
}
addEventListener('hashchange', navega);
const pc = () => matchMedia('(min-width:801px)').matches;
const troca = m => M.asas($('.card'), async () => { S.login = m; S.erros = {}; S.falha = ''; S.d.chave = null; pinta(); if (m === 'cadastrar') await Promise.race([chave2(), new Promise(ok => setTimeout(ok, 2500))]); $('#flogin input')?.focus({ preventScroll: true }); });
async function chave2() { try { S.d.chave = await api('POST', 'etapa/iniciar', {}); } catch (e) { S.falha = e.message; } if (rota() === 'entrar' && S.login === 'cadastrar') { pinta(); if (pc()) $('#otp')?.focus({ preventScroll: true }); } }
/** Depois da senha: entra, ou mostra o que ainda falta. */
async function segue(r) {
  if (r.etapa) return troca({ codigo: 'etapa', cadastrar: 'cadastrar', trocar: 'trocar' }[r.etapa]);
  S.eu = r.eu; S.login = 'entrar'; S.rec = S.codigo = ''; S.d = {}; if (S.eu.papel === 'cliente') S.acessos = [];
  await M.pouso(async () => { await inicio().catch(() => {}); const v = S.volta && precisa(S.volta) === false && !equipe() ? S.volta : casa(); S.volta = ''; history.replaceState(null, '', '#' + v); await navega(); });
}

// ---- avisos de pedido novo com o app aberto
function empurra(para, tit, txt, vai, ms = 9000) {
  const e = document.createElement('button'); e.className = 'empurra'; e.innerHTML = `<span class="ic">${borboleta()}</span><span><small></small><b></b><span></span></span>`; const [s, b, t] = e.lastChild.children; s.textContent = para; b.textContent = tit; t.textContent = txt;
  $('.avisos-topo').replaceChildren(e); const sai = () => e.isConnected && (M.calmo() ? e.remove() : e.animate({ opacity: 0, transform: 'translateY(-20px)' }, { duration: 200 }).finished.then(() => e.remove())); e.onclick = () => { e.remove(); vai(); }; if (ms) setTimeout(sai, ms);
  if (!M.calmo()) e.animate([{ opacity: 0, transform: 'translateY(-40px)' }, { opacity: 1, transform: 'none' }], { duration: 300, easing: 'cubic-bezier(.2,.7,.3,1)' });
}
setInterval(async () => {
  const r = rota().split('/')[0]; if (document.hidden || M.cobrindo() || !S.loja || $('dialog') || !(equipe() || r === 'pedido')) return;
  const antes = S.d.painel?.resumo.avisos ?? 0, foto = JSON.stringify([S.d.painel, S.d.pedido]);
  try { if (r === 'pedido') await BUSCA.pedido(); else if (!S.d.pag) await buscaPainel(); } catch { return; }
  if (['pedidos', 'pedido'].includes(r) && rota().startsWith(r) && foto !== JSON.stringify([S.d.painel, S.d.pedido])) pinta();
  if (equipe() && (S.d.painel?.resumo.avisos ?? 0) > antes) empurra('Avelu', 'Pedido novo', 'Toque para ver os avisos.', () => ir('avisos'));
}, 20000);

// QR do bot: vale 20 segundos, então a tela confere a cada 3
let olhandoBot = false;
setInterval(async () => {
  if (olhandoBot || document.hidden || M.cobrindo() || rota() !== 'master' || !S.d.master || $('dialog')) return;
  if (S.d.master.bot.estado === 'conectado' && Date.now() % 30000 > 3000) return;
  olhandoBot = true;
  try {
    const m = await api('GET', 'master'), a = S.d.master?.bot, b = m.bot; if (rota() !== 'master' || !a) return;
    if (a.estado === b.estado && a.qr === b.qr) return;
    S.d.master = m; const img = $('.qr-bot');
    if (img && b.qr) img.src = 'data:image/svg+xml;utf8,' + encodeURIComponent(b.qr); // só troca a imagem, sem mexer no que está sendo digitado
    else if (!$('#fequipe')?.contains(document.activeElement)) pinta(); else S.d.master.bot = a;
  } catch { /* tenta de novo em 3 s */ } finally { olhandoBot = false; }
}, 3000);

// Confirmação contra toque sem querer: o foco começa no "não" e Esc cancela
function confirma(tit, txt, sim, dentro = '', nao = 'Ainda não') {
  return new Promise(ok => {
    const d = document.createElement('dialog'); d.className = 'confirma'; d.setAttribute('aria-labelledby', 'conf-t'); d.innerHTML = `<div class="bfc">${borboleta()}</div><h2 id="conf-t"></h2><p></p>${dentro}<div class="acoes"><button class="btn sec" value="0" autofocus></button><button class="btn" value="1"></button></div>`;
    d.querySelector('h2').textContent = tit; d.querySelector('p').textContent = txt; d.querySelector('[value="1"]').textContent = sim; const n = d.querySelector('[value="0"]'); nao ? n.textContent = nao : (n.remove(), d.querySelector('.acoes').style.gridTemplateColumns = '1fr'); document.body.append(d);
    d.querySelectorAll('button').forEach(b => b.onclick = () => { d.dado = d.querySelector('input')?.value; d.close(b.value); }); d.onclick = e => e.target === d && nao && d.close('0'); d.onclose = () => { d.remove(); ok(d.returnValue === '1' && (d.dado ?? true)); }; d.showModal();
  });
}
const mostraSenha = r => confirma('Senha provisória', `Usuário ${r.usuario}, senha ${r.senha}. Ela aparece só agora, vale 48 horas e é trocada na primeira entrada.`, 'Já anotei', '', null);

const comBolo = (muda, efeito) => { const antes = $('.pilha .cake')?.outerHTML; muda(); pinta(); efeito(antes); M.rodeia(); };
/** O mesmo conteúdo usa o mesmo código de envio, mesmo depois de recarregar: internet ruim não duplica o pedido. */
function codigoEnvio(corpo) { const chave = JSON.stringify(corpo); if (S.envio?.chave !== chave) S.envio = { chave, id: crypto.randomUUID() }; guarda(); return S.envio.id; }
async function enviaPedido(corpo) {
  const p = await api('POST', 'pedidos', { ...corpo, envio: codigoEnvio(corpo) });
  S.envio = null; if (!S.eu) S.acessos = [p.acesso, ...S.acessos].slice(0, 30); S.d.pedido = p; S.acesso = p.acesso;
  return p;
}
const abreZap = p => { if (p.zapLink) window.open(p.zapLink, '_blank', 'noopener'); }; // se o celular bloquear, o botão grande está na tela do pedido
const passoData = () => { S.passo = 0; S.erros.dia = 'Escolha o dia em que você quer o bolo.'; };
const contatoOk = e => { const f = S.form; if (f.nome.trim().length < 2) e.nome = 'Escreva seu nome para a loja identificar o pedido.'; if (f.zap.replace(/\D/g, '').length < 10) e.zap = 'Use DDD e número, como (79) 99999-0000.'; return e; };
const comErros = e => { S.erros = e; S.falha = ''; pinta(); const k = Object.keys(e)[0]; if (k) $('#' + k)?.focus(); return Boolean(k); };
const doServidor = e => { if (!(e instanceof Falha)) throw e; if (e.campo && $('#' + e.campo)) return comErros({ [e.campo]: e.message }); S.erros = {}; S.falha = e.message; pinta(); };

const A = {
  ir, montar: () => { S.passo = 0; ir('monte'); }, combo: v => { S.bolo = { ...novoBolo(), dia: S.bolo.dia, hora: S.bolo.hora, ...structuredClone(COMBOS[v].k) }; S.passo = 0; ir('monte'); },
  evf: v => { S.ev.formato = v; pinta(); }, evs: v => { S.ev.sabor = v; pinta(); }, evq: v => { S.ev.qtd = Math.min(5000, Math.max(10, S.ev.qtd + 10 * v.split('|')[1])); pinta(); },
  pedeev: async () => { const e = {}, v = S.ev; if (!v.data || diasAte(v.data) < S.loja.prazo) e.data = `Escolha uma data a partir de ${curto(R.somaDias(R.hoje(), S.loja.prazo))}.`; if (comErros(contatoOk(e))) return;
    try { const p = await enviaPedido({ nome: S.form.nome, zap: S.form.zap, evento: { formato: v.formato, sabor: v.sabor, qtd: v.qtd, dia: v.data } }); abreZap(p); ir('pedido/' + p.acesso); } catch (x) { doServidor(x); } },
  cat: v => { S.cat = v; pinta(); },
  por: v => { M.voa(document.querySelector(`[data-a="por"][data-v="${v}"]`).closest('.prod').querySelector('.foto')); sac().push({ id: +v, q: 1 }); avisa('Na sacola'); pinta(); },
  qtd: v => { const [id, d] = v.split('|').map(Number), i = sac().find(x => x.id === id), p = S.prods.find(x => x.id === id); if (i.q + d > p.e) return avisa(`Só há ${p.e}`); i.q += d; if (!i.q) S.sacola = sac().filter(x => x !== i); pinta(); },
  passo: v => { if (+v && !(S.bolo.dia && R.diaAberto(S.bolo.dia, S.loja))) { passoData(); return pinta(); } S.passo = +v; S.erros = {}; pinta(); if (scrollY > 60) scrollTo(0, innerWidth < 800 ? 45 : 0); },
  tam: v => { S.bolo.tam = v; pinta(); }, massa: v => comBolo(() => S.bolo.massa = v, ['Naked cake', 'Semi naked'].includes(S.bolo.deco) ? M.escorre : M.miolo), cor: v => comBolo(() => S.bolo.cor = v, M.escorre), deco: v => comBolo(() => S.bolo.deco = v, M.escorre),
  rec: v => { const r = S.bolo.recheios; if (r.includes(v)) { if (r.length === 1) return avisa('O bolo precisa de pelo menos um recheio'); S.bolo.recheios = r.filter(x => x !== v); } else S.bolo.recheios = [...r, v].slice(-2); pinta(); M.miolo(); M.rodeia(); },
  add: v => { const [n, d] = v.split('|'); S.bolo.add[n] = Math.min(30, Math.max(0, (S.bolo.add[n] || 0) + +d)); pinta(); if (+d > 0) { M.chove(1); M.rodeia(); } }, addon: v => { const pôr = !S.bolo.add[v]; comBolo(() => S.bolo.add[v] = pôr ? 1 : 0, v === 'Frutas vermelhas' ? () => pôr && M.chove(14) : M.escorre); },
  dia: v => { S.bolo.dia = v; if (!R.horas(v).includes(S.bolo.hora)) S.bolo.hora = R.horas(v)[0]; S.erros = {}; pinta(); },
  fechabolo: () => { if (!S.bolo.dia || !R.diaAberto(S.bolo.dia, S.loja)) { passoData(); return pinta(); } S.sacola = [{ id: 'bolo', q: 1, bolo: structuredClone(S.bolo) }, ...sac().filter(i => !i.bolo)]; ir('sacola'); },
  tira: v => { S.sacola = sac().filter(i => String(i.id) !== v); pinta(); }, receber: v => { S.form.receber = v; if (v === 'Entrega') S.form.end ||= endereco(S.eu?.endereco); pinta(); },
  pedir: async () => { const f = S.form, e = {}; if (f.receber === 'Entrega' && f.end.trim().length < 8) e.end = 'Escreva rua, número e bairro.'; if (comErros(contatoOk(e))) return; const b = temBolo();
    try { const p = await enviaPedido({ nome: f.nome, zap: f.zap, receber: f.receber, endereco: f.receber === 'Entrega' ? f.end : '', produtos: sac().filter(i => !i.bolo).map(i => ({ id: i.id, q: i.q })), ...(b ? { bolo: b.bolo, dia: b.bolo.dia } : {}), total: totalPedido() }); S.sacola = []; S.bolo = novoBolo(); inicio().catch(() => {}); abreZap(p); ir('pedido/' + p.acesso); }
    catch (x) { if (x.status === 409) await inicio().catch(() => {}); doServidor(x); } },
  acompanha: v => ir('pedido/' + v), entraCli: v => { S.volta = v; S.login = 'entrar'; ir('entrar'); },
  sair: async () => { await api('POST', 'sair', {}); S.eu = null; S.d = {}; S.login = 'entrar'; S.form = { nome: '', zap: '', receber: 'Retirada', end: '' }; ir('inicio'); },
  maisMeus: async () => { const l = (await api('GET', 'meus?antes=' + S.d.meus.at(-1).id)).lista; S.d.meus.push(...l); S.d.meusMais = l.length === 20; pinta(); },
  baixar: async () => { const u = URL.createObjectURL(new Blob([JSON.stringify(await api('GET', 'meus-dados'), null, 2)], { type: 'application/json' })), a = document.createElement('a'); a.href = u; a.download = 'meus-dados-avelu.json'; a.click(); setTimeout(() => URL.revokeObjectURL(u), 5000); },
  excluir: async () => { const senha = await confirma('Excluir sua conta?', 'Seu cadastro, endereço e contatos são apagados e não voltam. Digite sua senha para confirmar.', 'Excluir conta', '<label class="campo" style="text-align:left">Senha<input type="password" autocomplete="current-password"></label>', 'Manter conta'); if (senha === false) return; await api('POST', 'excluir-conta', { senha }); S.eu = null; S.d = {}; S.acessos = []; S.form = { nome: '', zap: '', receber: 'Retirada', end: '' }; ir('inicio'); avisa('Conta excluída'); },

  login: v => { S.rec = $('#usuario')?.value.trim() ?? S.rec; void troca(v); }, // sem segurar o botão de enviar durante a animação
  reenvia: async () => { await api('POST', 'senha/pedir', { login: S.rec }); avisa('Se a conta existir, um código novo está a caminho'); $('#otp')?.focus(); },
  copia: async v => { try { await navigator.clipboard.writeText(v); avisa('Copiado'); } catch { avisa('Seu navegador bloqueou a cópia. Anote o texto.'); } }, entrou: () => segue({ eu: S.d.novo }),
  aba: v => { S.aba = +v; S.aberto = null; pinta(); return busca(); }, ficha: v => { S.aberto = S.aberto === +v ? null : +v; pinta(); if (S.aberto && S.eu) api('POST', `painel/avisos/${v}`, {}).catch(() => {}); }, maisPedidos: async () => { await buscaPainel((S.d.pag ?? 0) + 1); pinta(); },
  muda: async v => { const [id, acao] = v.split('|'), p = S.d.painel.pedidos.find(x => x.id === +id), n = primeiro(p.nome), o = p.bolo ? 'bolo' : 'pedido', aviso = `${n} recebe o aviso no WhatsApp.`;
    const c = { pagar: [`${n} já pagou?`, p.total == null ? 'Confirme só depois de combinar o valor e receber. O pedido pode então entrar em produção.' : `Confira se recebeu ${rs(p.total)}. Depois disso o pedido pode entrar em produção.`, 'Sim, confirmar pagamento'], iniciar: [`Começar o ${o} de ${n}?`, aviso, 'Sim, começar'], aprontar: [`O ${o} de ${n} está pronto?`, `${p.bolo ? descr(p.bolo) + '. ' : ''}${aviso}`, 'Sim, está pronto'], entregar: [`${n} já recebeu o ${o}?`, 'O pedido vai para Entregues.', 'Sim, foi entregue'], cancelar: [`Cancelar o pedido de ${n}?`, 'Ele sai da lista e o estoque volta. O cliente não recebe aviso: avise pelo WhatsApp.', 'Cancelar pedido', '', 'Manter pedido'] }[acao];
    if (!await confirma(...c)) return; try { await api('POST', `painel/pedidos/${p.id}/${acao}`, {}); } catch (x) { if (x.status !== 409) throw x; avisa(x.message); } await buscaPainel(); pinta(); if (acao === 'aprontar') M.revoada(8); else M.rodeia(); },
  reenviar: async v => { await api('POST', `painel/pedidos/${v}/reenviar`, {}); avisa('Tentando enviar de novo'); await buscaPainel(); pinta(); },
  abreaviso: async v => { const [id, et] = v.split('|').map(Number); await api('POST', `painel/avisos/${id}`, {}); if (et < 0) { avisa('Este pedido foi cancelado'); return busca(); } S.aba = et; S.aberto = id; ir('pedidos'); }, lidos: async () => { await api('POST', 'painel/avisos/todos', {}); return busca(); },
  produto: v => { S.d.produto = v ? { ...S.d.produtos.find(p => p.id === +v) } : { n: '', c: '', p: null, e: 0, on: true }; ir('produto'); },
  estoque: async v => { const [id, d] = v.split('|').map(Number), p = S.d.produtos.find(x => x.id === id); p.e = (await api('POST', `painel/produtos/${id}/estoque`, { soma: d })).e; pinta(); },
  mostra: async v => { const p = S.d.produtos.find(x => x.id === +v); Object.assign(p, await api('PUT', `painel/produtos/${v}`, { ...p, on: !p.on })); pinta(); },
  apagaProd: async v => { if (!await confirma('Apagar este produto?', 'Ele sai do cardápio. Os pedidos antigos continuam como estão.', 'Apagar', '', 'Manter')) return; await api('DELETE', `painel/produtos/${v}`); ir('cardapio'); avisa('Produto apagado'); },
  prazo: v => { lerLoja(); S.d.loja.prazo = Math.min(60, Math.max(1, S.d.loja.prazo + +v.split('|')[1])); pinta(); }, abreDia: v => { lerLoja(); S.d.loja.fechados = S.d.loja.fechados.filter(d => d !== v); pinta(); },
  assina: async () => { await api('POST', 'master/assina', { assina: !S.loja.assina }); S.loja.assina = !S.loja.assina; pinta(); }, qr: async () => { await api('POST', 'master/qr', {}); avisa('Pedindo um QR novo'); setTimeout(busca, 4000); }, eqp: v => { S.eqp = v; document.querySelectorAll('[data-a=eqp]').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === v)); },
  eq: async v => { const [id, acao, on] = v.split('|'), p = S.d.master.equipe.find(x => x.id === id), t = { senha: ['Gerar senha nova?', `${p.nome} sai de todos os aparelhos e entra com a senha provisória.`, 'Gerar senha'], zerar: ['Zerar o autenticador?', `${p.nome} vai cadastrar o Google Authenticator de novo na próxima entrada.`, 'Zerar'], ativo: [on === 'true' ? 'Ligar este acesso?' : 'Desligar este acesso?', on === 'true' ? `${p.nome} volta a entrar com a mesma senha.` : `${p.nome} sai de todos os aparelhos na hora.`, 'Confirmar'] }[acao];
    if (!await confirma(...t)) return; const r = await api('POST', `master/equipe/${id}/${acao}`, { ativo: on === 'true' }); if (r.senha) await mostraSenha(r); return busca(); },
  atual: async () => { avisa('Atualizando…'); const r = await navigator.serviceWorker?.getRegistration(); if (!r?.waiting) return location.replace('/'); navigator.serviceWorker.addEventListener('controllerchange', () => location.replace('/'), { once: true }); r.waiting.postMessage('atualizar'); },
  denovo: () => location.reload()
};
const num = id => { const t = $('#' + id).value.trim().replace(/\./g, (m, i, s) => s.includes(',') ? '' : '.').replace(',', '.'); return t === '' ? null : Number(t); };
/** Guarda o que está digitado em "Loja" antes de redesenhar. */
function lerLoja() { const l = S.d.loja; Object.assign(l, { whatsapp: $('#lzap').value.replace(/\D/g, ''), frase: $('#lfrase').value, txt: $('#ltxt').value, taxa: num('ltaxa'), precos: { P: num('lP'), M: num('lM'), G: num('lG'), premio: num('lpremio') } }); return l; }

let ocupado = false;
async function roda(f, el) { // toque duplo não repete
  if (ocupado) return; ocupado = true; el?.setAttribute?.('aria-busy', 'true');
  try { await f(); } catch (e) { trataErro(e); } finally { ocupado = false; el?.removeAttribute?.('aria-busy'); }
}
document.addEventListener('click', e => { const b = e.target.closest('[data-a],[data-ir]'); if (!b || b.disabled) return; if (b.dataset.ir) return ir(b.dataset.ir); roda(() => A[b.dataset.a](b.dataset.v), b); });
document.addEventListener('input', e => { const { id, value } = e.target;
  if ('zap' in e.target.dataset) e.target.value = fone(value);
  if (rota() !== 'master' && rota() !== 'perfil' && ['nome', 'zap', 'end'].includes(id)) { S.form[id] = e.target.value; guarda(); }
  else if (id === 'data') S.ev.data = value; else if (id === 'recado') { S.bolo.recado = value; guarda(); }
  else if (id === 'otp') roda.otp(e.target);
  if (S.erros[id]) { delete S.erros[id]; const c = e.target.closest('.campo'); c.classList.remove('ruim'); c.querySelector('.erro')?.remove(); } });
document.addEventListener('change', async e => { const { id, value } = e.target;
  if (id === 'hora') { S.bolo.hora = value; guarda(); }
  if (id === 'lfecha' && R.dataOk(value) && value >= R.hoje()) { const l = lerLoja(); l.fechados = [...new Set([...l.fechados, value])].sort(); pinta(); }
  if (id === 'pfoto' && e.target.files[0]) { const p = lerProduto(); try { p.arquivo = await reduz(e.target.files[0]); if (p.previa) URL.revokeObjectURL(p.previa); p.previa = URL.createObjectURL(p.arquivo); pinta(); } catch { avisa('Não consegui abrir essa foto. Tente outra.'); } } });
const lerProduto = () => Object.assign(S.d.produto, { n: $('#pn').value, c: $('#pc').value, p: num('pp'), e: Math.trunc(Number($('#pe').value)) || 0 });
/** Foto menor antes de enviar: o banco é dividido e o celular do cliente agradece. */
async function reduz(arq) { const i = await createImageBitmap(arq), k = Math.min(1, 1000 / Math.max(i.width, i.height)), c = document.createElement('canvas'); c.width = i.width * k; c.height = i.height * k; c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); i.close(); for (const q of [.82, .6, .4]) { const b = await new Promise(ok => c.toBlob(ok, 'image/jpeg', q)); if (b && b.size < 550000) return b; } throw new Error('foto grande'); }

roda.otp = inp => { const o = $('.otp'), v = inp.value = inp.value.replace(/\D/g, ''); if (!o) return; if (ocupado) return setTimeout(roda.otp, 200, inp); // código colado durante a animação: confere assim que ela acabar
  o.className = 'otp otp--digitando'; o.querySelectorAll('.otp-caixa').forEach((c, i) => { if ((v[i] || '') !== c.textContent) c.innerHTML = v[i] ? `<span class="otp-digito">${v[i]}</span>` : ''; c.classList.toggle('ativa', i === Math.min(v.length, 5)); });
  const f = $('#flogin .erro-geral'); if (v.length && f) f.textContent = ''; if (v.length !== 6) return;
  roda(async () => { o.className = 'otp otp--conferindo'; const m = S.login;
    try { const r = await api('POST', m === 'codigo' ? 'senha/verificar' : m === 'etapa' ? 'etapa/confirmar' : 'etapa/ativar', { login: S.rec, codigo: v }); o.className = 'otp otp--ok'; await new Promise(ok => setTimeout(ok, M.calmo() ? 0 : 1700)); if (m === 'codigo') { S.codigo = v; return troca('nova'); } if (m === 'etapa') return segue(r); S.d.reserva = r.reserva; S.d.novo = r.eu; return troca('guardar'); }
    catch (e) { if (!(e instanceof Falha)) throw e; o.className = 'otp otp--erro'; f.textContent = e.message; setTimeout(() => { if (inp.isConnected) { inp.value = ''; o.className = 'otp otp--digitando'; o.querySelectorAll('.otp-caixa').forEach(c => c.innerHTML = ''); } }, 700); } }); };

const ENVIOS = {
  fperfil: async v => { const end = { rua: v('rua'), num: v('num'), bairro: v('bairro'), comp: v('comp') }, antes = S.eu; const corpo = { nome: v('nome'), zap: v('zap'), email: v('email'), endereco: end };
    try { S.eu = (await api('PUT', 'perfil', corpo)).eu; Object.assign(S.form, { nome: S.eu.nome, zap: fone(S.eu.zap), end: endereco(S.eu.endereco) }); S.erros = {}; S.falha = ''; pinta(); avisa('Perfil salvo'); } catch (e) { if (!S.eu) throw e; S.eu = { ...antes, ...corpo }; doServidor(e); S.eu = antes; } },
  floja: async () => { const l = lerLoja(); try { const { precos } = l; recebe(await api('PUT', 'painel/loja', { ...l, precos: Object.values(precos).every(x => x == null) ? null : precos })); S.d.loja = structuredClone(S.loja); S.falha = ''; pinta(); avisa('Loja salva'); } catch (e) { doServidor(e); } },
  fprod: async () => { const p = lerProduto(); try { const s = await api(p.id ? 'PUT' : 'POST', 'painel/produtos' + (p.id ? '/' + p.id : ''), { n: p.n, c: p.c, p: p.p, e: p.e, on: Boolean(p.on && p.p) }); p.id = s.id; if (p.arquivo) await api('POST', `painel/produtos/${p.id}/foto`, p.arquivo); if (p.previa) URL.revokeObjectURL(p.previa); ir('cardapio'); avisa(p.p ? 'Produto salvo' : 'Salvo sem preço: ainda não aparece na loja'); } catch (e) { doServidor(e); } },
  fequipe: async v => { try { const r = await api('POST', 'master/equipe', { nome: v('nome'), usuario: v('usuario'), zap: v('zap'), papel: S.eqp ?? 'dona' }); await mostraSenha(r); return busca(); } catch (e) { if (!(e instanceof Falha)) throw e; $('#fequipe .erro-geral').textContent = e.message; } },
  flogin: async v => { const m = S.login, e = {}, senha = $('#senha')?.value ?? '';
    if ($('#usuario')) { S.rec = v('usuario'); if (!S.rec) e.usuario = m === 'criar' ? 'Escolha um nome de usuário.' : 'Escreva o usuário ou o e-mail da conta.'; }
    if (m === 'criar') { S.form.email = v('email'); contatoOk(e); }
    if (['criar', 'nova', 'trocar', 'recadm'].includes(m) && senha.length < 6) e.senha = 'Use pelo menos 6 caracteres.'; else if ($('#senha2') && senha !== $('#senha2').value) e.senha2 = 'As duas senhas precisam ser iguais.';
    if (Object.keys(e)[0]) return comErros(e);
    try {
      if (m === 'esqueci') { await api('POST', 'senha/pedir', { login: S.rec }); return troca('codigo'); }
      const acessos = S.acessos, r = await ({ entrar: () => api('POST', 'entrar', { login: S.rec, senha, acessos }), criar: () => api('POST', 'criar', { nome: S.form.nome, zap: S.form.zap, email: S.form.email, usuario: S.rec, senha, acessos }), nova: () => api('POST', 'senha/confirmar', { login: S.rec, codigo: S.codigo, senha }), trocar: () => api('POST', 'etapa/trocar', { senha }), reserva: () => api('POST', 'etapa/confirmar', { codigo: v('reserva') }), recadm: () => api('POST', 'etapa/recuperar', { login: S.rec, codigo: v('cod'), reserva: v('reserva'), senha }) })[m]();
      return segue(r);
    } catch (x) { doServidor(x); } }
};
document.addEventListener('submit', e => { e.preventDefault(); const f = ENVIOS[e.target.id]; if (f) roda(() => f(id => $('#' + id).value.trim()), e.target.querySelector('button.btn:not([type=button])')); });

// ---- erros, versão nova e partida
function avisaErro(e) { api('POST', 'erro-tela', { msg: e?.message, onde: String(e?.stack).slice(0, 300), rota: rota().split('/')[0], versao: VERSAO }).catch(() => {}); }
addEventListener('error', e => avisaErro(e.error ?? e)); addEventListener('unhandledrejection', e => { if (e.reason?.name !== 'AbortError') avisaErro(e.reason); });
function temNova() { fetch('/versao.js?novo', { cache: 'no-store' }).then(r => r.text()).then(t => { S.nova = /'([\d.]+)'/.exec(t)?.[1]; }).catch(() => {}); empurra('App da Avelu', 'Saiu uma fornada nova', 'Toque para atualizar o app.', () => ir('atualizar'), 0); }
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').then(r => { const olha = w => w?.addEventListener('statechange', () => w.state === 'installed' && navigator.serviceWorker.controller && temNova()); if (r.waiting && navigator.serviceWorker.controller) temNova(); r.addEventListener('updatefound', () => olha(r.installing)); setInterval(() => r.update().catch(() => {}), 3600000); }).catch(() => {});
const caixa = new Image(); caixa.onerror = () => { S.semCaixa = true; if (rota() === 'inicio' && S.loja) { const f = $('.evento .foto'); if (f) { f.classList.add('sem-foto'); f.innerHTML = ill('fatia'); } } }; caixa.src = '/img/caixa.jpg';
try { await inicio(); if (!location.hash && equipe()) history.replaceState(null, '', '#' + casa()); await navega(); } catch (e) { if (!(e instanceof Falha)) avisaErro(e); $('#app').innerHTML = T[e.rede ? 'offline' : 'erro'](); }
M.abreApp(); M.poDeFada(); if (S.loja && rota() === 'inicio' && !S.eu) M.abertura();
