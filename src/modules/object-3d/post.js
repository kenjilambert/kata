// Efeitos de imagem do Objeto, feitos em cima do render 3D (valem pra
// qualquer forma, quebra-cabeça ou modelo):
//   Contorno  — linha grossa em volta da silhueta, numa cor do tema (ou duas)
//   Eco       — cópias do objeto de instantes antes, cada uma numa cor do
//               tema, deslocadas como impressão fora de registro
//   Retícula  — o objeto refeito com formas do Kata bem pequenas, por cor ou
//               por luz (sem meio-tom inventado: só cores do tema)
//   Reflexo   — o objeto espelhado embaixo, sumindo (liso ou em listras)
// e engrossa as linhas do Raio X (o WebGL só desenha linha de 1px).
import { drawVideoShape, VIDEO_SHAPES } from '../video-tiles/shapes.js';

const ORI = ['tl', 'tr', 'br', 'bl'];

function hexRgb(h) {
  const n = parseInt(h.replace('#', '').slice(0, 6), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function createPost() {
  const pool = [];
  function cv(i, w, h) {
    if (!pool[i]) pool[i] = document.createElement('canvas');
    const c = pool[i];
    if (c.width !== w) c.width = w;
    if (c.height !== h) c.height = h;
    return c;
  }
  // silhueta numa cor só
  function tint(src, w, h, color, slot) {
    const c = cv(slot, w, h);
    const x = c.getContext('2d');
    x.globalCompositeOperation = 'copy';
    x.drawImage(src, 0, 0, w, h);
    x.globalCompositeOperation = 'source-in';
    x.fillStyle = color;
    x.fillRect(0, 0, w, h);
    x.globalCompositeOperation = 'source-over';
    return c;
  }
  // desenha a mesma imagem em volta de um círculo de raio r (engrossa)
  function ring(ctx, src, w, h, r, steps = 16) {
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      ctx.drawImage(src, Math.cos(a) * r, Math.sin(a) * r, w, h);
    }
  }

  // ---- Raio X: linhas mais grossas, proporcionais ao tamanho da imagem ----
  function thicken(src, w, h) {
    const r = Math.max(0.6, w / 900);
    const c = cv(10, w, h);
    const x = c.getContext('2d');
    x.clearRect(0, 0, w, h);
    ring(x, src, w, h, r, 8);
    x.drawImage(src, 0, 0, w, h);
    return c;
  }

  // ---- Retícula ----
  const sprites = new Map();
  let spriteCell = 0;
  function sprite(shape, ori, color, px) {
    if (px !== spriteCell) {
      sprites.clear();
      spriteCell = px;
    }
    const k = `${shape}|${ori}|${color}`;
    let s = sprites.get(k);
    if (!s) {
      s = document.createElement('canvas');
      s.width = s.height = px;
      drawVideoShape(s.getContext('2d'), shape, ori, px / 2, px / 2, px, 1, color);
      sprites.set(k, s);
    }
    return s;
  }
  function halftone(src, w, h, p, colors, ink) {
    const N = Math.max(20, Math.min(160, Math.round(p.dotCells || 48)));
    const cell = w / N;
    const rows = Math.ceil(h / cell);
    const sm = cv(11, N, rows);
    const sx = sm.getContext('2d', { willReadFrequently: true });
    sx.clearRect(0, 0, N, rows);
    sx.imageSmoothingQuality = 'high';
    sx.drawImage(src, 0, 0, N, h / cell);
    const data = sx.getImageData(0, 0, N, rows).data;
    const choices = [ink, ...colors].map((hx) => ({ hx, rgb: hexRgb(hx) }));
    // a cor mais clara do tema (as formas claras da retícula por luz)
    const lumOf = (c) => { const [r, g, b] = hexRgb(c); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    const light = colors.length ? colors.reduce((a, c) => (lumOf(c) > lumOf(a) ? c : a)) : '#f1eec0';
    const pool = (p.iconPool || []).filter((k) => VIDEO_SHAPES.includes(k));
    const shapes = pool.length ? pool : ['disc', 'quarterCircle', 'diamond', 'triangle'];
    const px = Math.max(4, Math.ceil(cell * 2)); // sprite em dobro: fica nítido
    const out = cv(12, w, h);
    const ox = out.getContext('2d');
    ox.clearRect(0, 0, w, h);
    const bySize = p.dotMode !== 'color';
    // por luz: uma chapa escura na silhueta e as formas claras por cima,
    // como impressão; por cor: cada casa é um ladrilho (fundo escuro + forma)
    if (bySize) ox.drawImage(tint(src, w, h, ink, 19), 0, 0, w, h);
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < N; i++) {
        const o = (j * N + i) * 4;
        const a = data[o + 3];
        if (a < 60) continue;
        const r = data[o] * (255 / a);
        const g = data[o + 1] * (255 / a);
        const b = data[o + 2] * (255 / a);
        let best = choices[0];
        let bd = Infinity;
        for (const ch of choices) {
          const d = (ch.rgb[0] - r) ** 2 + (ch.rgb[1] - g) ** 2 + (ch.rgb[2] - b) ** 2;
          if (d < bd) (bd = d), (best = ch);
        }
        const k = p.dotMix ? (i * 7 + j * 13 + ((i * j) % 5)) % shapes.length : 0;
        const shape = shapes[k];
        const ori = ORI[p.dotMix ? (i + 2 * j) % 4 : 0];
        let size = cell;
        let color = best.hx;
        if (bySize) {
          // por luz: forma clara, maior onde a imagem é clara
          const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
          size = cell * Math.min(1.08, 0.18 + lum * 1.05);
          color = light;
          if (size < cell * 0.22) continue;
        }
        if (!bySize) {
          ox.fillStyle = ink;
          ox.fillRect(i * cell, j * cell, cell + 0.5, cell + 0.5);
          if (best.hx === ink) continue;
          size = cell * 0.96;
        }
        const x0 = i * cell + (cell - size) / 2;
        const y0 = j * cell + (cell - size) / 2;
        ox.drawImage(sprite(shape, ori, color, px), x0, y0, size, size);
      }
    }
    return out;
  }

  // ---- Eco: guarda silhuetas dos quadros anteriores ----
  const hist = [];
  let histW = 0;
  let lastT = null;
  function capture(src, w, h, t, keep) {
    const hw = Math.max(2, Math.round(w / 2));
    const hh = Math.max(2, Math.round(h / 2));
    if (hw !== histW) {
      hist.length = 0;
      histW = hw;
    }
    if (t === lastT && hist.length) return;
    lastT = t;
    let c = hist.length >= keep ? hist.pop() : document.createElement('canvas');
    if (c.width !== hw) c.width = hw;
    if (c.height !== hh) c.height = hh;
    const x = c.getContext('2d');
    x.clearRect(0, 0, hw, hh);
    x.drawImage(src, 0, 0, hw, hh);
    hist.unshift(c);
  }

  // fundo/legenda ficam com quem chama; aqui só o objeto e os efeitos
  function draw(ctx, src, w, h, p, t, { live = true } = {}) {
    const colors = (p.palette?.colors || []).filter(Boolean);
    const ink = p.palette?.ink || '#0a0a0a';
    const pick = (key) => (key === 'ink' ? ink : colors[Number(String(key).replace('c', '')) % Math.max(1, colors.length)] || ink);
    let obj = src;
    if (p.dotOn) obj = halftone(src, w, h, p, colors, ink);

    // reflexo: embaixo do ponto mais baixo do objeto
    if (p.reflectOn) {
      const sw = 90;
      const sh = Math.max(2, Math.round((sw * h) / w));
      const s = cv(13, sw, sh);
      const sx = s.getContext('2d', { willReadFrequently: true });
      sx.clearRect(0, 0, sw, sh);
      sx.drawImage(obj, 0, 0, sw, sh);
      const d = sx.getImageData(0, 0, sw, sh).data;
      let bottom = -1;
      for (let y = sh - 1; y >= 0 && bottom < 0; y--)
        for (let x = 0; x < sw; x++)
          if (d[(y * sw + x) * 4 + 3] > 40) {
            bottom = y;
            break;
          }
      if (bottom >= 0) {
        const by = ((bottom + 1) / sh) * h;
        const amt = Math.max(0.05, Math.min(1, p.reflectAmt ?? 0.5));
        const r = cv(14, w, h);
        const rx = r.getContext('2d');
        rx.clearRect(0, 0, w, h);
        rx.save();
        rx.translate(0, 2 * by + h * 0.01);
        rx.scale(1, -1);
        rx.drawImage(p.reflectTint === 'color' ? tint(obj, w, h, pick('c1'), 15) : obj, 0, 0, w, h);
        rx.restore();
        rx.globalCompositeOperation = 'destination-in';
        const g = rx.createLinearGradient(0, by, 0, by + h * (0.15 + amt * 0.35));
        g.addColorStop(0, `rgba(0,0,0,${0.35 + amt * 0.55})`);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        rx.fillStyle = g;
        rx.fillRect(0, by, w, h - by);
        if (p.reflectStripes) {
          // listras que afinam com a distância
          rx.fillStyle = '#000';
          rx.globalCompositeOperation = 'destination-out';
          const step = Math.max(3, w / 90);
          for (let y = by, k = 0; y < h; k++) {
            const gap = step * (0.25 + Math.min(0.7, (k * 0.06)));
            rx.fillRect(0, y + step - gap, w, gap);
            y += step;
          }
        }
        rx.globalCompositeOperation = 'source-over';
        ctx.drawImage(r, 0, 0, w, h);
      }
    }

    // eco: cópias anteriores, mais velha embaixo, cada uma numa cor
    if (p.echoOn) {
      const n = Math.max(2, Math.min(6, Math.round(p.echoN || 3)));
      const lag = p.echoLag === 'long' ? 7 : 3;
      if (live) capture(obj, w, h, t, n * lag + 1);
      const shift = (p.echoShift ?? 0.3) * w * 0.06;
      const ang = (-35 * Math.PI) / 180;
      const cols = colors.length ? colors : [ink];
      for (let k = n; k >= 1; k--) {
        const src2 = hist[Math.min(hist.length - 1, k * lag)] || obj;
        const c = tint(src2, w, h, cols[(k - 1) % cols.length], 16);
        ctx.drawImage(c, Math.cos(ang) * shift * k, -Math.sin(ang) * shift * k, w, h);
      }
    }

    // contorno: anel(éis) da silhueta atrás do objeto
    if (p.outlineOn) {
      const r = Math.max(1, (p.outlineW ?? 8) * (w / 700));
      if (p.outlineDouble) {
        const c2 = tint(src, w, h, pick(p.outlineColor === 'c1' ? 'c2' : 'c1'), 17);
        ring(ctx, c2, w, h, r * 2.2, 24);
      }
      // pela silhueta do render (não da retícula: os pontinhos virariam mancha)
      const c1 = tint(src, w, h, pick(p.outlineColor || 'ink'), 18);
      ring(ctx, c1, w, h, r, r > 6 ? 24 : 16);
    }
    ctx.drawImage(obj, 0, 0, w, h);
  }

  return { draw, thicken, reset: () => (hist.length = 0) };
}
