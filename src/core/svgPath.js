// Uma forma do Kata vira só o "d" dela, já no lugar. Assim milhares de casas da
// mesma cor cabem num <path>, em vez de um elemento cada: o SVG fica bem mais
// leve e o Illustrator abre rápido.
const NUM = /-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi;
const nums = (s) => (s.match(NUM) || []).map(Number);
const attr = (tag, k) => tag.match(new RegExp(`\\s${k}="([^"]*)"`))?.[1];
const SIZE = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 };

// "M 0 0 L 10 0..." → [['M',0,0],['L',10,0]...]; só comandos absolutos
function parse(d) {
  const out = [];
  let x = 0;
  let y = 0;
  let at = [0, 0];
  for (const [, c, rest] of d.matchAll(/([a-zA-Z])([^a-zA-Z]*)/g)) {
    const n = SIZE[c];
    if (n === undefined) return null;
    const v = nums(rest);
    if (c === 'Z') {
      out.push(['Z']);
      [x, y] = at;
      continue;
    }
    if (!v.length || v.length % n) return null;
    for (let i = 0; i < v.length; i += n) {
      let a = v.slice(i, i + n);
      let k = c === 'M' && i ? 'L' : c;
      if (k === 'H') (a = [a[0], y]), (k = 'L');
      else if (k === 'V') (a = [x, a[0]]), (k = 'L');
      [x, y] = a.slice(-2);
      if (k === 'M') at = [x, y];
      out.push([k, ...a]);
    }
  }
  return out;
}
const turned = (segs, tf) => {
  if (!tf) return segs;
  const m = tf.match(/^rotate\(([^)]*)\)$/);
  if (!m) return null;
  const [deg, cx = 0, cy = 0] = nums(m[1]);
  const [c, s] = [Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180)];
  return move(segs, [c, s, -s, c, cx - c * cx + s * cy, cy - s * cx - c * cy]);
};
// giro, escala igual dos dois lados e espelho: um arco continua sendo um arco
function move(segs, [a, b, c, d, e, f]) {
  const k = Math.hypot(a, b);
  const flip = a * d - b * c < 0;
  const deg = (Math.atan2(b, a) * 180) / Math.PI;
  return segs.map(([cmd, ...v]) => {
    const p = (i) => [a * v[i] + c * v[i + 1] + e, b * v[i] + d * v[i + 1] + f];
    if (cmd === 'A') return [cmd, v[0] * k, v[1] * k, v[0] === v[1] ? 0 : (flip ? -v[2] : v[2]) + deg, v[3], flip ? 1 - v[4] : v[4], ...p(5)];
    const out = [cmd];
    for (let i = 0; i < v.length; i += 2) out.push(...p(i));
    return out;
  });
}

/** O desenho de uma forma ("<path .../><rect .../>") em segmentos, ou null se
    ela tem contorno, máscara, transparência ou mais de uma cor. */
export function shapeSegs(body, ink = 'currentColor') {
  // forma com ajuste vem dentro de um grupo só de escala: abre e encolhe os pontos
  const box = /^<g transform="scale\(([\d.]+)\)">(<[^<>]*\/>)<\/g>$/.exec(body);
  if (box) {
    const inner = shapeSegs(box[2], ink);
    const k = Number(box[1]);
    if (!inner || !(k > 0) || inner.segs.some(([c]) => c === 'A')) return null;
    return { ...inner, segs: inner.segs.map(([c, ...p]) => [c, ...p.map((n) => n * k)]) };
  }
  const segs = [];
  let even = false;
  const left = body.replace(/<(\w+)([^>]*?)\/>/g, (all, tag, a) => {
    a = ' ' + a;
    const known = /^(\s+(d|x|y|width|height|cx|cy|r|points|fill|fill-rule|transform)="[^"]*")*\s*$/.test(a);
    let one = null;
    const n = (k) => Number(attr(a, k) ?? 0);
    if (!known || attr(a, 'fill') !== ink) return all;
    if (tag === 'path') one = parse(attr(a, 'd') || '');
    else if (tag === 'rect') one = [['M', n('x'), n('y')], ['L', n('x') + n('width'), n('y')], ['L', n('x') + n('width'), n('y') + n('height')], ['L', n('x'), n('y') + n('height')], ['Z']];
    else if (tag === 'circle') one = [['M', n('cx') - n('r'), n('cy')], ['A', n('r'), n('r'), 0, 1, 1, n('cx') + n('r'), n('cy')], ['A', n('r'), n('r'), 0, 1, 1, n('cx') - n('r'), n('cy')], ['Z']];
    else if (tag === 'polygon') one = nums(attr(a, 'points') || '').reduce((o, v, i, l) => (i % 2 ? o : [...o, [i ? 'L' : 'M', v, l[i + 1]]]), []).concat([['Z']]);
    one = one && turned(one, attr(a, 'transform'));
    if (!one?.length) return all;
    if (attr(a, 'fill-rule') === 'evenodd') even = true;
    segs.push(...one);
    return '';
  });
  return left.trim() || !segs.length ? null : { segs, even };
}

/** Corta numa caixa de -r a r, depois da matriz. Só forma de lado reto: curva
    volta null (aí o corte fica por conta do clip-path). */
export function clipSegs(segs, matrix, r) {
  if (segs.some(([c]) => c !== 'M' && c !== 'L' && c !== 'Z')) return null;
  const loops = [];
  for (const [c, x, y] of move(segs, matrix)) c === 'M' ? loops.push([[x, y]]) : c === 'L' && loops.at(-1).push([x, y]);
  const out = [];
  for (let p of loops) {
    for (const [ax, sign] of [[0, 1], [0, -1], [1, 1], [1, -1]]) {
      const next = [];
      p.forEach((b, i) => {
        const a = p.at(i - 1);
        const [da, db] = [r - a[ax] * sign, r - b[ax] * sign];
        if (da < 0 !== db < 0) next.push([a[0] + ((b[0] - a[0]) * da) / (da - db), a[1] + ((b[1] - a[1]) * da) / (da - db)]);
        if (db >= 0) next.push(b);
      });
      p = next;
    }
    if (p.length > 2) out.push(...p.map(([x, y], i) => [i ? 'L' : 'M', x, y]), ['Z']);
  }
  return out;
}

/** Os segmentos no lugar (matriz do SVG), em texto curto: relativo, 2 casas. */
export function placeSegs(segs, matrix) {
  let out = '';
  let last = '';
  let [x, y] = [0, 0];
  let from = [0, 0];
  const r = (v) => Math.round(v * 100) / 100;
  const join = (list) => list.reduce((s, v) => {
    const t = String(v).replace(/^(-?)0\./, '$1.');
    return s + (s && t[0] !== '-' ? ' ' : '') + t;
  }, '');
  for (const [cmd, ...v] of move(segs, matrix)) {
    if (cmd === 'Z') {
      out += 'z';
      last = 'z';
      [x, y] = from;
      continue;
    }
    const n = v.length;
    const [ex, ey] = [r(v[n - 2]), r(v[n - 1])];
    if (cmd === 'M') {
      out += 'M' + join([ex, ey]);
      from = [ex, ey];
      last = 'M';
    } else if (cmd === 'A') out += 'a' + join([r(v[0]), r(v[1]), r(v[2]), v[3], v[4], r(ex - x), r(ey - y)]);
    else if (cmd === 'L') {
      const s = join([r(ex - x), r(ey - y)]);
      out += last === 'l' && s[0] === '-' ? s : last === 'l' ? ' ' + s : 'l' + s;
    } else out += cmd.toLowerCase() + join(v.map((q, i) => r(q - (i % 2 ? y : x))));
    if (cmd !== 'M') last = cmd.toLowerCase();
    [x, y] = [ex, ey];
  }
  return out;
}
