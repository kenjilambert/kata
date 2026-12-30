// Lê o SVG que o próprio Kata escreve e separa o que dá pra juntar (cor chapada
// ou degradê opaco) do que passa direto. Sem DOM: roda igual no teste.
const ENT = { '&quot;': '"', '&amp;': '&', '&lt;': '<', '&gt;': '>', '&apos;': "'", '&#39;': "'" };
const plain = (s) => (s.includes('&') ? s.replace(/&(?:quot|amp|lt|gt|apos|#39);/g, (m) => ENT[m]) : s);
const safe = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

export function parseSvg(text) {
  const root = { tag: '', a: {}, kids: [] };
  const stack = [root];
  let i = 0;
  while (i < text.length) {
    const o = text.indexOf('<', i);
    if (o < 0) break;
    if (o > i) {
      const t = text.slice(i, o);
      if (t.trim() && stack.length > 1) stack.at(-1).kids.push({ text: t });
    }
    if (text.startsWith('<!--', o)) {
      i = text.indexOf('-->', o) + 3;
      if (i < 3) return null;
      continue;
    }
    if (text[o + 1] === '?' || text[o + 1] === '!') {
      i = text.indexOf('>', o) + 1;
      continue;
    }
    if (text[o + 1] === '/') {
      if (stack.length < 2) return null;
      stack.pop();
      i = text.indexOf('>', o) + 1;
      continue;
    }
    let p = o + 1;
    while (p < text.length && !/[\s/>]/.test(text[p])) p++;
    const node = { tag: text.slice(o + 1, p), a: {}, kids: [] };
    let shut = false;
    for (;;) {
      while (/\s/.test(text[p] || '')) p++;
      if (p >= text.length) return null;
      if (text[p] === '>') break;
      if (text[p] === '/') {
        shut = true;
        p++;
        continue;
      }
      const eq = text.indexOf('=', p);
      if (eq < 0) return null;
      const name = text.slice(p, eq).trim();
      let q = eq + 1;
      while (/\s/.test(text[q])) q++;
      const mark = text[q];
      if (mark !== '"' && mark !== "'") return null;
      const end = text.indexOf(mark, q + 1);
      if (end < 0) return null;
      node.a[name] = plain(text.slice(q + 1, end));
      p = end + 1;
    }
    i = p + 1;
    stack.at(-1).kids.push(node);
    if (!shut) stack.push(node);
  }
  return root.kids.find((k) => k.tag === 'svg') || null;
}
const attrs = (a) => Object.entries(a).map(([k, v]) => ` ${k}="${safe(v)}"`).join('');
const show = (n) => (n.text !== undefined ? n.text : n.kids.length ? `<${n.tag}${attrs(n.a)}>${n.kids.map(show).join('')}</${n.tag}>` : `<${n.tag}${attrs(n.a)}/>`);
const REFS = /url\(\s*['"]?#([^)'"\s]+)['"]?\s*\)|href="#([^"]+)"/g;

const index = (root) => {
  if (root.ids) return root.ids;
  root.ids = new Map();
  const go = (n) => {
    if (n.a?.id && !root.ids.has(n.a.id)) root.ids.set(n.a.id, n);
    n.kids?.forEach(go);
  };
  go(root);
  return root.ids;
};
export function writeSvg(root, body, defs) {
  // só os defs que alguém ainda usa
  const ids = index(root);
  const kept = new Map();
  const need = (s) => {
    for (const m of s.matchAll(REFS)) {
      const id = m[1] || m[2];
      if (kept.has(id) || !ids.has(id)) continue;
      const t = show(ids.get(id));
      kept.set(id, t);
      need(t);
    }
  };
  need(body);
  const all = defs.join('') + [...kept.values()].join('');
  const a = { ...root.a };
  if (!a.xmlns) a.xmlns = 'http://www.w3.org/2000/svg';
  return `<svg${attrs(a)}>${all ? `<defs>${all}</defs>` : ''}${body}</svg>`;
}

// ---------- matriz ----------
export const mulM = (a, b) => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
const I = [1, 0, 0, 1, 0, 0];
const numbers = (s) => (s.match(/-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi) || []).map(Number);
export function matrixText(s) {
  let m = I;
  if (!s) return m;
  for (const [, f, v] of s.matchAll(/(\w+)\s*\(([^)]*)\)/g)) {
    const n = numbers(v);
    if (f === 'matrix') m = mulM(m, n);
    else if (f === 'translate') m = mulM(m, [1, 0, 0, 1, n[0], n[1] || 0]);
    else if (f === 'scale') m = mulM(m, [n[0], 0, 0, n[1] ?? n[0], 0, 0]);
    else if (f === 'rotate') {
      const a = (n[0] * Math.PI) / 180;
      // quarto de volta é exato: seno de 180° não é zero no computador
      const [c, k] = [Math.cos(a), Math.sin(a)].map((q) => (Math.abs(q - Math.round(q)) < 1e-12 ? Math.round(q) : q));
      const [x, y] = [n[1] || 0, n[2] || 0];
      m = mulM(m, [c, k, -k, c, x - c * x + k * y, y - k * x - c * y]);
    } else if (f === 'skewX') m = mulM(m, [1, 0, Math.tan((n[0] * Math.PI) / 180), 1, 0, 0]);
    else if (f === 'skewY') m = mulM(m, [1, Math.tan((n[0] * Math.PI) / 180), 0, 1, 0, 0]);
  }
  return m;
}
const textM = (m) => `matrix(${m.map((v) => +v.toFixed(6)).join(' ')})`;
const px = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];

// ---------- contornos: listas de [x0,y0,x1,y1] e [x0,y0,c,c,c,c,x1,y1] ----------
function arcTo(x0, y0, rx, ry, deg, big, sweep, x, y) {
  if (!rx || !ry || (x0 === x && y0 === y)) return [[x0, y0, x, y]];
  rx = Math.abs(rx);
  ry = Math.abs(ry);
  const f = (deg * Math.PI) / 180;
  const [c, s] = [Math.cos(f), Math.sin(f)];
  const [dx, dy] = [(x0 - x) / 2, (y0 - y) / 2];
  const [u, v] = [c * dx + s * dy, -s * dx + c * dy];
  const l = (u * u) / (rx * rx) + (v * v) / (ry * ry);
  if (l > 1) (rx *= Math.sqrt(l)), (ry *= Math.sqrt(l));
  const q = Math.max(0, (rx * rx * ry * ry - rx * rx * v * v - ry * ry * u * u) / (rx * rx * v * v + ry * ry * u * u));
  const k = (big === sweep ? -1 : 1) * Math.sqrt(q);
  const [cu, cv] = [(k * rx * v) / ry, (-k * ry * u) / rx];
  const [cx, cy] = [c * cu - s * cv + (x0 + x) / 2, s * cu + c * cv + (y0 + y) / 2];
  const a0 = Math.atan2((v - cv) / ry, (u - cu) / rx);
  let da = Math.atan2((-v - cv) / ry, (-u - cu) / rx) - a0;
  if (sweep && da < 0) da += 2 * Math.PI;
  if (!sweep && da > 0) da -= 2 * Math.PI;
  const n = Math.max(1, Math.ceil(Math.abs(da) / (Math.PI / 2) - 1e-3));
  const st = da / n;
  const h = (4 / 3) * Math.tan(st / 4);
  const on = (a) => [Math.cos(a), Math.sin(a)];
  const to = (p, r) => [cx + rx * p * c - ry * r * s, cy + rx * p * s + ry * r * c];
  const out = [];
  let from = [x0, y0];
  for (let i = 0; i < n; i++) {
    const [ca, sa] = on(a0 + st * i);
    const [cb, sb] = on(a0 + st * (i + 1));
    const end = i === n - 1 ? [x, y] : to(cb, sb);
    out.push([...from, ...to(ca - h * sa, sa + h * ca), ...to(cb + h * sb, sb - h * cb), ...end]);
    from = end;
  }
  return out;
}
const SIZE = { m: 2, l: 2, h: 1, v: 1, c: 6, s: 4, q: 4, t: 2, a: 7, z: 0 };
/** O "d" em voltas. Cada volta: { es, shut }. null se não entende. */
export function readPath(d) {
  const out = [];
  let cur = null;
  let [x, y, sx, sy, hx, hy] = [0, 0, 0, 0, 0, 0];
  let prev = '';
  for (const [, c, rest] of d.matchAll(/([a-df-zA-DF-Z])([^a-df-zA-DF-Z]*)/g)) {
    const k = c.toLowerCase();
    const n = SIZE[k];
    if (n === undefined) return null;
    const rel = c === k;
    if (k === 'z') {
      if (cur) {
        cur.shut = true;
        // o lado que o Z fecha também é traço: sem ele o losango saía com três lados
        if (Math.abs(x - sx) + Math.abs(y - sy) > 1e-9) cur.es.push([x, y, sx, sy]);
      }
      [x, y] = [sx, sy];
      cur = null;
      prev = 'z';
      continue;
    }
    let v;
    if (k === 'a') {
      // as duas chaves do arco podem vir grudadas ("a1 1 0 01.5.5")
      v = [];
      const re = /\s*,?\s*(-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?)/giy;
      const flag = /\s*,?\s*([01])/y;
      let p = 0;
      while (p < rest.length) {
        const r = v.length % 7 === 3 || v.length % 7 === 4 ? flag : re;
        r.lastIndex = p;
        const m = r.exec(rest);
        if (!m) break;
        v.push(+m[1]);
        p = r.lastIndex;
      }
    } else v = numbers(rest);
    if (!v.length || v.length % n) return null;
    for (let i = 0; i < v.length; i += n) {
      const a = v.slice(i, i + n);
      if (rel) {
        if (k === 'h') a[0] += x;
        else if (k === 'v') a[0] += y;
        else if (k === 'a') (a[5] += x), (a[6] += y);
        else for (let j = 0; j < n; j++) a[j] += j % 2 ? y : x;
      }
      if (k === 'm' && !i) {
        [x, y] = [sx, sy] = a;
        cur = null;
        prev = 'm';
        continue;
      }
      if (!cur) {
        [sx, sy] = [x, y];
        out.push((cur = { es: [], shut: false }));
      }
      const from = [x, y];
      if (k === 'l' || k === 'm') [x, y] = a;
      else if (k === 'h') x = a[0];
      else if (k === 'v') y = a[0];
      if (k === 'l' || k === 'm' || k === 'h' || k === 'v') cur.es.push([...from, x, y]);
      else if (k === 'c' || k === 's') {
        const c1 = k === 'c' ? [a[0], a[1]] : prev === 'c' ? [2 * x - hx, 2 * y - hy] : from;
        const r = k === 'c' ? a.slice(2) : a;
        cur.es.push([...from, ...c1, ...r]);
        [hx, hy, x, y] = r;
      } else if (k === 'q' || k === 't') {
        const q = k === 'q' ? [a[0], a[1]] : prev === 'q' ? [2 * x - hx, 2 * y - hy] : from;
        const [ex, ey] = a.slice(-2);
        cur.es.push([x, y, x + (2 / 3) * (q[0] - x), y + (2 / 3) * (q[1] - y), ex + (2 / 3) * (q[0] - ex), ey + (2 / 3) * (q[1] - ey), ex, ey]);
        [hx, hy] = q;
        [x, y] = [ex, ey];
      } else {
        cur.es.push(...arcTo(x, y, ...a));
        [x, y] = [a[5], a[6]];
      }
      prev = k === 's' ? 'c' : k === 't' ? 'q' : k;
    }
  }
  return out;
}
const ring = (...p) => ({ es: p.map((a, i) => [...a, ...p[(i + 1) % p.length]]), shut: true });
function oval(cx, cy, rx, ry) {
  const k = 0.5522847498;
  const p = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  return { shut: true, es: p.map(([a, b], i) => {
    const [c, d] = p[(i + 1) % 4];
    return [cx + a * rx, cy + b * ry, cx + (a + c * k) * rx, cy + (b + d * k) * ry, cx + (c + a * k) * rx, cy + (d + b * k) * ry, cx + c * rx, cy + d * ry];
  }) };
}
function outline(n) {
  const v = (k) => parseFloat(n.a[k]) || 0;
  if (n.tag === 'path') return readPath(n.a.d || '');
  if (n.tag === 'rect') {
    const [x, y, w, h] = [v('x'), v('y'), v('width'), v('height')];
    if (/%/.test(`${n.a.width}${n.a.height}`)) return null;
    if (!(w > 0) || !(h > 0)) return [];
    let rx = n.a.rx === undefined ? v('ry') : v('rx');
    let ry = n.a.ry === undefined ? v('rx') : v('ry');
    rx = Math.min(rx, w / 2);
    ry = Math.min(ry, h / 2);
    if (!(rx > 0) || !(ry > 0)) return [ring([x, y], [x + w, y], [x + w, y + h], [x, y + h])];
    return readPath(`M${x + rx} ${y}H${x + w - rx}A${rx} ${ry} 0 0 1 ${x + w} ${y + ry}V${y + h - ry}A${rx} ${ry} 0 0 1 ${x + w - rx} ${y + h}H${x + rx}A${rx} ${ry} 0 0 1 ${x} ${y + h - ry}V${y + ry}A${rx} ${ry} 0 0 1 ${x + rx} ${y}Z`);
  }
  if (n.tag === 'circle') return v('r') > 0 ? [oval(v('cx'), v('cy'), v('r'), v('r'))] : [];
  if (n.tag === 'ellipse') return v('rx') > 0 && v('ry') > 0 ? [oval(v('cx'), v('cy'), v('rx'), v('ry'))] : [];
  if (n.tag === 'polygon' || n.tag === 'polyline') {
    const p = numbers(n.a.points || '');
    const l = [];
    for (let i = 0; i + 1 < p.length; i += 2) l.push([p[i], p[i + 1]]);
    if (l.length < 2) return [];
    return n.tag === 'polygon' ? [ring(...l)] : [{ es: l.slice(1).map((q, i) => [...l[i], ...q]), shut: false }];
  }
  if (n.tag === 'line') return [{ es: [[v('x1'), v('y1'), v('x2'), v('y2')]], shut: false }];
  return null;
}
const boxed = (es) => {
  const b = [Infinity, Infinity, -Infinity, -Infinity];
  for (const e of es)
    for (let i = 0; i < e.length; i += 2) {
      if (e[i] < b[0]) b[0] = e[i];
      if (e[i] > b[2]) b[2] = e[i];
      if (e[i + 1] < b[1]) b[1] = e[i + 1];
      if (e[i + 1] > b[3]) b[3] = e[i + 1];
    }
  return b;
};
const moved = (subs, m, tol) =>
  subs.map((s) => {
    const es = [];
    for (const e of s.es) {
      const o = new Array(e.length);
      for (let i = 0; i < e.length; i += 2) [o[i], o[i + 1]] = px(m, e[i], e[i + 1]);
      if (o.length === 8) {
        // curva que é reta vira reta
        const [dx, dy] = [o[6] - o[0], o[7] - o[1]];
        const l = Math.hypot(dx, dy);
        const far = (x, y) => (l ? Math.abs((x - o[0]) * dy - (y - o[1]) * dx) / l : Math.hypot(x - o[0], y - o[1]));
        const along = (x, y) => ((x - o[0]) * dx + (y - o[1]) * dy) / (l * l || 1);
        const [p, q] = [along(o[2], o[3]), along(o[4], o[5])];
        if (far(o[2], o[3]) < tol * 0.5 && far(o[4], o[5]) < tol * 0.5 && p > -0.01 && p < 1.01 && q > -0.01 && q < 1.01) {
          if (l > 1e-9) es.push([o[0], o[1], o[6], o[7]]);
          continue;
        }
      } else if (o[0] === o[2] && o[1] === o[3]) continue;
      es.push(o);
    }
    return { es, shut: s.shut };
  });
// preenchimento fecha a volta sozinho
const closed = (subs) =>
  subs.filter((s) => s.es.length).map((s) => {
    const [a, z] = [s.es[0], s.es.at(-1)];
    const [x, y] = [z.at(-2), z.at(-1)];
    return Math.abs(x - a[0]) + Math.abs(y - a[1]) > 1e-9 ? [...s.es, [x, y, a[0], a[1]]] : s.es;
  });
// voltas que não se tocam são peças à parte: achar "quem está aqui" fica rápido
function islands(loops) {
  if (loops.length < 2) return loops.length ? [{ es: loops[0], box: boxed(loops[0]) }] : [];
  const boxes = loops.map(boxed);
  const up = loops.map((_, i) => i);
  const find = (i) => {
    while (up[i] !== i) i = up[i] = up[up[i]];
    return i;
  };
  const order = boxes.map((_, i) => i).sort((a, b) => boxes[a][0] - boxes[b][0]);
  let open = [];
  for (const i of order) {
    const b = boxes[i];
    const next = [];
    for (const j of open) {
      const o = boxes[j];
      if (o[2] <= b[0]) continue;
      next.push(j);
      if (o[1] < b[3] && o[3] > b[1]) up[find(i)] = find(j);
    }
    next.push(i);
    open = next;
  }
  const out = new Map();
  loops.forEach((l, i) => {
    const r = find(i);
    const o = out.get(r);
    if (!o) out.set(r, { es: l.slice(), box: boxes[i].slice() });
    else {
      for (const e of l) o.es.push(e);
      const b = boxes[i];
      o.box = [Math.min(o.box[0], b[0]), Math.min(o.box[1], b[1]), Math.max(o.box[2], b[2]), Math.max(o.box[3], b[3])];
    }
  });
  return [...out.values()];
}

// ---------- traço em área: cada trecho e cada canto vira uma volta ----------
function thick(subs, w, { join = 'miter', cap = 'butt', limit = 4 }) {
  const h = w / 2;
  const out = [];
  const add = (es) => {
    // todas pro mesmo lado: assim elas somam, nunca se anulam
    let s = 0;
    for (const e of es) for (let i = 0; i + 3 < e.length; i += 2) s += e[i] * e[i + 3] - e[i + 2] * e[i + 1];
    if (s < 0) es = es.map((e) => (e.length === 4 ? [e[2], e[3], e[0], e[1]] : [e[6], e[7], e[4], e[5], e[2], e[3], e[0], e[1]])).reverse();
    if (Math.abs(s) > 1e-9) out.push(es);
  };
  const tan = (e, end) => {
    const p = [];
    for (let i = 0; i < e.length; i += 2) p.push([e[i], e[i + 1]]);
    if (end) p.reverse();
    const q = p.find((o) => Math.hypot(o[0] - p[0][0], o[1] - p[0][1]) > 1e-7) || p.at(-1);
    const [x, y] = [q[0] - p[0][0], q[1] - p[0][1]];
    const l = Math.hypot(x, y) || 1;
    return end ? [-x / l, -y / l] : [x / l, y / l];
  };
  for (const s of subs) {
    // curva em pedaços: a paralela de um pedaço curto é quase exata
    const es = s.es.flatMap((e) => {
      if (e.length === 4) return [e];
      const list = [];
      const n = 2;
      let rest = e;
      for (let i = n; i > 1; i--) {
        const t = 1 / i;
        const m = (a, b) => a + (b - a) * t;
        const [x0, y0, x1, y1, x2, y2, x3, y3] = rest;
        const [ax, ay, bx, by, cx, cy] = [m(x0, x1), m(y0, y1), m(x1, x2), m(y1, y2), m(x2, x3), m(y2, y3)];
        const [dx, dy, ex, ey] = [m(ax, bx), m(ay, by), m(bx, cx), m(by, cy)];
        const [fx, fy] = [m(dx, ex), m(dy, ey)];
        list.push([x0, y0, ax, ay, dx, dy, fx, fy]);
        rest = [fx, fy, ex, ey, cx, cy, x3, y3];
      }
      return [...list, rest];
    });
    if (!es.length) continue;
    for (const e of es) {
      const [a, b] = [tan(e, false), tan(e, true)];
      const side = (k) => {
        const [ox, oy, qx, qy] = [-a[1] * h * k, a[0] * h * k, -b[1] * h * k, b[0] * h * k];
        if (e.length === 4) return [e[0] + ox, e[1] + oy, e[2] + qx, e[3] + qy];
        // alças encolhem ou esticam junto com o raio
        const l0 = Math.hypot(e[6] - e[0], e[7] - e[1]) || 1;
        const l1 = Math.hypot(e[6] + qx - e[0] - ox, e[7] + qy - e[1] - oy);
        const r = l1 / l0;
        return [e[0] + ox, e[1] + oy, e[0] + ox + (e[2] - e[0]) * r, e[1] + oy + (e[3] - e[1]) * r, e[6] + qx + (e[4] - e[6]) * r, e[7] + qy + (e[5] - e[7]) * r, e[6] + qx, e[7] + qy];
      };
      const [l, r] = [side(1), side(-1)];
      const back = r.length === 4 ? [r[2], r[3], r[0], r[1]] : [r[6], r[7], r[4], r[5], r[2], r[3], r[0], r[1]];
      add([l, [l.at(-2), l.at(-1), back[0], back[1]], back, [back.at(-2), back.at(-1), l[0], l[1]]]);
    }
    const pairs = es.slice(1).map((e, i) => [es[i], e]);
    const [z, a] = [es.at(-1), es[0]];
    const whole = s.shut || Math.hypot(z.at(-2) - a[0], z.at(-1) - a[1]) < 1e-9;
    if (whole) pairs.push([z, a]);
    for (const [p, q] of pairs) {
      const [u, v] = [tan(p, true), tan(q, false)];
      const [x, y] = [q[0], q[1]];
      const cr = u[0] * v[1] - u[1] * v[0];
      const dt = u[0] * v[0] + u[1] * v[1];
      if (Math.abs(cr) < 1e-4 && dt > 0) continue;
      if (join === 'round') {
        add(oval(x, y, h, h).es);
        continue;
      }
      const k = cr > 0 ? -1 : 1;
      const [ax, ay, bx, by] = [x - u[1] * h * k, y + u[0] * h * k, x - v[1] * h * k, y + v[0] * h * k];
      const cosHalf = Math.sqrt(Math.max(0, (1 + dt) / 2));
      if (join === 'miter' && cosHalf > 1e-6 && 1 / cosHalf <= limit) {
        const [mx, my] = [(ax + bx) / 2 - x, (ay + by) / 2 - y];
        const l = Math.hypot(mx, my) || 1;
        const f = h / cosHalf / l;
        add(ring([x, y], [ax, ay], [x + mx * f, y + my * f], [bx, by]).es);
      } else add(ring([x, y], [ax, ay], [bx, by]).es);
    }
    if (!whole && cap !== 'butt')
      for (const [x, y, t] of [[a[0], a[1], tan(a, false).map((q) => -q)], [z.at(-2), z.at(-1), tan(z, true)]]) {
        if (cap === 'round') add(oval(x, y, h, h).es);
        else add(ring([x - t[1] * h, y + t[0] * h], [x + (t[0] - t[1]) * h, y + (t[1] + t[0]) * h], [x + (t[0] + t[1]) * h, y + (t[1] - t[0]) * h], [x + t[1] * h, y - t[0] * h]).es);
      }
  }
  return out;
}

// ---------- tinta ----------
const hexOf = (c) => {
  if (!c) return null;
  c = c.trim().toLowerCase();
  if (/^#[0-9a-f]{6}$/.test(c)) return c;
  if (/^#[0-9a-f]{3}$/.test(c)) return '#' + [...c.slice(1)].map((q) => q + q).join('');
  const m = /^rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)$/.exec(c);
  if (m) return '#' + m.slice(1).map((v) => Math.min(255, +v).toString(16).padStart(2, '0')).join('');
  return { black: '#000000', white: '#ffffff', red: '#ff0000' }[c] || null;
};
const styleOf = (s) => Object.fromEntries((s || '').split(';').map((p) => p.split(':').map((q) => q.trim())).filter((p) => p.length === 2 && p[0]));
const DRAWN = new Set(['path', 'rect', 'circle', 'ellipse', 'polygon', 'polyline', 'line']);
const CARRY = ['fill', 'stroke', 'stroke-width', 'stroke-linejoin', 'stroke-linecap', 'stroke-miterlimit', 'stroke-dasharray', 'fill-rule', 'fill-opacity', 'stroke-opacity', 'color'];
const refId = (v) => /url\(\s*['"]?#([^)'"\s]+)/.exec(v || '')?.[1];

/** Põe tudo em fileiras: contas de cor chapada juntas, e o resto do jeito que veio. */
export function collect(root, kids, ctx0, { tol, area, group }) {
  const ids = index(root);
  const list = []; // na ordem do desenho
  const paints = [];
  const byPaint = new Map();
  const clipOf = new Map();
  let edges = 0;
  const paintId = (k, make) => {
    if (!byPaint.has(k)) byPaint.set(k, paints.push(make()) - 1);
    return byPaint.get(k);
  };

  const clipFor = (id, m) => {
    const k = id + '|' + m.map((v) => v.toFixed(4)).join();
    if (clipOf.has(k)) return clipOf.get(k);
    const n = ids.get(id);
    let out = null;
    if (n?.tag === 'clipPath' && n.a.clipPathUnits !== 'objectBoundingBox') {
      const es = [];
      let even = false;
      let good = true;
      const go = (q, mm) => {
        if (q.text !== undefined) return;
        const t = mulM(mm, matrixText(q.a.transform));
        if (q.tag === 'g') return q.kids.forEach((z) => go(z, t));
        if (q.a['clip-path']) good = false;
        const subs = DRAWN.has(q.tag) ? outline(q) : null;
        if (!subs) return void (good = false);
        if ((q.a['clip-rule'] || q.a['fill-rule']) === 'evenodd') even = true;
        for (const l of closed(moved(subs, t, tol))) es.push(...l);
      };
      const base = mulM(m, matrixText(n.a.transform));
      n.kids.forEach((q) => go(q, base));
      if (good && es.length) {
        const box = boxed(es);
        const straight = es.length === 4 && es.every((e) => e.length === 4 && (Math.abs(e[0] - e[2]) < 1e-6 || Math.abs(e[1] - e[3]) < 1e-6));
        out = { es, even, box, straight };
      }
    }
    clipOf.set(k, out);
    return out;
  };
  const frame = area && { es: ring([area[0], area[1]], [area[2], area[1]], [area[2], area[3]], [area[0], area[3]]).es, even: false, box: area, straight: true };

  const add = (loops, even, paint, clips) => {
    for (const p of islands(loops)) {
      const mine = [];
      let gone = false;
      for (const c of frame ? [...clips, frame] : clips) {
        const b = c.box;
        const q = p.box;
        if (q[2] <= b[0] + tol || q[3] <= b[1] + tol || q[0] >= b[2] - tol || q[1] >= b[3] - tol) {
          gone = true;
          break;
        }
        if (c.straight && q[0] >= b[0] - tol && q[1] >= b[1] - tol && q[2] <= b[2] + tol && q[3] <= b[3] + tol) continue;
        if (!mine.includes(c)) mine.push(c);
      }
      if (gone) continue;
      let box = p.box;
      for (const c of mine) box = [Math.max(box[0], c.box[0]), Math.max(box[1], c.box[1]), Math.min(box[2], c.box[2]), Math.min(box[3], c.box[3])];
      edges += p.es.length;
      list.push({ es: p.es, even, box, clips: mine, paint });
    }
  };
  // o que não dá pra juntar sai com os mesmos pais que tinha
  const pass = (ctx, inner, box = null) => {
    let b = box || [-Infinity, -Infinity, Infinity, Infinity];
    for (const c of ctx.clips) b = [Math.max(b[0], c.box[0]), Math.max(b[1], c.box[1]), Math.min(b[2], c.box[2]), Math.min(b[3], c.box[3])];
    list.push({ raw: ctx.chain.join('') + inner + '</g>'.repeat(ctx.chain.length), box: b });
  };

  const gradient = (id, m, box) => {
    const n = ids.get(id);
    if (!n || (n.tag !== 'linearGradient' && n.tag !== 'radialGradient') || n.a.href || n.a['xlink:href']) return null;
    const stops = n.kids.filter((q) => q.tag === 'stop');
    if (!stops.length || stops.some((q) => {
      const s = styleOf(q.a.style);
      return parseFloat(q.a['stop-opacity'] ?? s['stop-opacity'] ?? 1) < 1 || !hexOf(q.a['stop-color'] ?? s['stop-color']);
    })) return null;
    const user = n.a.gradientUnits === 'userSpaceOnUse';
    const base = user ? m : mulM(m, [box[2] - box[0], 0, 0, box[3] - box[1], box[0], box[1]]);
    const mm = mulM(base, matrixText(n.a.gradientTransform));
    const k = id + '|' + mm.map((v) => v.toFixed(3)).join();
    return paintId(k, () => {
      const a = { ...n.a };
      // % vira fração: em espaço de usuário a porcentagem é da folha
      if (!user) {
        const dflt = n.tag === 'linearGradient' ? { x1: '0%', y1: '0%', x2: '100%', y2: '0%' } : { cx: '50%', cy: '50%', r: '50%' };
        for (const [q, v] of Object.entries({ ...dflt, ...Object.fromEntries(['x1', 'y1', 'x2', 'y2', 'cx', 'cy', 'r', 'fx', 'fy', 'fr'].filter((z) => a[z] !== undefined).map((z) => [z, a[z]])) })) a[q] = String(v.endsWith('%') ? parseFloat(v) / 100 : v);
      }
      delete a.id;
      a.gradientUnits = 'userSpaceOnUse';
      a.gradientTransform = textM(mm);
      return { def: `<${n.tag} id="@"${attrs(a)}>${n.kids.map(show).join('')}</${n.tag}>` };
    });
  };

  const walk = (n, ctx) => {
    if (n.text !== undefined || ['defs', 'clipPath', 'mask', 'symbol', 'linearGradient', 'radialGradient', 'filter', 'pattern', 'title', 'desc', 'metadata', 'style'].includes(n.tag)) return;
    const st = styleOf(n.a.style);
    const own = { ...ctx.own };
    for (const k of CARRY) {
      const v = st[k] ?? n.a[k];
      if (v !== undefined) own[k] = v;
    }
    const local = matrixText(n.a.transform);
    const m = mulM(ctx.m, local);
    const op = parseFloat(st.opacity ?? n.a.opacity ?? 1);
    if (op === 0 || n.a.display === 'none') return;
    const odd = op < 1 || n.a.filter || n.a.mask || st['mix-blend-mode'] || st.isolation || st.filter;
    const clipId = refId(n.a['clip-path']);
    const clip = clipId ? clipFor(clipId, m) : null;

    if (n.tag === 'svg' || n.tag === 'g' || n.tag === 'a') {
      const keep = {};
      for (const k of ['transform', 'clip-path', 'style', ...CARRY]) if (n.a[k] !== undefined) keep[k] = n.a[k];
      if (odd || (clipId && !clip)) {
        // grupo com mistura, filtro ou máscara: junta só o que está dentro dele
        const s = Math.sqrt(Math.abs(local[0] * local[3] - local[1] * local[2])) || 1;
        const all = { ...keep };
        for (const k of ['id', 'opacity', 'filter', 'mask']) if (n.a[k] !== undefined) all[k] = n.a[k];
        pass(ctx, `<g${attrs(all)}>${group(n.kids, { m: I, own, clips: [], chain: [] }, s)}</g>`);
        return;
      }
      let mm = m;
      if (n.tag === 'svg') {
        const vb = numbers(n.a.viewBox || '');
        const [x, y] = [parseFloat(n.a.x) || 0, parseFloat(n.a.y) || 0];
        const s = vb.length === 4 && n.a.width ? [parseFloat(n.a.width) / vb[2], parseFloat(n.a.height) / vb[3]] : [1, 1];
        mm = mulM(m, [s[0], 0, 0, s[1], x - (vb[0] || 0) * s[0], y - (vb[1] || 0) * s[1]]);
        keep.transform = textM(mulM(local, [s[0], 0, 0, s[1], x - (vb[0] || 0) * s[0], y - (vb[1] || 0) * s[1]]));
        if (vb.length === 4) {
          const es = moved([ring([vb[0], vb[1]], [vb[0] + vb[2], vb[1]], [vb[0] + vb[2], vb[1] + vb[3]], [vb[0], vb[1] + vb[3]])], mm, tol)[0].es;
          ctx = { ...ctx, clips: [...ctx.clips, { es, even: false, box: boxed(es), straight: true }] };
        }
      }
      const next = { m: mm, own, clips: clip ? [...ctx.clips, clip] : ctx.clips, chain: Object.keys(keep).length ? [...ctx.chain, `<g${attrs(keep)}>`] : ctx.chain };
      n.kids.forEach((q) => walk(q, next));
      return;
    }
    if (odd || (clipId && !clip)) return pass(ctx, show(n));
    const clips = clip ? [...ctx.clips, clip] : ctx.clips;

    if (n.tag === 'use') {
      const t = ids.get((n.a.href || n.a['xlink:href'] || '').slice(1));
      if (!t || (!DRAWN.has(t.tag) && t.tag !== 'g')) return pass(ctx, show(n));
      const at = [1, 0, 0, 1, parseFloat(n.a.x) || 0, parseFloat(n.a.y) || 0];
      const keep = { transform: textM(mulM(local, at)) };
      for (const k of [...CARRY, 'style', 'clip-path']) if (n.a[k] !== undefined) keep[k] = n.a[k];
      return walk(t, { m: mulM(m, at), own, clips, chain: [...ctx.chain, `<g${attrs(keep)}>`] });
    }
    if (!DRAWN.has(n.tag)) return pass(ctx, show(n));
    const subs = outline(n);
    if (!subs) return pass(ctx, show(n));
    const color = (v) => hexOf(v === 'currentColor' ? own.color || '#000000' : v);
    const fill = own.fill ?? '#000000';
    const line = own.stroke && own.stroke !== 'none' && own.stroke !== 'transparent' ? own.stroke : null;
    const lw = parseFloat(own['stroke-width'] ?? 1);
    const box0 = subs.length ? boxed(subs.flatMap((s) => s.es)) : null;
    if (!box0 || !Number.isFinite(box0[0])) return;
    const scale = Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2]));
    const far = line ? lw * scale * 2 : 0;
    const wide = (b) => [b[0] - far, b[1] - far, b[2] + far, b[3] + far];

    // retângulo preenchido com ladrilho: repete de verdade
    const pat = ids.get(refId(fill));
    if (pat?.tag === 'pattern' && pat.a.patternUnits === 'userSpaceOnUse' && !pat.a.patternTransform && n.tag === 'rect') {
      const [pw, ph] = [parseFloat(pat.a.width), parseFloat(pat.a.height)];
      const c0 = Math.floor(box0[0] / pw + 1e-6);
      const c1 = Math.ceil(box0[2] / pw - 1e-6);
      const r0 = Math.floor(box0[1] / ph + 1e-6);
      const r1 = Math.ceil(box0[3] / ph - 1e-6);
      if ((c1 - c0) * (r1 - r0) <= 2000) {
        const es = closed(moved(subs, m, tol)).flat();
        const edge = { es, even: false, box: boxed(es), straight: es.length === 4 };
        for (let r = r0; r < r1; r++) for (let c = c0; c < c1; c++) {
          const mv = [1, 0, 0, 1, c * pw, r * ph];
          pat.kids.forEach((q) => walk(q, { m: mulM(m, mv), own: {}, clips: [...clips, edge], chain: [...ctx.chain, `<g transform="${textM(mulM(local, mv))}">`] }));
        }
        return;
      }
      return pass(ctx, show(n));
    }

    let left = fill !== 'none' && fill !== 'transparent';
    let lined = !!line;
    // contorno fininho da mesma cor era remendo da emenda: não precisa mais
    if (left && lined && color(line) && color(line) === color(fill) && lw * scale <= Math.max(1.05, tol * 40)) lined = false;
    if (left) {
      const id = refId(fill);
      const clear = parseFloat(own['fill-opacity'] ?? 1) < 1;
      const hex = id ? null : color(fill);
      const paint = clear ? null : id ? gradient(id, m, box0) : hex ? paintId(hex, () => ({ color: hex })) : null;
      if (paint === null) {
        // com transparência não dá pra juntar: sai inteiro, com o traço dele
        return pass(ctx, show(n), wide(boxed(moved(subs, m, tol).flatMap((s) => s.es))));
      }
      add(closed(moved(subs, m, tol)), own['fill-rule'] === 'evenodd', paint, clips);
    }
    if (lined && lw > 0) {
      const hex = refId(line) ? null : color(line);
      const even = Math.abs(Math.hypot(m[0], m[1]) - Math.hypot(m[2], m[3])) < 1e-3 * scale;
      // traço recortado (contorno do Azulejo) vira área; linha solta continua linha, editável
      if (hex && even && clips.some((c) => c !== frame && !c.straight) && !own['stroke-dasharray'] && parseFloat(own['stroke-opacity'] ?? 1) >= 1) {
        const loops = thick(moved(subs, m, tol), lw * scale, { join: own['stroke-linejoin'], cap: own['stroke-linecap'], limit: parseFloat(own['stroke-miterlimit'] ?? 4) });
        if (loops.length) add(loops, false, paintId(hex, () => ({ color: hex })), clips);
      } else {
        const only = { ...n, a: { ...n.a, fill: 'none' } };
        if (only.a.style) only.a.style = only.a.style.replace(/(^|;)\s*fill\s*:[^;]*/g, '$1');
        pass(ctx, show(only), wide(boxed(moved(subs, m, tol).flatMap((s) => s.es))));
      }
    }
  };
  const start = { m: ctx0.m, own: ctx0.own || { fill: ctx0.fill }, clips: ctx0.clips, chain: ctx0.chain };
  if (ctx0.root) for (const k of CARRY) if (root.a[k] !== undefined) start.own[k] = root.a[k];
  kids.forEach((n) => walk(n, start));

  // fileiras: uma peça desce até a fileira de baixo quando nada no caminho a cobre
  const level = [];
  const hit = (a, b) => a[0] < b[2] - tol && b[0] < a[2] - tol && a[1] < b[3] - tol && b[1] < a[3] - tol;
  const raws = list.filter((q) => q.raw);
  if (!raws.length) return { rows: list.length ? [{ items: list, paints }] : [], edges };
  // muita coisa solta (milhares de linhas): respeita só a ordem, sem procurar
  const quick = raws.length * list.length > 4e7;
  const done = [];
  let floor = 0;
  let was = false;
  for (const q of list) {
    let lv = q.raw ? 1 : 0;
    if (quick) {
      if (!!q.raw !== was) floor++;
      was = !!q.raw;
      lv = floor * 2 + (q.raw ? 1 : 0);
    } else {
      for (let i = done.length - 1; i >= 0; i--) {
        const o = done[i];
        const want = o.raw && q.raw ? o.lv : o.raw || q.raw ? o.lv + 1 : o.lv;
        if (want > lv && hit(o.box, q.box)) lv = want;
      }
      done.push(q);
    }
    q.lv = lv;
    (level[lv] ||= []).push(q);
  }
  const rows = [];
  for (const l of level) {
    if (!l) continue;
    if (l[0].raw) l.forEach((q) => rows.push({ raw: q.raw }));
    else rows.push({ items: l, paints });
  }
  return { rows, edges };
}
