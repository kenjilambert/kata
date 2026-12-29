// Um "canvas" que escreve SVG: recebe as mesmas chamadas de Canvas 2D que as
// abas usam pra desenhar as formas e devolve o arquivo vetorial.
const n = (v) => String(Math.round(v * 100) / 100);

export function createSvgContext(width, height) {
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
  const flush = () => {
    if (run) out.push(`<path fill="${run.color}"${run.alpha < 1 ? ` fill-opacity="${n(run.alpha)}"` : ''}${run.rule ? ' fill-rule="evenodd"' : ''} d="${run.d}"/>`);
    run = null;
  };
  const box = (x, y, w, h) => `M${pt(x, y)}L${pt(x + w, y)}L${pt(x + w, y + h)}L${pt(x, y + h)}Z`;
  const ctx = {
    canvas: { width, height },
    fillStyle: '#000000',
    globalAlpha: 1,
    strokeStyle: '#000000',
    lineWidth: 1,
    font: '',
    textAlign: 'left',
    save: () => stack.push([m, ctx.fillStyle, ctx.globalAlpha, 0]),
    restore() {
      if (!stack.length) return;
      let open;
      [m, ctx.fillStyle, ctx.globalAlpha, open] = stack.pop();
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
      out.push(`<path fill="none" stroke="${ctx.strokeStyle}" stroke-width="${n(w)}" stroke-linejoin="round" stroke-linecap="${ctx.lineCap}"${cut}${ctx.globalAlpha < 1 ? ` stroke-opacity="${n(ctx.globalAlpha)}"` : ''} d="${d}"/>`);
    },
    // imagem pronta (o degradê liso não vira vetor)
    picture(url, x, y, w, h) {
      flush();
      out.push(`<image href="${url}" width="${n(w)}" height="${n(h)}" preserveAspectRatio="none" transform="matrix(${m.slice(0, 4).join(' ')} ${pt(x, y)})"/>`);
    },
    // letra de verdade, editável no Figma e no Illustrator
    fillText(text, x, y) {
      flush();
      const f = ctx.font.match(/^(\d+) ([\d.]+)px (.+)$/) || [0, '400', '16', 'sans-serif'];
      const a = { center: 'middle', right: 'end' }[ctx.textAlign];
      out.push(`<text transform="matrix(${[m[0], m[1], m[2], m[3]].map((v) => String(Math.round(v * 1e4) / 1e4)).join(' ')} ${pt(x, y)})" fill="${ctx.fillStyle}"${ctx.globalAlpha < 1 ? ` fill-opacity="${n(ctx.globalAlpha)}"` : ''} font-family="${f[3].replace(/"/g, "'")}" font-weight="${f[1]}" font-size="${n(+f[2])}"${a ? ` text-anchor="${a}"` : ''} xml:space="preserve">${esc(text)}</text>`);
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
      if (run && (run.color !== ctx.fillStyle || run.alpha !== ctx.globalAlpha || run.rule !== even || ctx.globalAlpha < 1)) flush();
      if (run) run.d += d;
      else run = { color: ctx.fillStyle, alpha: ctx.globalAlpha, rule: even, d };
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
      return new Blob([`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n(width)} ${n(height)}" width="${n(width)}" height="${n(height)}">\n${out.join('\n')}\n</svg>\n`], { type: 'image/svg+xml' });
    },
  };
  return ctx;
}

