// Entrou uma foto: de que cor a arte sai? Três respostas, um clique cada.
import { getLang, words } from '../core/i18n.js';
import { patternState } from '../core/patternState.js';
import { PRESETS } from '../core/palette.js';
import { activeBrand } from '../core/brand.js';
import { extractPaletteFromBlob } from '../core/imagePalette.js';
import { openBrand } from './brandSheet.js';

const L = {
  pt: { title: 'Cores', photo: 'Da foto', mine: 'Minhas', before: 'De antes', kata: 'Do Kata', set: 'Escolher as minhas', close: 'Fechar' },
  en: { title: 'Colors', photo: 'From the photo', mine: 'Mine', before: 'Before', kata: 'From Kata', set: 'Pick mine', close: 'Close' },
};
const tl = (k) => words(L)[k];
const pack = (theme, background, colors) => ({ theme, background, colors: structuredClone(colors) });
const sigOf = (p) => [p.background, ...p.colors.map((c) => c.color)].join().toLowerCase();
const now = () => pack(patternState.themeKey, patternState.background, patternState.colors || []);
const kata = () => pack('kata', PRESETS.kata.background, PRESETS.kata.colors);

/** As cores de uma foto, na mesma forma da paleta do Kata. */
export async function colorsOfPhoto(img) {
  const c = document.createElement('canvas');
  const k = 128 / Math.max(img.naturalWidth || img.width, img.naturalHeight || img.height);
  c.width = Math.max(1, Math.round((img.naturalWidth || img.width) * k));
  c.height = Math.max(1, Math.round((img.naturalHeight || img.height) * k));
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  const found = await extractPaletteFromBlob(await new Promise((r) => c.toBlob(r, 'image/png')));
  // da mais escura pra mais clara: a sombra da foto continua sendo sombra na arte
  const light = (h) => [1, 3, 5].reduce((n, i, k) => n + parseInt(h.slice(i, i + 2), 16) * [0.3, 0.59, 0.11][k], 0);
  found.sort((a, b) => light(a.color) - light(b.color));
  return found.length ? pack('custom', found[0].color, found.length > 1 ? found.slice(1) : found) : null;
}

/**
 * @param {(before: boolean) => void} onChange  chamado antes (true) e depois (false) de trocar
 */
export function createColorChoice(onChange) {
  let own = null; // as cores de antes da foto
  let photo = null;
  let last = null; // a última escolha feita aqui
  const views = new Set();
  const mine = () => {
    const b = activeBrand();
    return b && PRESETS.brand ? pack('brand', PRESETS.brand.background, PRESETS.brand.colors) : own;
  };
  function use(id) {
    const p = id === 'photo' ? photo : id === 'kata' ? kata() : mine();
    if (!p) return openBrand(() => mine() && use('mine'));
    onChange(true);
    patternState.themeKey = p.theme;
    patternState.background = p.background;
    patternState.colors = structuredClone(p.colors);
    last = id;
    onChange(false);
    paint();
  }
  function fill(el) {
    const at = sigOf(now());
    const all = [['photo', photo], ['mine', mine()], ['kata', kata()]];
    const on = all.find(([id, p]) => id === last && p && sigOf(p) === at) || all.find(([, p]) => p && sigOf(p) === at);
    el.replaceChildren(
      ...all.filter(([id, p]) => p || id === 'mine').map(([id, p]) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'cc-pick';
        b.setAttribute('aria-pressed', String(on?.[0] === id));
        const dots = document.createElement('span');
        dots.className = 'cc-dots';
        for (const c of p ? [p.background, ...p.colors.map((x) => x.color)].slice(0, 5) : []) {
          const i = document.createElement('i');
          i.style.background = c;
          dots.append(i);
        }
        b.append(...(p ? [dots] : []), Object.assign(document.createElement('span'), { textContent: tl(!p ? 'set' : id === 'mine' && p === own ? 'before' : id) }));
        b.addEventListener('click', () => use(id));
        return b;
      })
    );
  }
  function paint() {
    for (const el of [...views]) el.isConnected || el.dataset.new ? fill(el) : views.delete(el);
  }
  return {
    /** A foto entrou: lê as cores dela e guarda as que estavam. */
    async read(img) {
      const before = now();
      const p = await colorsOfPhoto(img).catch(() => null);
      // de uma foto pra outra, as "minhas" continuam sendo as de antes da primeira
      if (!photo || sigOf(before) !== sigOf(photo)) own = sigOf(before) === sigOf(kata()) ? null : before;
      const follow = last === 'photo' && photo && p && sigOf(before) === sigOf(photo);
      photo = p;
      // já estava nas cores da foto: a foto nova traz as dela
      if (follow) use('photo');
      paint();
      return !!p;
    },
    view() {
      const el = document.createElement('div');
      el.className = 'cc-row';
      el.setAttribute('role', 'group');
      el.setAttribute('aria-label', tl('title'));
      el.dataset.new = '1';
      setTimeout(() => delete el.dataset.new, 1000);
      views.add(el);
      fill(el);
      return el;
    },
    /** Por cima da arte, até a pessoa escolher outra coisa ou fechar. */
    float(host) {
      host.querySelector('.cc-float')?.remove();
      const box = document.createElement('div');
      box.className = 'cc-float';
      box.addEventListener('pointerdown', (e) => e.stopPropagation());
      const x = document.createElement('button');
      x.type = 'button';
      x.className = 'cc-close';
      x.setAttribute('aria-label', tl('close'));
      x.textContent = '×';
      x.addEventListener('click', () => box.remove());
      box.append(this.view(), x);
      host.append(box);
      return box;
    },
    paint,
  };
}
