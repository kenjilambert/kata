// Quais ajustes mudam alguma coisa agora? Em vez de decorar, faz a conta do
// gráfico com o ajuste mexido e compara. O painel só mostra os que mudam.
import { layout } from './layouts.js';
import { OPTS, optOf } from './state.js';
import { partsOf } from './fine.js';

const FIELDS = ['x', 'y', 'w', 'h', 's', 'r', 'r0', 'r1', 'a0', 'a1', 'size', 'rot', 'see', 'c', 'g', 'kind', 'part', 'v', 'z', 't', 'dim', 'solid', 'band', 'pad', 'soft', 'turn', 'shape', 'tall', 'edgeW', 'dots', 'icon'];
export function print(r, all, px = 84) {
  let h = r.marks.length;
  const eat = (v) => {
    if (typeof v === 'number') h = (Math.imul(h, 31) + Math.round(v * 64)) | 0;
    else for (let i = 0; i < v.length; i++) h = (Math.imul(h, 31) + v.charCodeAt(i)) | 0;
  };
  for (const m of r.marks) {
    if (m.key && !all) continue; // a legenda sozinha não conta
    for (const f of FIELDS) if (m[f] != null && m[f] !== false) eat(m[f] === true ? 1 : m[f]);
    if (m.q) m.q.forEach(eat);
    if (m.pal) m.pal.forEach(eat);
    for (const d of [m.data, m.more]) if (d?.length) for (let i = 0, by = Math.max(1, Math.floor(d.length / 900)); i < d.length; i += by) eat(d[i]);
    // pintura ponto a ponto: pinta pequeno e lê as cores, senão o ajuste dela parecia não mudar nada
    if (typeof m.fill === 'function') {
      const z = px / Math.max(m.w, m.h, 1);
      const [w, h2] = [Math.max(8, Math.round(m.w * z)), Math.max(8, Math.round(m.h * z))];
      const data = new Uint8ClampedArray(w * h2 * 4);
      m.fill(data, w, h2);
      for (let i = 0; i < data.length; i += 4) eat(data[i] + data[i + 1] * 3 + data[i + 2] * 7);
    }
    if (typeof m.at === 'function') {
      const n = Math.round(px / 2);
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) eat(m.at((x + 0.5) / n, (y + 0.5) / n) * 8);
    }
    if (m.p) for (const p of m.k === 'loops' ? m.p.flat() : m.p) (eat(p[0]), eat(p[1]));
  }
  return h;
}
/** Do que o gráfico é feito, sem nenhum ajuste fino por cima. */
export function partsNow(q) {
  const rows = q.table.rows;
  const step = Math.ceil(rows.length / 160);
  const table = step > 1 ? { ...q.table, rows: rows.filter((_, i) => i % step === 0) } : q.table;
  try {
    return partsOf(layout({ ...q, table, W: 420, H: 420, measure: (t, s) => String(t).length * s * 0.55, cell: Math.max(56, q.cell || 26), opts: { ...q.opts, aid: 'none', icons: 'none' } }).marks);
  } catch {
    return { body: true, line: true, guide: true, native: false, hits: 1, many: 9, shade: false };
  }
}
/** Os ajustes de cor, símbolo e tamanho, que todo gráfico confere. */
export const LOOK = ['across', 'tones', 'contrast', 'colorCurve', 'from', 'to', 'flip', 'even', 'colorBy2', 'colorBy', 'cell', 'glyphs', 'climb', 'symbolBy', 'symbolCurve', 'steps', 'order', 'warp', 'sizeLo', 'sizeHi', 'turnLo', 'turnHi', 'seeLo', 'seeHi', 'sort', 'top'];
const others = (rule, now) => {
  if (rule === true) return [!now];
  if (typeof rule[0] === 'string') return rule.filter((v) => v !== now).slice(-2);
  const [a, b] = rule;
  return [now + (b - now) * 0.4, a + (now - a) * 0.3, b, a].map((v) => (rule[2] ? Math.round(v / rule[2]) * rule[2] : v)).filter((v) => Math.abs(v - now) > 1e-6);
};
/**
 * @param {object} q { table, chart, opts, map, n, ramp, colors, lang, cell }
 * @param {string[]} keys ajustes a conferir ('cell' também vale)
 * @returns {Set<string>} os que não mudam nada
 */
export function idleOf(q, keys, few = true) {
  const idle = new Set();
  // com ícones escolhidos à mão, trocar `figure` sozinho não muda nada: sem isto a grade se escondia
  // uma amostra da tabela basta, e o painel abre na hora mesmo com milhares de linhas
  const rows = q.table.rows;
  const some = (n) => {
    const step = Math.ceil(rows.length / n);
    return step > 1 ? { ...q.table, rows: rows.filter((_, i) => i % step === 0) } : q.table;
  };
  const table = few ? some(60) : some(160);
  const base = { ...q, table, W: 420, H: 420, measure: (t, s) => String(t).length * s * 0.55, cell: Math.max(56, q.cell || 26), opts: { ...q.opts, aid: 'none', cutLo: 0, cutHi: 1, rough: true } };
  let painted = false;
  const run = (more, cell, all) => {
    const page = layout({ ...base, opts: { ...base.opts, ...more }, cell: cell ?? base.cell });
    painted ||= !page.miss && page.marks.some((m) => typeof m.fill === 'function' || typeof m.at === 'function');
    return page.miss || print(page, all, few ? 84 : 480);
  };
  try {
    const first = run({});
    if (typeof first === 'string') return idle; // sem desenho não dá pra saber o que muda
    const S = { opts: q.opts, chart: q.chart };
    const whole = keys.includes('legend') ? run({}, undefined, true) : 0;
    for (const k of keys) {
      if (k === 'legend') {
        if (run({ legend: !optOf(S, k) }, undefined, true) === whole) idle.add(k);
        continue;
      }
      const list = k === 'top' ? [2, 5] : k === 'cell' ? [0] : others(OPTS[k], optOf(S, k));
      if (!list.some((v) => (k === 'cell' ? run({}, base.cell * 1.7) : run(k === 'figure' ? { figure: v, figs: null } : { [k]: v })) !== first)) idle.add(k);
    }
  } catch {
    idle.clear(); // na dúvida, mostra tudo
  }
  // poucas linhas podem esconder um ajuste que mexe em muitas: confere só esses com mais
  const doubt = few && (rows.length > 60 || painted) ? [...idle].filter((k) => !LOOK.includes(k)) : [];
  if (!doubt.length) return idle;
  const sure = idleOf(q, doubt, false);
  return new Set([...idle].filter((k) => LOOK.includes(k) || sure.has(k)));
}
