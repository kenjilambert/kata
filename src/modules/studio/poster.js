// Letra e barras do cartaz: tudo que entra em cor chapada, por cima da imagem
// já pontilhada. Desenha em canvas 2D e mede a TINTA da letra, não a caixa da
// fonte. Medidas em relação a um cartaz de 2400 px de largura.
//
// draw() devolve duas imagens: `over` (cor chapada) e `neg` (a letra que troca
// de cor conforme o que está embaixo).

export const LAYOUTS = [
  ['free', 'Livre', 'Free'],
  ['frame', 'Moldura', 'Frame'],
  ['number', 'Número', 'Number'],
  ['bars', 'Barras', 'Bars'],
  ['band', 'Faixa', 'Band'],
  ['foot', 'Rodapé', 'Footer'],
  ['stamp', 'Carimbo', 'Stamp'],
  ['tall', 'Em pé', 'Tall'],
];
export const LAYOUT = Object.fromEntries(LAYOUTS.map(([id], i) => [id, i]));

const MONO = 'ui-monospace, "Cascadia Mono", Consolas, monospace';
const lumOf = (h) => [1, 3, 5].reduce((s, i, k) => s + (parseInt(h.slice(i, i + 2), 16) / 255) * [0.299, 0.587, 0.114][k], 0);
/** Preto ou creme do tema, o que ler melhor em cima da cor. */
export function readable(on, dark, light) {
  return Math.abs(lumOf(on) - lumOf(dark)) >= Math.abs(lumOf(on) - lumOf(light)) ? dark : light;
}
/** "png, 1080 px | 写真" → ['png, 1080 px', '写真'] */
export const factParts = (line) => {
  const i = line.indexOf('|');
  return i < 0 ? [line.trim(), ''] : [line.slice(0, i).trim(), line.slice(i + 1).trim()];
};
export const factsOf = (text) => String(text || '').split('\n').map((l) => l.trim()).filter(Boolean).slice(0, 6);
// letras pequenas que, na vertical, sobem pro canto direito da casa
const SMALL = /[ぁぃぅぇぉっゃゅょゎァィゥェォッャュョヮヵヶ]/;
const TURNED = /[ー〜～…（）()「」『』\-–—]/;

/** Quantas tiras cabem no formato: 6 num cartaz em pé, 2 num banner deitado. */
export const stripCount = (w, h) => Math.max(2, Math.min(12, Math.round((h / w) * 4)));

export function drawPoster(w, h, T, pal) {
  const make = () => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c.getContext('2d');
  };
  const over = make();
  const neg = make();
  neg.fillStyle = '#fff';
  const u = Math.min(w, (h * 2) / 3) / 2400;
  const M = 100 * u;
  const { dark, light } = pal;
  const name = String(T.name || '').trim();
  const jp = String(T.jp || '').trim();
  const num = String(T.num || '').trim();
  const facts = factsOf(T.facts);
  const latin = T.fontCss;
  const japan = T.jpCss;
  const bar = (i) => T.bars[((i % T.bars.length) + T.bars.length) % T.bars.length] || light;

  // mede a tinta e devolve o tamanho que cabe nos dois lados
  function fit(x, text, [weight, family], maxW, maxH) {
    x.font = `${weight} 200px ${family}`;
    x.textAlign = 'left';
    x.textBaseline = 'alphabetic';
    const m = x.measureText(text);
    const iw = Math.max(1, m.actualBoundingBoxLeft + m.actualBoundingBoxRight);
    const ih = Math.max(1, m.actualBoundingBoxAscent + m.actualBoundingBoxDescent);
    const k = Math.min(maxW / iw, maxH / ih);
    return { k, w: iw * k, h: ih * k, l: m.actualBoundingBoxLeft * k, up: m.actualBoundingBoxAscent * k };
  }
  // a: canto da TINTA; ax/ay 0 = esquerda/cima, 1 = direita/baixo
  function put(x, text, font, px, py, maxW, maxH, color, ax = 0, ay = 0) {
    if (!text || maxW <= 0 || maxH <= 0) return { w: 0, h: 0 };
    const f = fit(x, text, font, maxW, maxH);
    x.save();
    x.translate(px - f.w * ax + f.l, py - f.h * ay + f.up);
    x.scale(f.k, f.k);
    if (color) x.fillStyle = color;
    x.fillText(text, 0, 0);
    x.restore();
    return f;
  }
  // japonês de cima pra baixo; devolve o corpo usado
  function column(x, text, font, right, top, size, maxH, color) {
    const list = [...text.replace(/\s+/g, '')];
    if (!list.length) return 0;
    const s = Math.min(size, maxH / list.length);
    x.save();
    x.font = `${font[0]} ${s * 0.96}px ${font[1]}`;
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    if (color) x.fillStyle = color;
    list.forEach((ch, i) => {
      x.save();
      x.translate(right - s / 2, top + s * (i + 0.5));
      if (TURNED.test(ch)) {
        x.rotate(Math.PI / 2);
        if (ch === 'ー') x.scale(1, -1);
      } else if (SMALL.test(ch)) x.translate(s * 0.1, -s * 0.1);
      x.fillText(ch, 0, 0);
      x.restore();
    });
    x.restore();
    return s;
  }
  // linha de dado: latim em mono à esquerda, japonês à direita, em cor chapada
  function fact(line, y, bh, color, pad = 110 * u) {
    const [a, b] = factParts(line);
    const ink = readable(color, dark, light);
    const size = Math.min(bh * 0.46, 64 * u);
    over.fillStyle = ink;
    over.textBaseline = 'middle';
    const room = (w - pad * 2) * (b ? 0.58 : 1);
    over.font = `500 ${size}px ${MONO}`;
    over.textAlign = 'left';
    if (a) over.fillText(a, pad, y + bh * 0.53, room);
    over.font = `${japan[0]} ${size}px ${japan[1]}`;
    over.textAlign = 'right';
    if (b) over.fillText(b, w - pad, y + bh * 0.53, (w - pad * 2) * 0.38);
  }
  const fill = (color, x, y, a, b) => {
    over.fillStyle = color;
    over.fillRect(Math.round(x), Math.round(y), Math.round(x + a) - Math.round(x), Math.round(y + b) - Math.round(y));
  };

  switch (LAYOUTS[T.layout]?.[0]) {
    case 'frame': {
      const m = M * 1.2;
      const foot = h * 0.216;
      fill(light, 0, 0, w, m);
      fill(light, 0, 0, m, h);
      fill(light, w - m, 0, m, h);
      fill(light, 0, h - foot, w, foot);
      const base = h - m;
      const right = facts[0] ? factParts(facts[0]).join('  ').trim() : '';
      const side = jp || right;
      put(over, name, latin, m, base, (w - m * 2) * (side ? 0.6 : 1), foot - m * 1.9, dark, 0, 1);
      if (jp) put(over, jp, japan, w - m, base - (right ? 110 * u : 0), w * 0.28, foot * 0.42, dark, 1, 1);
      if (right) put(over, right, [500, MONO], w - m, base, w * 0.34, 52 * u, dark, 1, 1);
      break;
    }
    case 'number': {
      const bh = h * 0.13;
      put(neg, num, latin, M, M, w * 0.62, h * 0.3, null);
      if (name || jp || facts.length) {
        const c = bar(0);
        const ink = readable(c, dark, light);
        fill(c, 0, h - bh, w, bh);
        const a = put(over, name, latin, M, h - bh / 2, w * 0.42, bh * 0.52, ink, 0, 0.5);
        const b = put(over, jp, japan, w - M, h - bh / 2, w * 0.24, bh * 0.44, ink, 1, 0.5);
        const x0 = M + (a.w ? a.w + M * 0.8 : 0);
        const room = w - M - x0 - (b.w ? b.w + M * 0.8 : 0);
        const rows = facts.slice(0, 3);
        const step = Math.min(74 * u, (bh * 0.7) / Math.max(1, rows.length));
        over.fillStyle = ink;
        over.font = `500 ${step * 0.7}px ${MONO}`;
        over.textAlign = 'left';
        over.textBaseline = 'middle';
        rows.forEach((l, i) => room > 160 * u && over.fillText(factParts(l).join('  ').trim(), x0, h - bh / 2 + (i - (rows.length - 1) / 2) * step, room));
      }
      break;
    }
    case 'bars': {
      const n = stripCount(w, h);
      const step = h / n;
      const bh = step * 0.233;
      let k = 0;
      for (let i = 0; i < n; i++) {
        const c = bar(i);
        fill(c, 0, step * (i + 1) - bh, w, bh);
        // barra escura é pausa: fica sem texto
        if (lumOf(c) > 0.12 && facts.length) fact(facts[k++ % facts.length], step * (i + 1) - bh, bh, c);
      }
      const top = step - bh;
      put(neg, name, latin, w - M, top / 2, w * 0.62, top * 0.52, null, 1, 0.5);
      put(neg, jp, japan, M, top / 2, w * 0.24, top * 0.42, null, 0, 0.5);
      break;
    }
    case 'band': {
      if (!name && !jp && !facts.length) break;
      const bh = h * 0.167;
      const c = bar(0);
      const ink = readable(c, dark, light);
      fill(c, 0, h - bh, w, bh);
      const line = facts.map((l) => factParts(l).join('  ').trim()).join('   ');
      const cy = h - bh * (line ? 0.58 : 0.5);
      put(over, name, latin, M, cy, w * (jp ? 0.56 : 0.9), bh * 0.5, ink, 0, 0.5);
      put(over, jp, japan, w - M, line ? cy : h - bh / 2, w * 0.3, bh * 0.5, ink, 1, 0.5);
      if (line) put(over, line, [500, MONO], M, h - bh * 0.13, w - M * 2, 46 * u, ink, 0, 1);
      break;
    }
    case 'foot': {
      const bh = 150 * u;
      const rows = facts.length ? facts : ['', ''];
      rows.forEach((l, i) => {
        const y = h - bh * (rows.length - i);
        fill(bar(i), 0, y, w, bh);
        if (l) fact(l, y, bh, bar(i), 60 * u);
      });
      put(neg, name, latin, M, M, w * (jp ? 0.68 : 0.92), h * 0.17, null);
      column(neg, jp, japan, w - M, M, 300 * u, h * 0.5, null);
      break;
    }
    case 'stamp': {
      const s = 430 * u;
      if (jp) {
        const two = [...jp].length > 1;
        const bw = two ? s * 1.35 : s;
        const bh = two ? s * 0.66 : s;
        const c = T.stamp;
        fill(c, w - M - bw, M, bw, bh);
        put(over, jp, japan, w - M - bw / 2, M + bh / 2, bw * 0.78, bh * 0.68, readable(c, dark, light), 0.5, 0.5);
      }
      put(neg, name, latin, M, M, w - M * 2 - (jp ? s * 1.6 : 0), 330 * u, null);
      const row = 108 * u;
      facts.forEach((l, i) => {
        const y = h - M - row * (facts.length - i);
        const [a, b] = factParts(l);
        neg.font = `500 ${56 * u}px ${MONO}`;
        neg.textBaseline = 'middle';
        neg.textAlign = 'left';
        neg.fillText(a, M, y + row / 2, w * 0.4);
        neg.textAlign = 'right';
        neg.font = `${japan[0]} ${56 * u}px ${japan[1]}`;
        neg.fillText(b, w * 0.66, y + row / 2, w * 0.2);
        neg.fillRect(M, y, w * 0.66 - M, Math.max(1, 4 * u));
      });
      break;
    }
    case 'tall': {
      // o nome gigante, de cima pra baixo, no lado direito
      if (name) {
        const f = fit(neg, name, latin, h * 0.62, w * 0.3);
        neg.save();
        neg.translate(w - M, M);
        neg.rotate(Math.PI / 2);
        neg.translate(f.l, f.up);
        neg.scale(f.k, f.k);
        neg.fillText(name, 0, 0);
        neg.restore();
      }
      if (jp) {
        const bw = 560 * u;
        const bh = 270 * u;
        fill(T.stamp, M, M, bw, bh);
        put(over, jp, japan, M + bw / 2, M + bh / 2, bw * 0.8, bh * 0.66, readable(T.stamp, dark, light), 0.5, 0.5);
      }
      if (facts.length) {
        const bh = 150 * u;
        facts.slice(0, 3).forEach((l, i, a) => {
          const y = h - bh * (a.length - i);
          fill(bar(i), 0, y, w, bh);
          fact(l, y, bh, bar(i), M);
        });
      }
      break;
    }
    default:
  }
  return { over: over.canvas, neg: neg.canvas };
}
