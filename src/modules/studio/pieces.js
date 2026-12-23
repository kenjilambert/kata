// Texto e forma como camada: cada um vira uma imagem com transparência, e daí em
// diante move, escala, gira, mistura, corta e recebe efeito como uma foto.
import { SHAPES } from '../grid-icons/shapes.js';
import { loadSvg, maskCell } from '../illusion/atlas.js';

export const PIECE = /^(text|form|draw):[\w-]{1,32}$/;
export const isPiece = (l) => PIECE.test(l?.src || '');
export const isText = (l) => isPiece(l) && l.src.startsWith('text:');
export const isDraw = (l) => isPiece(l) && l.src.startsWith('draw:');
let count = 0;
export const pieceId = (kind) => `${kind}:${Date.now().toString(36)}${(count++).toString(36)}`;

// ink e plate: número = cor do tema (0 é o fundo), #rrggbb = cor fixa, '' = sem
export const newText = (over = {}) => ({ s: 'Texto', font: 'kata', w: 700, align: 0, track: 0, lead: 0, fit: false, col: false, ink: 1, plate: '', pad: 20, line: 0, lineInk: 0, hole: false, rep: 1, repX: 1, rg: 0, alt: 0, arc: 0, wv: 0, wn: 2, ...over });
export const newForm = (over = {}) => ({ form: 'rect', ink: 1, ink2: '', fade: false, ang: 90, round: false, ...over });
// desenho à mão: traços em milésimos da camada. r: a proporção do quadro em que nasceu
export const newDraw = (r = 1) => ({ r, st: [] });
const MAX_POINTS = 24000;
const isHex = (c) => /^#[0-9a-f]{6}$/i.test(c);
const inkOk = (c, def) => (Number.isInteger(c) && c >= 0 && c <= 8 ? c : isHex(c) || (c === '' && def === '') ? c : def);
const num = (v, a, b, def) => (Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : def);
export const MAX_TEXT = 300;
const MAX_CELLS = 3000; // letras em pé ou linhas desenhadas numa camada só

/** O conteúdo de uma camada que veio de fora, nos limites. */
export function cleanPiece(src, t, fontOk) {
  if (src.startsWith('form:')) return { form: typeof t?.form === 'string' ? t.form.slice(0, 60) : 'rect', ink: inkOk(t?.ink, 1), ink2: inkOk(t?.ink2, ''), fade: t?.fade === true, ang: num(t?.ang, 0, 360, 90), round: t?.round === true };
  if (src.startsWith('draw:')) {
    let left = MAX_POINTS;
    const st = (Array.isArray(t?.st) ? t.st : []).slice(0, 2000).map((o) => {
      const p = (Array.isArray(o?.p) ? o.p : []).slice(0, Math.max(0, left)).map((v) => Math.round(num(v, -4000, 4000, 0)));
      left -= p.length;
      return { c: inkOk(o?.c, 1), w: num(o?.w, 0.1, 100, 4), o: num(o?.o, 1, 100, 100), s: num(o?.s, 0, 100, 0), e: o?.e === true, p: p.slice(0, p.length & ~1) };
    });
    return { r: num(t?.r, 0.05, 20, 1), st: st.filter((o) => o.p.length) };
  }
  const d = newText();
  return {
    s: String(t?.s ?? d.s).slice(0, MAX_TEXT),
    font: fontOk(t?.font) ? t.font : 'kata',
    w: num(t?.w, 300, 900, 700), align: Math.round(num(t?.align, 0, 2, 0)), track: num(t?.track, -20, 200, 0), lead: num(t?.lead, -60, 300, 0),
    fit: t?.fit === true, col: t?.col === true, ink: inkOk(t?.ink, 1), plate: inkOk(t?.plate, ''), pad: num(t?.pad, 0, 200, 20),
    line: num(t?.line, 0, 40, 0), lineInk: inkOk(t?.lineInk, 0), hole: t?.hole === true,
    rep: Math.round(num(t?.rep, 1, 30, 1)), repX: Math.round(num(t?.repX, 1, 20, 1)), rg: num(t?.rg, -60, 300, 0), alt: Math.round(num(t?.alt, 0, 2, 0)),
    arc: num(t?.arc, -360, 360, 0), wv: num(t?.wv, -200, 200, 0), wn: Math.round(num(t?.wn, 1, 12, 2)),
  };
}

// letras pequenas que, de cima pra baixo, sobem pro canto direito da casa
const SMALL = /[ぁぃぅぇぉっゃゅょゎァィゥェォッャュョヮヵヶ]/;
const TURNED = /[ー〜～…（）()「」『』\-–—]/;
/**
 * O texto numa tela do tamanho justo da tinta.
 * T: o conteúdo, com ink, plate e lineInk já em cor. css: a família da fonte.
 * Devolve { canvas, em } (em = quantos pixels tem o corpo da letra).
 */
// texto em arco e em onda: cada letra ganha lugar e giro próprios
function bend(x, cells, T, W, H, B, gap) {
  const arc = ((T.arc || 0) * Math.PI) / 180;
  // inteiro no círculo, a última letra não encosta na primeira
  const span = W + (Math.abs(T.arc) > 330 ? B * 0.4 : 0);
  let R = arc ? span / arc : 0;
  if (R < 0) R = Math.min(R, -H * 0.75);
  const amp = ((T.wv || 0) / 100) * B;
  const f = (Math.PI * 2 * (T.wn || 2)) / W;
  const out = [];
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const o of cells.splice(0)) {
    const all = [...o.s];
    let done = '';
    for (const s of all) {
      const a = x.measureText(done).width;
      done += s;
      const w = x.measureText(done).width - a;
      const glyph = Math.max(1, w - gap);
      if (!s.trim()) continue;
      const px = o.x + (a + glyph / 2) * o.k;
      const wave = amp * Math.sin(f * px);
      let rot = Math.atan(amp * f * Math.cos(f * px));
      let [X, Y] = [px, o.y + wave];
      if (R) {
        const t = (px - W / 2) / R;
        const r = R + H - Y;
        X = W / 2 + r * Math.sin(t);
        Y = H + R - r * Math.cos(t);
        rot += t;
      }
      const [c, q] = [Math.cos(rot), Math.sin(rot)];
      const [hw, up, dn] = [(glyph / 2) * o.k, B * 0.8 * o.k, B * 0.24 * o.k];
      for (const [i, j] of [[-hw, -up], [hw, -up], [-hw, dn], [hw, dn]]) {
        const [u, v] = [X + i * c - j * q, Y + i * q + j * c];
        x0 = Math.min(x0, u);
        x1 = Math.max(x1, u);
        y0 = Math.min(y0, v);
        y1 = Math.max(y1, v);
      }
      out.push({ ...o, s, x: X - hw * c, y: Y - hw * q, rot });
    }
  }
  if (!out.length) return { W, H };
  out.forEach((o) => cells.push({ ...o, x: o.x - x0, y: o.y - y0 }));
  return { W: x1 - x0, H: y1 - y0 };
}
export function drawText(T, css, max = 2400) {
  const c = document.createElement('canvas');
  const x = c.getContext('2d');
  const B = 200;
  const lines = String(T.s).split('\n').map((l) => l.trimEnd());
  while (lines.length > 1 && !lines.at(-1)) lines.pop();
  if (!lines.some((l) => l.trim())) lines.splice(0, lines.length, ' ');
  const font = `${T.w} ${B}px ${css}`;
  const gap = (T.track / 100) * B;
  const setUp = () => {
    x.font = font;
    x.textBaseline = 'alphabetic';
    if ('letterSpacing' in x) x.letterSpacing = `${gap}px`;
    x.lineJoin = 'round';
  };
  setUp();
  const cells = []; // { s, x, y, k, turned }
  let W = 1;
  let H = 1;
  let next = 0; // de uma cópia até a de baixo
  if (T.col) {
    const step = B * (1 + T.track / 100);
    const colW = B * (1.05 + T.lead / 100);
    const cols = lines.map((l) => [...l.replace(/\s+/g, '')]);
    W = B + colW * (cols.length - 1);
    H = Math.max(1, ...cols.map((l) => B + step * (l.length - 1)));
    next = H + B * 0.15;
    cols.forEach((l, i) => l.forEach((s, j) => cells.push({ s, x: W - B / 2 - colW * i, y: B / 2 + step * j, mid: true, turned: TURNED.test(s), small: SMALL.test(s) })));
  } else {
    const boxes = lines.map((s) => {
      const m = x.measureText(s || ' ');
      return { s, l: m.actualBoundingBoxLeft, w: Math.max(1, m.actualBoundingBoxLeft + m.actualBoundingBoxRight - ('letterSpacing' in x ? gap : 0)), up: Math.max(1, m.actualBoundingBoxAscent), dn: Math.max(0, m.actualBoundingBoxDescent) };
    });
    W = Math.max(...boxes.map((b) => b.w));
    const cap = x.measureText('H').actualBoundingBoxAscent || B * 0.7;
    let y = 0;
    boxes.forEach((b, i) => {
      const k = T.fit ? W / b.w : 1;
      // primeira linha: pela tinta; as outras: altura de maiúscula e o espaço pedido
      y += i === 0 ? b.up * k : (T.fit ? b.up * k : cap) + (cap * (0.35 + T.lead / 100)) * (T.fit ? Math.min(k, 1.5) : 1);
      cells.push({ s: b.s, x: b.l * k + (T.fit ? 0 : ((W - b.w) * T.align) / 2), y, k });
      if (i === boxes.length - 1) next = y + cap * (0.35 + T.lead / 100) + (T.fit ? b.dn * k : 0);
      if (i === boxes.length - 1 || T.fit) y += b.dn * k;
    });
    H = Math.max(1, y);
  }
  // o mesmo texto de novo, pra baixo e pro lado
  const over = Math.max(1, cells.length);
  const nx = Math.min(T.repX || 1, Math.floor(MAX_CELLS / over) || 1);
  const ny = Math.min(T.rep || 1, Math.floor(MAX_CELLS / over / nx) || 1);
  if (nx * ny > 1) {
    const add = ((T.rg || 0) / 100) * B;
    const [sx, sy] = [Math.max(B * 0.2, W + B * 0.3 + add), Math.max(B * 0.2, next + add)];
    const one = cells.splice(0);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) for (const o of one) cells.push({ ...o, x: o.x + sx * i, y: o.y + sy * j, i: i + j });
    W += sx * (nx - 1);
    H += sy * (ny - 1);
  }
  if ((T.arc || T.wv) && !T.col) ({ W, H } = bend(x, cells, T, W, H, B, gap));
  const thin = T.alt === 1 && nx * ny > 1; // uma cheia, uma só no contorno
  const edge = (T.line / 100) * B;
  const pad = Math.max(edge, thin ? B * 0.022 : 0) / 2 + (T.plate ? (T.pad / 100) * B : 0);
  const k = Math.min(3, max / Math.max(W + pad * 2, H + pad * 2));
  c.width = Math.max(1, Math.ceil((W + pad * 2) * k));
  c.height = Math.max(1, Math.ceil((H + pad * 2) * k));
  setUp();
  if (T.plate) {
    x.fillStyle = T.plate;
    x.fillRect(0, 0, c.width, c.height);
  }
  x.scale(k, k);
  x.translate(pad, pad);
  x.fillStyle = T.ink;
  x.strokeStyle = T.lineInk || T.ink;
  for (const o of cells) {
    x.save();
    x.translate(o.x, o.y);
    if (o.rot) x.rotate(o.rot);
    if (o.mid) {
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      if (o.turned) {
        x.rotate(Math.PI / 2);
        if (o.s === 'ー') x.scale(1, -1);
      } else if (o.small) x.translate(B * 0.1, -B * 0.1);
    } else x.scale(o.k, o.k);
    if (T.alt === 2 && T.inks?.length) x.fillStyle = T.inks[(o.i || 0) % T.inks.length];
    const hollow = thin && o.i % 2 === 1;
    if (edge || hollow) {
      x.lineWidth = Math.max(edge, hollow ? B * 0.022 : 0) / (o.k || 1);
      if (hollow) x.strokeStyle = edge ? T.lineInk || T.ink : T.ink;
      x.strokeText(o.s, 0, 0);
    }
    if (!hollow) x.fillText(o.s, 0, 0);
    x.restore();
  }
  return { canvas: c, em: B * k };
}

/** O desenho à mão. c de cada traço já em cor. */
export function drawStrokes(T, max = 1800) {
  const c = document.createElement('canvas');
  c.width = Math.max(2, Math.round(T.r >= 1 ? max : max * T.r));
  c.height = Math.max(2, Math.round(T.r >= 1 ? max / T.r : max));
  const x = c.getContext('2d');
  const [kx, ky] = [c.width / 1000, c.height / 1000];
  // cada traço numa folha à parte: com transparência, ele não escurece onde cruza
  const sheet = document.createElement('canvas');
  const y = sheet.getContext('2d');
  for (const o of T.st) {
    const flat = o.o >= 100 && !o.s;
    const g = flat ? x : y;
    if (!flat) ((sheet.width = c.width), (sheet.height = c.height));
    g.save();
    g.lineCap = g.lineJoin = 'round';
    g.lineWidth = Math.max(1, (o.w / 100) * c.height * (1 - o.s / 220));
    g.strokeStyle = o.c;
    if (flat && o.e) g.globalCompositeOperation = 'destination-out';
    if (o.s) g.filter = `blur(${(o.s / 100) * (o.w / 100) * c.height * 0.4}px)`;
    g.beginPath();
    const P = (i) => [o.p[i] * kx, o.p[i + 1] * ky];
    g.moveTo(...P(0));
    if (o.p.length < 4) g.lineTo(o.p[0] * kx + 0.01, o.p[1] * ky);
    for (let i = 2; i < o.p.length; i += 2) {
      const a = P(i);
      const b = i + 2 < o.p.length ? P(i + 2) : a;
      g.quadraticCurveTo(...a, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
    }
    g.stroke();
    g.restore();
    if (flat) continue;
    x.save();
    x.globalAlpha = o.o / 100;
    if (o.e) x.globalCompositeOperation = 'destination-out';
    x.drawImage(sheet, 0, 0);
    x.restore();
  }
  return { canvas: c, em: c.height };
}

/** A forma numa tela quadrada. Retângulo sai na hora; as do Azulejo, numa promessa. */
export function drawForm(T, defs, side = 1200) {
  const c = document.createElement('canvas');
  const def = T.form === 'rect' ? null : defs[T.form] || SHAPES[T.form];
  const two = T.ink2 !== '' && T.ink2 != null;
  const ramp = two || T.fade;
  c.width = c.height = def ? side : ramp ? 512 : 16;
  const x = c.getContext('2d');
  // uma cor só, duas em degradê, ou a cor sumindo
  const paint = () => {
    if (!ramp) return T.ink;
    const w = c.width;
    const a = ((T.ang ?? 90) * Math.PI) / 180;
    const [dx, dy] = [Math.cos(a), Math.sin(a)];
    const k = (w / 2) * (Math.abs(dx) + Math.abs(dy));
    const g = T.round ? x.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2) : x.createLinearGradient(w / 2 - dx * k, w / 2 - dy * k, w / 2 + dx * k, w / 2 + dy * k);
    g.addColorStop(0, T.ink);
    g.addColorStop(1, (two ? T.ink2 : T.ink) + (T.fade ? '00' : ''));
    return g;
  };
  const tint = () => {
    x.globalCompositeOperation = 'source-in';
    x.fillStyle = paint();
    x.fillRect(0, 0, c.width, c.height);
    return { canvas: c, em: c.height };
  };
  if (!def) {
    x.fillStyle = paint();
    x.fillRect(0, 0, c.width, c.height);
    return { canvas: c, em: c.height };
  }
  const img = def.maskDataUrl
    ? maskCell(def.maskDataUrl, side)
    : loadSvg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${side} ${side}" width="${side}" height="${side}">${def.draw(side, '#ffffff', 'tl', {})}</svg>`);
  return img.then((i) => (x.drawImage(i, 0, 0, side, side), tint()));
}

/** Quantas alturas de quadro a camada mede com zoom 100 (a conta do shader). */
export const unitOf = (ratio, aspect) => Math.max(ratio / aspect, 1);
