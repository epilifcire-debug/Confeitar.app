// Bolo desenhado em SVG: muda com massa, recheio, cor, decoração e adicionais.
const MASSAS = {
  'Chocolate clássico': '#6B3F2A', 'Cacau black': '#2E2024', 'Amanteigada baunilha': '#EBC67C',
  'Red velvet': '#9B2335', 'Cenoura': '#E08A35', 'Limão siciliano': '#EFDc7A'
};
const RECHEIOS = {
  'Ninho': '#FFF3D6', 'Brigadeiro belga': '#4B2A20', 'Doce de leite': '#B9702F', 'Coco': '#FFFFFF',
  'Creme de ameixa': '#6A3A52', 'Maracujá': '#F2B52B',
  'Geleia de morango': '#D32F45', 'Geleia de abacaxi': '#F0C93C', 'Geleia de mirtilo': '#4B3C86',
  'Caramelo salgado + coco': '#C77F35', 'Geleia de frutas vermelhas': '#A91D46', 'Sabor Avelu': '#EAD9BF', 'Castanha': '#B58A5E'
};
const PREMIUM = Object.keys(RECHEIOS).slice(6);
const CORES = { Rosa: '#F2A0B5', Azul: '#9CC4E8', 'Lilás': '#C3A6DC', Amarelo: '#F5D27A', Vinho: '#9E1F45', Branco: '#FFF9F2' };
const hex = h => h.length === 4 ? '#' + [...h.slice(1)].map(x => x + x).join('') : h;
const mix = (a, b, t) => (a = hex(a), b = hex(b), '#' + [1, 3, 5].map(i => Math.round(parseInt(a.substr(i, 2), 16) * (1 - t) + parseInt(b.substr(i, 2), 16) * t).toString(16).padStart(2, '0')).join(''));
let cakeN = 0;

function cake(c, corte = true) {
  const id = 'k' + (++cakeN), CX = 160, CY = 92, RX = 100, RY = 27, H = 118;
  const k = CORES[c.cor] || CORES.Rosa, kd = c.cor === 'Azul' ? '#4C62B8' : mix(k, '#5A1530', .28), creme = '#FFF8EE', choc = '#4A2A20';
  const massa = MASSAS[c.massa] || '#EBC67C', r1 = RECHEIOS[(c.recheios || [])[0]] || '#FFF3D6', r2 = RECHEIOS[(c.recheios || [])[1]] || r1;
  const A = 20, B = 74, rad = a => a * Math.PI / 180;
  const pt = (a, y = 0, r = 1) => [CX + RX * r * Math.cos(rad(a)), CY + RY * r * Math.sin(rad(a)) + y];
  const f = n => n.toFixed(1), P = p => f(p[0]) + ' ' + f(p[1]);
  const p1 = pt(A), p2 = pt(B), b1 = pt(A, H), b2 = pt(B, H), arc = `A${RX} ${RY} 0 0 `;
  const corpo = corte
    ? `M60 92V210${arc}0 ${P(b2)}V${f(p2[1])}${arc}1 60 92ZM${P(p1)}V${f(b1[1])}${arc}0 260 210V92${arc}1 ${P(p1)}Z`
    : `M60 92V210${arc}0 260 210V92${arc}1 60 92Z`;
  const topo = corte ? `M160 92L${P(p2)}A${RX} ${RY} 0 1 1 ${P(p1)}Z` : `M60 92A100 27 0 1 1 260 92A100 27 0 1 1 60 92Z`;
  const fora = a => corte && a > A - 7 && a < B + 7;
  const front = (from, to, step) => { const o = []; for (let a = from; a >= to; a -= step) o.push(a); return o; };
  const faixa = (y, cor, w) => `<path d="M60 ${92 + y}${arc}0 260 ${92 + y}" fill="none" stroke="${cor}" stroke-width="${w}"/>`;
  const contas = (y, cor, r = 7, raio = 1, tudo = false) => {
    let s = []; for (let a = 0; a < 360; a += r * 1.9) if ((tudo || a <= 180) && !fora(a)) s.push([a, ...pt(a, y, raio)]);
    return s.sort((x, z) => x[2] - z[2]).map(([a, x, yy]) => `<ellipse cx="${f(x)}" cy="${f(yy)}" rx="${r}" ry="${r * .86}" fill="${cor}" stroke="${mix(cor, '#5A1530', .22)}" stroke-width=".8"/><path d="M${f(x - r * .5)} ${f(yy - r * .3)}q${r * .5} ${-r * .45} ${r} 0" stroke="#fff" stroke-opacity=".55" stroke-width="1.3" fill="none"/>`).join('');
  };
  const guir = (y, cor, w = 6, q = 26) => front(180, 30, 30).map(a => { const p = pt(a, y), m = pt(a - 15, y + q), z = pt(a - 30, y); return `<path d="M${P(p)}Q${P(m)} ${P(z)}" fill="none" stroke="${mix(cor, '#5A1530', .2)}" stroke-width="${w + 1.6}" stroke-linecap="round" stroke-dasharray="0.1 ${w * .85}"/><path d="M${P(p)}Q${P(m)} ${P(z)}" fill="none" stroke="${cor}" stroke-width="${w}" stroke-linecap="round" stroke-dasharray="0.1 ${w * .85}"/>`; }).join('');
  const onda = (y, amp, cor, fase = 0) => { let d = ''; for (let a = 180; a >= 0; a -= 6) { const p = pt(a, y + Math.sin(a / 11 + fase) * amp); d += (d ? 'L' : 'M') + P(p); } return `<path d="${d}L260 250L60 250Z" fill="${cor}"/>`; };
  const espalha = (rows, step, fn) => { let s = ''; rows.forEach((y, i) => front(174 - (i % 2) * step / 2, 6, step).forEach((a, j) => { const p = pt(a, y); s += fn(p[0], p[1], Math.max(.35, Math.sin(rad(a))), i + j); })); return s; };
  const rosa = (x, y, r, cor) => `<circle cx="${f(x)}" cy="${f(y)}" r="${r}" fill="${cor}"/><path d="M${f(x - r * .65)} ${f(y)}a${r * .65} ${r * .65} 0 1 1 ${r * .7} ${r * .6}M${f(x - r * .25)} ${f(y)}a${r * .3} ${r * .3} 0 1 1 ${r * .35} ${r * .25}" fill="none" stroke="${mix(cor, '#5A1530', .35)}" stroke-width="1.4" stroke-linecap="round"/>`;

  let base = creme, lado = '', borda = '', cima = '';
  const dec = c.deco;
  const camadas = () => faixa(12, r1, 0) + [0, 1, 2].map(i => faixa(29 + i * 30, i % 2 ? r2 : r1, 9)).join('');
  if (dec === 'Naked cake') { base = massa; lado = camadas(); borda = contas(1, r1 === '#FFFFFF' ? creme : r1, 6, .93, true); }
  else if (dec === 'Semi naked') { base = massa; lado = camadas() + `<path d="M60 92V240H260V92Z" fill="${creme}" opacity=".72"/>`; }
  else if (dec === 'Petit poá') lado = espalha([20, 44, 68, 92], 20, (x, y, s, n) => `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(4.2 * s)}" ry="4.2" fill="${[k, '#F5D27A', '#9CC4E8'][n % 3]}"/>`);
  else if (dec === 'Corações') lado = espalha([22, 48, 74, 98], 22, (x, y, s) => `<path transform="translate(${f(x)} ${f(y)}) scale(${f(s)} 1)" d="M0 5C-8-1-5-7 0-3C5-7 8-1 0 5Z" fill="${kd}"/>`);
  else if (dec === 'Texturizado') { base = k; lado = [10, 26, 42, 58, 74, 90, 106].map((y, i) => { let d = ''; for (let a = 180; a >= 0; a -= 6) d += (d ? 'L' : 'M') + P(pt(a, y + Math.sin(a / 13 + i * 1.3) * 4)); return `<path d="${d}" fill="none" stroke="${kd}" stroke-opacity=".45" stroke-width="2.2"/><path d="${d}" transform="translate(0 2.6)" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="2"/>`; }).join(''); }
  else if (dec === 'Pitangas delicadas') { base = k; lado = [14, 24, 34, 44, 54, 64, 74, 84, 94].map(y => faixa(y, kd, 1).replace('/>', ' stroke-opacity=".5"/>')).join(''); borda = contas(H - 4, k, 7) + contas(0, k, 7, .94, true); }
  else if (dec === 'Pétalas') lado = espalha([18, 42, 66, 92], 24, (x, y, s, n) => `<ellipse transform="translate(${f(x)} ${f(y)}) scale(${f(s)} 1) rotate(${n * 47 % 180})" rx="9" ry="5.4" fill="${n % 2 ? k : mix(k, '#5AA0DC', .7)}"/>`);
  else if (dec === 'Cachepô') lado = onda(48, 5, kd);
  else if (dec === 'Semi floral') lado = front(168, 12, 26).map((a, i) => { const p = pt(a, 108), y = p[1] - 46 - (i % 3) * 14; return `<path d="M${P(p)}Q${f(p[0] + 7)} ${f((p[1] + y) / 2)} ${f(p[0])} ${f(y)}" stroke="#5E7F4A" stroke-width="2" fill="none"/><ellipse cx="${f(p[0] + 6)}" cy="${f(p[1] - 24)}" rx="6" ry="2.8" transform="rotate(-35 ${f(p[0] + 6)} ${f(p[1] - 24)})" fill="#6E9156"/>` + [0, 72, 144, 216, 288].map(t => `<circle cx="${f(p[0] + 5 * Math.cos(rad(t)))}" cy="${f(y + 5 * Math.sin(rad(t)))}" r="4.4" fill="${kd}"/>`).join('') + `<circle cx="${f(p[0])}" cy="${f(y)}" r="2.8" fill="#F5D27A"/>`; }).join('');
  else if (dec === 'Semi vintage') { lado = guir(20, kd); borda = contas(H - 4, kd, 6.5) + contas(0, kd, 7, .94, true); }
  else if (dec === 'Cachepô duplo') lado = onda(36, 3.5, k) + onda(76, 3.5, kd, 2);
  else if (dec === 'Vintage') { base = k; lado = guir(16, creme, 6.5) + guir(50, mix(k, '#fff', .55), 5.5, 22) + front(180, 0, 30).map(a => { const p = pt(a, 18); return `<path d="M${P(p)}q-9-9-9 0q0 5 9 0q9-9 9 0q0 5-9 0l-4 16m4-16l4 16" fill="none" stroke="${kd}" stroke-width="2.4" stroke-linecap="round"/>`; }).join(''); borda = contas(H - 4, creme, 8) + contas(H - 13, kd, 5) + contas(0, creme, 8.5, .94, true); }
  else if (dec === '2 técnicas') { lado = onda(34, 4, mix(k, '#fff', .45)) + onda(72, 4, k, 1.6); borda = [[84, 205, 13], [106, 218, 14], [92, 184, 9], [122, 200, 8]].map(q => rosa(q[0], q[1], q[2], kd)).join(''); cima = rosa(110, 92, 12, kd) + rosa(128, 100, 9, k); }
  else if (dec === 'Fitado') { lado = front(178, 2, 7).map((a, i) => { const p = pt(a), z = pt(a, H); return `<path d="M${P(p)}q${i % 2 ? 4 : -4} 40 0 70T${P(z)}" stroke="${mix(k, '#5A1530', .18)}" stroke-opacity=".6" stroke-width="2.4" fill="none"/>`; }).join(''); base = mix(k, '#fff', .6); cima = rosa(118, 84, 15, kd) + rosa(140, 94, 9, k) + `<path d="M98 90q-14-4-18-14q14 0 18 14Z" fill="#6E9156"/>`; }
  else if (dec === 'Choco cake') { base = '#7A4A35'; let d = 'M60 92'; front(180, 0, 12).forEach((a, i) => { const h = 14 + (i * 37 % 26), p = pt(a), z = pt(a - 12); d += `L${f(p[0])} ${f(p[1] + h)}Q${f((p[0] + z[0]) / 2)} ${f(p[1] + h + 9)} ${f(z[0])} ${f(z[1] + h - 6)}`; }); lado = `<path d="${d}V92Z" fill="${choc}"/><path d="M60 92${arc}0 260 92L260 100${arc}1 60 100Z" fill="${choc}"/>`; borda = contas(-3, '#5C3425', 9, .84, true); }
  else base = k; // Liso
  const topoCor = dec === 'Naked cake' ? massa : dec === 'Semi naked' ? mix(massa, creme, .8) : dec === 'Choco cake' ? choc : base;

  // adicionais por cima
  const ad = c.add || {}, itens = [];
  const poe = (n, fn, raio) => { const livres = []; for (let i = 0; i < 24; i++) { const a = (i * 15 + 96) % 360; if (!fora(a) && !(corte && a > 8 && a < 86)) livres.push(a); } const q = Math.min(n, 14), st = livres.length / q; for (let i = 0; i < q; i++) { const a = livres[Math.floor(i * st)], p = pt(a, -4, raio); itens.push([p[1], fn(p[0], p[1], i)]); } };
  const morango = (x, y) => `<path d="M${f(x)} ${f(y - 11)}C${f(x + 10)} ${f(y - 9)} ${f(x + 7)} ${f(y + 5)} ${f(x)} ${f(y + 8)}C${f(x - 7)} ${f(y + 5)} ${f(x - 10)} ${f(y - 9)} ${f(x)} ${f(y - 11)}Z" fill="#D7263D"/><path d="M${f(x - 6)} ${f(y - 10)}l6 4 6-4-3-4h-6Z" fill="#5E8C3F"/><g fill="#FFDf9E"><circle cx="${f(x - 3)}" cy="${f(y - 2)}" r=".9"/><circle cx="${f(x + 3)}" cy="${f(y - 1)}" r=".9"/><circle cx="${f(x)}" cy="${f(y + 3)}" r=".9"/></g>`;
  const cereja = (x, y) => `<path d="M${f(x)} ${f(y - 4)}q2-13 10-17" stroke="#6B4A2E" stroke-width="1.6" fill="none"/><circle cx="${f(x)}" cy="${f(y)}" r="6.6" fill="#B3122D"/><circle cx="${f(x - 2)}" cy="${f(y - 2.4)}" r="1.7" fill="#fff" opacity=".75"/>`;
  const brig = (x, y) => `<circle cx="${f(x)}" cy="${f(y)}" r="8" fill="#45261C"/><g stroke="#8A5A3F" stroke-width="1.7" stroke-linecap="round"><path d="M${f(x - 4)} ${f(y - 2)}l2-2M${f(x + 2)} ${f(y - 4)}l2 2M${f(x - 1)} ${f(y + 2)}l3 0M${f(x + 3)} ${f(y + 3)}l1-2"/></g>`;
  const mirt = (x, y) => `<circle cx="${f(x)}" cy="${f(y)}" r="5" fill="#3E3A78"/><circle cx="${f(x)}" cy="${f(y - 1.5)}" r="1.6" fill="#7F7AC0"/>`;
  if (ad['Cerejas']) poe(ad['Cerejas'], cereja, .84);
  if (ad['Morangos']) poe(ad['Morangos'], morango, .6);
  if (ad['Brigadeiros']) poe(ad['Brigadeiros'], brig, .72);
  if (ad['Misto']) poe(ad['Misto'], (x, y, i) => i % 2 ? morango(x, y) : brig(x, y), .45);
  if (ad['Frutas vermelhas']) poe(14, (x, y, i) => [morango, mirt, cereja, mirt][i % 4](x, y), .8);
  itens.sort((a, b) => a[0] - b[0]);
  const cinta = ad['Cinta de KitKat'] ? front(178, 2, 6).map(a => { const p = pt(a, 6), s = Math.sin(rad(a)); return `<path d="M${P(p)}v${H - 12}" stroke="#5B3021" stroke-width="${f(3 + 6.6 * s)}"/><path d="M${P(p)}v${H - 12}" stroke="#8B5539" stroke-width="${f(1 + 2 * s)}"/>`; }).join('') + faixa(62, kd, 9) + `<path d="M118 180q-20-14-20 0q0 12 20 0q20-14 20 0q0 12-20 0Z" fill="${kd}"/>` : '';

  const sk = ((p1[1] - CY) / (p1[0] - CX)).toFixed(4), W = p1[0] - CX;
  const fatia = corte ? `<g class="miolo" transform="matrix(1 ${sk} 0 1 160 92)"><rect width="${f(W)}" height="${H}" fill="${massa}"/>${[0, 1, 2].map(i => `<rect y="${25 + i * 30}" width="${f(W)}" height="9" fill="${i % 2 ? r2 : r1}"/>`).join('')}<g fill="${mix(massa, '#000000', .22)}">${[...Array(38)].map((_, i) => { const y = [4, 34, 64, 94][i % 4] + 3 + (i * 7 % 15); return `<circle cx="${(i * 29) % 90 + 2}" cy="${y}" r="${.7 + i % 3 * .35}"/>`; }).join('')}</g><rect width="${f(W)}" height="5" fill="${topoCor}"/><rect x="${f(W - 5)}" width="5" height="${H}" fill="${base}"/><rect width="${f(W)}" height="${H}" fill="#2A1520" opacity=".07"/></g>` : '';
  return `<svg class="cake" viewBox="22 34 276 224" role="img" aria-label="Bolo ${c.deco || ''}, massa ${c.massa || ''}"><defs><clipPath id="${id}"><path d="${corpo}"/></clipPath><linearGradient id="${id}g"><stop offset="0" stop-color="#2A1520" stop-opacity=".22"/><stop offset=".3" stop-color="#fff" stop-opacity=".14"/><stop offset=".62" stop-color="#2A1520" stop-opacity="0"/><stop offset="1" stop-color="#2A1520" stop-opacity=".26"/></linearGradient></defs>
<ellipse cx="160" cy="220" rx="134" ry="36" fill="#2A1520" opacity=".1"/><ellipse cx="160" cy="215" rx="132" ry="35" fill="#E7E3E6"/><ellipse cx="160" cy="211" rx="132" ry="35" fill="#fff"/>
${fatia}<path d="${corpo}" fill="${base}"/><g clip-path="url(#${id})">${lado}${cinta}<rect x="60" y="92" width="200" height="160" fill="url(#${id}g)"/></g>
<path d="${topo}" fill="${mix(topoCor, '#ffffff', .16)}"/>${borda}${cima}${itens.map((i, n) => `<g class="cai"${c.cai ? ` transform="translate(0 ${c.cai(n).toFixed(1)})"` : ''}>${i[1]}</g>`).join('')}</svg>`;
}

// Ilustrações dos produtos prontos
function ill(t) {
  const w = s => `<svg viewBox="0 0 160 120" aria-hidden="true">${s}</svg>`, bola = (x, y, r, c, x2 = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>${x2}`;
  const forma = (x, y, c, p) => `<path d="M${x - 24} ${y + 4}l5 24h38l5-24Z" fill="${p}"/><path d="M${x - 17} ${y + 6}l3 20M${x - 6} ${y + 6}l1 21M${x + 6} ${y + 6}l-1 21M${x + 17} ${y + 6}l-3 20" stroke="#2A1520" stroke-opacity=".18" stroke-width="2"/>` + bola(x, y, 21, c);
  const gr = (x, y, c) => [...Array(12)].map((_, i) => { const a = i * 2.4, r = 4 + i * 1.15; return `<path d="M${(x + r * Math.cos(a)).toFixed(1)} ${(y + r * Math.sin(a)).toFixed(1)}l3 ${i % 2 ? 3 : -3}" stroke="${c}" stroke-width="2.6" stroke-linecap="round"/>`; }).join('');
  const cox = (x, y) => `<path d="M${x} ${y - 38}C${x + 6} ${y - 18} ${x + 27} ${y - 4} ${x + 24} ${y + 14}C${x + 21} ${y + 30} ${x - 21} ${y + 30} ${x - 24} ${y + 14}C${x - 27} ${y - 4} ${x - 6} ${y - 18} ${x} ${y - 38}Z" fill="#D68A3A"/><path d="M${x - 14} ${y + 2}q3-12 9-18" stroke="#F3BE7A" stroke-width="4" stroke-linecap="round" fill="none"/>` + [[-8, 14], [6, 8], [12, 18], [-2, 22], [3, -6]].map(q => `<circle cx="${x + q[0]}" cy="${y + q[1]}" r="1.6" fill="#A9621F"/>`).join('');
  return w({
    fatia: `<ellipse cx="82" cy="104" rx="56" ry="7" fill="#2A1520" opacity=".12"/><path d="M30 38L50 24H138L122 38Z" fill="#4A353B"/><path d="M122 38L138 24V86L122 102Z" fill="#1E1418"/><path d="M122 58L138 44V53L122 68ZM122 80L138 65V73L122 89Z" fill="#E9D3B4"/><path d="M30 38H122V102H30Z" fill="#35262B"/><path d="M30 57H122V68H30Z" fill="#EAD9BF"/><path d="M30 79H122V89H30Z" fill="#7A3F28"/><g fill="#1E1418">${[...Array(30)].map((_, i) => `<circle cx="${33 + i * 31 % 87}" cy="${[41, 71, 92][i % 3] + i * 5 % 8}" r="${.7 + i % 3 * .3}"/>`).join('')}</g><g stroke="#fff" stroke-linecap="round" fill="none" opacity=".5"><path d="M37 96L62 43" stroke-width="3"/><path d="M48 97L70 50" stroke-width="1.5"/><path d="M126 92L134 48" stroke-width="2"/></g><path d="M30 38H122V102H30ZM122 38L138 24M30 38L50 24" fill="none" stroke="#fff" stroke-opacity=".35"/><circle cx="92" cy="72" r="17" fill="#1B3157"/><path d="M92 72C86 60 78 62 81 70C82 75 88 75 92 72C98 60 106 62 103 70C102 75 96 75 92 72Z" fill="none" stroke="#D9B36C" stroke-width="1.8"/>`,
    coxinha: cox(52, 66) + cox(108, 66) + cox(80, 80),
    bolinha: [[50, 72], [84, 78], [116, 70], [66, 48], [100, 48]].map(p => bola(p[0], p[1], 19, '#E0A040', `<path d="M${p[0] - 10} ${p[1] - 5}q4-8 11-8" stroke="#F9D58F" stroke-width="3.5" fill="none" stroke-linecap="round"/>`)).join(''),
    empada: [48, 112].map(x => `<path d="M${x - 30} 54l8 38h44l8-38Z" fill="#D9A25A"/><ellipse cx="${x}" cy="54" rx="32" ry="11" fill="#EDC27E"/><path d="M${x - 22} 54q22 8 44 0" stroke="#C48A41" stroke-width="2.5" fill="none"/><circle cx="${x}" cy="51" r="4" fill="#5B6B35"/>`).join(''),
    kibe: [[54, 52, -20], [98, 58, 14], [74, 82, -4]].map(p => `<path transform="translate(${p[0]} ${p[1]}) rotate(${p[2]})" d="M-36 0Q0-30 36 0Q0 30-36 0Z" fill="#7C4A2A" stroke="#5E351C" stroke-width="2"/>`).join(''),
    brigadeiro: forma(52, 54, '#45261C', '#E9A9BB') + gr(52, 54, '#8A5A3F') + forma(108, 62, '#45261C', '#E9A9BB') + gr(108, 62, '#8A5A3F'),
    beijinho: forma(52, 54, '#FFF6E2', '#8FB8C2') + gr(52, 54, '#E4D3AE') + bola(52, 50, 3, '#6B3F2A') + forma(108, 62, '#FFF6E2', '#8FB8C2') + gr(108, 62, '#E4D3AE') + bola(108, 58, 3, '#6B3F2A'),
    bicho: forma(52, 54, '#E77B97', '#C9D8A8') + gr(52, 54, '#fff') + forma(108, 62, '#E77B97', '#C9D8A8') + gr(108, 62, '#fff')
  }[t] || '');
}
