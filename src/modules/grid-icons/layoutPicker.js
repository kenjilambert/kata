// Composições do Azulejo em miniatura, com as cores que estão na peça.
import { words } from '../../core/i18n.js';
import { generateIcon } from './generator.js';
import { LAYOUTS, LAYOUT_KEYS, layoutSize } from './layouts.js';

const WORDS = {
  pt: { label: 'Composição', none: 'Aleatória', star: 'Estrela', petals: 'Pétalas', pinwheel: 'Cata-vento', seigaiha: 'Escamas', halves: 'Meio a meio', rings: 'Molduras', slant: 'Diagonal', turning: 'Girando', blocks: 'Peças de montar', floor: 'Piso', facade: 'Fachada', poster: 'Cartaz', garden: 'Jardim', samples: 'Cartela', cross: 'Cruzes', night: 'Noite', plan: 'Planta' },
  en: { label: 'Layout', none: 'Random', star: 'Star', petals: 'Petals', pinwheel: 'Pinwheel', seigaiha: 'Fish scales', halves: 'Half and half', rings: 'Frames', slant: 'Diagonal', turning: 'Turning', blocks: 'Building blocks', floor: 'Floor', facade: 'Facade', poster: 'Poster', garden: 'Garden', samples: 'Sample card', cross: 'Crosses', night: 'Night', plan: 'Blueprint' },
};
const cache = new Map();

function picture(key, { colors, background }) {
  const id = [key, background, ...colors.map((c) => c.color)].join();
  if (!cache.has(id)) {
    if (cache.size > 200) cache.clear();
    const none = key === 'none';
    const svg = generateIcon({ seed: 5, layout: key, seen: 1.8, fillDensity: 1, symmetry: 'none', shapesAllowed: none ? ['square', 'disc', 'triangle', 'diamond', 'quarterCircle'] : LAYOUTS[key].shapes, size: none ? 4 : key === 'poster' ? 4 : layoutSize(key), background, colors, iconSize: 96, strokeWidth: 0.24 });
    cache.set(id, `data:image/svg+xml,${encodeURIComponent(svg)}`);
  }
  return cache.get(id);
}

export function createLayoutPicker({ value, look, onChange }) {
  const w = words(WORDS);
  const el = document.createElement('div');
  el.className = 'control gi-layouts';
  el.append(Object.assign(document.createElement('span'), { className: 'control-label', textContent: w.label }));
  const row = document.createElement('div');
  row.className = 'gi-layout-row';
  row.setAttribute('role', 'group');
  row.setAttribute('aria-label', w.label);
  el.append(row);
  let now = value;
  const all = {};
  const mark = () => Object.entries(all).forEach(([k, b]) => (b.classList.toggle('is-on', k === now), b.setAttribute('aria-pressed', String(k === now))));
  for (const key of ['none', ...LAYOUT_KEYS]) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'gi-layout-pick';
    b.title = w[key];
    b.setAttribute('aria-label', w[key]);
    b.append(Object.assign(new Image(), { alt: '', draggable: false }));
    b.addEventListener('click', () => {
      if (key === now) return;
      now = key;
      mark();
      onChange(key);
    });
    row.append((all[key] = b));
  }
  const refresh = () => Object.entries(all).forEach(([k, b]) => {
    const src = picture(k, look());
    if (b.firstChild.src !== src) b.firstChild.src = src;
  });
  refresh();
  mark();
  return { el, refresh };
}
