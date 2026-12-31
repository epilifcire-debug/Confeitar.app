// Animações da borboleta. Tudo respeita "reduzir movimento".
const $ = s => document.querySelector(s);
export const calmo = () => matchMedia('(prefers-reduced-motion:reduce)').matches;

// Troca dentro do login: duas asas se abrem do centro, cobrem o card e recolhem para os lados.
let escorrendo = false;
const dorme = ms => new Promise(ok => setTimeout(ok, ms));
export const cobrindo = () => escorrendo;
export async function asas(alvo, meio) {
  if (escorrendo || calmo()) return meio();
  escorrendo = true; const e = document.createElement('div'); e.className = 'asas voando'; e.setAttribute('aria-hidden', 'true'); e.innerHTML = `<i></i><i></i><b>${borboleta()}</b>`; alvo.append(e);
  const [l, r, b] = e.children, o = { duration: 420, easing: 'cubic-bezier(.5,0,.2,1)', fill: 'forwards' }, abre = { transform: 'scaleX(1)', borderRadius: '0%' }, fecha = { transform: 'scaleX(0)', borderRadius: '50%' };
  const meia = (x, k, og) => { x.style.transformOrigin = og; return Promise.race([x.animate(k, o).finished, dorme(o.duration + 300)]).catch(() => {}); }; // com o app em segundo plano a animação pode nunca avisar que terminou
  try { b.animate([{ transform: 'scale(.2)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], o); await Promise.all([meia(l, [fecha, abre], 'right'), meia(r, [fecha, abre], 'left')]);
  await meio(); $('.card').append(e); await dorme(80);
  b.animate([{ transform: 'scale(1)', opacity: 1 }, { transform: 'translateY(-120px) scale(.7)', opacity: 0 }], o); await Promise.all([meia(l, [abre, fecha], 'left'), meia(r, [abre, fecha], 'right')]); } finally { e.remove(); escorrendo = false; }
}

// Entrada do painel ("Pouso"): o azul do card cobre a tela e pousa como a faixa do painel; a borboleta vai junto.
const MACIO = 'cubic-bezier(.2,.7,.2,1)', CHEIO = 'inset(0px 0px 0px 0px round 0px)';
const move = (x, k, ms, easing = 'cubic-bezier(.65,0,.2,1)') => Promise.race([x.animate(k, { duration: ms, easing, fill: 'both' }).finished, dorme(ms + 300)]).catch(() => {});
const camada = c => { const e = document.createElement('div'); e.className = c; e.setAttribute('aria-hidden', 'true'); document.body.append(e); return e; };
const recorte = (r, raio) => `inset(${Math.max(0, r.top)}px ${Math.max(0, innerWidth - r.right)}px ${Math.max(0, innerHeight - r.bottom)}px ${Math.max(0, r.left)}px round ${raio})`;
function guia(r) { // borboleta solta por cima da tela, medida a partir da que está na página
  const g = camada('guia voando'), W = r.width, H = r.height; g.innerHTML = borboleta(); g.style.width = W + 'px';
  const em = (x, y, k, giro = 0) => `translate(${x}px,${y}px) rotate(${giro}deg) scale(${k})`, de = q => [q.left + q.width / 2 - W / 2, q.top + q.height / 2 - H / 2, q.width / W];
  return { g, em, de, meio: [innerWidth / 2 - W / 2, innerHeight / 2 - H / 2] };
}
async function pousar(vela, { g, em, de }, [x, y, k, giro]) {
  const ola = $('.ola'), casa = $('#borbo'); if (!ola || !casa) return void await Promise.all([move(vela, { opacity: [1, 0] }, 300), move(g, { opacity: [1, 0] }, 300)]);
  const sobe = (e, delay, dy = 16) => e.animate([{ opacity: 0, transform: `translateY(${dy}px)` }, { opacity: 1, transform: 'none' }], { duration: 440, delay, easing: MACIO, fill: 'backwards' });
  document.querySelectorAll('.menu .it,.menu .marca').forEach((e, i) => sobe(e, 260 + i * 35, 8)); document.querySelectorAll('.tit-painel,.area .cats,.ped,.area .reg').forEach((e, i) => sobe(e, 380 + Math.min(i, 8) * 80)); document.querySelectorAll('.ola h1,.ola p').forEach((e, i) => sobe(e, 640 + i * 70, 12));
  casa.style.visibility = 'hidden'; const p = de(casa.getBoundingClientRect());
  await Promise.all([move(vela, { clipPath: [CHEIO, recorte(ola.getBoundingClientRect(), '18px')] }, 700).then(() => vela.remove()),
    move(g, [{ transform: em(x, y, k, giro) }, { transform: em((x + p[0]) / 2, Math.min(y, p[1]) - 10 + (y - p[1]) * .25, (k + p[2]) / 2, 14), offset: .5 }, { transform: em(...p) }], 900, 'cubic-bezier(.45,0,.2,1)')]);
}
export async function pouso(meio) {
  const lado = $('.tela-login .lado'), b = $('#borbo'); if (escorrendo || calmo() || !lado || !b) return meio();
  escorrendo = true; const vela = camada('vela'), v = guia(b.getBoundingClientRect()), alto = [...v.meio, 1.15, 6];
  try {
    const de = v.em(...v.de(b.getBoundingClientRect())); b.style.visibility = 'hidden';
    await Promise.all([move(vela, { clipPath: [recorte(lado.getBoundingClientRect(), getComputedStyle(lado).borderRadius), CHEIO] }, 560), move(v.g, { transform: [de, v.em(...alto)] }, 560)]);
    await meio(); await pousar(vela, v, alto);
  } finally { vela.remove(); v.g.remove(); const c = $('#borbo'); if (c) c.style.visibility = ''; escorrendo = false; }
}

// Voo da borboleta: pontos em larguras dela, contados do lugar de pouso [0, 0]
export function voo(el, pts, ms) {
  if (!el || calmo()) return Promise.resolve(); el.classList.add('voando'); const w = el.offsetWidth, P = [pts[0], ...pts, pts.at(-1)], n = pts.length - 1, K = [];
  for (let i = 0; i <= 60; i++) { const u = i / 60, e = (1 - (1 - u) ** 1.7) * n, k = Math.min(n - 1, Math.floor(e)), t = e - k, eixo = j => { const [a, b, c, d] = [0, 1, 2, 3].map(m => P[k + m][j]); return w * .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3); }; K.push([eixo(0), eixo(1) + Math.sin(i * 1.1) * 5 * (1 - u)]); }
  const quadros = K.map((p, i) => { const v = K[Math.min(60, i + 1)], a = K[Math.max(0, i - 1)]; return { transform: `translate(${p[0].toFixed(1)}px,${p[1].toFixed(1)}px) rotate(${(Math.max(-1, Math.min(1, (v[0] - a[0]) / w * 6)) * 26 * (1 - i / 60)).toFixed(1)}deg)` }; });
  return el.animate(quadros, { duration: ms, easing: 'linear' }).finished.then(() => el.classList.remove('voando'), () => {});
}
// Pó de fada: brilhos que nascem nas asas, piscam e caem. Pouco quando ela está pousada, rastro quando voa.
export function poDeFada() {
  if (calmo()) return; const c = document.createElement('canvas'), x = c.getContext('2d'), P = []; c.className = 'poeira'; c.setAttribute('aria-hidden', 'true'); document.body.append(c);
  const brilho = (nucleo, halo) => { const s = document.createElement('canvas'), g = s.getContext('2d'); s.width = s.height = 64; const r = g.createRadialGradient(32, 32, 0, 32, 32, 20); r.addColorStop(0, halo + 'CC'); r.addColorStop(1, halo + '00'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); g.fillStyle = nucleo; g.beginPath(); g.moveTo(32, 2); g.quadraticCurveTo(33.5, 30.5, 62, 32); g.quadraticCurveTo(33.5, 33.5, 32, 62); g.quadraticCurveTo(30.5, 33.5, 2, 32); g.quadraticCurveTo(30.5, 30.5, 32, 2); g.fill(); return s; };
  const escuro = [brilho('#FFFFFF', '#F6DFB4'), brilho('#FBE7C0', '#EBCFA3')], claro = [brilho('#B07C2C', '#E8C27A'), brilho('#D6A348', '#F0D59B')]; // sobre fundo marinho / sobre fundo claro
  let antes = performance.now(), rola = scrollY, k = 1;
  const mede = () => { k = Math.min(2, devicePixelRatio || 1); c.width = innerWidth * k; c.height = innerHeight * k; }; mede(); addEventListener('resize', mede);
  (function quadro(n) {
    const dt = Math.min(.05, (n - antes) / 1000), dy = rola - scrollY; antes = n; rola = scrollY;
    document.querySelectorAll('#borbo,.ela,.voa .voando,.revoa,.guia').forEach(e => {
      if (e.style.visibility === 'hidden') return; const r = e.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight || !r.width) return;
      const voando = e.classList.contains('voando');
      const taxa = e.classList.contains('revoa') ? 9 : voando ? 85 : 15, cor = e.closest(voando ? '.heroi,.abre,.lado,.guia' : '.heroi,.abre,.lado,.ola') ? escuro : claro;
      for (let q = taxa * dt; q > Math.random() && P.length < 420; q--) { const l = 1.1 + Math.random() * 1.3; P.push({ x: r.left + r.width * (.12 + Math.random() * .76), y: r.top + r.height * (.25 + Math.random() * .6), vx: (Math.random() - .5) * 26, vy: 6 + Math.random() * 20, t: 0, l, s: Math.min(1.15, .55 + r.width / 260) * (5 + Math.random() ** 2 * 15), f: Math.random() * 6.3, w: 7 + Math.random() * 8, i: cor[Math.random() * 2 | 0] }); }
    });
    x.setTransform(k, 0, 0, k, 0, 0); x.clearRect(0, 0, innerWidth, innerHeight);
    for (let j = P.length; j--;) { const p = P[j]; p.t += dt; if (p.t > p.l) { P.splice(j, 1); continue; } p.vy += 16 * dt; p.x += (p.vx + Math.sin(p.t * 3 + p.f) * 12) * dt; p.y += p.vy * dt + dy; const v = p.t / p.l; x.globalAlpha = Math.min(1, v * 8) * (1 - v) ** .8 * (.45 + .55 * Math.abs(Math.sin(p.t * p.w * .5 + p.f))); x.drawImage(p.i, p.x - p.s / 2, p.y - p.s / 2, p.s, p.s); }
    requestAnimationFrame(quadro);
  })(antes);
}
export const chega = () => voo($('#borbo'), [[3.4, -1.6], [1.4, .2], [.6, -1], [0, 0]], 1700), rodeia = () => { const e = $('#borbo'), s = e?.closest('.ola') ? -1 : 1; return voo(e, [[0, 0], [.6 * s, -.9 * s], [2.4 * s, -.3], [1.6 * s, .9], [-.3 * s, .3], [0, 0]], 1500); }; // na faixa do painel a volta é para dentro da tela

// Entrada do painel: ela sai do centro (onde as asas se abriram), sobrevoa os pedidos e pousa na saudação
export function entraPainel() {
  const el = $('#borbo'); if (!el || calmo() || escorrendo || abrindo()) return; const base = 80, sobe = (x, atraso, y = 18) => x.animate([{ opacity: 0, transform: `translateY(${y}px)` }, { opacity: 1, transform: 'none' }], { duration: 420, delay: base + atraso, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'backwards' });
  sobe($('.ola'), 0, -26); document.querySelectorAll('.ola h1,.ola p').forEach((x, i) => sobe(x, 260 + i * 130)); document.querySelectorAll('.menu .it').forEach((x, i) => sobe(x, i * 60, 10));
  document.querySelectorAll('.tit-painel,.area .cats,.ped,.area .reg').forEach((x, i) => sobe(x, 420 + i * 110));
  el.style.visibility = 'hidden';
  setTimeout(() => { if (!el.isConnected) return; const r = el.getBoundingClientRect(), w = r.width, x = (innerWidth / 2 - r.left - w / 2) / w, y = (innerHeight / 2 - r.top - w * .4) / w, d = Math.min(1.8, innerWidth / 2 / w - .6); el.style.visibility = ''; el.animate({ opacity: [0, 1] }, 200); voo(el, [[x, y], [x - d, y + .7], [x - d * .3, y * .45], [x + (0 - x) * .55, y * .75], [.25, -.35], [0, 0]], 2600); }, base);
}

// Abertura: ela chega voando, pousa, o nome aparece e ela fica batendo as asas devagar. Depois voa para o bolo.
export function abertura() {
  let ja; try { ja = sessionStorage.getItem('avelu-abriu'); sessionStorage.setItem('avelu-abriu', '1'); } catch (e) {}
  if (ja || calmo()) return;
  const d = document.createElement('div'); d.className = 'abre'; d.innerHTML = `<div class="ceu"></div><div class="ela">${borboleta()}</div>${palavra()}<small>BY <b>ELLEN LAZARO</b></small><button>Pular</button>`; document.body.append(d);
  const [ceu, ela, nome, por, pula] = d.children, casa = $('#borbo'), espera = ms => new Promise(ok => setTimeout(ok, ms)), some = (x, ms) => x.animate({ opacity: 0 }, { duration: ms, fill: 'forwards' }), mostra = (x, k, ms) => x.animate(k, { duration: ms, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'forwards' });
  if (casa) casa.style.visibility = 'hidden'; nome.style.opacity = por.style.opacity = 0;
  let foi = false; const fim = async () => {
    if (foi) return; foi = true; [nome, por, pula].forEach(x => some(x, 250)); some(ceu, 700);
    ela.getAnimations().forEach(a => a.cancel()); const a = ela.getBoundingClientRect(), b = casa?.isConnected && casa.getBoundingClientRect(); ela.classList.add('voando');
    if (b && b.top < innerHeight) await ela.animate([{ transform: 'none' }, { transform: `translate(${(b.left - a.left) * .3 + 40}px,${(b.top - a.top) * .6 - 70}px) scale(${(1 + b.width / a.width) / 2}) rotate(16deg)`, offset: .5 }, { transform: `translate(${b.left + b.width / 2 - a.left - a.width / 2}px,${b.top + b.height / 2 - a.top - a.height / 2}px) scale(${b.width / a.width})` }], { duration: 1100, easing: 'cubic-bezier(.45,0,.3,1)', fill: 'forwards' }).finished;
    else await some(ela, 300).finished;
    if (casa) casa.style.visibility = ''; d.remove();
  };
  d.onclick = fim;
  const lado = innerWidth / 2 / ela.offsetWidth, f = Math.min(1, (lado - .45) / 1.6); // o voo cabe na tela estreita
  voo(ela, [[-lado - .7, 2.2], [-1.5 * f, -.5], [.4 * f, -1], [1.6 * f, -.1], [.5 * f, .8], [-.7 * f, .1], [0, 0]], 3400).then(async () => { if (foi) return; mostra(nome, [{ opacity: 0, clipPath: 'inset(0 50%)' }, { opacity: 1, clipPath: 'inset(0 0%)' }], 900); await espera(500); if (foi) return; mostra(por, [{ opacity: 0 }, { opacity: 1 }], 600); await espera(3600); fim(); });
}

// Troca de decoração ou cor: a cobertura nova escorre por cima do bolo antigo
export function escorre(antes) {
  const p = $('.pilha'); if (!p || calmo()) return; const novo = p.querySelector('.cake'), velho = document.createElement('div'); velho.innerHTML = antes; const v = velho.firstChild; v.classList.add('velho'); v.setAttribute('aria-hidden', 'true'); p.prepend(v); novo.style.position = 'relative';
  const borda = y => { const o = ['0% -10%']; for (let i = 0; i <= 40; i++) o.push(`${i * 2.5}% ${(y + 5 * Math.sin(i * .9) + 3 * Math.sin(i * 2.1)).toFixed(1)}%`); return `polygon(${o.join(',')},100% -10%)`; };
  novo.animate([{ clipPath: borda(-10) }, { clipPath: borda(112) }], { duration: 560, easing: 'cubic-bezier(.45,0,.4,1)' }).finished.then(() => v.remove(), () => v.remove());
}
export const miolo = () => $('.pilha .miolo')?.classList.add('novo');
export const chove = n => { const g = document.querySelectorAll('.pilha .cai'); g.forEach((e, i) => { if (i >= g.length - n) { e.classList.add('novo'); e.style.animationDelay = (i - g.length + n) * 40 + 'ms'; } }); };

// Produto voa até a sacola
export function voa(origem) {
  const alvo = $('.topo [data-ir="sacola"]'); if (!origem || !alvo || calmo()) return; const a = origem.getBoundingClientRect(), b = alvo.getBoundingClientRect(), e = document.createElement('div'); e.className = 'voa'; e.innerHTML = `<div style="width:100%;height:100%;overflow:hidden;border-radius:14px">${origem.innerHTML}</div><div class="voando" style="position:absolute;width:60%;left:20%;top:-38%">${borboleta()}</div>`; Object.assign(e.style, { left: a.left + 'px', top: a.top + 'px', width: a.width + 'px', height: a.height + 'px' }); document.body.append(e);
  const x = b.left + b.width / 2 - a.left - a.width / 2, y = b.top + b.height / 2 - a.top - a.height / 2;
  e.animate([{ transform: 'none' }, { transform: `translate(${x * .45}px,${y * .75 - 50}px) scale(.5)`, offset: .5 }, { transform: `translate(${x}px,${y}px) scale(.08)`, opacity: .6 }], { duration: 1000, easing: 'cubic-bezier(.4,0,.5,1)' }).finished.then(() => { e.remove(); $('.topo [data-ir="sacola"]')?.animate([{ transform: 'none' }, { transform: 'scale(1.12)' }, { transform: 'none' }], 220); });
}
// Bolo pronto: revoada, uma vez
export function revoada(quantas = 14) {
  if (calmo()) return;
  for (let i = 0; i < quantas; i++) { const w = 34 + Math.random() * 46, e = document.createElement('div'), x = Math.random() * innerWidth, d = (Math.random() - .5) * 300; e.className = 'revoa voando'; e.style.width = w + 'px'; e.innerHTML = borboleta(); document.body.append(e);
    e.animate([0, .25, .5, .75, 1].map((p, k) => ({ transform: `translate(${x + d * p + (k % 2 ? 40 : -40)}px,${innerHeight + 40 - (innerHeight + 160) * p}px) rotate(${(k % 2 ? 1 : -1) * 16}deg)` })), { duration: 2200 + Math.random() * 1300, delay: Math.random() * 500, easing: 'linear', fill: 'both' }).finished.then(() => e.remove()); }
}

// Quem já entrou abre o app com o mesmo pouso do login. Rápido (menos de 300 ms), a camada nem aparece.
const abrindo = () => { const e = $('#abertura'); return !!e && document.documentElement.classList.contains('logado') && getComputedStyle(e).visibility === 'visible'; };
export async function abreApp() {
  const e = $('#abertura'); if (!e) return; if (!abrindo() || calmo()) return e.remove();
  const r = e.querySelector('img').getBoundingClientRect(), v = guia(r), de = v.de(r);
  escorrendo = true; e.style.pointerEvents = 'none'; e.querySelector('div').style.visibility = 'hidden';
  try { await pousar(e, v, [...de, 0]); } finally { e.remove(); v.g.remove(); const c = $('#borbo'); if (c) c.style.visibility = ''; escorrendo = false; }
}
