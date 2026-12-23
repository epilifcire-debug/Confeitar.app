// Cenas calculadas só pelo tempo (skill video-motion): servem ao app ao vivo e à gravação dos GIFs.
const lim = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), sai = p => 1 - (1 - p) ** 3, vai = p => p < .5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2;
const mola = p => 1 + 2.4 * (p - 1) ** 3 + 1.4 * (p - 1) ** 2, entre = (t, a, d, e = sai) => e(lim((t - a) / d));
const MONTA = 3.4; // segundos até o bolo ficar pronto

function montaBolo(c, t) {
  const abre = s => s.replace(/<svg[^>]*>/, '').replace('</svg>', ''), id = 'm' + (++cakeN);
  const massa = MASSAS[c.massa], rec = c.recheios.map(r => RECHEIOS[r]);
  const cil = (y, h, cor, dy, am) => `<g transform="translate(0 ${dy.toFixed(1)}) translate(160 ${y + h}) scale(${(1 + am * .06).toFixed(3)} ${(1 - am * .25).toFixed(3)}) translate(-160 ${-y - h})"><path d="M60 ${y}V${y + h}A100 27 0 0 0 260 ${y + h}V${y}Z" fill="${cor}"/><ellipse cx="160" cy="${y}" rx="100" ry="27" fill="${mix(cor, '#ffffff', .18)}"/></g>`;
  let s = '', p = entre(t, 0, .35, mola);
  s += `<g transform="translate(160 211) scale(${Math.max(.01, p).toFixed(3)}) translate(-160 -211)"><ellipse cx="160" cy="215" rx="132" ry="35" fill="#E7E3E6"/><ellipse cx="160" cy="211" rx="132" ry="35" fill="#fff"/></g>`;
  let base = 210;
  for (let i = 0; i < 7; i++) {
    const r = i % 2, h = r ? 8.6 : 23.05, q = lim((t - .25 - i * .14) / .3); base -= h;
    if (q > 0) s += cil(base, h, r ? rec[(i >> 1) % rec.length] : massa, -170 * (1 - q * q), q >= 1 ? Math.sin(Math.PI * lim((t - .55 - i * .14) / .22)) : 0);
  }
  const g = entre(t, 1.45, .7, vai); // a cobertura escorre de cima para baixo
  if (g > 0) {
    let d = 'M20 -200H300'; const y = 60 + g * 215;
    for (let i = 0; i < 9; i++) { const x = 300 - i * 31.2, q = 8 + (i * 37 % 26); d += `V${y.toFixed(1)}C${x} ${(y + q).toFixed(1)} ${x - 20} ${(y + q).toFixed(1)} ${x - 20} ${y.toFixed(1)}Q${x - 26} ${(y - 7).toFixed(1)} ${x - 31.2} ${y.toFixed(1)}`; }
    const cai = n => { const q = lim((t - 2.05 - n * .06) / .28); return q <= 0 ? -2000 : q < 1 ? -150 * (1 - q * q) : -9 * Math.sin(Math.PI * lim((t - 2.33 - n * .06) / .16)); };
    const f = entre(t, 2.85, .5, vai), cheio = abre(cake({ ...c, cai }, false));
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
