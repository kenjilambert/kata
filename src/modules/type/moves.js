// Contas puras das duas animações que mudam a palavra de lugar (sem canvas,
// testadas no Node):
//   trocar de palavra — quem vira quem (pairUp) e por onde vai (travel)
//   cair              — onde cada forma pousa e empilha (dropPlan, fallAt)
// Tudo sai de números fixos por forma: o mesmo estado dá o mesmo vídeo.
const TAU = Math.PI * 2;
export const WORD_WAYS = ['hop', 'swirl', 'burst', 'rain'];
// quanto dura a viagem, em segundos, na velocidade Médio
export const WAY_SEC = { hop: 1.6, swirl: 2.1, burst: 2, rain: 2 };
const STAGGER = { hop: 0.55, swirl: 0.35, burst: 0.18, rain: 0.5 };

export function rnd(i, s = 0) {
  let h = (i * 374761393 + s * 668265263 + 1013904223) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const mix = (a, b, k) => a + (b - a) * k;
const inOut = (p) => (p < 0.5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2);
const inOutSoft = (p) => (p < 0.5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2);
const outCubic = (p) => 1 - (1 - p) ** 3;
const step = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
// menor giro entre dois ângulos
const turnTo = (a, b) => ((((b - a + Math.PI) % TAU) + TAU) % TAU) - Math.PI;

// ---------- trocar de palavra ----------

// Quem vira quem. A e B são listas de {x, y} já na mesma medida (0..1 da caixa
// de cada palavra). Corta as duas ao meio pelo mesmo eixo, e de novo, até
// sobrar uma: quem estava no canto de cima vai pro canto de cima, sem
// embaralhar. Quando uma palavra tem mais formas, as que sobram dividem o
// destino (kind 'out': some no caminho) ou a origem (kind 'in': nasce dela).
export function pairUp(A, B, aspect = 1) {
  const out = [];
  if (!A.length || !B.length) return out;
  const by = (P, k) => (k === 'x' ? (a, b) => P[a].x - P[b].x || P[a].y - P[b].y || a - b : (a, b) => P[a].y - P[b].y || P[a].x - P[b].x || a - b);
  const span = (P, ids) => {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const i of ids) {
      x0 = Math.min(x0, P[i].x);
      x1 = Math.max(x1, P[i].x);
      y0 = Math.min(y0, P[i].y);
      y1 = Math.max(y1, P[i].y);
    }
    return [(x1 - x0) * aspect, y1 - y0];
  };
  const stack = [[A.map((_, i) => i), B.map((_, i) => i)]];
  while (stack.length) {
    const [ia, ib] = stack.pop();
    if (ia.length === 1 || ib.length === 1) {
      const many = ia.length > 1 ? ia : ib;
      const one = ia.length > 1 ? B[ib[0]] : A[ia[0]];
      const P = ia.length > 1 ? A : B;
      let best = many[0];
      let bd = Infinity;
      for (const i of many) {
        const d = ((P[i].x - one.x) * aspect) ** 2 + (P[i].y - one.y) ** 2;
        if (d < bd) ((bd = d), (best = i));
      }
      for (const i of many) out.push(ia.length > 1 ? { a: i, b: ib[0], kind: i === best ? 'go' : 'out' } : { a: ia[0], b: i, kind: i === best ? 'go' : 'in' });
      continue;
    }
    const [aw, ah] = span(A, ia);
    const [bw, bh] = span(B, ib);
    const k = aw + bw >= ah + bh ? 'x' : 'y';
    ia.sort(by(A, k));
    ib.sort(by(B, k));
    const small = Math.min(ia.length, ib.length);
    const m = small >> 1;
    const ca = ia.length === small ? m : Math.round((ia.length * m) / small);
    const cb = ib.length === small ? m : Math.round((ib.length * m) / small);
    stack.push([ia.slice(0, ca), ib.slice(0, cb)], [ia.slice(ca), ib.slice(cb)]);
  }
  return out;
}

// atraso de cada forma (0..1): a onda que faz a troca correr pela palavra
// u, v = posição no quadro (0..1) de onde ela sai e pra onde vai
export function wordDelay(way, { ua, va, ub, h }) {
  if (way === 'rain') return clamp01(0.5 * ua + 0.38 * (1 - va) + 0.12 * h);
  if (way === 'burst') return h;
  if (way === 'swirl') return clamp01(0.75 * Math.hypot(ua - 0.5, va - 0.5) * 1.4 + 0.25 * h);
  return clamp01(0.82 * ((ua + ub) / 2) + 0.18 * h);
}
export const localProgress = (way, p, delay) => {
  const s = STAGGER[way] ?? 0.4;
  return clamp01((p - delay * s) / (1 - s));
};

// Onde está uma forma no meio da viagem. a e b = {x, y, rot, s} (casa de saída
// e de chegada); p = progresso dela (0..1). Devolve também de que lado estão
// a cor e o desenho (side 0 = palavra velha): a troca acontece com a forma de
// lado (fx = 0, como uma carta virando) ou fora do quadro, então nunca pisca.
export function travel(way, a, b, p, { W, H, h, h2, kind, same, pad }) {
  let x, y, rot, s, side, fx = 1;
  const born = kind === 'in';
  const gone = kind === 'out';
  if (way === 'rain') {
    // escorre pra baixo, sai do quadro e a palavra nova entra por cima
    const out = H + pad;
    const total = b.y + H + pad * 2 - a.y;
    const yy = a.y + total * inOutSoft(p);
    const past = yy > out;
    side = past ? 1 : 0;
    const o = past ? b : a;
    x = o.x;
    y = past ? yy - (H + pad * 2) : yy;
    rot = o.rot;
    s = o.s;
    if ((born && !past) || (gone && past)) s = 0;
    return { x, y, rot, s, side, fx };
  }
  const q = inOutSoft(p);
  const dr = turnTo(a.rot, b.rot);
  if (way === 'swirl') {
    // todas dão uma volta em torno do centro, no mesmo sentido
    const cx = W / 2, cy = H / 2;
    const ra = Math.hypot((a.x - cx) / cx, (a.y - cy) / cy);
    const rb = Math.hypot((b.x - cx) / cx, (b.y - cy) / cy);
    const ta = Math.atan2((a.y - cy) / cy, (a.x - cx) / cx);
    const tb = Math.atan2((b.y - cy) / cy, (b.x - cx) / cx);
    const mid = Math.sin(Math.PI * q);
    const r = mix(ra, rb, q) * (1 - 0.18 * mid) + 0.16 * mid * (h2 - 0.3);
    const th = ta + (turnTo(ta, tb) + TAU) * q;
    x = cx + Math.cos(th) * r * cx;
    y = cy + Math.sin(th) * r * cy;
    rot = a.rot + (dr + TAU) * q;
    s = mix(a.s, b.s, q);
  } else if (way === 'burst') {
    // estoura pra fora (umas grandes, outras pequenas), flutua e monta
    const ang = Math.atan2(a.y - H / 2, a.x - W / 2) + (h - 0.5) * 1.6;
    const d = 0.2 + 0.36 * h2;
    const mx = W / 2 + Math.cos(ang) * W * d;
    const my = H / 2 + Math.sin(ang) * H * d;
    const k1 = outCubic(clamp01(p / 0.5));
    const k2 = inOut(clamp01((p - 0.42) / 0.58));
    x = mix(mix(a.x, mx, k1), b.x, k2);
    y = mix(mix(a.y, my, k1), b.y, k2);
    const dir = h < 0.5 ? -1 : 1;
    rot = a.rot + (dr + dir * TAU) * inOutSoft(p);
    s = mix(a.s, b.s, k2) * (1 + ((h * 7.31) % 1 < 0.28 ? 1.4 : -0.35) * Math.sin(Math.PI * p));
  } else {
    // salto: uma onda passa pela palavra e cada forma pula pra casa nova
    const up = Math.sin(Math.PI * q);
    x = mix(a.x, b.x, q);
    y = mix(a.y, b.y, q) - up * H * (0.05 + 0.2 * h2 * h2);
    rot = a.rot + dr * q;
    s = mix(a.s, b.s, q) * (1 + 0.4 * up);
  }
  side = p < 0.5 ? 0 : 1;
  if (!same && !born && !gone) fx = Math.max(0.02, Math.abs(1 - 2 * step(0.34, 0.66, p)));
  // sobra: a que nasce sai de dentro da vizinha já com a cara nova; a que some
  // encolhe em cima do destino da vizinha
  if (born) ((side = 1), (s *= step(0.05, 0.85, p)));
  if (gone) ((side = 0), (s *= 1 - step(0.15, 0.95, p)));
  return { x, y, rot, s, side, fx };
}

// ---------- cair ----------

// Onde cada forma pousa. items = [{x, y, s, rot, id}] em pixels. Uma por uma, da
// que chega primeiro à última: cai na coluna dela, rola pro lado enquanto o
// vizinho estiver dois andares abaixo, e fica em cima do que já está lá.
// Uma queda da altura toda do quadro leva 1 unidade de tempo.
export function dropPlan(items, { W, H, amount = 0.4 }) {
  const n = items.length;
  if (!n) return { items: [], end: 1 };
  const sizes = items.map((o) => o.s).sort((a, b) => a - b);
  const med = sizes[n >> 1];
  const lo = sizes[0];
  // formas iguais: uma coluna por forma. Misturadas: colunas finas
  const even = sizes[n - 1] - lo < med * 0.05;
  const u = even ? med : Math.max(lo, med / 4);
  const cols = Math.max(1, Math.floor(W / u + 0.001));
  const ox = (W - cols * u) / 2;
  const top = new Float64Array(cols);
  const last = new Float64Array(cols).fill(-1);
  const list = items.map((o, i) => {
    const y = Math.min(o.y, H - o.s / 2);
    const id = o.id ?? i; // número da casa, não da ordem: a tela e o PNG caem igual
    const h = rnd(id, 1);
    const wait = 0.34 * (1 - clamp01(y / H)) + 0.2 * h + 0.16 * clamp01(o.x / W);
    return { ...o, i, id, wait, h, est: wait + Math.sqrt(Math.max(0, H - o.s / 2 - y) / H) };
  });
  list.sort((a, b) => a.est - b.est || a.i - b.i);
  let end = 0;
  for (const o of list) {
    const m = Math.min(cols, Math.max(1, Math.round(o.s / u)));
    const h2 = rnd(o.id, 2);
    const at = (c) => {
      let v = 0;
      for (let q = c; q < c + m; q++) v = Math.max(v, top[q]);
      return v;
    };
    const drift = (h2 - 0.5) * 0.5 * amount * W;
    let c = Math.min(cols - m, Math.max(0, Math.round((o.x + drift - ox - (m * u) / 2) / u)));
    let hgt = at(c);
    const lean = rnd(o.id, 3) < 0.5 ? -1 : 1;
    for (let guard = 0; guard < 600; guard++) {
      const a = c + lean * m;
      const b = c - lean * m;
      const ha = a >= 0 && a <= cols - m ? at(a) : Infinity;
      const hb = b >= 0 && b <= cols - m ? at(b) : Infinity;
      const go = ha <= hb ? a : b;
      const hg = Math.min(ha, hb);
      if (hgt - hg < o.s * 1.4) break;
      c = go;
      hgt = hg;
    }
    // tamanhos misturados: encaixa no vão mais fundo ao alcance dela
    if (m > 1)
      for (let q = Math.max(0, c - m), at0 = c; q <= Math.min(cols - m, at0 + m); q++) {
        const v = at(q);
        if (v < hgt - 1e-6) ((hgt = v), (c = q));
      }
    let prev = -1;
    for (let q = c; q < c + m; q++) ((prev = Math.max(prev, last[q])), (top[q] = hgt + o.s));
    o.xT = ox + (c + m / 2) * u;
    o.yT = H - hgt - o.s / 2;
    o.up = hgt;
    const drop = Math.max(0, o.yT - o.y);
    o.tf = Math.sqrt(drop / H);
    // ninguém pousa antes de quem está embaixo
    o.t0 = Math.max(o.wait, prev + 0.004 - o.tf);
    const land = o.t0 + o.tf;
    for (let q = c; q < c + m; q++) last[q] = land;
    // quiques: cada um com menos altura que o anterior
    const b1 = Math.min(drop, H * 0.7) * 0.42 * amount * (0.35 + 1.1 * o.h);
    o.bounce = b1 > o.s * 0.15 ? [b1, b1 * 0.28, b1 * 0.07] : [];
    // assenta reto: quartos de volta, pro lado que rolou
    const quarter = Math.PI / 2;
    const dir = o.xT >= o.x ? 1 : -1;
    o.rotT = Math.round(o.rot / quarter) * quarter + dir * quarter * (drop < o.s * 0.5 ? 0 : Math.round(1 + 3 * o.h));
    end = Math.max(end, land + o.bounce.reduce((s, b) => s + 2 * Math.sqrt(b / H), 0));
  }
  return { items: list, end: Math.max(0.01, end), high: Math.max(...top) || 1 };
}

// posição na queda, no tempo t da simulação
export function fallAt(o, t, H) {
  let q = t - o.t0;
  if (q <= 0) return { x: o.x, y: o.y, rot: o.rot };
  const b = o.bounce;
  const side = b.length ? 0.72 : 1; // o resto do caminho pro lado é no 1º quique
  if (q < o.tf) {
    const k = q / o.tf;
    return { x: mix(o.x, o.xT, k * side), y: o.y + H * q * q, rot: mix(o.rot, o.rotT, k * side) };
  }
  q -= o.tf;
  for (let i = 0; i < b.length; i++) {
    const d = 2 * Math.sqrt(b[i] / H);
    if (q < d) {
      const k = q / d;
      const s = i ? 1 : side + (1 - side) * k;
      return { x: mix(o.x, o.xT, s), y: o.yT - 4 * b[i] * k * (1 - k), rot: mix(o.rot, o.rotT, s) };
    }
    q -= d;
  }
  return { x: o.xT, y: o.yT, rot: o.rotT };
}

// a volta: a palavra parada, a queda, a pilha, a subida, a palavra de novo
const FALL = { go: 0.1, down: 0.56, up: 0.64, home: 0.9 };
export function fallLoop(o, plan, ph, H) {
  if (ph <= FALL.go || ph >= FALL.home) return { x: o.x, y: o.y, rot: o.rot };
  if (ph < FALL.up) return fallAt(o, ((ph - FALL.go) / (FALL.down - FALL.go)) * plan.end, H);
  // sobe primeiro quem está no topo da pilha
  const p = (ph - FALL.up) / (FALL.home - FALL.up);
  const wait = 0.38 * (1 - Math.min(1, o.up / plan.high)) + 0.17 * o.h;
  const k = clamp01((p - wait) / 0.45);
  const ky = inOut(k);
  const kx = inOut(clamp01(k * 1.25 - 0.25));
  return { x: mix(o.xT, o.x, kx), y: mix(o.yT, o.y, ky), rot: mix(o.rotT, o.rot, ky) };
}

// ---------- quebrar o texto que a pessoa não quebrou ----------
const STICKS = /^[\s\p{P}ーぁぃぅぇぉっゃゅょゎァィゥェォッャュョヮ々]/u; // não começa linha
/** Os pedaços que podem ir pra outra linha, cada um com o espaço que vem depois. */
export function textUnits(text) {
  const cjk = /[\u3040-\u30ff\u3400-\u9fff]/.test(text);
  let parts = text.match(/\S+\s*/g) || [];
  if (cjk && typeof Intl !== 'undefined' && Intl.Segmenter) parts = [...new Intl.Segmenter('ja', { granularity: 'word' }).segment(text)].map((s) => s.segment);
  const out = [];
  for (const p of parts) out.length && (STICKS.test(p) || /[(「『（【]\s*$/.test(out[out.length - 1])) ? (out[out.length - 1] += p) : out.push(p);
  return out;
}
/**
 * As linhas em que a letra fica maior; null quando quebrar quase não ajuda.
 * wide(linha) = largura, score(largura da maior linha, quantas linhas) = tamanho da letra
 */
export function autoWrap(text, wide, score) {
  const u = textUnits(text);
  if (u.length < 2) return null;
  const one = score(wide(text.trimEnd()), 1);
  let best = null;
  let top = one * 1.25;
  const pack = (max) => {
    const ls = [''];
    for (const p of u) {
      const l = ls[ls.length - 1];
      if (l && wide((l + p).trimEnd()) > max) ls.push(p);
      else ls[ls.length - 1] = l + p;
    }
    return ls;
  };
  const whole = wide(text.trimEnd());
  const least = Math.max(...u.map((p) => wide(p.trimEnd())));
  for (let n = 2; n <= Math.min(u.length, 24); n++) {
    // a menor largura em que cabe em n linhas
    let lo = Math.max(least, whole / n) * 0.98;
    let hi = whole;
    for (let i = 0; i < 14; i++) {
      const m = (lo + hi) / 2;
      pack(m).length > n ? (lo = m) : (hi = m);
    }
    const ls = pack(hi);
    const s = score(Math.max(...ls.map((l) => wide(l.trimEnd()))), ls.length);
    if (s > top * 1.001) ((top = s), (best = ls));
  }
  return best;
}

// ---------- quebrar frase em linhas ----------
// todas as quebras possíveis nos espaços (até 7 palavras); score dá a nota
export function bestWrap(text, score) {
  const w = String(text).trim().split(/\s+/);
  if (w.length < 2 || w.length > 7) return [w.join(' ')];
  let best = null;
  let top = -Infinity;
  for (let bits = 0; bits < 1 << (w.length - 1); bits++) {
    const ls = [w[0]];
    for (let i = 1; i < w.length; i++) bits & (1 << (i - 1)) ? ls.push(w[i]) : (ls[ls.length - 1] += ' ' + w[i]);
    const s = score(ls);
    if (s > top + 1e-6) ((top = s), (best = ls));
  }
  return best;
}
