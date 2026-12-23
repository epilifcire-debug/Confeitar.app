// Cenas calculadas só pelo tempo (skill video-motion): servem ao app ao vivo e à gravação dos GIFs.
const lim = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), sai = p => 1 - (1 - p) ** 3, vai = p => p < .5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2;
const mola = p => 1 + 2.4 * (p - 1) ** 3 + 1.4 * (p - 1) ** 2, entre = (t, a, d, e = sai) => e(lim((t - a) / d));
// Uma camada por vez: cai, assenta e só então vem a próxima.
const PASSO = .56, COBRE = .5 + 7 * PASSO, ENFEITA = COBRE + 1.1, CORTA = ENFEITA + 1, MONTA = CORTA + .8; // segundos

function montaBolo(c, t) {
  const abre = s => s.replace(/<svg[^>]*>/, '').replace('</svg>', ''), id = 'm' + (++cakeN);
  const massa = MASSAS[c.massa], rec = c.recheios.map(r => RECHEIOS[r]);
  const cil = (y, h, cor, dy, am) => `<g transform="translate(0 ${dy.toFixed(1)}) translate(160 ${y + h}) scale(${(1 + am * .06).toFixed(3)} ${(1 - am * .25).toFixed(3)}) translate(-160 ${-y - h})"><path d="M60 ${y}V${y + h}A100 27 0 0 0 260 ${y + h}V${y}Z" fill="${cor}"/><ellipse cx="160" cy="${y}" rx="100" ry="27" fill="${mix(cor, '#ffffff', .18)}"/></g>`;
  let s = '', p = entre(t, 0, .35, mola);
  s += `<g transform="translate(160 211) scale(${Math.max(.01, p).toFixed(3)}) translate(-160 -211)"><ellipse cx="160" cy="215" rx="132" ry="35" fill="#E7E3E6"/><ellipse cx="160" cy="211" rx="132" ry="35" fill="#fff"/></g>`;
  let base = 210;
  for (let i = 0; i < 7; i++) {
    const r = i % 2, h = r ? 8.6 : 23.05, ini = .4 + i * PASSO, q = lim((t - ini) / .38); base -= h;
    if (q > 0) s += cil(base, h, r ? rec[(i >> 1) % rec.length] : massa, -170 * (1 - q * q), q >= 1 ? Math.sin(Math.PI * lim((t - ini - .38) / .17)) : 0);
  }
  const g = entre(t, COBRE, 1, vai); // a cobertura escorre de cima para baixo
  if (g > 0) {
    let d = 'M20 -200H300'; const y = 60 + g * 215;
    for (let i = 0; i < 9; i++) { const x = 300 - i * 31.2, q = 8 + (i * 37 % 26); d += `V${y.toFixed(1)}C${x} ${(y + q).toFixed(1)} ${x - 20} ${(y + q).toFixed(1)} ${x - 20} ${y.toFixed(1)}Q${x - 26} ${(y - 7).toFixed(1)} ${x - 31.2} ${y.toFixed(1)}`; }
    const cai = n => { const q = lim((t - ENFEITA - n * .07) / .3); return q <= 0 ? -2000 : q < 1 ? -150 * (1 - q * q) : -9 * Math.sin(Math.PI * lim((t - ENFEITA - .3 - n * .07) / .16)); };
    const f = entre(t, CORTA, .75, vai), cheio = abre(cake({ ...c, cai }, false));
    s += `<defs><clipPath id="${id}"><path d="${d}Z"/></clipPath><clipPath id="${id}w"><path d="M160 92L186 60H262V100L256 226L186 240V118Z"/></clipPath></defs>`;
    s += f > 0 ? abre(cake({ ...c, cai })) + `<g opacity="${(1 - f).toFixed(2)}" transform="translate(${(f * 46).toFixed(1)} ${(f * 16).toFixed(1)})"><g clip-path="url(#${id}w)">${cheio}</g></g>` : `<g clip-path="url(#${id})">${cheio}</g>`;
  }
  return `<svg class="cake" viewBox="22 34 276 224" overflow="visible" aria-hidden="true">${s}</svg>`;
}

// Na cozinha: a massa cresce no forno.
function cenaForno(t) {
  const c = entre(t, .15, 1.7, vai), h = 26 + c * 46, br = .72 + .28 * Math.sin(t * 7) ** 2;
  return `<svg viewBox="0 0 320 320" aria-hidden="true"><rect width="320" height="320" fill="#F3E1E8"/><rect x="52" y="48" width="216" height="226" rx="20" fill="#9E1B4A"/><rect x="66" y="274" width="24" height="14" fill="#6E1233"/><rect x="230" y="274" width="24" height="14" fill="#6E1233"/><rect x="52" y="48" width="216" height="46" rx="20" fill="#B92C5E"/>${[88, 120].map(x => `<circle cx="${x}" cy="72" r="10" fill="#fff"/>`).join('')}<path d="M232 72V63" transform="rotate(${(c * 270).toFixed(0)} 232 72)" stroke="#9E1B4A" stroke-width="4" stroke-linecap="round"/><circle cx="232" cy="72" r="13" fill="#fff"/><path d="M232 72V63" transform="rotate(${(c * 270).toFixed(0)} 232 72)" stroke="#9E1B4A" stroke-width="4" stroke-linecap="round"/><rect x="74" y="110" width="172" height="8" rx="4" fill="#F2A0B5"/><rect x="74" y="130" width="172" height="124" rx="12" fill="#4A1428"/><rect x="82" y="138" width="156" height="108" rx="8" fill="#F5B94A" opacity="${br.toFixed(2)}"/><path d="M82 232H238" stroke="#4A1428" stroke-width="4"/><path d="M112 ${232 - h * .5}C112 ${(232 - h * 1.2).toFixed(1)} 208 ${(232 - h * 1.2).toFixed(1)} 208 ${232 - h * .5}Z" fill="#8B4A2B"/><path d="M108 ${232 - h * .5}H212L206 230H114Z" fill="${mix('#EBC67C', '#A8602F', c)}"/><path d="M120 232l3-${(h * .42).toFixed(0)}M140 232l1-${(h * .42).toFixed(0)}M160 232v-${(h * .42).toFixed(0)}M180 232l-1-${(h * .42).toFixed(0)}M200 232l-3-${(h * .42).toFixed(0)}" stroke="#2A1520" stroke-opacity=".2" stroke-width="3"/>${[0, 1, 2].map(i => { const q = (t * .9 + i * .33) % 1; return `<path d="M${132 + i * 28} ${(44 - q * 26).toFixed(1)}q-7-8 0-16t0-14" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity="${(Math.sin(q * Math.PI) * c).toFixed(2)}"/>`; }).join('')}</svg>`;
}

// Pronto: a tampa desce, a fita fecha e o laço abre.
function cenaCaixa(t) {
  const d = entre(t, .1, .5, p => p * p), v = entre(t, .65, .4, vai), h = entre(t, .9, .4, vai), l = entre(t, 1.25, .5, mola), am = Math.sin(Math.PI * lim((t - .6) / .2)) * .05;
  return `<svg viewBox="0 0 320 320" aria-hidden="true"><rect width="320" height="320" fill="#F3E1E8"/><ellipse cx="160" cy="266" rx="116" ry="12" fill="#2A1520" opacity=".12"/><g transform="translate(160 264) scale(${1 + am} ${1 - am}) translate(-160 -264)">${d < 1 ? `<svg x="78" y="62" width="164" height="133" viewBox="22 34 276 224">${cake({ massa: 'Red velvet', recheios: ['Ninho'], deco: 'Semi vintage', cor: 'Rosa', add: { Cerejas: 7 } }, false).replace(/<svg[^>]*>|<\/svg>/g, '')}</svg>` : ''}<path d="M66 150H254V264H66Z" fill="#fff"/><path d="M226 150H254V264H226Z" fill="#E9DCE2"/><g transform="translate(0 ${(-190 * (1 - d)).toFixed(1)})"><rect x="56" y="124" width="208" height="38" rx="5" fill="#fff"/><path d="M56 157H264V162H56Z" fill="#DCCBD3"/></g><path d="M148 124h24v${(140 * v).toFixed(1)}h-24Z" fill="#9E1B4A" opacity="${v ? 1 : 0}"/><path d="M${(160 - 94 * h).toFixed(1)} 200H${(160 + 94 * h).toFixed(1)}V222H${(160 - 94 * h).toFixed(1)}Z" fill="#B92C5E"/><g transform="translate(160 124) scale(${Math.max(.001, l).toFixed(3)})"><path d="M0 0C-30-46-74-34-62-8C-54 8-20 6 0 0C30-46 74-34 62-8C54 8 20 6 0 0Z" fill="#B92C5E"/><path d="M0 0C-26-26-52-22-46-8C-40 2-16 4 0 0C26-26 52-22 46-8C40 2 16 4 0 0Z" fill="#7C1238"/><path d="M-4 2L-30 34L-14 32L-8 44L4 4ZM4 2L30 34L14 32L8 44L-4 4Z" fill="#9E1B4A"/><rect x="-11" y="-10" width="22" height="20" rx="6" fill="#9E1B4A"/></g></g></svg>`;
}

// ---- telas do sistema e etapas do pedido ----
const fundo = '<rect width="320" height="320" fill="#F3E1E8"/>', chao = (rx = 104, y = 262) => `<ellipse cx="160" cy="${y}" rx="${rx}" ry="11" fill="#2A1520" opacity=".12"/>`, quadro = s => `<svg viewBox="0 0 320 320" aria-hidden="true">${fundo}${s}</svg>`;
const encaixa = (svg, x, y, w) => `<svg x="${x}" y="${y}" width="${w}" height="${(w * 224 / 276).toFixed(1)}" viewBox="22 34 276 224">${svg.replace(/<svg[^>]*>|<\/svg>/g, '')}</svg>`;

// 404: a redoma sobe e só sobraram farelos
function cenaVitrine(t) {
  const s = entre(t, .5, .8, vai), g = Math.sin(t * 5) * lim(1 - (t - 1.3)) * lim(t - 1.2) * 3, y = -60 * s;
  const farelo = [[122, 236, 4], [140, 243, 3], [158, 237, 5], [172, 245, 3], [186, 238, 4], [204, 242, 3], [150, 247, 2.5], [196, 246, 2.5]].map(([x, yy, r], i) => { const q = entre(t, 1.25 + i * .05, .3, mola); return `<circle cx="${x}" cy="${yy}" r="${Math.max(0, r * q).toFixed(2)}" fill="${i % 3 ? '#9B2335' : '#FFF3D6'}"/>`; }).join('');
  return quadro(`${chao(88, 284)}<path d="M146 246h28l7 32h-42Z" fill="#DCCBD3"/><ellipse cx="160" cy="280" rx="44" ry="9" fill="#C9B4BE"/><ellipse cx="160" cy="246" rx="106" ry="20" fill="#DCCBD3"/><ellipse cx="160" cy="241" rx="106" ry="20" fill="#fff"/><ellipse cx="160" cy="240" rx="78" ry="13" fill="#F6ECF0"/>${farelo}<g transform="translate(0 ${y.toFixed(1)}) rotate(${g.toFixed(2)} 160 90)"><path d="M78 238V176C78 78 242 78 242 176V238C242 254 78 254 78 238Z" fill="#fff" opacity=".5"/><path d="M78 238V176C78 78 242 78 242 176V238" fill="none" stroke="#B92C5E" stroke-width="5"/><path d="M78 238C78 256 242 256 242 238" fill="none" stroke="#B92C5E" stroke-width="5"/><path d="M98 190C98 142 118 124 136 118" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round"/><circle cx="160" cy="92" r="13" fill="#9E1B4A"/></g>`);
}
// Sem conexão: o sinal de glacê aparece no biscoito e o biscoito racha
function cenaBiscoito(t) {
  const r = entre(t, 1.55, .35), pts = []; let n = 0;
  [[78, 15], [52, 10], [26, 5]].forEach(([raio, q], k) => { for (let i = 0; i <= q; i++) { const a = Math.PI * (1.25 + .5 * i / q); pts.push([160 + raio * Math.cos(a), 198 + raio * Math.sin(a), k]); } }); pts.push([160, 198, 3]);
  const glace = pts.map(([x, y, k]) => { const q = entre(t, .25 + (n++) * .032, .16, mola); return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(q * (k === 3 ? 10 : 7)).toFixed(2)}" fill="#fff" stroke="#E9A9BB" stroke-width="${q ? 1 : 0}"/>`; }).join('');
  let borda = 'M'; for (let i = 0; i <= 180; i++) { const a = i / 180 * 2 * Math.PI, R = 104 + 5 * Math.cos(a * 18); borda += `${i ? 'L' : ''}${(160 + R * Math.cos(a)).toFixed(1)} ${(162 + R * Math.sin(a)).toFixed(1)}`; }
  const bis = `<path d="${borda}Z" fill="#C98A45" transform="translate(0 6)"/><path d="${borda}Z" fill="#E3AD63"/><circle cx="160" cy="162" r="92" fill="#9E1B4A"/>${glace}`, z = 'L168 40L150 88L172 132L148 176L170 222L154 290';
  return quadro(`<defs><clipPath id="be"><path d="M30 40${z}H30Z"/></clipPath><clipPath id="bd"><path d="M290 40${z}H290Z"/></clipPath></defs>${chao(96, 284)}${r > 0 ? `<g clip-path="url(#be)" transform="translate(${-4 * r} ${r}) rotate(${-2.5 * r} 100 280)">${bis}</g><g clip-path="url(#bd)" transform="translate(${5 * r} ${2 * r}) rotate(${3 * r} 220 280)">${bis}</g>${[[160, 70], [166, 262], [150, 180]].map(([x, y], i) => `<circle cx="${x + (i - 1) * 16 * r}" cy="${y + 24 * r * r}" r="${3.5 - i * .6}" fill="#C98A45"/>`).join('')}` : bis}`);
}
// Sacola vazia: abre, balança e espera
function cenaSacola(t) {
  const a = entre(t, .1, .5, mola), g = Math.sin((t - .5) * 7) * 5 * lim(1 - (t - .5) / 1.6) * lim((t - .5) * 5), b = entre(t, .7, .5, mola);
  return quadro(`${chao(80)}<g transform="translate(160 262) rotate(${g.toFixed(2)}) scale(${(.6 + .4 * a).toFixed(3)} ${Math.max(.05, a).toFixed(3)}) translate(-160 -262)"><path d="M126 118C126 58 194 58 194 118" fill="none" stroke="#7C1238" stroke-width="7" stroke-linecap="round"/><path d="M84 112H236L246 262H74Z" fill="#9E1B4A"/><path d="M206 112H236L246 262H214Z" fill="#7C1238"/><path d="M84 112H236L237 126H83Z" fill="#6E1233"/><path d="M122 122C122 66 190 66 190 122" fill="none" stroke="#B92C5E" stroke-width="7" stroke-linecap="round"/><g transform="translate(146 192) scale(${Math.max(.001, b).toFixed(3)})"><circle r="37" fill="#fff"/><path d="M-20 6H20L15 25H-15Z" fill="#F2A0B5"/><path d="M-9 8l2 15M9 8l-2 15M0 8v15" stroke="#9E1B4A" stroke-opacity=".35" stroke-width="2.4"/><path d="M-23 6C-26-8-12-10-10-15C-6-24 6-24 10-15C12-10 26-8 23 6Z" fill="#B92C5E"/><circle cy="-23" r="5" fill="#9E1B4A"/></g></g>`);
}
// Pedido recebido: a comanda sai da impressora
function cenaComanda(t) {
  const passo = Math.floor(lim((t - .2) / 1.25) * 9) / 9, p = lim(passo + entre((t - .2) % .139, .02, .08) / 9 * (t > .2 && t < 1.45 ? 1 : 0)), H = 176 * p, v = entre(t, 1.55, .35, vai), linhas = [[22, 86], [46, 118], [64, 96], [82, 108], [106, 60]];
  let z = ''; for (let i = 0; i <= 12; i++) z += `L${230 - i * 11.67} ${(i % 2 ? 7 : 0)}`;
  return quadro(`<defs><clipPath id="cp"><rect x="60" y="98" width="200" height="200"/></clipPath></defs>${chao(98, 292)}<path d="M66 48H254Q266 48 266 60V104H54V60Q54 48 66 48Z" fill="#9E1B4A"/><path d="M54 84H266V108Q266 116 258 116H62Q54 116 54 108Z" fill="#7C1238"/><rect x="78" y="94" width="164" height="9" rx="4.5" fill="#3A0A1D"/><circle cx="240" cy="66" r="6" fill="${t > .2 && t < 1.45 && Math.sin(t * 25) > 0 ? '#F5D27A' : '#DCE6B8'}"/><g clip-path="url(#cp)"><g transform="translate(0 ${(98 + H - 176).toFixed(1)})"><path d="M90 0V176${z.replace(/L([\d.]+) (\d)/g, (m, x, y) => `L${320 - x} ${176 + +y}`)}V0Z" fill="#fff"/>${linhas.map(([y, w], i) => `<rect x="108" y="${y + 8}" width="${w}" height="${i ? 7 : 12}" rx="3.5" fill="${i ? '#DCCBD3' : '#B92C5E'}"/>`).join('')}<circle cx="198" cy="140" r="20" fill="#9E1B4A" opacity="${v ? 1 : 0}"/><path d="M188 140l7 8 14-15" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="34" stroke-dashoffset="${(34 * (1 - v)).toFixed(1)}"/></g></g>`);
}
// Entregue: a fatia no prato e o garfo que leva a primeira garfada
function cenaPrato(t) {
  const c = entre(t, .1, .45, p => p * p), am = Math.sin(Math.PI * lim((t - .5) / .2)) * .07, d = entre(t, .8, .5, vai), l = entre(t, 1.45, .6, vai), gx = 46 * (1 - d) + 50 * l, gy = -96 * (1 - d) - 84 * l, M = '#9B2335', C = '#FFF3D6', K = '#F2A0B5';
  const frente = (x, w) => `<rect x="${x}" y="150" width="${w}" height="82" fill="${M}"/><rect x="${x}" y="170" width="${w}" height="9" fill="${C}"/><rect x="${x}" y="200" width="${w}" height="9" fill="${C}"/><rect x="${x}" y="142" width="${w}" height="11" fill="${K}"/>`;
  const garfo = `<path d="M212 180V146M222 180V146M232 180V146" stroke="#B98B45" stroke-width="5" stroke-linecap="round"/><path d="M208 142H236C236 124 228 120 226 112L228 46Q222 38 216 46L218 112C216 120 208 124 208 142Z" fill="#B98B45"/>`;
  return quadro(`${chao(116, 268)}<ellipse cx="160" cy="250" rx="122" ry="25" fill="#DCCBD3"/><ellipse cx="160" cy="245" rx="122" ry="25" fill="#fff"/><ellipse cx="160" cy="244" rx="88" ry="16" fill="#F6ECF0"/><g transform="translate(150 244) translate(0 ${(-230 * (1 - c)).toFixed(1)}) scale(${1 + am} ${1 - am}) translate(-150 -244)"><path d="M84 142L128 112H${l > 0 ? 196 : 224}L${l > 0 ? 188 : 216} 142Z" fill="${mix(K, '#ffffff', .25)}"/>${frente(84, 104)}<path d="M84 232L84 240H188V232Z" fill="${K}"/>${l > 0 ? `<path d="M188 142V240l-6-9 6-12-7-13 7-12-6-14 6-13-5-12Z" fill="#7C1238"/>` : ''}<path d="M124 118q3-16 13-21" stroke="#6B4A2E" stroke-width="2.6" fill="none"/><circle cx="122" cy="126" r="11" fill="#B3122D"/><circle cx="118" cy="122" r="3" fill="#fff" opacity=".75"/></g>${c >= 1 ? `<g transform="translate(${(l * 50).toFixed(1)} ${(-84 * l).toFixed(1)}) rotate(${(8 * l).toFixed(1)} 202 190)">${frente(188, 28)}<path d="M188 232V240H216V232Z" fill="${K}"/></g>` : ''}<g transform="translate(${(gx - 20).toFixed(1)} ${gy.toFixed(1)}) rotate(${(8 * l).toFixed(1)} 202 190)">${garfo}</g>`);
}
const CENAS = { forno: [cenaForno, 2.4], caixa: [cenaCaixa, 2.4], vitrine: [cenaVitrine, 2.6], biscoito: [cenaBiscoito, 2.6], sacola: [cenaSacola, 2.4], comanda: [cenaComanda, 2.4], prato: [cenaPrato, 2.6] };
