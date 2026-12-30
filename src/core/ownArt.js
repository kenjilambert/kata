// O ícone que a pessoa enviou, em curvas: serve pro canvas e pro SVG.
// Quem desenha pede pelo nome; se ainda não ficou pronto, avisa quando ficar.
import { outlinePath } from './trace.js';

const SIDE = 480;
const made = new Map(); // conteúdo -> desenho pronto, ou null enquanto carrega
const waiting = new Set();
let list = () => [];
export const bindOwn = (get) => (list = get);
/** Chama fn toda vez que um ícone enviado fica pronto. Devolve como parar. */
export const onOwnReady = (fn) => (waiting.add(fn), () => waiting.delete(fn));

const srcOf = (s) => {
  if (s.kind !== 'vector') return s.maskDataUrl;
  const { minX, minY, width, height } = s.viewBox;
  const ink = s.paint === 'stroke' ? `fill="none" stroke="#000" stroke-width="${Number(s.strokeWidth) || 1}" stroke-linecap="round" stroke-linejoin="round"` : 'fill="#000"';
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${SIDE}" height="${SIDE}" viewBox="${minX} ${minY} ${width} ${height}" preserveAspectRatio="none"><g ${ink}>${s.innerMarkup}</g></svg>`)}`;
};
async function make(id) {
  const img = new Image();
  img.src = id;
  await img.decode();
  const c = document.createElement('canvas');
  c.width = c.height = SIDE;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0, SIDE, SIDE);
  const d = outlinePath({ data: g.getImageData(0, 0, SIDE, SIDE).data, w: SIDE, h: SIDE }, 1);
  const cmds = [...d.matchAll(/([MLQZ])([^MLQZ]*)/g)].map(([, k, n]) => [k, ...(n.match(/-?[\d.]+/g) || []).map(Number)]);
  made.set(id, { d, cmds, path: null });
  for (const fn of waiting) fn();
}
export function ownArt(key) {
  const s = list()?.find((x) => x.key === key);
  if (!s || typeof document === 'undefined') return null;
  const id = srcOf(s);
  if (!made.has(id)) {
    made.set(id, null);
    make(id).catch((err) => console.error('ícone enviado', err));
  }
  return made.get(id);
}
/** Pinta numa casa de lado s que começa em 0,0, na cor que já está no ctx. */
export function paintOwn(ctx, art, s) {
  ctx.save();
  ctx.scale(s / SIDE, s / SIDE);
  // o canvas que escreve SVG não lê caminho pronto
  if (ctx.drawImage && typeof Path2D === 'function') ctx.fill((art.path ||= new Path2D(art.d)), 'evenodd');
  else {
    ctx.beginPath();
    for (const [c, ...a] of art.cmds) c === 'M' ? ctx.moveTo(...a) : c === 'L' ? ctx.lineTo(...a) : c === 'Q' ? ctx.quadraticCurveTo(...a) : ctx.closePath();
    ctx.fill('evenodd');
  }
  ctx.restore();
}
