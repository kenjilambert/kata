// As composições com letra dos presets. Aqui não se desenha nada: cada uma
// devolve uma lista de camadas de texto e de forma, soltas, que a pessoa edita
// uma por uma. Medidas numa peça de altura 1000.
import { newText, newForm, unitOf } from './pieces.js';

export const LAYOUTS = ['free', 'frame', 'number', 'bars', 'band', 'foot', 'stamp', 'tall'];
export const LAYOUT = Object.fromEntries(LAYOUTS.map((id, i) => [id, i]));

const lumOf = (h) => [1, 3, 5].reduce((s, i, k) => s + (parseInt(h.slice(i, i + 2), 16) / 255) * [0.299, 0.587, 0.114][k], 0);
/** Preto ou creme do tema, o que ler melhor em cima da cor. */
export function readable(on, dark, light) {
  return Math.abs(lumOf(on) - lumOf(dark)) >= Math.abs(lumOf(on) - lumOf(light)) ? dark : light;
}
const factParts = (line) => {
  const i = line.indexOf('|');
  return i < 0 ? [line.trim(), ''] : [line.slice(0, i).trim(), line.slice(i + 1).trim()];
};
export const factsOf = (text) => String(text || '').split('\n').map((l) => l.trim()).filter(Boolean).slice(0, 6);
/** Quantas tiras cabem no formato: 6 num cartaz em pé, 2 num banner deitado. */
export const stripCount = (w, h) => Math.max(2, Math.min(12, Math.round((h / w) * 4)));

/**
 * layout: índice em LAYOUTS. asp: largura/altura da peça.
 * T: { name, jp, num, facts, font, jpFont, bars, stamp }. pal: { dark, light }.
 * measure(t): a proporção do texto desenhado.
 * Cada item: { kind, key, t, x, y, zoom, sx, sy, auto, box }. auto = solta em
 * cima da foto, quem chama escolhe a cor pela imagem embaixo de box.
 */
export function posterPieces(layout, asp, T, pal, measure) {
  const h = 1000;
  const w = h * asp;
  const u = Math.min(w, (h * 2) / 3) / 2400;
  const M = 100 * u;
  const { dark, light } = pal;
  const [name, jp, num] = [T.name, T.jp, T.num].map((s) => String(s || '').trim());
  const facts = factsOf(T.facts);
  const out = [];
  const bar = (i) => T.bars[i % T.bars.length] || light;
  const box = (x, y, a, b) => [x / w, y / h, a / w, b / h];
  const spot = (x, y, a, b) => ({ x: ((x + a / 2) / w - 0.5) * 100, y: ((y + b / 2) / h - 0.5) * 100, box: box(x, y, a, b) });
  function rect(color, x, y, a, b) {
    const k = unitOf(asp, 1);
    out.push({ kind: 'form', key: 'bar', t: newForm({ ink: color }), ...spot(x, y, a, b), zoom: 100, sx: (100 * a) / h / k, sy: (100 * b) / h / k });
  }
  // px, py: onde encosta; ax, ay: 0 = esquerda e cima, 1 = direita e baixo
  function put(key, s, ink, px, py, maxW, maxH, ax = 0, ay = 0, more = {}) {
    if (!s || maxW <= 0 || maxH <= 0) return 0;
    const t = newText({ s, font: key === 'jp' ? T.jpFont || 'gothic' : key === 'facts' ? 'mono' : T.font || 'kata', w: key === 'facts' ? 500 : 700, ink: ink || light, ...more });
    const la = measure(t);
    const a = Math.min(maxW, maxH * la);
    const b = a / la;
    out.push({ kind: 'text', key, t, ...spot(px - a * ax, py - b * ay, a, b), zoom: (100 * b) / h / unitOf(asp, la), sx: 100, sy: 100, auto: !ink });
    return a;
  }
  function fact(line, y, bh, color, pad = 110 * u) {
    const [a, b] = factParts(line);
    const ink = readable(color, dark, light);
    const size = Math.min(bh * 0.4, 56 * u);
    put('facts', a, ink, pad, y + bh / 2, (w - pad * 2) * (b ? 0.58 : 1), size, 0, 0.5);
    put('facts', b, ink, w - pad, y + bh / 2, (w - pad * 2) * 0.38, size, 1, 0.5);
  }
  const joined = facts.map((l) => factParts(l).join('  ').trim());

  switch (LAYOUTS[layout]) {
    case 'frame': {
      const m = M * 1.2;
      const foot = h * 0.216;
      rect(light, 0, 0, w, m);
      rect(light, 0, m, m, h - m - foot);
      rect(light, w - m, m, m, h - m - foot);
      rect(light, 0, h - foot, w, foot);
      const side = jp || joined[0];
      put('name', name, dark, m, h - m, (w - m * 2) * (side ? 0.6 : 1), foot - m * 1.9, 0, 1);
      put('jp', jp, dark, w - m, h - m - (joined[0] ? 110 * u : 0), w * 0.28, foot * 0.42, 1, 1);
      put('facts', joined[0], dark, w - m, h - m, w * 0.34, 52 * u, 1, 1);
      break;
    }
    case 'number': {
      const bh = h * 0.13;
      put('num', num, '', M, M, w * 0.62, h * 0.3);
      const c = bar(0);
      const ink = readable(c, dark, light);
      rect(c, 0, h - bh, w, bh);
      const a = put('name', name, ink, M, h - bh / 2, w * 0.42, bh * 0.52, 0, 0.5);
      put('jp', jp, ink, w - M, h - bh / 2, w * 0.24, bh * 0.44, 1, 0.5);
      put('facts', joined.slice(0, 3).join('\n'), ink, M * 1.8 + a, h - bh / 2, w * 0.26, bh * 0.6, 0, 0.5);
      break;
    }
    case 'bars': {
      const n = stripCount(w, h);
      const step = h / n;
      const bh = step * 0.233;
      let k = 0;
      for (let i = 0; i < n; i++) {
        const c = bar(i);
        rect(c, 0, step * (i + 1) - bh, w, bh);
        if (lumOf(c) > 0.12 && facts.length) fact(facts[k++ % facts.length], step * (i + 1) - bh, bh, c);
      }
      const top = step - bh;
      put('name', name, '', w - M, top / 2, w * 0.62, top * 0.52, 1, 0.5);
      put('jp', jp, '', M, top / 2, w * 0.24, top * 0.42, 0, 0.5);
      break;
    }
    case 'band': {
      const bh = h * 0.167;
      const c = bar(0);
      const ink = readable(c, dark, light);
      const line = joined.join('   ');
      const cy = h - bh * (line ? 0.58 : 0.5);
      rect(c, 0, h - bh, w, bh);
      put('name', name, ink, M, cy, w * (jp ? 0.56 : 0.9), bh * 0.5, 0, 0.5);
      put('jp', jp, ink, w - M, line ? cy : h - bh / 2, w * 0.3, bh * 0.5, 1, 0.5);
      put('facts', line, ink, M, h - bh * 0.13, w - M * 2, 46 * u, 0, 1);
      break;
    }
    case 'foot': {
      const bh = 150 * u;
      const rows = facts.length ? facts : ['', ''];
      rows.forEach((l, i) => {
        const y = h - bh * (rows.length - i);
        rect(bar(i), 0, y, w, bh);
        if (l) fact(l, y, bh, bar(i), 60 * u);
      });
      put('name', name, '', M, M, w * (jp ? 0.68 : 0.92), h * 0.17);
      put('jp', jp, '', w - M, M, 300 * u, h * 0.5, 1, 0, { col: true });
      break;
    }
    case 'stamp': {
      const s = 430 * u;
      if (jp) {
        const two = [...jp].length > 1;
        const [a, b] = two ? [s * 1.35, s * 0.66] : [s, s];
        rect(T.stamp, w - M - a, M, a, b);
        put('jp', jp, readable(T.stamp, dark, light), w - M - a / 2, M + b / 2, a * 0.78, b * 0.68, 0.5, 0.5);
      }
      put('name', name, '', M, M, w - M * 2 - (jp ? s * 1.6 : 0), 330 * u);
      put('facts', joined.join('\n'), '', M, h - M, w * 0.66 - M, 108 * u * facts.length, 0, 1);
      break;
    }
    case 'tall': {
      if (name) {
        const la = measure(newText({ s: name, font: T.font || 'kata' }));
        const a = Math.min(h * 0.62, w * 0.3 * la);
        const b = a / la;
        put('name', name, '', w - M - b / 2, M + a / 2, a, b, 0.5, 0.5);
        Object.assign(out.at(-1), { rot: 90, box: box(w - M - b, M, b, a) });
      }
      if (jp) {
        rect(T.stamp, M, M, 560 * u, 270 * u);
        put('jp', jp, readable(T.stamp, dark, light), M + 280 * u, M + 135 * u, 448 * u, 178 * u, 0.5, 0.5);
      }
      const bh = 150 * u;
      (facts.length ? facts.slice(0, 3) : ['', '']).forEach((l, i, a) => {
        const y = h - bh * (a.length - i);
        rect(bar(i), 0, y, w, bh);
        if (l) fact(l, y, bh, bar(i), M);
      });
      break;
    }
    default:
  }
  return out;
}
