// Dados de exemplo. Só número real ou conta feita aqui, nunca inventado.
import { isoOf } from './parse.js';

// IBGE, Censo 2022: população e área (km²)
const STATES = `SP,São Paulo,Sudeste,44411238,248219|MG,Minas Gerais,Sudeste,20539989,586514|RJ,Rio de Janeiro,Sudeste,16055174,43750|BA,Bahia,Nordeste,14141626,564760|PR,Paraná,Sul,11444380,199299|RS,Rio Grande do Sul,Sul,10882965,281707|PE,Pernambuco,Nordeste,9058931,98068|CE,Ceará,Nordeste,8794957,148895|PA,Pará,Norte,8120131,1245871|SC,Santa Catarina,Sul,7610361,95731|GO,Goiás,Centro-Oeste,7056495,340243|MA,Maranhão,Nordeste,6776699,329651|PB,Paraíba,Nordeste,3974687,56467|AM,Amazonas,Norte,3941613,1559255|ES,Espírito Santo,Sudeste,3833712,46074|MT,Mato Grosso,Centro-Oeste,3658649,903208|RN,Rio Grande do Norte,Nordeste,3302729,52810|PI,Piauí,Nordeste,3271199,251755|AL,Alagoas,Nordeste,3127683,27831|DF,Distrito Federal,Centro-Oeste,2817381,5761|MS,Mato Grosso do Sul,Centro-Oeste,2757013,357148|SE,Sergipe,Nordeste,2210004,21938|RO,Rondônia,Norte,1581196,237754|TO,Tocantins,Norte,1511460,277424|AC,Acre,Norte,830018,164065|AP,Amapá,Norte,733759,142254|RR,Roraima,Norte,636707,223505`.split('|').map((l) => l.split(','));
const REGION_EN = { Sudeste: 'Southeast', Nordeste: 'Northeast', Sul: 'South', Norte: 'North', 'Centro-Oeste': 'Central-West' };
// NASA, Planetary Fact Sheet: diâmetro (km), distância do Sol (milhões de km), gravidade (m/s²), temperatura (°C), luas
const PLANETS = [
  ['Mercúrio', 'Mercury', 0, 4879, 57.9, 3.7, 167, 0], ['Vênus', 'Venus', 0, 12104, 108.2, 8.9, 464, 0], ['Terra', 'Earth', 0, 12756, 149.6, 9.8, 15, 1], ['Marte', 'Mars', 0, 6792, 228, 3.7, -65, 2],
  ['Júpiter', 'Jupiter', 1, 142984, 778.5, 23.1, -110, 95], ['Saturno', 'Saturn', 1, 120536, 1432, 9, -140, 274], ['Urano', 'Uranus', 2, 51118, 2867, 8.7, -195, 28], ['Netuno', 'Neptune', 2, 49528, 4515, 11, -200, 16],
];
const KIND = [['Rochoso', 'Rocky'], ['Gigante gasoso', 'Gas giant'], ['Gigante de gelo', 'Ice giant']];
// NASA: pouso, horas na superfície, amostras trazidas (kg)
const APOLLO = [['Apollo 11', '1969-07-20', 21.6, 21.5], ['Apollo 12', '1969-11-19', 31.5, 34.3], ['Apollo 14', '1971-02-05', 33.5, 42.3], ['Apollo 15', '1971-07-30', 66.9, 77.3], ['Apollo 16', '1972-04-21', 71, 95.7], ['Apollo 17', '1972-12-11', 75, 110.5]];
const CITIES = [['Reykjavík', 'Reykjavik', 64.15], ['Londres', 'London', 51.51], ['Nova York', 'New York', 40.71], ['Tóquio', 'Tokyo', 35.68], ['Manaus', 'Manaus', -3.12], ['São Paulo', 'São Paulo', -23.55], ['Cidade do Cabo', 'Cape Town', -33.92], ['Ushuaia', 'Ushuaia', -54.8]];
const MONTHS = [['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'], ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']];
const STARTS = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334, 365];

/** Horas de sol num dia (1 a 365) e latitude: a conta clássica, com o Sol a -0,833°. */
export function daylight(day, lat) {
  const R = Math.PI / 180;
  const g = ((2 * Math.PI) / 365) * (day - 1);
  const dec = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  const c = (Math.sin(-0.833 * R) - Math.sin(lat * R) * Math.sin(dec)) / (Math.cos(lat * R) * Math.cos(dec));
  return (Math.acos(Math.min(1, Math.max(-1, c))) / R / 15) * 2;
}
const monthly = (m, lat) => {
  let sum = 0;
  for (let d = STARTS[m]; d < STARTS[m + 1]; d++) sum += daylight(d + 1, lat);
  return Math.round((sum / (STARTS[m + 1] - STARTS[m])) * 10) / 10;
};
/** Parte iluminada da Lua (0 a 100) num dia contado de 1970. */
export function moonLight(day) {
  const R = Math.PI / 180;
  const d = day + 0.5 - 10957.5; // dias desde J2000
  const e = (297.8501921 + 12.19074912 * d) * R; // elongação
  const s = (357.5291092 + 0.98560028 * d) * R;
  const m = (134.9633964 + 13.06499295 * d) * R;
  const i = Math.PI - e - (6.289 * Math.sin(m) - 2.1 * Math.sin(s) + 1.274 * Math.sin(2 * e - m) + 0.658 * Math.sin(2 * e)) * R;
  return Math.round(((1 + Math.cos(i)) / 2) * 1000) / 10;
}
function primes(n) {
  const out = [2];
  for (let v = 3; out.length < n; v += 2) if (out.every((p) => p * p > v || v % p)) out.push(v);
  return out;
}
const TEXT = [
  'o kata desenha com formas simples num grid quadrados circulos e triangulos que giram trocam de cor e se encaixam cada numero vira uma peca cada peca vira um desenho e o desenho inteiro se mexe junto como uma parede de azulejos numa praca de sao paulo',
  'kata draws with simple shapes on a grid squares circles and triangles that spin swap colors and lock together every number becomes a piece every piece becomes a drawing and the whole drawing moves together like a wall of tiles in a square in the city',
];

const text = (name) => ({ name, type: 'text' });
const num = (name) => ({ name, type: 'num' });
const date = (name) => ({ name, type: 'date' });

// name: nome no menu e título da peça. source: de onde vem, embaixo da peça.
/** Pi pela fórmula de Machin, em inteiros grandes. */
let pi = null;
function digitsOfPi(n) {
  if (pi) return pi;
  const one = 10n ** BigInt(n + 10);
  const arc = (x) => {
    let [sum, term, k, sign] = [0n, one / x, 1n, 1n];
    while (term) (sum += (sign * term) / k), (term /= x * x), (k += 2n), (sign = -sign);
    return sum;
  };
  pi = [...String(4n * (4n * arc(5n) - arc(239n)))].slice(0, n).map(Number);
  return pi;
}

export const SAMPLES = {
  states: {
    name: ['Estados do Brasil', 'Brazilian states'], title: ['Onde mora o Brasil', 'Where Brazil lives'], sub: ['Habitantes por estado em 2022', 'People per state in 2022'], source: ['IBGE, Censo 2022', 'IBGE, 2022 Census'],
    make: (e) => ({ cols: [text(e ? 'State' : 'Estado'), text('UF'), text(e ? 'Region' : 'Região'), num(e ? 'People' : 'Habitantes'), num(e ? 'Area km²' : 'Área km²'), num(e ? 'People per km²' : 'Habitantes por km²')], rows: STATES.map(([uf, n, r, p, a]) => [n, uf, e ? REGION_EN[r] : r, +p, +a, Math.round((p / a) * 10) / 10]) }),
  },
  planets: {
    name: ['Planetas', 'Planets'], title: ['Oito mundos', 'Eight worlds'], sub: ['Diâmetro dos planetas, em km', 'Planet diameters, in km'], source: ['NASA, Planetary Fact Sheet', 'NASA, Planetary Fact Sheet'],
    make: (e) => ({ cols: [text(e ? 'Planet' : 'Planeta'), text(e ? 'Kind' : 'Tipo'), num(e ? 'Diameter' : 'Diâmetro'), num(e ? 'Distance from the Sun' : 'Distância do Sol'), num(e ? 'Gravity' : 'Gravidade'), num(e ? 'Temperature' : 'Temperatura'), num(e ? 'Moons' : 'Luas')], rows: PLANETS.map(([p, q, k, ...v]) => [e ? q : p, KIND[k][e ? 1 : 0], ...v]) }),
  },
  months: {
    name: ['Luz do dia, por mês', 'Daylight by month'], title: ['Quanto dura o dia', 'How long a day lasts'], sub: ['Horas de luz por dia, média do mês', 'Hours of light per day, monthly average'], source: ['Calculado pela posição do Sol', 'Worked out from the position of the Sun'],
    make: (e) => {
      const pick = [0, 2, 4, 5].map((i) => CITIES[i]);
      return { cols: [text(e ? 'Month' : 'Mês'), ...pick.map((c) => num(c[e ? 1 : 0]))], rows: MONTHS[e ? 1 : 0].map((m, i) => [m, ...pick.map((c) => monthly(i, c[2]))]) };
    },
  },
  cities: {
    name: ['Luz do dia, por cidade', 'Daylight by city'], title: ['Corrida da luz', 'The race for light'], sub: ['Horas de luz por dia em cada cidade', 'Hours of light per day in each city'], source: ['Calculado pela posição do Sol', 'Worked out from the position of the Sun'],
    make: (e) => ({ cols: [text(e ? 'City' : 'Cidade'), ...MONTHS[e ? 1 : 0].map(num)], rows: CITIES.map((c) => [c[e ? 1 : 0], ...MONTHS[0].map((_, i) => monthly(i, c[2]))]) }),
  },
  world: {
    name: ['Luz no mundo todo', 'Light around the world'], title: ['O ano da luz', 'A year of light'], sub: ['Horas de luz do norte ao sul, de janeiro a dezembro', 'Hours of light from north to south, January to December'], source: ['Calculado pela posição do Sol', 'Worked out from the position of the Sun'],
    make: (e) => ({ cols: [text('Latitude'), ...Array.from({ length: 24 }, (_, i) => num(MONTHS[e ? 1 : 0][i >> 1] + (i % 2 ? ' 15' : ' 1')))], rows: Array.from({ length: 17 }, (_, r) => 80 - r * 10).map((lat) => [lat ? `${Math.abs(lat)}° ${lat > 0 ? 'N' : 'S'}` : e ? 'Equator' : 'Equador', ...Array.from({ length: 24 }, (_, i) => Math.round(daylight(STARTS[i >> 1] + (i % 2 ? 15 : 1), lat) * 10) / 10)]) }),
  },
  moon: {
    name: ['A Lua em 2027', 'The Moon in 2027'], title: ['A Lua em 2027', 'The Moon in 2027'], sub: ['Quanto da Lua está aceso em cada dia', 'How much of the Moon is lit each day'], source: ['Calculado pela posição da Lua', 'Worked out from the position of the Moon'],
    make: (e) => ({ cols: [date(e ? 'Day' : 'Dia'), num(e ? 'Lit %' : 'Aceso %')], rows: Array.from({ length: 365 }, (_, i) => [isoOf(20819 + i), moonLight(20819 + i)]) }),
  },
  apollo: {
    name: ['Pousos na Lua', 'Moon landings'], title: ['Seis visitas à Lua', 'Six visits to the Moon'], sub: ['Horas que cada missão ficou no chão', 'Hours each mission spent on the ground'], source: ['NASA', 'NASA'],
    make: (e) => ({ cols: [text(e ? 'Mission' : 'Missão'), date(e ? 'Landing' : 'Pouso'), num(e ? 'Hours on the Moon' : 'Horas na Lua'), num(e ? 'Rocks kg' : 'Pedras kg')], rows: APOLLO.map((r) => [...r]) }),
  },
  primes: {
    name: ['Números primos', 'Prime numbers'], title: ['Dois mil primos', 'Two thousand primes'], sub: ['A distância de cada primo até o próximo', 'The distance from each prime to the next'], source: ['Calculado aqui', 'Worked out here'],
    make: (e) => {
      const p = primes(2004).slice(3);
      return { cols: [text(e ? 'Prime' : 'Primo'), text(e ? 'Last digit' : 'Final'), num(e ? 'Distance to the next' : 'Distância até o próximo'), num(e ? 'Digits added up' : 'Soma dos dígitos')], rows: p.slice(0, 2000).map((v, i) => [String(v), (e ? 'Ends in ' : 'Final ') + (v % 10), p[i + 1] - v, [...String(v)].reduce((a, b) => a + +b, 0)]) };
    },
  },
  letters: {
    name: ['Letras vizinhas', 'Letter pairs'], title: ['Quem anda com quem', 'Who sits next to whom'], sub: ['Letras que aparecem juntas num texto', 'Letters that show up side by side in a text'], source: ['Contado num texto do Kata', 'Counted in a text by Kata'],
    make: (e) => {
      const count = new Map();
      for (const w of TEXT[e ? 1 : 0].split(' ')) for (let i = 1; i < w.length; i++) if (w[i] !== w[i - 1]) count.set(w[i - 1] + w[i], (count.get(w[i - 1] + w[i]) || 0) + 1);
      return { cols: [text(e ? 'Letter' : 'Letra'), text(e ? 'Next letter' : 'Letra seguinte'), num(e ? 'Times' : 'Vezes')], rows: [...count].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, 42).map(([k, v]) => [k[0].toUpperCase(), k[1].toUpperCase(), v]) };
    },
  },
  pi: {
    name: ['Dígitos de pi', 'Digits of pi'], title: ['Pi em pedaços', 'Pi in pieces'], sub: ['Cada dígito diz em quantos pedaços o quadro se parte', 'Each digit says how many pieces a frame splits into'], source: ['Calculado aqui', 'Calculated here'],
    make: (e) => ({ cols: [text(e ? 'Place' : 'Casa'), num(e ? 'Digit' : 'Dígito')], rows: digitsOfPi(1200).map((d, i) => [String(i + 1), d]) }),
  },
  multiples: {
    name: ['Múltiplos até 100', 'Multiples up to 100'], title: ['De 1 a 100', 'From 1 to 100'], sub: ['Quais números dividem por 2, 3 e 5', 'Which numbers divide by 2, 3 and 5'], source: ['Calculado aqui', 'Worked out here'],
    make: (e) => ({ cols: [text(e ? 'Number' : 'Número'), ...[2, 3, 5].map((n) => num((e ? 'By ' : 'Por ') + n))], rows: Array.from({ length: 100 }, (_, i) => [String(i + 1), ...[2, 3, 5].map((n) => ((i + 1) % n ? 0 : 1))]) }),
  },
};
export const sampleTable = (id, lang) => {
  const s = SAMPLES[id] || SAMPLES.states;
  const e = lang === 'en' ? 1 : 0;
  return { ...s.make(e), title: s.title[e], sub: s.sub[e], source: s.source[e], cut: 0 };
};
