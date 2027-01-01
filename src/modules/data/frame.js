// Da tabela pro que o gráfico precisa: quem é nome, quem é grupo, quais colunas
// são valor; soma repetidos, ordena, junta o resto em "Outros".
import { dayOf, isoOf } from './parse.js';

const LONG = { pt: 'Outros', en: 'Others' };
const uniq = (list) => [...new Set(list)];

const TIME_NAME = /^(anos?|years?|m[êe]s|meses|months?|datas?|dates?|dias?|days?|semanas?|weeks?|trimestres?|quarters?|per[íi]odos?|periods?|safra|年|月|年度|年月|日付|日|週|四半期|時期|期間)$/i;
const told = new WeakMap();
/** O que dá pra saber de cada coluna de texto da tabela da pessoa: quantos nomes, se é tempo, se é comentário. */
function readCols(table) {
  if (told.has(table)) return told.get(table);
  const list = table.cols.map((c, i) => {
    if (c.type === 'num') return null;
    const all = table.rows.map((r) => r[i]).filter((v) => v != null && String(v).trim() !== '');
    const kinds = [...new Set(all.map(String))];
    const long = kinds.reduce((a, v) => a + v.length, 0) / (kinds.length || 1);
    return {
      n: kinds.length,
      thin: all.length < table.rows.length * 0.7, // quase vazia
      note: long > 32 || kinds.some((v) => v.length > 90), // comentário solto
      once: kinds.length === all.length, // cada linha com o seu
      time: c.type === 'date' || TIME_NAME.test(String(c.name).trim()) || areaOfTime(kinds),
    };
  });
  told.set(table, list);
  return list;
}
/** Nome e grupo da tabela da pessoa: o tempo vira nome, e coluna quase vazia ou comentário nunca vira cor. */
function guess(table, texts, dates) {
  const info = readCols(table);
  const words = [...texts, ...dates].sort((a, b) => a - b);
  const first = texts.find((i) => !info[i].thin && !info[i].note) ?? texts[0] ?? dates[0] ?? -1;
  const time = words.find((i) => info[i].time && !info[i].thin && info[i].n > 1) ?? -1;
  const name = time >= 0 && first >= 0 && !info[first].time && !info[first].once ? time : first;
  const group = (now) => words.find((i) => {
    const c = info[i];
    if (i === now || c.thin || c.note || c.n < 2 || c.n > 8 || c.n >= table.rows.length * 0.7) return false;
    return !c.time || (info[now]?.time && c.n <= 6);
  }) ?? -1;
  return { name, group };
}

/** Papéis das colunas. map: { name, group, vals } em números de coluna; -1 = automático, -2 = nenhum. */
const SPOT = /^(lat|lon|lng|long|latitude|longitude|緯度|経度)\.?$/i;
export function rolesOf(table, map = {}) {
  const { cols, rows } = table;
  const of = (t) => cols.map((c, i) => (c.type === t ? i : -1)).filter((i) => i >= 0);
  const [nums, texts, dates] = [of('num'), of('text'), of('date')];
  const ok = (i) => Number.isInteger(i) && i >= 0 && i < cols.length;
  const own = table.own ? guess(table, texts, dates) : null;
  let name = ok(map.name) ? map.name : own ? own.name : texts[0] ?? dates[0] ?? -1;
  let group = -1;
  if (ok(map.group)) group = map.group;
  else if (map.group !== -2 && own) group = own.group(name);
  else if (map.group !== -2) {
    // grupo: coluna de texto que se repete, com poucas opções
    group = texts.find((i) => i !== name && ((n) => n > 1 && n <= 48 && n < rows.length * 0.7)(new Set(rows.map((r) => r[i])).size)) ?? -1;
  }
  if (group === name) group = -1;
  let vals = (map.vals || []).filter((i) => ok(i) && cols[i].type === 'num');
  if (!vals.length) {
    vals = nums.filter((i) => i !== name && i !== group);
    // latitude não é medida, e coluna de apoio (habitantes) não se soma com a principal
    const main = vals.filter((i) => !cols[i].side && !(nums.length > 1 && SPOT.test(String(cols[i].name).trim())));
    if (main.length && !map.all) vals = main;
  }
  const when = ok(map.name) && cols[map.name].type === 'date' ? map.name : dates[0] ?? -1;
  return { name, group, vals, when, nums, texts, dates };
}

const join = (kind) => (list) => {
  const v = list.filter((x) => x != null);
  if (kind === 'count') return list.length;
  if (!v.length) return null;
  const sum = v.reduce((a, b) => a + b, 0);
  return kind === 'mean' ? sum / v.length : kind === 'max' ? v.reduce((a, b) => Math.max(a, b)) : sum;
};

const MONTHS = 'jan|fev|feb|mar|abr|apr|mai|may|jun|jul|ago|aug|set|sep|sept|out|oct|nov|dez|dec|janeiro|january|fevereiro|february|março|march|abril|april|maio|junho|june|julho|july|agosto|august|setembro|september|outubro|october|novembro|november|dezembro|december';
const PERIOD = new RegExp(`^(?:(?:19|20)\\d\\d|\\d{4}-\\d\\d(?:-\\d\\d)?|\\d{1,2}[/.-]\\d{1,2}(?:[/.-]\\d{2,4})?|(?:\\d{1,2}(?: de)? )?(?:${MONTHS})\\.?(?:[ /-]+(?:de )?\\d{1,4})?|(?:semana|week|dia|day|mês|month|sem|q|t)\\.? ?\\d{1,3}(?:[ /-]\\d{2,4})?|\\d{1,2}(?::00|h|時)|\\d{1,2}[月日](?:\\d{1,2}日)?)$`, 'i');
/** As colunas são dias, meses ou anos? Então o valor de cada nome é a soma delas, e não só a primeira. */
export const areaOfTime = (names) => names.length > 1 && names.every((n) => PERIOD.test(String(n).trim()));
/** Gráfico de um valor por nome, tabela com várias colunas: como elas viram um número só. */
export function acrossOf(cols, vals, how = 'auto') {
  if (vals.length < 2) return 'first';
  return how === 'auto' ? (vals.every((c) => cols[c].part) || areaOfTime(vals.map((c) => cols[c].name)) ? 'sum' : 'first') : how;
}
const ACROSS = { sum: ['Soma', 'Sum'], mean: ['Média', 'Average'], max: ['Maior', 'Highest'] };

/**
 * @param {object} table  { cols, rows }
 * @param {object} o      { map, agg, sort, top, lang, wide, pivot }
 *   wide: quantas colunas de valor o gráfico usa (1 = só a primeira)
 *   pivot: o grupo vira série (uma cor por grupo)
 */
export function frameOf(table, o = {}) {
  const lang = o.lang === 'en' ? 'en' : 'pt';
  const roles = rolesOf(table, o.map);
  let { cols, rows } = table;
  const { name, group } = roles;
  let vals = roles.vals;
  if (!o.map?.vals?.length && vals.length > 1) {
    // habitantes e km² não cabem na mesma régua: só ficam colunas de tamanho parecido
    const top = (c) => rows.reduce((a, r) => Math.max(a, Math.abs(r[c] || 0)), 0) || 1;
    const first = top(vals[0]);
    vals = vals.filter((c) => ((q) => q > 0.1 && q < 10)(top(c) / first));
  }
  let merged = null;
  const across = o.wide === 1 || (o.pivot && group >= 0) ? acrossOf(cols, vals, o.across) : 'first';
  if (across !== 'first' && o.agg !== 'count') {
    const c = cols.length;
    const one = join(across);
    merged = { how: across, n: vals.length };
    rows = rows.map((r) => [...r.slice(0, c), one(vals.map((v) => r[v]))]);
    cols = [...cols, { name: ACROSS[across][lang === 'en' ? 1 : 0], type: 'num' }];
    vals = [c];
  }
  // série que não cabe nunca some calada: no empilhado vira "Outros", no resto a legenda avisa
  const all = vals.length;
  const wide = o.wide || 60;
  if (o.rest && wide > 1 && all > wide && !(o.pivot && group >= 0)) {
    const heavy = (c) => rows.reduce((a, r) => a + Math.abs(r[c] || 0), 0);
    const keep = new Set([...vals].sort((a, b) => heavy(b) - heavy(a)).slice(0, wide - 1));
    const loose = vals.filter((c) => !keep.has(c));
    const c = cols.length;
    rows = rows.map((r) => [...r.slice(0, c), join('sum')(loose.map((v) => r[v]))]);
    cols = [...cols, { name: `${LONG[lang]} (${loose.length})`, type: 'num' }];
    vals = [...vals.filter((v) => keep.has(v)), c];
  }
  const cutCols = wide > 1 && vals.length > wide ? { shown: wide, all } : null;
  vals = vals.slice(0, wide);
  const label = (r, i) => (name < 0 ? String(i + 1) : r[name] == null || r[name] === '' ? '–' : String(r[name]));
  // sem coluna de número: conta quantas vezes cada nome aparece
  const counting = !vals.length || o.agg === 'count';
  const agg = join(counting ? 'count' : o.agg);
  const keys = [];
  const at = new Map();
  const bins = [];
  rows.forEach((r, i) => {
    const k = label(r, i);
    let n = at.get(k);
    if (n === undefined) at.set(k, (n = keys.push(k) - 1)), bins.push([]);
    bins[n].push(i);
  });
  let series;
  let groups = null;
  // o mesmo nome em vários grupos (Jan em três bairros): somar tudo num só esconderia
  // o grupo. Quem desenha várias séries ganha uma por grupo; quem desenha uma só fica
  // com o total, sem dizer que ele é de um grupo.
  const mixed = group >= 0 && name >= 0 && bins.some((b) => b.length > 1 && b.some((i) => rows[i][group] !== rows[b[0]][group]));
  const pivot = group >= 0 && (o.pivot || (mixed && o.wide !== 1 && (!o.keep || o.spread)));
  if (pivot) {
    const gs = uniq(rows.map((r) => r[group] || '–'));
    series = gs.map((g) => ({ name: String(g), vals: bins.map((b) => {
      const mine = b.filter((i) => (rows[i][group] || '–') === g);
      return mine.length ? agg(mine.map((i) => (counting ? 1 : rows[i][vals[0]]))) : null;
    }) }));
    if (series.length > 12) {
      // as maiores ficam; o resto vira uma só
      const total = (s) => s.vals.reduce((a, b) => a + Math.abs(b || 0), 0);
      const keep = new Set([...series].sort((a, b) => total(b) - total(a)).slice(0, 11));
      const rest = series.filter((s) => !keep.has(s));
      series = [...series.filter((s) => keep.has(s)), { name: LONG[lang], vals: keys.map((_, i) => join('sum')(rest.map((s) => s.vals[i]))) }];
    }
  } else {
    const list = counting ? [-1] : vals;
    series = list.map((c) => ({ name: c < 0 ? (lang === 'pt' ? 'Quantidade' : 'Count') : cols[c].name, vals: bins.map((b) => agg(b.map((i) => (c < 0 ? 1 : rows[i][c])))) }));
    if (group >= 0 && !mixed) groups = bins.map((b) => String(rows[b[0]][group] || '–'));
  }
  let order = keys.map((_, i) => i);
  const size = (i) => Math.abs(series.reduce((a, s) => a + (s.vals[i] || 0), 0));
  const top = Math.max(1, o.top || 1e9);
  let others = null;
  if (order.length > top) {
    const big = [...order].sort((a, b) => size(b) - size(a));
    const keep = new Set(big.slice(0, top));
    const rest = order.filter((i) => !keep.has(i));
    order = order.filter((i) => keep.has(i));
    if (o.others) others = { n: rest.length, vals: series.map((s) => join(o.agg === 'mean' ? 'mean' : 'sum')(rest.map((i) => s.vals[i]))) };
  }
  const text = (a, b) => keys[a].localeCompare(keys[b], lang, { numeric: true });
  // com grupos, a ordem é a do total de todos eles, não a do primeiro
  const rank = (i) => (pivot ? (series.some((s) => s.vals[i] != null) ? series.reduce((a, s) => a + (s.vals[i] || 0), 0) : null) : series[0].vals[i]);
  if (o.sort === 'down') order.sort((a, b) => (rank(b) ?? -Infinity) - (rank(a) ?? -Infinity));
  else if (o.sort === 'up') order.sort((a, b) => (rank(a) ?? Infinity) - (rank(b) ?? Infinity));
  else if (o.sort === 'az') order.sort(text);
  else if (name >= 0 && cols[name].type === 'date') order.sort((a, b) => (keys[a] < keys[b] ? -1 : 1));
  const f = {
    names: order.map((i) => keys[i]),
    series: series.map((s, i) => ({ name: s.name, ci: i, vals: order.map((k) => s.vals[k]) })),
    groups: groups && order.map((i) => groups[i]),
    groupNames: groups ? uniq(groups) : [],
    dated: name >= 0 && cols[name].type === 'date',
    nameCol: name < 0 ? '' : cols[name].name,
    roles,
    counting,
    hidden: keys.length - order.length,
    merged,
    cutCols,
    pivot,
    measure: counting || merged ? '' : cols[vals[0]]?.name || '',
  };
  if (others) {
    f.names.push(`${LONG[lang]} (${others.n})`);
    f.series.forEach((s, i) => s.vals.push(others.vals[i]));
    f.groups?.push(LONG[lang]);
    if (f.groups && !f.groupNames.includes(LONG[lang])) f.groupNames.push(LONG[lang]);
  }
  return f;
}

/** As linhas cruas (dispersão, distribuição): uma por registro. */
export function rawOf(table, o = {}) {
  const roles = rolesOf(table, { ...o.map, all: true });
  const { cols, rows } = table;
  const { name, group, vals } = roles;
  const cut = Math.max(1, Math.ceil(rows.length / (o.most || 6000)));
  const list = rows.filter((_, i) => i % cut === 0).map((r, i) => ({ name: name < 0 ? String(i + 1) : String(r[name] ?? '–'), group: group < 0 ? '' : String(r[group] || '–'), v: vals.map((c) => r[c]) }));
  return { list, groupNames: group < 0 ? [''] : uniq(list.map((r) => r.group)), valNames: vals.map((c) => cols[c].name), roles, thin: cut };
}

/** Pares de → pra, com peso (fluxo, rede, cordas). */
export function linksOf(table, o = {}) {
  const roles = rolesOf(table, o.map);
  const { cols, rows } = table;
  let { name: a, group: b } = roles;
  // na tabela da pessoa, comentário e coluna quase vazia não ligam ninguém
  const info = table.own ? readCols(table) : null;
  if (b < 0) b = roles.texts.find((i) => i !== a && !(info?.[i]?.thin || info?.[i]?.note)) ?? -1;
  if (a < 0 || b < 0) return null;
  // grupo com muitos nomes de um lado só: o fluxo sai do grupo e chega no nome
  const count = (i) => new Set(rows.map((r) => r[i])).size;
  const from = new Set(rows.map((r) => r[a]));
  const shared = rows.some((r) => from.has(r[b]));
  if (!shared && count(a) > count(b)) [a, b] = [b, a];
  const v = roles.vals[0];
  const how = acrossOf(cols, roles.vals, o.across);
  const one = how === 'first' ? (r) => r[v] : (r) => join(how)(roles.vals.map((c) => r[c]));
  const sum = new Map();
  for (const r of rows) {
    const k = `${r[a] || '–'}\u0001${r[b] || '–'}`;
    sum.set(k, (sum.get(k) || 0) + (v === undefined || o.agg === 'count' ? 1 : Math.max(0, one(r) || 0)));
  }
  let list = [...sum].map(([k, w]) => ({ a: k.split('\u0001')[0], b: k.split('\u0001')[1], w })).filter((l) => l.w > 0);
  list.sort((x, y) => y.w - x.w);
  const hidden = Math.max(0, list.length - (o.top || 160));
  list = list.slice(0, o.top || 160);
  return { list, shared, valName: v === undefined ? '' : cols[v].name, hidden, roles };
}

/** Conjuntos: colunas de sim e não, ou a coluna de grupo. Até 3. */
export function setsOf(table, o = {}) {
  const roles = rolesOf(table, o.map);
  const { cols, rows } = table;
  const flag = roles.vals.filter((c) => rows.every((r) => r[c] == null || r[c] === 0 || r[c] === 1));
  let sets = [];
  if (flag.length > 1) sets = flag.slice(0, 3).map((c) => ({ name: cols[c].name, has: new Set(rows.map((r, i) => (r[c] ? i : -1)).filter((i) => i >= 0)) }));
  else if (roles.group >= 0 && roles.name >= 0) {
    const m = new Map();
    for (const r of rows) (m.get(r[roles.group]) || m.set(r[roles.group], new Set()).get(r[roles.group])).add(r[roles.name]);
    sets = [...m].map(([n, has]) => ({ name: String(n), has })).sort((a, b) => b.has.size - a.has.size).slice(0, 3);
  }
  return sets.length > 1 ? sets : null;
}

/** Uma data e um valor por dia. */
export function daysOf(table, o = {}) {
  const roles = rolesOf(table, o.map);
  if (roles.when < 0) return null;
  const v = roles.vals[0];
  const m = new Map();
  for (const r of table.rows) {
    if (!r[roles.when]) continue;
    const d = dayOf(r[roles.when]);
    const g = m.get(d) || m.set(d, { v: [], names: [] }).get(d);
    g.v.push(v === undefined ? 1 : r[v]);
    if (roles.name >= 0 && roles.name !== roles.when) g.names.push(String(r[roles.name]));
  }
  const agg = join(v === undefined ? 'count' : o.agg);
  const days = [...m].map(([d, g]) => ({ d, iso: isoOf(d), v: agg(g.v), names: g.names })).sort((a, b) => a.d - b.d);
  return days.length ? { days, valName: v === undefined ? '' : table.cols[v].name, roles } : null;
}

// ---- mapas de blocos: uma peça por estado --------------------------------
const BR = 'RR20 AP40 AM21 PA31 MA41 CE51 RN61 AC12 RO22 TO32 PI42 PE52 PB62 MT23 DF33 BA43 SE53 AL63 MS24 GO34 MG44 ES54 SP35 RJ45 PR36 SC46 RS37';
const BR_NAMES = 'RR Roraima|AP Amapá|AM Amazonas|PA Pará|MA Maranhão|CE Ceará|RN Rio Grande do Norte|AC Acre|RO Rondônia|TO Tocantins|PI Piauí|PE Pernambuco|PB Paraíba|MT Mato Grosso|DF Distrito Federal|BA Bahia|SE Sergipe|AL Alagoas|MS Mato Grosso do Sul|GO Goiás|MG Minas Gerais|ES Espírito Santo|SP São Paulo|RJ Rio de Janeiro|PR Paraná|SC Santa Catarina|RS Rio Grande do Sul';
const US = 'AK0,0 ME11,0 VT10,1 NH11,1 WA1,2 ID2,2 MT3,2 ND4,2 MN5,2 IL6,2 WI7,2 MI8,2 NY9,2 RI10,2 MA11,2 OR1,3 NV2,3 WY3,3 SD4,3 IA5,3 IN6,3 OH7,3 PA8,3 NJ9,3 CT10,3 CA1,4 UT2,4 CO3,4 NE4,4 MO5,4 KY6,4 WV7,4 VA8,4 MD9,4 DE10,4 AZ2,5 NM3,5 KS4,5 AR5,5 TN6,5 NC7,5 SC8,5 DC9,5 OK4,6 LA5,6 MS6,6 AL7,6 GA8,6 HI0,7 TX4,7 FL9,7';
const US_NAMES = 'AK Alaska|ME Maine|VT Vermont|NH New Hampshire|WA Washington|ID Idaho|MT Montana|ND North Dakota|MN Minnesota|IL Illinois|WI Wisconsin|MI Michigan|NY New York|RI Rhode Island|MA Massachusetts|OR Oregon|NV Nevada|WY Wyoming|SD South Dakota|IA Iowa|IN Indiana|OH Ohio|PA Pennsylvania|NJ New Jersey|CT Connecticut|CA California|UT Utah|CO Colorado|NE Nebraska|MO Missouri|KY Kentucky|WV West Virginia|VA Virginia|MD Maryland|DE Delaware|AZ Arizona|NM New Mexico|KS Kansas|AR Arkansas|TN Tennessee|NC North Carolina|SC South Carolina|DC District of Columbia|OK Oklahoma|LA Louisiana|MS Mississippi|AL Alabama|GA Georgia|HI Hawaii|TX Texas|FL Florida';
const plain = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z]/gi, '').toLowerCase();
const place = (cells, names) => {
  const at = new Map(cells.split(' ').map((c) => [c.slice(0, 2), c.includes(',') ? c.slice(2).split(',').map(Number) : [+c[2], +c[3]]]));
  const find = new Map(names.split('|').flatMap((l) => [[plain(l.slice(3)), l.slice(0, 2)], [l.slice(0, 2).toLowerCase(), l.slice(0, 2)]]));
  return { at, find, names: new Map(names.split('|').map((l) => [l.slice(0, 2), l.slice(3)])) };
};
export const MAPS = { br: place(BR, BR_NAMES), us: place(US, US_NAMES) };
/** A coluna com nomes de estado, e de qual país. */
export function placesOf(table, o = {}) {
  const roles = rolesOf(table, o.map);
  let best = null;
  for (const c of uniq([roles.name, ...roles.texts].filter((i) => i >= 0)))
    for (const k of ['br', 'us']) {
      const hit = new Set(table.rows.map((r) => MAPS[k].find.get(plain(r[c]))).filter(Boolean)).size;
      if (hit > 2 && hit > (best?.hit || 0)) best = { hit, col: c, map: k };
    }
  if (!best) return null;
  const v = roles.vals[0];
  const bins = new Map();
  for (const r of table.rows) {
    const id = MAPS[best.map].find.get(plain(r[best.col]));
    if (id) (bins.get(id) || bins.set(id, []).get(id)).push(r);
  }
  const agg = join(v === undefined ? 'count' : o.agg);
  const cells = [...MAPS[best.map].at].map(([id, [x, y]]) => {
    const b = bins.get(id);
    return { id, x, y, name: MAPS[best.map].names.get(id), v: b ? agg(b.map((r) => (v === undefined ? 1 : r[v]))) : null, group: b && roles.group >= 0 ? String(b[0][roles.group]) : '' };
  });
  return { cells, map: best.map, valName: v === undefined ? '' : table.cols[v].name, roles, groupNames: roles.group >= 0 ? uniq(cells.map((c) => c.group).filter(Boolean)) : [] };
}
