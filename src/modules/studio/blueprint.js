// Blueprint: a foto ou uma forma do Azulejo redesenhada como prancha técnica,
// em vetor. Tudo é linha reta, círculo exato ou letra de um traço só; nada de
// curva mole. O desenho vira uma lista de peças (prims) que sai igual no canvas
// e no SVG.
//
// Só entra dado real: medidas em px da própria imagem, tamanho da peça, data.

// ---- letra de um traço, numa casa de 4×6: cada par é x,y. y 0 = topo da
// maiúscula, 2 = topo da minúscula, 6 = linha de base, 8 = descida ----
const GLYPHS = {
  A: '0602204246 0444', B: '06003041423303 3344453606', C: '4130100105163645', D: '06003041453606', E: '40000646 0333', F: '400006 0333', G: '41301001051636454323', H: '0006 4046 0343', I: '2026 1030 1636', J: '4045361605', K: '0006 4003 0346', L: '000646', M: '0600224046', N: '06004640', O: '100105163645413010', P: '06003041423303', Q: '100105163645413010 2446', R: '06003041423303 2346', S: '413010010213334445361605', T: '0040 2026', U: '000516364540', V: '002640', W: '0016223640', X: '0046 4006', Y: '002340 2326', Z: '00400646',
  a: '4246 4332120305163645', b: '0006 0312324345361605', c: '4332120305163645', d: '4046 4332120305163645', e: '04444332120305163645', f: '40302126 1232', g: '4247381807 4332120305163645', h: '0006 0312324346', i: '2226 2020', j: '32372818 3030', k: '0006 420446', l: '202536', m: '0602 03122326 23324346', n: '0602 0312324346', o: '120305163645433212', p: '0208 0312324345361605', q: '4248 4332120305163645', r: '0602 03123243', s: '43321203143445361605', t: '202536 1232', u: '0205163645 4246', v: '022642', w: '0216233642', x: '0246 4206', y: '0205163645 42473818', z: '02420646',
  0: '100105163645413010', 1: '112026 1636', 2: '01103041420646', 3: '0110304142334445361605 1333', 4: '300444 3236', 5: '400002324345361605', 6: '4130100105163645433203', 7: '004016', 8: '103041423313020110 133344453616050413', 9: '433414030110304145361605',
  '.': '2626', ',': '2617', '-': '1434', '–': '0444', '/': '4006', ':': '2323 2626', '(': '30111536', ')': '10313516', '+': '2226 0444', '=': '0343 0545', '%': '4006 1111 3535', "'": '2021', '’': '2021', '!': '2024 2626', '?': '011030412324 2626', '×': '1335 3315', 'Ø': '100105163645413010 0640', '#': '1016 3036 0242 0444', _: '0646', '&': '4611203105163644', '*': '2024 0143 0341', '"': '1011 3031', '°': '2011223120',
};
const MARKS = { '\u0301': [[2, 1], [3, 0]], '\u0300': [[1, 0], [2, 1]], '\u0302': [[1, 1], [2, 0], [3, 1]], '\u0303': [[0.6, 1], [1.4, 0.2], [2.6, 0.9], [3.4, 0.1]], '\u0308': null, '\u0327': [[2, 6], [2, 7], [1, 8]] };
const strokesOf = (s) => s.replace(/(\d) (?=\d$)/, '$1').split(' ').map((q) => (q.match(/\d\d/g) || []).map((p) => [+p[0], +p[1]])).filter((q) => q.length);
const NARROW = new Set(["'", '.', ',', ':', '!', '’', 'i', 'l', '(', ')']);

/** Texto em traços: { lines, wide } na altura de maiúscula `cap`. Ideograma volta em `rest`. */
export function strokeText(text, cap) {
  const k = cap / 6;
  const lines = [];
  const rest = [];
  let x = 0;
  for (const raw of String(text)) {
    if (raw === ' ') {
      x += 3 * k;
      continue;
    }
    const [base, ...marks] = GLYPHS[raw] ? [raw] : [...raw.normalize('NFD')];
    if (!GLYPHS[base]) {
      rest.push({ ch: raw, x, size: cap * 1.12 });
      x += cap * 1.2;
      continue;
    }
    const thin = NARROW.has(base) && !marks.length;
    const off = thin ? -1 : 0;
    let list = strokesOf(GLYPHS[base]);
    if (marks.length && (base === 'i' || base === 'j')) list = list.slice(0, 1);
    const up = base === base.toUpperCase() ? -2 : 0;
    for (const m of marks) {
      if (m === '\u0308') list = [...list, [[1, 0.3 + up], [1, 0.3 + up]], [[3, 0.3 + up], [3, 0.3 + up]]];
      else if (MARKS[m]) list = [...list, MARKS[m].map(([a, b]) => [a, m === '\u0327' ? b : b + up])];
    }
    for (const q of list) {
      const pts = q.map(([a, b]) => [x + (a + off) * k, (b - 6) * k]);
      // ponto: um risquinho, pra ter tinta em qualquer programa
      if (pts.length === 1 || pts.every((p) => p[0] === pts[0][0] && p[1] === pts[0][1])) pts.splice(0, 9, [pts[0][0], pts[0][1] - 0.5 * k], pts[0]);
      lines.push(pts);
    }
    x += (thin ? 3.4 : 5.6) * k;
  }
  return { lines, rest, wide: Math.max(0, x - 1.6 * k) };
}

// ---- da imagem pro traço ----
function blur(src, w, h, s) {
  const r = Math.max(1, Math.ceil(s * 2.5));
  const g = Array.from({ length: r * 2 + 1 }, (_, i) => Math.exp(-((i - r) ** 2) / (2 * s * s)));
  const sum = g.reduce((a, b) => a + b);
  const run = (a, dx, dy) => {
    const out = new Float32Array(a.length);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        let v = 0;
        for (let i = -r; i <= r; i++) v += g[i + r] * a[Math.min(h - 1, Math.max(0, y + i * dy)) * w + Math.min(w - 1, Math.max(0, x + i * dx))];
        out[y * w + x] = v / sum;
      }
    return out;
  };
  return run(run(src, 1, 0), 0, 1);
}
/** Menos pontos, cantos vivos (Douglas-Peucker). */
export function simplify(pts, tol) {
  if (pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const todo = [[0, pts.length - 1]];
  while (todo.length) {
    const [a, b] = todo.pop();
    const [ax, ay] = pts[a];
    const dx = pts[b][0] - ax;
    const dy = pts[b][1] - ay;
    const L = Math.hypot(dx, dy);
    let far = 0;
    let at = -1;
    for (let i = a + 1; i < b; i++) {
      const [px, py] = [pts[i][0] - ax, pts[i][1] - ay];
      const d = L < 1e-6 ? Math.hypot(px, py) : Math.abs(px * dy - py * dx) / L;
      if (d > far) [far, at] = [d, i];
    }
    if (far > tol) (keep[at] = 1), todo.push([a, at], [at, b]);
  }
  return pts.filter((_, i) => keep[i]);
}
// quase reto fica reto: 0, 45 e 90 graus
function square(pts) {
  for (let i = 1; i < pts.length; i++) {
    const [a, b] = [pts[i - 1], pts[i]];
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
    if (Math.abs(dy) < Math.abs(dx) * 0.09) b[1] = a[1];
    else if (Math.abs(dx) < Math.abs(dy) * 0.09) b[0] = a[0];
  }
  return pts;
}

/**
 * Lê a imagem (RGBA) e devolve o que a prancha desenha, em fração da imagem:
 * círculos, traços fortes e finos, a luz (pra hachura) e o perfil do corte.
 * detail 0–100.
 */
export function readPhoto(px, w, h, { detail = 50 } = {}) {
  const N = w * h;
  const L = new Float32Array(N);
  for (let i = 0; i < N; i++) L[i] = (0.299 * px[i * 4] + 0.587 * px[i * 4 + 1] + 0.114 * px[i * 4 + 2]) / 255;
  const soft = blur(L, w, h, 2.6 - detail * 0.016);
  const gx = new Float32Array(N);
  const gy = new Float32Array(N);
  const G = new Float32Array(N);
  for (let y = 1; y < h - 1; y++)
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      gx[i] = soft[i + 1 - w] + 2 * soft[i + 1] + soft[i + 1 + w] - soft[i - 1 - w] - 2 * soft[i - 1] - soft[i - 1 + w];
      gy[i] = soft[i + w - 1] + 2 * soft[i + w] + soft[i + w + 1] - soft[i - w - 1] - 2 * soft[i - w] - soft[i - w + 1];
      G[i] = Math.hypot(gx[i], gy[i]);
    }
  const order = Float32Array.from(G).sort();
  const q = (p) => order[Math.min(N - 1, Math.floor(N * p))];
  const strong = Math.max(0.05, q(0.955 - detail * 0.0009));
  const weak = strong * 0.42;
  // só a crista da borda
  const edge = new Uint8Array(N);
  for (let y = 2; y < h - 2; y++)
    for (let x = 2; x < w - 2; x++) {
      const i = y * w + x;
      if (G[i] < weak) continue;
      const [ax, ay] = [Math.abs(gx[i]), Math.abs(gy[i])];
      const s = gx[i] * gy[i] > 0 ? 1 : -1;
      const o = ax > ay * 2.414 ? 1 : ay > ax * 2.414 ? w : w + s;
      if (G[i] >= G[i - o] && G[i] > G[i + o]) edge[i] = G[i] >= strong ? 2 : 1;
    }

  // círculos: cada borda forte vota no centro pra onde ela aponta
  const circles = [];
  const S = Math.min(w, h);
  const [rMin, rMax] = [Math.round(S * 0.055), Math.round(S * 0.47)];
  const pts = [];
  for (let i = 0; i < N; i++) if (edge[i] === 2) pts.push(i);
  const cw = Math.ceil(w / 2);
  const ch = Math.ceil(h / 2);
  const votes = new Float32Array(cw * ch);
  for (const i of pts) {
    const [x, y] = [i % w, (i / w) | 0];
    const [nx, ny] = [gx[i] / G[i], gy[i] / G[i]];
    for (const sg of [-1, 1])
      for (let r = rMin; r <= rMax; r++) {
        const [cx, cy] = [Math.round((x + nx * r * sg) / 2), Math.round((y + ny * r * sg) / 2)];
        if (cx >= 0 && cy >= 0 && cx < cw && cy < ch) votes[cy * cw + cx] += 1 / r;
      }
  }
  const pile = blur(votes, cw, ch, 1.2);
  const TURN = 72;
  for (let round = 0; round < 10 && circles.length < 6; round++) {
    let at = 0;
    for (let i = 1; i < pile.length; i++) if (pile[i] > pile[at]) at = i;
    if (pile[at] <= 0) break;
    const [c0, c1] = [(at % cw) * 2, ((at / cw) | 0) * 2];
    // raios em volta desse centro: quanto da volta tem borda de verdade
    const best = [];
    const axis = [];
    for (let r = rMin; r <= rMax; r++) {
      let got = null;
      for (let oy = -2; oy <= 2; oy += 2)
        for (let ox = -2; ox <= 2; ox += 2) {
          let hit = 0;
          let seen = 0;
          for (let a = 0; a < TURN; a++) {
            const t = (a / TURN) * Math.PI * 2;
            const [ux, uy] = [Math.cos(t), Math.sin(t)];
            let ok = 0;
            let inside = 0;
            for (let d = -1; d <= 1; d++) {
              const x = Math.round(c0 + ox + ux * (r + d));
              const y = Math.round(c1 + oy + uy * (r + d));
              if (x < 2 || y < 2 || x >= w - 2 || y >= h - 2) continue;
              inside = 1;
              const i = y * w + x;
              if (edge[i] && Math.abs(gx[i] * ux + gy[i] * uy) > G[i] * 0.88) ok = 1;
            }
            hit += ok;
            seen += inside;
          }
          const share = hit / Math.max(1, seen);
          if (seen > TURN * 0.7 && (!got || share > got.share)) got = { x: c0 + ox, y: c1 + oy, r, share };
        }
      // círculo pequeno precisa de mais prova: qualquer curva parece um pedaço dele
      if (got && got.share > 0.56 + 0.3 * Math.max(0, 1 - r / (S * 0.2))) best.push(got);
      // no eixo de um círculo já provado, basta menos
      else if (got && got.share > 0.42) axis.push(got);
    }
    best.sort((a, b) => b.share - a.share);
    axis.sort((a, b) => b.share - a.share);
    for (const c of best.length ? [...best, ...axis] : []) if (circles.length < 6 && circles.every((o) => Math.hypot(o.x - c.x, o.y - c.y) > S * 0.03 || Math.abs(o.r - c.r) > S * 0.035)) circles.push(c);
    // limpa a volta desse centro e procura outro
    for (let y = -6; y <= 6; y++) for (let x = -6; x <= 6; x++) {
      const [cx, cy] = [(at % cw) + x, ((at / cw) | 0) + y];
      if (cx >= 0 && cy >= 0 && cx < cw && cy < ch) pile[cy * cw + cx] = 0;
    }
  }
  // círculos que dividem o mesmo eixo ficam com o centro igual
  circles.sort((a, b) => b.share * b.r - a.share * a.r);
  circles.forEach((c, i) => {
    const host = circles.slice(0, i).find((o) => Math.hypot(o.x - c.x, o.y - c.y) < S * 0.02);
    if (host) [c.x, c.y] = [host.x, host.y];
  });
  // a borda que virou círculo não é desenhada duas vezes
  for (const c of circles)
    for (let i = 0; i < N; i++) if (edge[i] && Math.abs(Math.hypot((i % w) - c.x, ((i / w) | 0) - c.y) - c.r) < Math.max(3.2, c.r * 0.1)) edge[i] = 0;

  // segue cada borda, sempre pra frente
  const lines = [];
  const NEAR = [1, -1, w, -w, w + 1, w - 1, -w + 1, -w - 1];
  const walk = (i) => {
    const out = [];
    let [dx, dy] = [0, 0];
    while (i >= 0) {
      const [x, y] = [i % w, (i / w) | 0];
      if (out.length) [dx, dy] = [dx * 0.6 + (x - out.at(-1)[0]) * 0.4, dy * 0.6 + (y - out.at(-1)[1]) * 0.4];
      out.push([x, y, G[i]]);
      edge[i] = 0;
      let next = -1;
      let top = -9;
      for (const o of NEAR) {
        const j = i + o;
        if (j < 0 || j >= N || !edge[j]) continue;
        const [ex, ey] = [(j % w) - x, ((j / w) | 0) - y];
        if (Math.abs(ex) > 1) continue;
        const v = (ex * dx + ey * dy) / Math.hypot(ex, ey);
        if (v > top) [top, next] = [v, j];
      }
      i = next;
    }
    return out;
  };
  const least = S * (0.085 - detail * 0.0006);
  for (const s of pts) {
    if (edge[s] !== 2) continue;
    const a = walk(s);
    let b = [];
    for (const o of NEAR) if (edge[s + o]) {
      b = walk(s + o);
      break;
    }
    const all = [...b.reverse(), ...a];
    if (all.length < least) continue;
    const mean = all.reduce((v, p) => v + p[2], 0) / all.length;
    const flat = square(simplify(all.map((p) => [p[0] + 0.5, p[1] + 0.5]), 1.15));
    lines.push({ pts: flat.map(([x, y]) => [x / w, y / h]), bold: mean > strong * 1.25 && all.length > least * 1.6, size: all.length });
  }
  lines.sort((a, b) => b.size - a.size);
  const dark = blur(L, w, h, 2.2);
  const tones = Float32Array.from(dark).sort();
  return {
    w, h, circles: circles.map((c) => ({ x: (c.x + 0.5) / w, y: (c.y + 0.5) / h, r: c.r / h })),
    lines: lines.slice(0, 90 + detail * 4),
    dark: (x, y) => dark[Math.min(h - 1, Math.max(0, Math.floor(y * h))) * w + Math.min(w - 1, Math.max(0, Math.floor(x * w)))],
    // abaixo disto é sombra, e abaixo disto é sombra funda
    deep: [Math.min(0.3, tones[Math.floor(N * 0.3)]), Math.min(0.13, tones[Math.floor(N * 0.13)])],
  };
}

/** Os contornos exatos de uma forma do Azulejo, em fração da casa. svg: o miolo do desenho em 1000×1000. */
export function readShape(svg) {
  const host = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  host.setAttribute('viewBox', '0 0 1000 1000');
  host.setAttribute('width', '1000');
  host.setAttribute('height', '1000');
  host.style.cssText = 'position:fixed;left:-3000px;top:0;visibility:hidden';
  host.innerHTML = svg;
  document.body.appendChild(host);
  const loops = [];
  try {
    const home = host.getScreenCTM().inverse();
    host.querySelectorAll('path,rect,circle,ellipse,polygon').forEach((el) => {
      if (el.closest('defs,mask,clipPath')) return;
      const m = home.multiply(el.getScreenCTM());
      const parts = el.tagName === 'path' ? el.getAttribute('d').split(/(?=[Mm])/).filter((d) => d.trim()) : [null];
      parts.forEach((d) => {
        let g = el;
        if (parts.length > 1 && !/^m/.test(d.trim())) {
          g = el.cloneNode();
          g.setAttribute('d', d);
          el.parentNode.appendChild(g);
        } else if (parts.length > 1 && d !== parts[0]) return;
        const len = g.getTotalLength();
        const n = Math.max(48, Math.min(900, Math.round(len / 4)));
        const pts = Array.from({ length: n + 1 }, (_, i) => {
          const p = g.getPointAtLength((len * i) / n).matrixTransform(m);
          return [p.x / 1000, p.y / 1000];
        });
        if (g !== el) g.remove();
        loops.push(pts);
      });
    });
  } finally {
    host.remove();
  }
  return loops.map((pts) => {
    const c = pts.slice(1).reduce((a, p) => [a[0] + p[0] / (pts.length - 1), a[1] + p[1] / (pts.length - 1)], [0, 0]);
    const rs = pts.map((p) => Math.hypot(p[0] - c[0], p[1] - c[1]));
    const r = rs.reduce((a, b) => a + b) / rs.length;
    if (r > 0.01 && Math.max(...rs) - Math.min(...rs) < r * 0.012) return { circle: { x: c[0], y: c[1], r }, pts };
    return { pts: simplify(pts, 0.0006) };
  });
}

// ---- a prancha ----
/**
 * o: { photo | shape, sheet, hatch, dims, cut (0–100 ou -1), title, rows: [[nome, valor]], px: [largura, altura] real, words }
 * Devolve a lista de peças. Pesos: 3 contorno, 1.5 borda, 1 cota e eixo, .7 hachura.
 */
export function drawPlan(w, h, o) {
  const u = Math.min(w, h) / 1000;
  const sheet = o.sheet !== false;
  const out = [];
  const T = [3.1 * u, 1.7 * u, 1.05 * u, 0.75 * u];
  const line = (pts, t = 2, dash = null, closed = false) => out.push({ t: 'line', pts, w: T[t], dash: dash && dash.map((v) => v * u), closed });
  const circle = (x, y, r, t = 0, dash = null) => out.push({ t: 'circle', x, y, r, w: T[t], dash: dash && dash.map((v) => v * u) });
  // vão no desenho, pro número não brigar com os traços
  const clear = (x, y, a, b) => out.push({ t: 'gap', pts: [[x, y], [x + a, y], [x + a, y + b], [x, y + b]] });
  const fill = (pts) => out.push({ t: 'fill', pts });
  const AXIS = [22, 5, 5, 5];
  function text(s, x, y, cap, { ax = 0, ay = 0, rot = 0, t = 2 } = {}) {
    const m = strokeText(s, cap);
    const c = Math.cos(rot);
    const n = Math.sin(rot);
    const at = ([a, b]) => {
      const [p, q] = [a - m.wide * ax, b + cap * ay];
      return [x + p * c - q * n, y + p * n + q * c];
    };
    m.lines.forEach((q) => line(q.map(at), t));
    m.rest.forEach((r) => {
      const [p, q] = at([r.x, 0]);
      out.push({ t: 'text', s: r.ch, x: p, y: q, size: r.size, rot });
    });
    return m.wide;
  }
  const arrow = (x, y, dx, dy, s = 13 * u) => fill([[x, y], [x - dx * s - dy * s * 0.17, y - dy * s + dx * s * 0.17], [x - dx * s + dy * s * 0.17, y - dy * s - dx * s * 0.17]]);
  // cota entre dois pontos: chamadas com folga, seta cheia e o número no vão
  function dim(a, b, off, label, cap = 13 * u) {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (len < 40 * u) return;
    const [dx, dy] = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
    const [nx, ny] = [-dy, dx];
    const s = Math.sign(off);
    const go = (p, d) => [p[0] + nx * d, p[1] + ny * d];
    line([go(a, 6 * u * s), go(a, off + 7 * u * s)]);
    line([go(b, 6 * u * s), go(b, off + 7 * u * s)]);
    const [p, q] = [go(a, off), go(b, off)];
    const rot = Math.abs(dy) > Math.abs(dx) ? -Math.PI / 2 : 0;
    const wide = strokeText(label, cap).wide + 14 * u;
    const mid = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    line([p, [mid[0] - (dx * wide) / 2, mid[1] - (dy * wide) / 2]]);
    line([[mid[0] + (dx * wide) / 2, mid[1] + (dy * wide) / 2], q]);
    arrow(p[0], p[1], -dx, -dy);
    arrow(q[0], q[1], dx, dy);
    text(label, mid[0], mid[1], cap, { ax: 0.5, ay: 0.5, rot });
  }
  // hachura a 45 graus dentro do que `inside(x, y)` disser
  function hatch(box, inside, gap, flip = false, t = 3) {
    const [x0, y0, a, b] = box;
    const st = Math.max(1, 1.6 * u);
    for (let k = gap / 2; k < a + b; k += gap) {
      let from = null;
      const len = Math.min(k, b) - Math.max(0, k - a);
      const start = Math.max(0, k - a);
      for (let d = 0; d <= len + st; d += st) {
        const yy = Math.min(start + d, start + len);
        const xx = k - yy;
        const X = flip ? x0 + a - xx : x0 + xx;
        const Y = y0 + yy;
        const on = d <= len && inside(X, Y);
        if (on && !from) from = [X, Y];
        else if (!on && from) {
          const end = [X, Y];
          if (Math.hypot(end[0] - from[0], end[1] - from[1]) > gap * 1.1) line([from, end], t);
          from = null;
        }
      }
    }
  }

  const asp = o.shape ? 1 : w / h;
  let V; // a vista: [x, y, largura, altura]
  let sec = null; // o corte embaixo dela
  let col = null; // coluna da direita
  let foot = null; // legenda
  const cut = o.cut >= 0 ? o.cut / 100 : -1;
  if (sheet) {
    const m = 20 * u;
    const z = 24 * u;
    const F = [m + z, m + z, w - (m + z) * 2, h - (m + z) * 2];
    // moldura com zonas
    line([[m, m], [w - m, m], [w - m, h - m], [m, h - m]], 2, null, true);
    line([[F[0], F[1]], [F[0] + F[2], F[1]], [F[0] + F[2], F[1] + F[3]], [F[0], F[1] + F[3]]], 0, null, true);
    const nx = Math.max(2, Math.round(F[2] / (230 * u)) & ~1);
    const ny = Math.max(2, Math.round(F[3] / (230 * u)) & ~1);
    for (let i = 0; i < nx; i++) {
      const x = F[0] + (F[2] * (i + 0.5)) / nx;
      const e = F[0] + (F[2] * (i + 1)) / nx;
      for (const y of [m + z / 2, h - m - z / 2]) text(String(i + 1), x, y, 10 * u, { ax: 0.5, ay: 0.5 });
      if (i < nx - 1) for (const y of [m, h - m - z]) line([[e, y], [e, y + z]]);
    }
    for (let i = 0; i < ny; i++) {
      const y = F[1] + (F[3] * (i + 0.5)) / ny;
      const e = F[1] + (F[3] * (i + 1)) / ny;
      for (const x of [m + z / 2, w - m - z / 2]) text('ABCDEFGHJKLM'[i], x, y, 10 * u, { ax: 0.5, ay: 0.5 });
      if (i < ny - 1) for (const x of [m, w - m - z]) line([[x, e], [x + z, e]]);
    }
    const side = w / h > 1.12;
    const pad = 34 * u;
    const dimRoom = o.dims ? 58 * u : 0;
    const blockH = 40 * u + o.rows.length * 25 * u;
    const secH = cut >= 0 ? 120 * u : 0;
    const secRoom = secH ? secH + 66 * u : 0;
    let roomW = F[2] - pad * 2 - dimRoom;
    let roomH = F[3] - pad * 2 - dimRoom - secRoom;
    if (side) roomW -= 330 * u;
    else roomH -= blockH + 10 * u;
    const vw = Math.min(roomW, roomH * asp);
    const vh = vw / asp;
    const vx = F[0] + pad + dimRoom + (roomW - vw) / 2;
    const vy = F[1] + pad + dimRoom + Math.max(0, (roomH - vh) / 2);
    V = [vx, vy, vw, vh];
    if (secH) sec = [vx, vy + vh + 56 * u, vw, secH];
    const colW = side ? F[0] + F[2] - (vx + vw + 44 * u) : F[2];
    const cw = side ? Math.min(colW, 420 * u) : F[2];
    foot = [F[0] + F[2] - cw, F[1] + F[3] - blockH, cw, blockH];
    if (side) col = [foot[0] + 26 * u, F[1] + pad + dimRoom, cw - 52 * u, F[3] - blockH - pad * 2 - dimRoom];
  } else {
    // por cima da foto: a vista é a peça inteira
    V = o.shape ? [w / 2 - Math.min(w, h) * 0.36, h / 2 - Math.min(w, h) * 0.36, Math.min(w, h) * 0.72, Math.min(w, h) * 0.72] : [0, 0, w, h];
  }
  const X = (x) => V[0] + x * V[2];
  const Y = (y) => V[1] + y * V[3];
  const pxOf = (v) => String(Math.round(v)).replace(/\B(?=(\d{3})+$)/g, ' ');
  const cross = (x, y, r) => {
    const e = r + 16 * u;
    line([[x - e, y], [x + e, y]], 2, AXIS);
    line([[x, y - e], [x, y + e]], 2, AXIS);
  };
  let circles = [];

  // ---- a vista ----
  if (o.shape) {
    const drawLoops = (box, weight) =>
      o.shape.forEach((l) => {
        if (l.circle) circle(box[0] + l.circle.x * box[2], box[1] + l.circle.y * box[2], l.circle.r * box[2], weight);
        else line(l.pts.map(([a, b]) => [box[0] + a * box[2], box[1] + b * box[2]]), weight, null, true);
      });
    // a casa do Azulejo em volta, e a grade de quatro
    line([[V[0], V[1]], [V[0] + V[2], V[1]], [V[0] + V[2], V[1] + V[3]], [V[0], V[1] + V[3]]], 2, [9, 6], true);
    cross(X(0.5), Y(0.5), V[2] / 2);
    for (const k of [0.25, 0.75]) {
      line([[X(k), V[1]], [X(k), V[1] + V[3]]], 3, [3, 7]);
      line([[V[0], Y(k)], [V[0] + V[2], Y(k)]], 3, [3, 7]);
    }
    const inShape = (x, y) => insideLoops(o.shape, (x - V[0]) / V[2], (y - V[1]) / V[3]);
    if (o.hatch) hatch(V, inShape, 13 * u);
    drawLoops(V, 0);
    circles = o.shape.filter((l) => l.circle).map((l) => l.circle);
  } else {
    const p = o.photo;
    if (o.hatch) {
      const at = (lim) => (x, y) => p.dark((x - V[0]) / V[2], (y - V[1]) / V[3]) < lim;
      hatch(V, at(p.deep[0]), 9 * u);
      hatch(V, at(p.deep[1]), 9 * u, true);
    }
    p.lines.forEach((l) => line(l.pts.map(([a, b]) => [X(a), Y(b)]), l.bold ? 0 : 1));
    circles = p.circles;
    circles.forEach((c) => circle(X(c.x), Y(c.y), c.r * V[3], 0));
    // o quadro da foto
    if (sheet) line([[V[0], V[1]], [V[0] + V[2], V[1]], [V[0] + V[2], V[1] + V[3]], [V[0], V[1] + V[3]]], 1, null, true);
  }
  const seen = [];
  circles.forEach((c) => {
    const same = circles.filter((d) => d.x === c.x && d.y === c.y);
    if (!seen.some((s) => s.x === c.x && s.y === c.y)) cross(X(c.x), Y(c.y), Math.max(...same.map((d) => d.r)) * V[3]);
    seen.push(c);
  });

  // ---- cotas ----
  const real = o.shape ? null : o.px;
  const unit = (v) => (real ? `${pxOf(v * real[1])} px` : `${(v * 100).toFixed(v * 100 % 1 < 0.05 || v * 100 % 1 > 0.95 ? 0 : 1)}%`);
  if (o.dims) {
    if (sheet && real) {
      dim([V[0], V[1]], [V[0] + V[2], V[1]], -30 * u, `${pxOf(real[0])} px`);
      dim([V[0], V[1]], [V[0], V[1] + V[3]], 56 * u, `${pxOf(real[1])} px`);
    } else if (sheet) {
      dim([V[0], V[1]], [V[0] + V[2], V[1]], -30 * u, '100%');
      dim([V[0], V[1]], [V[0], V[1] + V[3]], 56 * u, '100%');
    }
    // diâmetro: a linha passa pelo centro e a chamada sai pra fora
    const side = new Map();
    circles.forEach((c, i) => {
      const r = c.r * V[3];
      const a = -Math.PI / 4 - (i % 3) * 0.42;
      const [cx, cy, dx, dy] = [X(c.x), Y(c.y), Math.cos(a), Math.sin(a)];
      const right = c.x < 0.62 ? 1 : -1;
      const D = dx * right;
      const p1 = [cx + D * r, cy + dy * r];
      line([[cx - D * r, cy - dy * r], p1]);
      arrow(p1[0], p1[1], D, dy);
      arrow(cx - D * r, cy - dy * r, -D, -dy);
      const label = `Ø ${unit(c.r * 2)}`;
      const cap = 14 * u;
      const wide = strokeText(label, cap).wide;
      const used = side.get(right) || [];
      let ey = p1[1] - 34 * u;
      while (used.some((v) => Math.abs(v - ey) < 26 * u)) ey -= 26 * u;
      ey = Math.max(V[1] + 24 * u, ey);
      side.set(right, [...used, ey]);
      const ex = Math.min(V[0] + V[2] - wide - 14 * u, Math.max(V[0] + wide + 14 * u, p1[0] + 34 * u * right));
      clear(right > 0 ? ex : ex - wide - 8 * u, ey - 7 * u - cap * 1.25, wide + 8 * u, cap * 1.5 + 6 * u);
      line([p1, [ex, ey], [ex + (wide + 8 * u) * right, ey]]);
      text(label, right > 0 ? ex + 4 * u : ex - wide - 4 * u, ey - 7 * u, cap, { t: 1 });
    });
  }

  // ---- corte A–A ----
  if (cut >= 0) {
    const y = Y(cut);
    const e = sheet ? 20 * u : -24 * u;
    line([[V[0] - e, y], [V[0] + V[2] + e, y]], 2, AXIS);
    for (const [x, s] of [[V[0] - e, 1], [V[0] + V[2] + e, -1]]) {
      line([[x, y], [x + 26 * u * s, y]], 0);
      line([[x + 3 * u * s, y], [x + 3 * u * s, y + 22 * u]], 1);
      arrow(x + 3 * u * s, y + 30 * u, 0, 1, 16 * u);
      text('A', x + (sheet ? 3 * u * s : 24 * u * s), y - 9 * u, 15 * u, { ax: 0.5, t: 1 });
    }
    if (sec) {
      const [sx, sy, sw, sh] = sec;
      const base = sy + sh;
      if (o.shape) {
        // peça chapada: onde o corte passa por dentro tem material
        const n = 800;
        let from = -1;
        const top = sy + sh * 0.35;
        for (let i = 0; i <= n; i++) {
          const on = i < n && insideLoops(o.shape, (i + 0.5) / n, cut);
          if (on && from < 0) from = i / n;
          if (!on && from >= 0) {
            const [a, b] = [sx + from * sw, sx + (i / n) * sw];
            line([[a, top], [b, top], [b, base], [a, base]], 0, null, true);
            hatch([a, top, b - a, base - top], () => true, 11 * u);
            for (const q of [a, b]) line([[q, y + 6 * u], [q, top - 6 * u]], 3, [10, 5]);
            from = -1;
          }
        }
      } else {
        // o relevo é a luz de verdade nessa linha da foto
        const n = Math.round(sw / (3 * u));
        const raw = Array.from({ length: n + 1 }, (_, i) => [sx + (sw * i) / n, base - 8 * u - o.photo.dark(i / n, cut) * (sh - 8 * u)]);
        const top = simplify(raw, 2.2 * u);
        const hAt = (x) => raw[Math.min(n, Math.max(0, Math.round(((x - sx) / sw) * n)))][1];
        hatch([sx, sy, sw, sh], (a, b) => b > hAt(a), 10 * u);
        line([[sx, base], ...top, [sx + sw, base]], 0, null, true);
        circles.forEach((c) => {
          const d = ((cut - c.y) * V[3]) / (c.r * V[3]);
          if (Math.abs(d) >= 1) return;
          const half = Math.sqrt(1 - d * d) * c.r * V[3];
          for (const q of [X(c.x) - half, X(c.x) + half]) if (q > V[0] && q < V[0] + V[2]) line([[q, y + 6 * u], [q, hAt(q) - 5 * u]], 3, [10, 5]);
        });
      }
      text(`${o.words.cut} A–A`, sx, sy - 12 * u, 13 * u, { t: 1 });
      line([[sx, sy - 6 * u], [sx + strokeText(`${o.words.cut} A–A`, 13 * u).wide, sy - 6 * u]], 2);
    }
  }

  // um pedaço do desenho em 2:1, com a mesma linha e a mesma sombra
  function zoomed(mx, top, maxR, maxH) {
    const R = Math.min(maxR, (maxH - 34 * u) / 2);
    if (R < 70 * u) return;
    const c = circles[0] || { x: 0.5, y: cut >= 0 ? cut : 0.5, r: 0 };
    // mira na beirada do círculo, onde o desenho muda
    const r0 = R / 2;
    const [ox, oy] = [Math.min(V[0] + V[2] - r0, Math.max(V[0] + r0, X(c.x) - c.r * V[3] * 0.75)), Math.min(V[1] + V[3] - r0, Math.max(V[1] + r0, Y(c.y) - c.r * V[3] * 0.75))];
    const my = top + R;
    const at = ([x, y]) => [mx + (x - ox) * 2, my + (y - oy) * 2];
    // só o que cai dentro da lente: corta cada trecho na circunferência
    const part = (pts, t) => {
      let run = [];
      const flush = () => (run.length > 1 && line(run, t), (run = []));
      for (let i = 1; i < pts.length; i++) {
        const [a, b] = [pts[i - 1], pts[i]];
        const d = [b[0] - a[0], b[1] - a[1]];
        const f = [a[0] - mx, a[1] - my];
        const A = d[0] ** 2 + d[1] ** 2;
        const B = f[0] * d[0] + f[1] * d[1];
        const q = B * B - A * (f[0] ** 2 + f[1] ** 2 - R * R);
        if (A < 1e-9 || q <= 0) {
          if (A >= 1e-9) flush();
          continue;
        }
        const [t0, t1] = [Math.max(0, (-B - Math.sqrt(q)) / A), Math.min(1, (-B + Math.sqrt(q)) / A)];
        if (t0 >= t1) {
          flush();
          continue;
        }
        const p = (k) => [a[0] + d[0] * k, a[1] + d[1] * k];
        if (t0 > 0) flush();
        if (!run.length) run.push(p(t0));
        run.push(p(t1));
        if (t1 < 1) flush();
      }
      flush();
    };
    if (o.hatch) {
      const dark = (lim) => (x, y) => {
        if ((x - mx) ** 2 + (y - my) ** 2 > R * R) return false;
        return o.photo.dark((ox + (x - mx) / 2 - V[0]) / V[2], (oy + (y - my) / 2 - V[1]) / V[3]) < lim;
      };
      hatch([mx - R, my - R, R * 2, R * 2], dark(o.photo.deep[0]), 13 * u);
      hatch([mx - R, my - R, R * 2, R * 2], dark(o.photo.deep[1]), 13 * u, true);
    }
    o.photo.lines.forEach((l) => part(l.pts.map(([a, b]) => at([X(a), Y(b)])), l.bold ? 0 : 1));
    circles.forEach((k) => part(Array.from({ length: 181 }, (_, i) => at([X(k.x) + Math.cos((i / 90) * Math.PI) * k.r * V[3], Y(k.y) + Math.sin((i / 90) * Math.PI) * k.r * V[3]])), 0));
    circle(mx, my, R, 1);
    circle(ox, oy, r0, 1, [12, 5]);
    clear(ox - r0 * 0.72 - 24 * u, oy - r0 * 0.72 - 22 * u, 20 * u, 22 * u);
    text('B', ox - r0 * 0.72 - 20 * u, oy - r0 * 0.72 - 4 * u, 14 * u, { t: 1 });
    text(`${o.words.detail} B  2:1`, mx, my + R + 26 * u, 13 * u, { ax: 0.5, t: 1 });
  }

  // ---- coluna da direita: as quatro posições da forma, ou a tabela de medidas ----
  if (col && col[2] > 150 * u) {
    const [cx, cy, cw, ch] = col;
    if (o.shape) {
      const s = Math.min((cw - 30 * u) / 2, (ch - 80 * u) / 2);
      if (s > 50 * u)
        [0, 1, 2, 3].forEach((k) => {
          const box = [cx + (k % 2) * (s + 30 * u), cy + (k >> 1) * (s + 44 * u), s];
          const spin = ([a, b]) => [[a, b], [1 - b, a], [1 - a, 1 - b], [b, 1 - a]][k];
          line([[box[0], box[1]], [box[0] + s, box[1]], [box[0] + s, box[1] + s], [box[0], box[1] + s]], 3, [6, 5], true);
          o.shape.forEach((l) => {
            const q = l.circle ? spin([l.circle.x, l.circle.y]) : null;
            if (q) circle(box[0] + q[0] * s, box[1] + q[1] * s, l.circle.r * s, 1);
            else line(l.pts.map(spin).map(([a, b]) => [box[0] + a * s, box[1] + b * s]), 1, null, true);
          });
          text(`${k * 90}°`, box[0], box[1] + s + 20 * u, 11 * u);
        });
    } else {
     let room = cy;
     if (circles.length) {
      const rh = 27 * u;
      const cols = [0, 0.14, 0.44, 1].map((k) => cx + cw * k);
      const rows = [['', 'Ø', o.words.center], ...circles.map((c, i) => [String(i + 1), `${pxOf(c.r * 2 * real[1])}`, `${pxOf(c.x * real[0])}, ${pxOf(c.y * real[1])}`])];
      rows.forEach((r, i) => {
        const y = cy + rh * i;
        line([[cx, y], [cx + cw, y]], i < 2 ? 1 : 3);
        r.forEach((s, k) => text(s, cols[k] + 8 * u, y + rh / 2, 11.5 * u, { ay: 0.5 }));
      });
      const end = cy + rh * rows.length;
      line([[cx, end], [cx + cw, end]], 1);
      cols.forEach((x) => line([[x, cy], [x, end]], x === cols[0] || x === cols[3] ? 1 : 3));
      room = end + 40 * u;
     }
     zoomed(cx + cw / 2, room, cw / 2, cy + ch - room);
    }
  }

  // ---- legenda ----
  if (foot) {
    const [fx, fy, fw, fh] = foot;
    line([[fx, fy + fh], [fx, fy], [fx + fw, fy]], 0);
    const cap = 19 * u;
    const long = strokeText(o.title, cap).wide;
    text(o.title, fx + 16 * u, fy + 20 * u, cap * Math.min(1, (fw - 32 * u) / Math.max(1, long)), { ay: 0.5, t: 1 });
    const x2 = fx + Math.min(fw * 0.36, 150 * u);
    line([[fx, fy + 40 * u], [fx + fw, fy + 40 * u]], 1);
    line([[x2, fy + 40 * u], [x2, fy + fh]], 3);
    o.rows.forEach(([a, b], i) => {
      const y = fy + 40 * u + 25 * u * i;
      if (i) line([[fx, y], [fx + fw, y]], 3);
      text(a, fx + 16 * u, y + 12.5 * u, 10.5 * u, { ay: 0.5 });
      const room = fx + fw - x2 - 24 * u;
      text(b, x2 + 12 * u, y + 12.5 * u, 10.5 * u * Math.min(1, room / Math.max(1, strokeText(b, 10.5 * u).wide)), { ay: 0.5 });
    });
  }
  return out;
}
/** Par-ímpar: dentro de um contorno e fora do furo. */
export function insideLoops(loops, x, y) {
  let on = false;
  for (const { pts } of loops)
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [a, b] = [pts[i], pts[j]];
      if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) on = !on;
    }
  return on;
}

// ---- sair ----
export function paintPlan(x, prims, ink, paper, w, h, hole = paper) {
  if (paper) {
    x.fillStyle = paper;
    x.fillRect(0, 0, w, h);
  }
  x.strokeStyle = x.fillStyle = ink;
  x.lineCap = 'square';
  x.lineJoin = 'miter';
  x.miterLimit = 3;
  for (const p of prims) {
    x.beginPath();
    if (p.t === 'text') {
      x.save();
      x.translate(p.x, p.y);
      x.rotate(p.rot || 0);
      x.font = `400 ${p.size}px ${JP}`;
      x.fillText(p.s, 0, 0);
      x.restore();
      continue;
    }
    if (p.t === 'circle') x.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    else {
      p.pts.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b)));
      if (p.closed || p.t !== 'line') x.closePath();
    }
    if (p.t === 'gap') {
      x.fillStyle = hole;
      x.fill();
      x.fillStyle = ink;
    } else if (p.t === 'fill') x.fill();
    else {
      x.lineWidth = p.w;
      x.lineCap = p.dash ? 'butt' : 'square';
      x.setLineDash(p.dash || []);
      x.stroke();
    }
  }
  x.setLineDash([]);
}
const JP = '"Yu Gothic UI", "Hiragino Sans", "Noto Sans JP", sans-serif';
export function planSvg(prims, ink, paper, w, h, hole = paper) {
  const n = (v) => +v.toFixed(2);
  const d = (pts, z) => 'M' + pts.map(([a, b]) => `${n(a)} ${n(b)}`).join('L') + (z ? 'Z' : '');
  // uma camada por peso de linha, pra editar no Illustrator. O que vem depois
  // do primeiro vão (cotas e detalhe) fica por cima dele
  const cutAt = prims.findIndex((p) => p.t === 'gap');
  const layers = (list, tag) => {
    const by = new Map();
    const put = (k, v) => by.set(k, (by.get(k) || '') + v);
    for (const p of list) {
      if (p.t === 'fill') put('fill', d(p.pts, true));
      else if (p.t === 'line' || p.t === 'circle') put(`${n(p.w)}|${p.dash ? p.dash.map(n).join(' ') : ''}`, p.t === 'circle' ? `M${n(p.x - p.r)} ${n(p.y)}a${n(p.r)} ${n(p.r)} 0 1 0 ${n(p.r * 2)} 0a${n(p.r)} ${n(p.r)} 0 1 0 ${n(-p.r * 2)} 0Z` : d(p.pts, p.closed));
    }
    return `<g id="${tag}">${[...by]
      .map(([k, v]) => {
        if (k === 'fill') return `<path fill="${ink}" d="${v}"/>`;
        const [wd, dash] = k.split('|');
        return `<path fill="none" stroke="${ink}" stroke-width="${wd}" stroke-linejoin="miter" stroke-miterlimit="3" stroke-linecap="${dash ? 'butt' : 'square'}"${dash ? ` stroke-dasharray="${dash}"` : ''} d="${v}"/>`;
      })
      .join('')}</g>`;
  };
  const esc = (s) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
  const holes = prims.filter((p) => p.t === 'gap').map((p) => d(p.pts, true)).join('');
  const body = cutAt < 0 ? [layers(prims, 'desenho')] : [layers(prims.slice(0, cutAt), 'desenho'), holes && `<path fill="${hole}" d="${holes}"/>`, layers(prims.slice(cutAt), 'cotas')];
  const texts = prims.filter((p) => p.t === 'text').map((p) => `<text x="${n(p.x)}" y="${n(p.y)}" font-size="${n(p.size)}" font-family="Yu Gothic UI, Hiragino Sans, Noto Sans JP, sans-serif" fill="${ink}"${p.rot ? ` transform="rotate(${n((p.rot * 180) / Math.PI)} ${n(p.x)} ${n(p.y)})"` : ''}>${esc(p.s)}</text>`);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n(w)} ${n(h)}" width="${n(w)}" height="${n(h)}">${paper ? `<rect width="${n(w)}" height="${n(h)}" fill="${paper}"/>` : ''}${body.join('')}${texts.join('')}</svg>`;
}
