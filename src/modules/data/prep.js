// O preparo da tabela antes do desenho: filtrar, juntar por período ou por nome,
// completar buraco e mudar a conta (parte do todo, acumulado, variação).
import { dayOf, isoOf } from './parse.js';

export const OPS = { num: ['min', 'max', 'is', 'not'], text: ['has', 'hasnt', 'is', 'not'], date: ['min', 'max', 'is'] };
export const PERIODS = ['none', 'week', 'month', 'quarter', 'year', 'weekday'];
export const JOINS = ['sum', 'mean', 'max', 'min', 'median', 'count', 'each'];
export const COUNTS = ['raw', 'row', 'col', 'run', 'diff', 'change'];
export const GAPS = ['gap', 'zero', 'carry', 'between'];
export const MAX_FILTERS = 8;

const flat = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const add = (list) => list.reduce((a, b) => a + b, 0);

export function joined(kind, list) {
  if (kind === 'count') return list.length;
  const v = list.filter((x) => x != null && Number.isFinite(x));
  if (!v.length) return null;
  if (kind === 'mean') return add(v) / v.length;
  if (kind === 'max') return v.reduce((a, b) => Math.max(a, b));
  if (kind === 'min') return v.reduce((a, b) => Math.min(a, b));
  if (kind === 'median') {
    v.sort((a, b) => a - b);
    const m = v.length >> 1;
    return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
  }
  return add(v);
}

const WEEK = { pt: ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'], en: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] };
const weekday = (iso) => (new Date(iso + 'T00:00:00Z').getUTCDay() + 6) % 7;
/** Primeiro dia do período em que a data cai. */
export function startOf(iso, period) {
  if (period === 'week') return isoOf(dayOf(iso) - weekday(iso));
  if (period === 'month') return iso.slice(0, 7) + '-01';
  if (period === 'quarter') return `${iso.slice(0, 4)}-${String(Math.floor((+iso.slice(5, 7) - 1) / 3) * 3 + 1).padStart(2, '0')}-01`;
  if (period === 'year') return iso.slice(0, 4) + '-01-01';
  return iso;
}

/** Uma linha passa no filtro? Campo vazio não filtra nada. */
export function passes(row, f, cols) {
  const col = cols[f.c];
  if (!col || f.v === '' || f.v == null) return true;
  const x = row[f.c];
  if (col.type === 'num') {
    const v = typeof f.v === 'number' ? f.v : Number(String(f.v).replace(/\s/g, '').replace(/^(-?\d*),(\d+)$/, '$1.$2'));
    if (!Number.isFinite(v)) return true;
    if (x == null) return false;
    return f.op === 'min' ? x >= v : f.op === 'max' ? x <= v : f.op === 'not' ? x !== v : x === v;
  }
  if (col.type === 'date') {
    const v = String(f.v);
    if (x == null) return false;
    // comparar só o que foi escrito: 2024, 2024-03 ou o dia inteiro
    const cut = String(x).slice(0, v.length);
    return f.op === 'min' ? cut >= v : f.op === 'max' ? cut <= v : cut === v;
  }
  const [a, b] = [flat(x), flat(f.v)];
  // vírgula separa opções: sul, norte
  const any = b.split(',').map((t) => t.trim()).filter(Boolean);
  if (f.op === 'has') return any.some((t) => a.includes(t));
  if (f.op === 'hasnt') return !any.some((t) => a.includes(t));
  return f.op === 'not' ? !any.includes(a) : any.includes(a);
}

/**
 * @param {object} table { cols, rows }
 * @param {object} p { filters: [{c, op, v}], period, join, count, gaps, flip }
 * @param {object} roles papéis das colunas (rolesOf)
 */
export function prepare(table, p = {}, roles = {}, lang = 'pt') {
  let { cols, rows } = table;
  const all = rows.length;
  const filters = (p.filters || []).filter((f) => cols[f.c]);
  if (filters.length) rows = rows.filter((r) => filters.every((f) => passes(r, f, cols)));
  const nums = cols.map((c, i) => (c.type === 'num' ? i : -1)).filter((i) => i >= 0);
  const when = roles.when ?? cols.findIndex((c) => c.type === 'date');

  if (p.period && p.period !== 'none' && when >= 0) {
    const join = p.join || 'sum';
    const group = roles.group >= 0 && roles.group !== when ? roles.group : -1;
    const lots = new Map();
    for (const r of rows) {
      if (r[when] == null) continue;
      const k = p.period === 'weekday' ? weekday(r[when]) : startOf(r[when], p.period);
      const key = group >= 0 ? k + '\u0000' + r[group] : String(k);
      if (!lots.has(key)) lots.set(key, { k, r, list: [] });
      lots.get(key).list.push(r);
    }
    const out = [...lots.values()].sort((a, b) => (a.k < b.k ? -1 : a.k > b.k ? 1 : 0));
    rows = out.map(({ k, r, list }) => cols.map((c, i) => (i === when ? (p.period === 'weekday' ? WEEK[lang === 'en' ? 'en' : 'pt'][k] : k) : c.type === 'num' ? joined(join, list.map((q) => q[i])) : i === group ? r[i] : null)));
    if (p.period === 'weekday') cols = cols.map((c, i) => (i === when ? { ...c, type: 'text' } : c));
  } else if (p.join === 'each' && roles.name >= 0) {
    // cada linha é uma coisa: o nome repetido ganha um número
    const seen = new Map();
    const g = roles.group >= 0 && roles.group !== roles.name ? roles.group : -1;
    rows = rows.map((r) => {
      const k = [r[roles.name] ?? '–', ...(g >= 0 && r[g] != null ? [r[g]] : [])].join(', ');
      const n = (seen.get(k) || 0) + 1;
      seen.set(k, n);
      return n > 1 || g >= 0 ? r.map((v, i) => (i === roles.name ? (n > 1 ? `${k} ${n}` : k) : v)) : r;
    });
  } else if (p.join && !['sum', 'mean', 'max', 'count', 'each'].includes(p.join)) {
    // mínimo e mediana não existem no desenho: junta aqui os nomes repetidos
    const name = roles.name;
    if (name >= 0) {
      const lots = new Map();
      for (const r of rows) (lots.get(String(r[name])) || lots.set(String(r[name]), []).get(String(r[name]))).push(r);
      if (lots.size < rows.length) rows = [...lots.values()].map((list) => cols.map((c, i) => (c.type === 'num' ? joined(p.join, list.map((q) => q[i])) : list[0][i])));
    }
  }

  if (p.gaps && p.gaps !== 'gap') {
    rows = rows.map((r) => [...r]);
    for (const c of nums) {
      if (p.gaps === 'zero') for (const r of rows) r[c] ??= 0;
      else {
        let last = -1;
        for (let i = 0; i < rows.length; i++) {
          if (rows[i][c] == null) continue;
          if (last >= 0) for (let j = last + 1; j < i; j++) rows[j][c] = p.gaps === 'carry' ? rows[last][c] : rows[last][c] + ((rows[i][c] - rows[last][c]) * (j - last)) / (i - last);
          last = i;
        }
        if (last >= 0 && p.gaps === 'carry') for (let j = last + 1; j < rows.length; j++) rows[j][c] = rows[last][c];
      }
    }
  }

  let unit = '';
  if (p.count && p.count !== 'raw' && nums.length) {
    const vals = roles.vals?.length ? roles.vals : nums;
    rows = rows.map((r) => [...r]);
    if (p.count === 'row') {
      for (const r of rows) {
        const t = add(vals.map((c) => Math.abs(r[c] || 0)));
        for (const c of vals) if (r[c] != null) r[c] = t ? (r[c] / t) * 100 : 0;
      }
      unit = '%';
    } else for (const c of vals) {
      const raw = rows.map((r) => r[c]);
      if (p.count === 'col') {
        const t = add(raw.map((v) => Math.abs(v || 0)));
        rows.forEach((r) => r[c] != null && (r[c] = t ? (r[c] / t) * 100 : 0));
        unit = '%';
      } else if (p.count === 'run') {
        let s = 0;
        rows.forEach((r) => (r[c] = s += r[c] || 0));
      } else if (p.count === 'diff') rows.forEach((r, i) => (r[c] = i && raw[i] != null && raw[i - 1] != null ? raw[i] - raw[i - 1] : i ? null : 0));
      else {
        const first = raw.find((v) => v);
        rows.forEach((r) => r[c] != null && (r[c] = first ? (r[c] / first - 1) * 100 : 0));
        unit = '%';
      }
    }
  }

  if (p.flip) {
    // linhas viram colunas
    const name = roles.name;
    const vals = roles.vals?.length ? roles.vals : nums;
    const keep = rows.slice(0, 59);
    const head = keep.map((r, i) => (name >= 0 && r[name] != null ? String(r[name]) : String(i + 1)));
    rows = vals.map((c) => [cols[c].name, ...keep.map((r) => r[c])]);
    cols = [{ name: '', type: 'text' }, ...head.map((n) => ({ name: n, type: 'num' }))];
  }
  return { ...table, cols, rows, unit, all };
}
