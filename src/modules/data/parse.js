// Lê os dados da pessoa: colado de planilha, CSV, TSV, JSON ou Excel. Tudo
// vira a mesma tabela: { cols: [{ name, type }], rows: [[célula]] }, com número
// como número, data como texto ISO e o resto como texto. Nada sai do aparelho.
export const MAX_ROWS = 20000;
export const MAX_COLS = 60;
export const MAX_TEXT = 700000; // o que cabe no histórico sem pesar

const DAY = 86400000;
const pad = (n) => String(n).padStart(2, '0');
const blank = (v) => v == null || /^(\s*|-|–|n\/?a|null|nan|nd|#n\/a)$/i.test(String(v));
const bare = (s) => String(s).replace(/[\s\u00a0\u202f']/g, '').replace(/^(R\$|US\$|A\$|[$€£¥])|(R\$|[$€£¥%‰])$/gi, '').replace(/^\((.*)\)$/, '-$1').replace(/^−/, '-');

/** Como a coluna escreve os números: 'comma' (1.234,5), 'dot' (1,234.5) ou null. */
export function numberStyle(list, { lang = 'pt', delimiter = '' } = {}) {
  let comma = 0;
  let dot = 0;
  let threeDot = 0;
  let threeComma = 0;
  for (const raw of list) {
    const s = bare(raw);
    if (!/^[-+]?[\d.,]*\d(e[-+]?\d+)?$/i.test(s)) return null;
    const c = s.lastIndexOf(',');
    const d = s.lastIndexOf('.');
    if (c >= 0 && d >= 0) c > d ? comma++ : dot++;
    else if (c >= 0) {
      if (/^[-+]?[1-9]\d{0,2}(,\d{3})+$/.test(s)) (s.match(/,/g).length > 1 ? dot++ : threeComma++);
      else if (s.indexOf(',') !== c) return null;
      else comma++;
    } else if (d >= 0) {
      if (/^[-+]?[1-9]\d{0,2}(\.\d{3})+$/.test(s)) (s.match(/\./g).length > 1 ? comma++ : threeDot++);
      else if (s.indexOf('.') !== d) return null;
      else dot++;
    }
  }
  if (comma && dot) return null;
  if (comma) return 'comma';
  if (dot) return 'dot';
  // só "1.234" ou só "1,234": milhar no jeito de escrever da língua. Num CSV
  // de vírgula o ponto é sempre decimal
  if (threeDot) return lang === 'pt' && delimiter !== ',' ? 'comma' : 'dot';
  if (threeComma) return lang === 'pt' ? 'comma' : 'dot';
  return 'dot';
}
export function toNumber(raw, style = 'dot') {
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : null;
  if (blank(raw)) return null;
  const s = bare(raw);
  const v = Number(style === 'comma' ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, ''));
  return Number.isFinite(v) ? v : null;
}

const iso = (y, m, d) => {
  const t = new Date(Date.UTC(y, m - 1, d));
  return m >= 1 && m <= 12 && t.getUTCDate() === d && t.getUTCMonth() === m - 1 && y > 0 ? `${String(y).padStart(4, '0')}-${pad(m)}-${pad(d)}` : null;
};
/** A coluna inteira em datas ISO, ou null se não for uma coluna de datas. */
export function toDates(list, lang = 'pt') {
  const parts = [];
  let first = 0;
  let second = 0;
  for (const raw of list) {
    if (blank(raw)) {
      parts.push(null);
      continue;
    }
    const s = String(raw).trim();
    let m = s.match(/^(\d{4})[-/.](\d{1,2})(?:[-/.](\d{1,2}))?(?:[T ]\d.*)?$/);
    if (m) {
      parts.push([+m[1], +m[2], +(m[3] || 1)]);
      continue;
    }
    m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4}|\d{2})(?:[T ,]+\d.*)?$/);
    if (!m) return null;
    first = Math.max(first, +m[1]);
    second = Math.max(second, +m[2]);
    const y = +m[3];
    parts.push([y < 100 ? y + (y < 70 ? 2000 : 1900) : y, +m[1], +m[2], true]);
  }
  const dayFirst = first > 12 || (second <= 12 && lang === 'pt');
  const out = parts.map((p) => p && (p[3] ? (dayFirst ? iso(p[0], p[2], p[1]) : iso(p[0], p[1], p[2])) : iso(...p)));
  return parts.some((p, i) => p && !out[i]) ? null : out;
}
export const dayOf = (isoDate) => Math.round(Date.parse(isoDate + 'T00:00:00Z') / DAY);
export const isoOf = (day) => new Date(day * DAY).toISOString().slice(0, 10);

/** Linhas e células de um texto separado (respeita aspas). */
export function splitText(text) {
  const src = String(text).replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const head = src.split('\n').filter((l) => l.trim()).slice(0, 12);
  // o separador que aparece igual em mais linhas
  let delimiter = ',';
  let best = 0;
  for (const d of ['\t', ';', '|', ',']) {
    const counts = head.map((l) => l.replace(/"[^"]*"/g, '').split(d).length - 1);
    const least = Math.min(...counts);
    const score = least > 0 ? 100 + least : counts.filter(Boolean).length / counts.length;
    if (score > best + (d === ',' ? 0.5 : 0)) [best, delimiter] = [score, d];
  }
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (src[i + 1] === '"') (cell += '"', i++);
      else quoted = false;
    } else if (c === '"' && !cell.trim()) (quoted = true, cell = '');
    else if (c === delimiter) (row.push(cell.trim()), cell = '');
    else if (c === '\n') (row.push(cell.trim()), rows.push(row), row = [], cell = '');
    else cell += c;
  }
  row.push(cell.trim());
  rows.push(row);
  return { rows: rows.filter((r) => r.some((v) => v !== '')), delimiter };
}

const yearly = (v) => /^(1[5-9]|20|21)\d\d$/.test(String(v).trim());
const numeric = (v) => !blank(v) && (typeof v === 'number' || /^[-+]?[\d.,]*\d(e[-+]?\d+)?$/i.test(bare(v)));
function hasHeader(rows) {
  if (rows.length < 2) return false;
  const [a, ...rest] = rows;
  if (a.some((v) => typeof v === 'string' && /\D/.test(v)) === false) return false;
  const nums = a.map((v, i) => [v, i]).filter(([v]) => numeric(v));
  if (!nums.length) return true;
  // anos como título das colunas
  return nums.every(([v]) => yearly(v)) && nums.some(([, i]) => rest.some((r) => numeric(r[i]) && !yearly(r[i])));
}

/** Tabela a partir de linhas soltas. */
export function tableOf(raw, { lang = 'pt', delimiter = '', header } = {}) {
  let rows = raw.filter((r) => r.some((v) => !blank(v)));
  if (!rows.length) return null;
  const wide = Math.min(MAX_COLS, Math.max(...rows.slice(0, 400).map((r) => r.length)));
  const named = header ?? hasHeader(rows);
  const titles = named ? rows[0] : [];
  if (named) rows = rows.slice(1);
  if (!rows.length) return null;
  const cut = Math.max(0, rows.length - MAX_ROWS);
  rows = rows.slice(0, MAX_ROWS);
  const word = lang === 'pt' ? 'Coluna' : 'Column';
  const used = new Set();
  const cols = [];
  const data = rows.map(() => []);
  for (let c = 0; c < wide; c++) {
    const list = rows.map((r) => r[c]);
    const full = list.filter((v) => !blank(v));
    if (!full.length) continue; // coluna vazia não entra
    let name = String(titles[c] ?? '').trim().slice(0, 80) || `${word} ${c + 1}`;
    for (let n = 2, base = name; used.has(name); n++) name = `${base} ${n}`;
    used.add(name);
    let type = 'text';
    let values = null;
    const style = full.every((v) => typeof v === 'number') ? 'dot' : numberStyle(full.filter((v) => typeof v !== 'number'), { lang, delimiter });
    if (style) {
      // código que começa em zero (CEP, matrícula) continua texto
      if (!full.some((v) => /^0\d/.test(String(v).trim()))) {
        values = list.map((v) => toNumber(v, style));
        type = 'num';
        if (values.every((v) => v == null || (Number.isInteger(v) && v >= 1500 && v <= 2199)) && (/^(anos?|years?|safra)$/i.test(name) || (cols.length === 0 && new Set(full).size === full.length && wide > 1))) {
          type = 'text';
          values = values.map((v) => (v == null ? '' : String(v)));
        }
      }
    } else {
      const dates = toDates(list.map((v) => v ?? ''), lang);
      if (dates) [type, values] = ['date', dates];
    }
    values ||= list.map((v) => (blank(v) ? '' : String(v).trim().slice(0, 120)));
    cols.push({ name, type });
    values.forEach((v, r) => data[r].push(v));
  }
  return cols.length ? { cols, rows: data, cut } : null;
}

const flat = (o, before = '', out = {}) => {
  for (const [k, v] of Object.entries(o)) {
    const name = before ? `${before} ${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v) && !before) flat(v, k, out);
    else out[name] = Array.isArray(v) ? v.join(', ') : typeof v === 'boolean' ? (v ? 1 : 0) : v;
  }
  return out;
};
/** As linhas que há num JSON: lista de objetos, de listas, de números ou { nome: valor }. */
export function rowsOfJson(value) {
  let v = value;
  if (v?.type === 'FeatureCollection' && Array.isArray(v.features)) v = v.features.map((f) => ({ ...f.properties, ...(f.geometry?.type === 'Point' ? { lon: f.geometry.coordinates[0], lat: f.geometry.coordinates[1] } : {}) }));
  if (v && !Array.isArray(v) && typeof v === 'object') {
    const inner = Object.values(v).find((x) => Array.isArray(x) && x.length && typeof x[0] === 'object');
    if (inner) v = inner;
    else {
      const e = Object.entries(v);
      if (e.length && e.every(([, x]) => Array.isArray(x))) {
        const n = Math.max(...e.map(([, x]) => x.length));
        return [e.map(([k]) => k), ...Array.from({ length: n }, (_, i) => e.map(([, x]) => x[i]))]; // colunas
      }
      if (e.length && e.every(([, x]) => x && typeof x === 'object')) v = e.map(([k, x]) => ({ nome: k, ...x }));
      else return e.map(([k, x]) => [k, x]);
    }
  }
  if (!Array.isArray(v) || !v.length) return null;
  if (Array.isArray(v[0])) return v;
  if (typeof v[0] !== 'object') return v.map((x) => [x]);
  const list = v.slice(0, MAX_ROWS + 1).map((o) => flat(o || {}));
  const keys = [...new Set(list.slice(0, 500).flatMap(Object.keys))].slice(0, MAX_COLS);
  return [keys, ...list.map((o) => keys.map((k) => o[k]))];
}

/** Qualquer texto: JSON ou separado. null = não deu pra entender. */
export function readText(text, lang = 'pt') {
  const s = String(text || '').trim();
  if (!s) return null;
  if (/^[[{]/.test(s)) {
    try {
      const rows = rowsOfJson(JSON.parse(s));
      if (rows) return tableOf(rows, { lang, delimiter: ',' });
    } catch {
      /* não é JSON: tenta como texto */
    }
  }
  const { rows, delimiter } = splitText(s);
  // "Café 40" ou "Café: 40", uma por linha, sem separador nenhum
  if (rows.length && rows.every((r) => r.length === 1)) {
    const pairs = rows.map(([l]) => l.match(/^(.*?\S)\s*[:=]?\s+([-+]?[R$€£\s]*[\d.,]*\d\s*%?)$/) || l.match(/^(.*?\S)\s*[:=]\s*(.+)$/));
    if (pairs.every(Boolean)) return tableOf(pairs.map((m) => [m[1], m[2]]), { lang, delimiter });
  }
  return tableOf(rows, { lang, delimiter });
}

/** A tabela num texto só (é o que o histórico e a galeria guardam). */
export function writeTable(table) {
  const safe = (v) => (v == null ? '' : String(v).replace(/[\t\n]/g, ' '));
  const mark = { num: '#', date: '@', text: '' };
  let out = table.cols.map((c) => mark[c.type] + safe(c.name)).join('\t');
  for (const r of table.rows) {
    const line = '\n' + r.map(safe).join('\t');
    if (out.length + line.length > MAX_TEXT) break;
    out += line;
  }
  return out;
}
export function openTable(text) {
  const lines = String(text || '').split('\n');
  if (lines.length < 2) return null;
  const cols = lines[0].split('\t').slice(0, MAX_COLS).map((c) => (c[0] === '#' ? { name: c.slice(1), type: 'num' } : c[0] === '@' ? { name: c.slice(1), type: 'date' } : { name: c, type: 'text' }));
  const rows = lines.slice(1, MAX_ROWS + 1).map((l) => {
    const v = l.split('\t');
    return cols.map((c, i) => (c.type === 'num' ? (v[i] === '' || v[i] == null || !Number.isFinite(+v[i]) ? null : +v[i]) : c.type === 'date' ? (/^\d{4}-\d\d-\d\d$/.test(v[i] || '') ? v[i] : null) : v[i] || ''));
  });
  return { cols, rows, cut: 0, own: true };
}

// ---- Excel ----------------------------------------------------------------
async function unzip(buf) {
  const v = new DataView(buf);
  let end = buf.byteLength - 22;
  while (end >= 0 && v.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) throw new Error('zip');
  const files = new Map();
  let at = v.getUint32(end + 16, true);
  for (let i = v.getUint16(end + 10, true); i > 0; i--) {
    const [method, size, n, x, c, head] = [v.getUint16(at + 10, true), v.getUint32(at + 20, true), v.getUint16(at + 28, true), v.getUint16(at + 30, true), v.getUint16(at + 32, true), v.getUint32(at + 42, true)];
    files.set(new TextDecoder().decode(new Uint8Array(buf, at + 46, n)), { method, size, head });
    at += 46 + n + x + c;
  }
  return async (name) => {
    const f = files.get(name);
    if (!f) return null;
    const from = f.head + 30 + v.getUint16(f.head + 26, true) + v.getUint16(f.head + 28, true);
    const part = new Blob([new Uint8Array(buf, from, f.size)]);
    return new Response(f.method === 8 ? part.stream().pipeThrough(new DecompressionStream('deflate-raw')) : part).text();
  };
}
const tag = (s, name) => [...s.matchAll(new RegExp(`<(?:\\w+:)?${name}(\\s[^>]*?)?(?:/>|>([\\s\\S]*?)</(?:\\w+:)?${name}>)`, 'g'))].map((m) => ({ a: m[1] || '', in: m[2] || '' }));
const attr = (a, name) => a.match(new RegExp(`(?:^|\\s)${name}="([^"]*)"`))?.[1];
const plain = (s) => s.replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d)).replace(/&amp;/g, '&');
const words = (s) => plain(tag(s.replace(/<(?:\w+:)?rPh[\s\S]*?<\/(?:\w+:)?rPh>/g, ''), 't').map((t) => t.in).join(''));

/** As planilhas de um .xlsx: [{ name, table }]. */
export async function readExcel(buf, lang = 'pt') {
  const read = await unzip(buf);
  const book = (await read('xl/workbook.xml')) || '';
  const rels = new Map(tag((await read('xl/_rels/workbook.xml.rels')) || '', 'Relationship').map((r) => [attr(r.a, 'Id'), attr(r.a, 'Target')]));
  const shared = tag((await read('xl/sharedStrings.xml')) || '', 'si').map((s) => words(s.in));
  const styles = (await read('xl/styles.xml')) || '';
  const custom = new Map(tag(styles, 'numFmt').map((f) => [attr(f.a, 'numFmtId'), plain(attr(f.a, 'formatCode') || '')]));
  const dated = tag(tag(styles, 'cellXfs')[0]?.in || '', 'xf').map((x) => {
    const id = attr(x.a, 'numFmtId');
    return (+id >= 14 && +id <= 17) || +id === 22 || /[dy]/i.test((custom.get(id) || '').replace(/"[^"]*"|\[[^\]]*\]|\\./g, ''));
  });
  const from1904 = /date1904="(1|true)"/.test(book);
  const out = [];
  for (const s of tag(book, 'sheet').slice(0, 30)) {
    const target = rels.get(s.a.match(/\br:id="([^"]*)"/)?.[1] || attr(s.a, 'id')) || '';
    const xml = await read(target.startsWith('/') ? target.slice(1) : 'xl/' + target);
    if (!xml) continue;
    const rows = [];
    for (const r of tag(tag(xml, 'sheetData')[0]?.in || '', 'row').slice(0, MAX_ROWS + 1)) {
      const row = [];
      for (const c of tag(r.in, 'c')) {
        const ref = attr(c.a, 'r')?.match(/^[A-Z]+/)?.[0];
        const at = ref ? [...ref].reduce((n, l) => n * 26 + l.charCodeAt(0) - 64, 0) - 1 : row.length;
        if (at >= 400) continue;
        const kind = attr(c.a, 't');
        const val = plain(tag(c.in, 'v')[0]?.in || '');
        row[at] = kind === 's' ? shared[+val] : kind === 'inlineStr' ? words(c.in) : kind === 'str' ? val : kind === 'e' || val === '' ? '' : dated[+(attr(c.a, 's') || 0)] ? isoOf(Math.floor(+val) - 25569 + (from1904 ? 1462 : 0)) : +val;
      }
      rows.push(Array.from(row, (v) => v ?? ''));
    }
    const table = tableOf(rows, { lang });
    if (table) out.push({ name: plain(attr(s.a, 'name') || ''), table });
  }
  return out;
}

/** Um arquivo da pessoa → [{ name, table }]. Vazio = não deu pra ler. */
export async function readFile(file, lang = 'pt') {
  const buf = await file.arrayBuffer();
  const head = new Uint8Array(buf, 0, Math.min(4, buf.byteLength));
  if (head[0] === 0x50 && head[1] === 0x4b) return readExcel(buf, lang);
  let text = new TextDecoder('utf-8').decode(buf);
  if (head[0] === 0xff && head[1] === 0xfe) text = new TextDecoder('utf-16le').decode(buf);
  else if (text.includes('\uFFFD')) text = new TextDecoder('windows-1252').decode(buf); // CSV do Excel antigo
  if (/\u0000/.test(text.slice(0, 4000))) return []; // arquivo que não é texto
  const table = readText(text, lang);
  return table ? [{ name: '', table }] : [];
}
