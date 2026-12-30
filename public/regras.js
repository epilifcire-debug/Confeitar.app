// Cardápio e contas da Avelu. A tela e o servidor usam este mesmo arquivo; quem decide o preço é o servidor.
// Decorações e adicionais: cardápio enviado pela Avelu. Tamanhos, recheio premium e entrega: a Ellen preenche em "Loja".
export const TAM = [['P', '15 cm, serve até 12'], ['M', '20 cm, serve até 25'], ['G', '25 cm, serve até 40']];
export const MASSAS = ['Chocolate clássico', 'Cacau black', 'Amanteigada baunilha', 'Red velvet', 'Cenoura', 'Limão siciliano'];
export const RECHEIOS = ['Ninho', 'Brigadeiro belga', 'Doce de leite', 'Coco', 'Creme de ameixa', 'Maracujá'];
export const PREMIUM = ['Geleia de morango', 'Geleia de abacaxi', 'Geleia de mirtilo', 'Caramelo salgado + coco', 'Geleia de frutas vermelhas', 'Sabor Avelu', 'Castanha'];
export const CORES = ['Rosa', 'Azul', 'Lilás', 'Amarelo', 'Vinho', 'Branco'];
export const DECO = [['Inclusas no preço', 0, ['Naked cake', 'Semi naked', 'Liso 1 cor', 'Petit poá', 'Corações', 'Texturizado', 'Pitangas delicadas', 'Pétalas', 'Cachepô']], ['Acréscimo de R$ 10,00', 10, ['Semi floral', 'Semi vintage', 'Cachepô duplo']], ['Acréscimo de R$ 20,00', 20, ['Vintage', '2 técnicas']], ['Acréscimo de R$ 30,00', 30, ['Fitado', 'Choco cake']]];
export const ADD = [['Cerejas', 1.5, 1], ['Morangos', 2.5, 1], ['Brigadeiros', 2, 1], ['Misto', 2, 1], ['Frutas vermelhas', 40, 0], ['Cinta de KitKat', 40, 0]];
export const SEMCOR = ['Naked cake', 'Semi naked', 'Choco cake'];
export const SABORES = ['Sabor Avelu', 'Abacaxi com coco', 'Red velvet', 'Limão e mirtilo'];

const extraDeco = d => DECO.find(g => g[2].includes(d))[1];
/** Valor do bolo, ou null ("A combinar") enquanto a Ellen não informou a tabela. */
export function precoBolo(c, precos) {
  if (!precos) return null;
  return precos[c.tam] + c.recheios.filter(r => PREMIUM.includes(r)).length * precos.premio + extraDeco(c.deco) + ADD.reduce((s, a) => s + (c.add[a[0]] || 0) * a[1], 0);
}

// Datas em texto AAAA-MM-DD, sempre no horário de Aracaju: o celular do cliente pode estar em outro fuso.
export const hoje = (agora = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Maceio' }).format(agora);
export const somaDias = (iso, n) => new Date(Date.parse(iso + 'T12:00Z') + n * 864e5).toISOString().slice(0, 10);
export const semana = iso => new Date(iso + 'T12:00Z').getUTCDay();
export const diasAte = (iso, de = hoje()) => Math.round((Date.parse(iso + 'T12:00Z') - Date.parse(de + 'T12:00Z')) / 864e5);
export const dataOk = v => typeof v === 'string' && /^20\d\d-\d\d-\d\d$/.test(v) && !Number.isNaN(Date.parse(v + 'T12:00Z')) && somaDias(v, 0) === v;
export const curto = iso => new Date(iso + 'T12:00Z').toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit', timeZone: 'UTC' }).replace('.', '');
// Atendimento: segunda a sexta 9h às 19h, sábado 9h às 14h, domingo fechado.
export const horas = iso => iso && semana(iso) === 6 ? ['9h às 12h', '12h às 14h'] : ['9h às 12h', '12h às 15h', '15h às 19h'];
export const diaAberto = (iso, loja, de = hoje()) => diasAte(iso, de) >= loja.prazo && diasAte(iso, de) <= 180 && semana(iso) !== 0 && !loja.fechados.includes(iso);

/** Dia da pronta entrega: hoje até uma hora antes de fechar; depois disso, o próximo dia aberto. */
export function diaPronta(loja, agora = new Date()) {
  const h = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Maceio', hour: '2-digit', hourCycle: 'h23' }).format(agora));
  let d = hoje(agora); if (h >= (semana(d) === 6 ? 13 : 18)) d = somaDias(d, 1);
  while (semana(d) === 0 || loja.fechados.includes(d)) d = somaDias(d, 1);
  return d;
}

/** Monta um bolo só com o que existe no cardápio; qualquer coisa fora dele vira null. */
export function boloLimpo(b) {
  const de = (lista, v) => lista.includes(v) ? v : null;
  if (!b || typeof b !== 'object' || !Array.isArray(b.recheios)) return null;
  const c = { tam: de(TAM.map(t => t[0]), b.tam), massa: de(MASSAS, b.massa), recheios: [...new Set(b.recheios)], deco: de(DECO.flatMap(g => g[2]), b.deco), cor: de(CORES, b.cor), add: {}, hora: b.hora, recado: String(b.recado ?? '').trim().slice(0, 30) };
  if (!c.tam || !c.massa || !c.deco || !c.cor || !c.recheios.length || c.recheios.length > 2 || !c.recheios.every(r => RECHEIOS.includes(r) || PREMIUM.includes(r))) return null;
  for (const [nome, , unidade] of ADD) { const q = b.add?.[nome]; if (!q) continue; if (!Number.isInteger(q) || q < 1 || q > (unidade ? 30 : 1)) return null; c.add[nome] = q; }
  return c;
}

export const rs = v => 'R$ ' + v.toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
export const valor = v => v == null ? 'A combinar' : rs(v);
export const primeiro = n => n.trim().split(/\s+/)[0];
export const descr = c => `Tamanho ${c.tam}, ${c.massa.toLowerCase()}, ${c.recheios.join(' e ').toLowerCase()}, ${c.deco.toLowerCase()}`;
