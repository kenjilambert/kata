// Um "canvas" que escreve SVG: recebe as mesmas chamadas de Canvas 2D que as
// abas usam pra desenhar as formas e devolve o arquivo vetorial.
import { letterPath } from './letterCurves.js';
const n = (v) => String(Math.round(v * 100) / 100);

const RGBA = /^rgba\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*([\d.]+)\s*\)$/;
export function createSvgContext(width, height, { curves = false } = {}) {
  let m = [1, 0, 0, 1, 0, 0];
  const stack = [];
  let d = '';
  let run = null; // formas seguidas da mesma cor viram um caminho só
  const out = [];
  const pt = (x, y) => `${n(m[0] * x + m[2] * y + m[4])} ${n(m[1] * x + m[3] * y + m[5])}`;
  const mul = (b) => {
    m = [m[0] * b[0] + m[2] * b[1], m[1] * b[0] + m[3] * b[1], m[0] * b[2] + m[2] * b[3], m[1] * b[2] + m[3] * b[3], m[0] * b[4] + m[2] * b[5] + m[4], m[1] * b[4] + m[3] * b[5] + m[5]];
  };
  let clips = 0;
  let dash = [];
  const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  // degradê: guarda a matriz da hora, e o mesmo não é escrito duas vezes
  const defs = new Map();
  const colour = (v) => {
    if (typeof v === 'string') return v;
    const at = `matrix(${m.map((q) => Math.round(q * 1e4) / 1e4).join(' ')})`;
    const body = `${v.kind === 'r' ? `<radialGradient id="@" cx="${n(v.p[3])}" cy="${n(v.p[4])}" r="${n(v.p[5])}" fx="${n(v.p[0])}" fy="${n(v.p[1])}" fr="${n(v.p[2])}"` : `<linearGradient id="@" x1="${n(v.p[0])}" y1="${n(v.p[1])}" x2="${n(v.p[2])}" y2="${n(v.p[3])}"`} gradientUnits="userSpaceOnUse" gradientTransform="${at}">${[...v.stops].sort((a, b) => a[0] - b[0]).map(([o, c]) => { const q = RGBA.exec(c); return `<stop offset="${n(o)}" stop-color="${q ? `rgb(${q[1]},${q[2]},${q[3]})` : c}"${q && +q[4] < 1 ? ` stop-opacity="${n(+q[4])}"` : ''}/>`; }).join('')}</${v.kind === 'r' ? 'radial' : 'linear'}Gradient>`;
    if (!defs.has(body)) defs.set(body, `g${defs.size + 1}`);
    return `url(#${defs.get(body)})`;
  };
  const gradient = (kind, p) => ({ kind, p, stops: [], addColorStop(o, c) { this.stops.push([o, c]); } });
  const MODE = { multiply: 'multiply', screen: 'screen', lighter: 'plus-lighter' };
  const mode = () => (MODE[ctx.globalCompositeOperation] ? ` style="mix-blend-mode:${MODE[ctx.globalCompositeOperation]}"` : '');
  const blurs = new Set();
  const halo = (body) => {
    const s = Math.max(1, Math.round(ctx.shadowBlur / 2));
    blurs.add(s);
    out.push(`<g filter="url(#b${s})">${body}</g>`);
  };
  const pics = new Map();
  const flush = () => {
    if (run) out.push(`<path fill="${run.color}"${run.mode}${run.alpha < 1 ? ` fill-opacity="${n(run.alpha)}"` : ''}${run.rule ? ' fill-rule="evenodd"' : ''} d="${run.d}"/>`);
    run = null;
  };
  const box = (x, y, w, h) => `M${pt(x, y)}L${pt(x + w, y)}L${pt(x + w, y + h)}L${pt(x, y + h)}Z`;
  const ctx = {
    canvas: { width, height },
    fillStyle: '#000000',
    globalAlpha: 1,
    strokeStyle: '#000000',
    globalCompositeOperation: 'source-over',
    shadowBlur: 0,
    shadowColor: '#000000',
    createLinearGradient: (...p) => gradient('l', p),
    createRadialGradient: (...p) => gradient('r', p),
    lineWidth: 1,
    font: '',
    textAlign: 'left',
    letterSpacing: '0px',
    save: () => stack.push([m, ctx.fillStyle, ctx.globalAlpha, 0, ctx.globalCompositeOperation, ctx.shadowBlur]),
    restore() {
      if (!stack.length) return;
      let open;
      [m, ctx.fillStyle, ctx.globalAlpha, open, ctx.globalCompositeOperation, ctx.shadowBlur] = stack.pop();
      if (open) flush();
      for (; open > 0; open--) out.push('</g>');
    },
    // o recorte vale até o restore() do save() em que foi feito
    clip() {
      if (!d || !stack.length) return;
      flush();
      clips += 1;
      out.push(`<clipPath id="c${clips}"><path d="${d}"/></clipPath><g clip-path="url(#c${clips})">`);
      stack.at(-1)[3] += 1;
    },
    lineCap: 'round',
    lineDashOffset: 0,
    setLineDash(list) {
      dash = [...list];
    },
    stroke() {
      if (!d) return;
      flush();
      const k = Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2]));
      const w = ctx.lineWidth * k;
      const cut = dash.length ? ` stroke-dasharray="${dash.map((v) => n(v * k)).join(' ')}"${ctx.lineDashOffset ? ` stroke-dashoffset="${n(ctx.lineDashOffset * k)}"` : ''}` : '';
      const body = (`<path fill="none"${mode()} stroke="${colour(ctx.strokeStyle)}" stroke-width="${n(w)}" stroke-linejoin="round" stroke-linecap="${ctx.lineCap}"${cut}${ctx.globalAlpha < 1 ? ` stroke-opacity="${n(ctx.globalAlpha)}"` : ''} d="${d}"/>`);
      if (ctx.shadowBlur > 0) halo(body.replace(/<path/, '<path opacity=".8"'));
      out.push(body);
    },
    // imagem pronta (o degradê liso não vira vetor)
    picture(url, x, y, w, h) {
      flush();
      // a imagem entra uma vez só no arquivo, por mais peças que a usem
      if (!pics.has(url)) pics.set(url, [`p${pics.size + 1}`, w, h]), out.push(`<defs><image id="p${pics.size}" href="${url}" width="${n(w)}" height="${n(h)}" preserveAspectRatio="none"/></defs>`);
      const [id, w0, h0] = pics.get(url);
      out.push(`<use href="#${id}" transform="matrix(${[(m[0] * w) / w0, (m[1] * w) / w0, (m[2] * h) / h0, (m[3] * h) / h0].map((v) => Math.round(v * 1e4) / 1e4).join(' ')} ${pt(x, y)})"/>`);
    },
    // o contorno da letra é a mesma letra, atrás, com linha grossa
    strokeText(text, x, y) {
      const k = Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2])) || 1;
      const keep = ctx.fillStyle;
      ctx.fillStyle = ctx.strokeStyle;
      ctx.fillText(text, x, y);
      out.push(out.pop().replace(/^<(text|path) /, (_, tag) => `<${tag} stroke="${ctx.strokeStyle}" stroke-width="${n(ctx.lineWidth)}" stroke-linejoin="round" `));
      ctx.fillStyle = keep;
      void k;
    },
    // em curva, abre igual em qualquer programa; ou letra de verdade, editável
    fillText(text, x, y) {
      flush();
      const f = ctx.font.match(/^(\d+) ([\d.]+)px (.+)$/) || [0, '400', '16', 'sans-serif'];
      const a = { center: 'middle', right: 'end' }[ctx.textAlign];
      const line = curves && letterPath(text, { weight: f[1], size: +f[2], family: f[3], align: ctx.textAlign, spacing: parseFloat(ctx.letterSpacing) || 0 });
      if (line) return void out.push(`<path fill="${ctx.fillStyle}"${ctx.globalAlpha < 1 ? ` fill-opacity="${n(ctx.globalAlpha)}"` : ''} d="${line.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, a, b) => pt(x + +a, y + +b))}"/>`);
      out.push(`<text transform="matrix(${[m[0], m[1], m[2], m[3]].map((v) => String(Math.round(v * 1e4) / 1e4)).join(' ')} ${pt(x, y)})" fill="${ctx.fillStyle}"${ctx.globalAlpha < 1 ? ` fill-opacity="${n(ctx.globalAlpha)}"` : ''} font-family="${f[3].replace(/"/g, "'")}" font-weight="${f[1]}" font-size="${n(+f[2])}"${a ? ` text-anchor="${a}"` : ''}${parseFloat(ctx.letterSpacing) ? ` letter-spacing="${n(parseFloat(ctx.letterSpacing))}"` : ''} xml:space="preserve">${esc(text)}</text>`);
    },
    translate: (x, y) => mul([1, 0, 0, 1, x, y]),
    scale: (x, y) => mul([x, 0, 0, y, 0, 0]),
    transform: (a, b, c, e, x, y) => mul([a, b, c, e, x, y]),
    rotate: (a) => mul([Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a), 0, 0]),
    beginPath: () => (d = ''),
    moveTo: (x, y) => (d += `M${pt(x, y)}`),
    lineTo: (x, y) => (d += `${d ? 'L' : 'M'}${pt(x, y)}`),
    bezierCurveTo: (a, b, c, e, x, y) => (d += `C${pt(a, b)} ${pt(c, e)} ${pt(x, y)}`),
    quadraticCurveTo(a, b, x, y) {
      d += `Q${pt(a, b)} ${pt(x, y)}`;
    },
    ellipse(cx, cy, rx, ry, turn, a0, a1, ccw) {
      const keep = m;
      mul([Math.cos(turn), Math.sin(turn), -Math.sin(turn), Math.cos(turn), cx, cy]);
      mul([rx || 1e-6, 0, 0, ry || 1e-6, 0, 0]);
      ctx.arc(0, 0, 1, a0, a1, ccw);
      m = keep;
    },
    rect: (x, y, w, h) => (d += box(x, y, w, h)),
    closePath: () => (d += 'Z'),
    arc(cx, cy, r, a0, a1, ccw = false) {
      const full = Math.PI * 2;
      let sweep = ccw ? a0 - a1 : a1 - a0;
      if (sweep >= full) sweep = full;
      else sweep = ((sweep % full) + full) % full;
      // em quartos de volta: sobrevive a qualquer escala e giro
      const parts = Math.max(1, Math.ceil(sweep / (Math.PI / 2) - 1e-9));
      const step = ((ccw ? -1 : 1) * sweep) / parts;
      const k = (4 / 3) * Math.tan(step / 4) * r;
      const at = (a) => [cx + r * Math.cos(a), cy + r * Math.sin(a)];
      ctx.lineTo(...at(a0));
      for (let i = 0; i < parts; i++) {
        const a = a0 + i * step;
        const b = a + step;
        const [x0, y0] = at(a);
        const [x1, y1] = at(b);
        ctx.bezierCurveTo(x0 - k * Math.sin(a), y0 + k * Math.cos(a), x1 + k * Math.sin(b), y1 - k * Math.cos(b), x1, y1);
      }
    },
    fill(rule) {
      const even = rule === 'evenodd';
      if (!d) return;
      // cor com transparência: a opacidade vai à parte, que é o que os programas leem
      const q = typeof ctx.fillStyle === 'string' && RGBA.exec(ctx.fillStyle);
      const color = q ? `rgb(${q[1]},${q[2]},${q[3]})` : colour(ctx.fillStyle);
      const alpha = ctx.globalAlpha * (q ? +q[4] : 1);
      const how = mode();
      if (ctx.shadowBlur > 0) flush(), halo(`<path fill="${ctx.shadowColor}" opacity="${n(ctx.globalAlpha * 0.7)}" d="${d}"/>`);
      if (run && (run.color !== color || how || run.mode || run.alpha !== alpha || run.rule !== even || alpha < 1)) flush();
      if (run) run.d += d;
      else run = { color, mode: how, alpha, rule: even, d };
    },
    fillRect(x, y, w, h) {
      const keep = d;
      d = box(x, y, w, h);
      ctx.fill();
      d = keep;
    },
    // `drop`: a cor de fundo que fica de fora (o primeiro retângulo)
    toBlob(drop = null) {
      flush();
      if (drop && out[0]?.startsWith(`<path fill="${drop}"`)) out[0] = out[0].replace(/d="M[^Z]*Z/, 'd="');
      return new Blob([`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n(width)} ${n(height)}" width="${n(width)}" height="${n(height)}">\n${defs.size || blurs.size ? `<defs>${[...defs].map(([b, id]) => b.replace('"@"', `"${id}"`)).join('')}${[...blurs].map((q) => `<filter id="b${q}" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="${q}"/></filter>`).join('')}</defs>\n` : ''}${out.join('\n')}\n</svg>\n`], { type: 'image/svg+xml' });
    },
  };
  return ctx;
}

