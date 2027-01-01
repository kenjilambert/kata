// Testar: a textura por cima de outra imagem, e o quadro repetido pra conferir
// a emenda. Tudo num canvas só, que copia o da textura: o que se vê é o que salva.

/** As misturas do canvas, na ordem de quem mais usa textura. */
export const MIXES = ['multiply', 'screen', 'overlay', 'soft-light', 'hard-light', 'color-burn', 'color-dodge', 'darken', 'lighten', 'difference', 'luminosity', 'source-over'];

/** Em preto e branco, a tinta que aparece em cada blend: clarear pede branca, escurecer pede preta. */
export const paperFor = (mix) => (['screen', 'color-dodge', 'lighten', 'difference'].includes(mix) ? 'black' : ['multiply', 'color-burn', 'darken'].includes(mix) ? 'white' : '');

const STUDIO = '/src/modules/studio/samples/';
const WORKS = '/sobre/arte/';
/** Imagens do próprio Kata pra testar em cima. */
export const SCENES = [
  ...['cube', 'waves', 'blocks', 'mural'].map((id) => ({ id, small: `${STUDIO}${id}-s1.webp`, full: `${STUDIO}${id}-1.webp` })),
  ...['mosaic', 'gradient', 'type', 'data'].map((id) => ({ id, small: `${WORKS}${id}.webp`, full: `${WORKS}${id}.webp` })),
];

/** O que se vê no teste; não é a peça, por isso não entra no arquivo dela. */
export const tryState = { on: false, scene: 'cube', mix: 'multiply', opacity: 100, size: 100, clear: true, seam: 0, color: '#e8432e' };

/** Onde a imagem entra inteira no quadro, sobrando pros lados. */
export function coverBox(iw, ih, w, h) {
  const k = Math.max(w / iw, h / ih);
  return [(w - iw * k) / 2, (h - ih * k) / 2, iw * k, ih * k];
}

/** Os cantos de cada cópia da textura: a do meio fica centrada, as outras completam. */
export function copies(w, h, tw, th) {
  const from = (len, t) => {
    const first = (len - t) / 2;
    return first - Math.ceil(Math.max(0, first) / t) * t;
  };
  const out = [];
  for (let y = from(h, th); y < h - 0.5; y += th) for (let x = from(w, tw); x < w - 0.5; x += tw) out.push([x, y]);
  return out;
}

/** Pinta o teste em g, no tamanho dele, com a textura que está em tex. */
export function paintTry(g, tex, scene, v) {
  const { width: w, height: h } = g.canvas;
  g.globalCompositeOperation = 'source-over';
  g.globalAlpha = 1;
  g.clearRect(0, 0, w, h);
  if (v.seam && !v.on) {
    const n = v.seam;
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const [a, b] = [Math.round((x * w) / n), Math.round((y * h) / n)];
        g.drawImage(tex, a, b, Math.round(((x + 1) * w) / n) - a, Math.round(((y + 1) * h) / n) - b);
      }
    return;
  }
  if (v.scene === 'flat' || !scene) {
    g.fillStyle = v.color;
    g.fillRect(0, 0, w, h);
  } else {
    g.imageSmoothingQuality = 'high';
    g.drawImage(scene, ...coverBox(scene.naturalWidth || scene.width, scene.naturalHeight || scene.height, w, h));
  }
  const k = v.size / 100;
  // a textura cobre o quadro; menor que ele, repete
  const [, , tw, th] = coverBox(tex.width, tex.height, w, h);
  g.globalAlpha = v.opacity / 100;
  g.globalCompositeOperation = v.mix;
  const at = copies(w, h, Math.max(8, tw * k), Math.max(8, th * k));
  for (const [x, y] of at) g.drawImage(tex, x, y, Math.max(8, tw * k), Math.max(8, th * k));
  g.globalCompositeOperation = 'source-over';
  g.globalAlpha = 1;
}

/** O canvas de teste por cima do da textura. */
export function createTryOn(wrap, canvas) {
  const view = document.createElement('canvas');
  view.className = 'tx-tryon';
  view.hidden = true;
  wrap.appendChild(view);
  const g = view.getContext('2d');
  let scene = null;
  let key = '';
  let mine = null; // a imagem enviada
  let asked = 0;
  const active = () => tryState.on || tryState.seam > 0;
  function paint() {
    view.hidden = !active();
    if (view.hidden) return;
    if (view.width !== canvas.width || view.height !== canvas.height) {
      view.width = canvas.width;
      view.height = canvas.height;
    }
    paintTry(g, canvas, scene, tryState);
  }
  const load = (src) =>
    new Promise((ok, no) => {
      const im = new Image();
      im.onload = () => ok(im);
      im.onerror = no;
      im.src = src;
    });
  async function pick(id) {
    tryState.scene = id;
    const turn = ++asked;
    if (id === key) return paint();
    if (id === 'flat') scene = null;
    else if (id === 'mine') scene = mine;
    else {
      const s = SCENES.find((x) => x.id === id) || SCENES[0];
      const im = await load(s.full).catch(() => null);
      if (turn !== asked || !im) return;
      scene = im;
    }
    key = id;
    paint();
  }
  async function useFile(file) {
    const url = URL.createObjectURL(file);
    try {
      mine = await load(url);
      key = '';
      await pick('mine');
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  /** O teste no tamanho grande: tex é o PNG da textura. */
  async function still(tex) {
    const bmp = await createImageBitmap(tex);
    const c = document.createElement('canvas');
    c.width = bmp.width;
    c.height = bmp.height;
    paintTry(c.getContext('2d'), bmp, scene, tryState);
    bmp.close();
    return new Promise((r) => c.toBlob(r, 'image/png'));
  }
  return { paint, pick, useFile, still, active, hasMine: () => !!mine, mineView: () => mine, destroy: () => view.remove() };
}
