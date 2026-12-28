// A barra de baixo do Kata dentro do Figma. À esquerda, o que entra: a camada
// selecionada, as cores dela ou a peça pra continuar. À direita, o que sai.
import { isFigma, onFigma, toFigma, bytesToBlob, fitSize, target, initFigma } from '../core/figma.js';
import { getLang, onLangChange } from '../core/i18n.js';
import { setPendingImage, openTab } from '../core/gallery.js';
import { rememberPhoto, lastPhoto } from '../core/lastPhoto.js';
import { setBrand } from '../core/brand.js';
import { applyBrandHere } from './patternEditors.js';
import { showToast } from './toast.js';

const L = {
  pt: {
    label: 'Figma', none: 'Nada selecionado', noneSay: 'Selecione uma camada no Figma', many: (n) => `${n} camadas, entra a primeira`, use: 'Usar no Kata', edit: 'Continuar editando', colors: 'Usar as cores', where: 'Onde a arte entra', fresh: 'Camada nova', fill: 'Na seleção', vector: 'Vetor', put: 'Pôr no Figma', busy: 'Levando…',
    done: 'Pronto, está no Figma.', filled: 'Pronto. O que estava antes ficou escondido no fill.', gotColors: 'Cores do Figma aplicadas.', oneColor: 'Selecione algo com duas cores ou mais.',
    empty: 'Essa camada não vira imagem. Selecione outra.', fail: 'Não deu pra pôr no Figma. Tente de novo ou use um tamanho menor.', video: 'O Figma não aceitou o vídeo. Ele só entra em plano pago do Figma; GIF entra em qualquer um.', size: 'Mudar o tamanho da janela',
  },
  en: {
    label: 'Figma', none: 'Nothing selected', noneSay: 'Select a layer in Figma', many: (n) => `${n} layers, the first one is used`, use: 'Use in Kata', edit: 'Keep editing', colors: 'Use its colors', where: 'Where the art goes', fresh: 'New layer', fill: 'In selection', vector: 'Vector', put: 'Place in Figma', busy: 'Sending…',
    done: 'Done, it’s in Figma.', filled: 'Done. What was there before is hidden in the fill.', gotColors: 'Figma colors applied.', oneColor: 'Select something with two or more colors.',
    empty: 'This layer can’t become an image. Select another one.', fail: 'Couldn’t place it in Figma. Try again or use a smaller size.', video: 'Figma didn’t take the video. Video needs a paid Figma plan; GIF works on any plan.', size: 'Resize the window',
  },
};
const tl = (k) => (L[getLang()] || L.pt)[k];
const make = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  if (tag === 'button') e.type = 'button';
  return e;
};
const PHOTO = 'kata-figma-foto';
const TAKES = ['grid-icons', 'mosaic', 'texture', 'object', 'studio']; // abas que usam imagem

/** Da lista de cores do Figma (a primeira ocupa mais) pra marca do Kata. */
export function brandFrom(colors) {
  const list = [...new Set(colors.map((c) => String(c).toLowerCase()))].filter((c) => /^#[0-9a-f]{6}$/.test(c)).slice(0, 7);
  if (list.length < 2) return null;
  return { on: true, name: 'Figma', bg: list[0], colors: list.slice(1), font: '', logo: '' };
}

/** @param {() => string} current aba aberta  @param {() => string} nameOf nome dela */
export function initFigmaBar(current, nameOf) {
  if (!isFigma) return;
  initFigma();
  target.name = () => `Kata ${nameOf()}`;
  let sel = { count: 0, name: '', colors: [], piece: false, fillable: false, thumb: null };
  let busy = 0;
  let url = '';

  const bar = make('section', 'fg-bar');
  const thumb = make('span', 'fg-thumb');
  const pic = make('img');
  pic.alt = '';
  thumb.append(pic);
  const words = make('span', 'fg-words');
  const name = make('b');
  const say = make('span');
  words.append(name, say);
  const use = make('button', 'control-button fg-use');
  const colors = make('button', 'control-button fg-colors');
  const dots = make('span', 'fg-dots');
  const colorsName = make('span');
  colors.append(dots, colorsName);
  const where = make('div', 'fg-where');
  where.setAttribute('role', 'group');
  const [fresh, fill] = ['new', 'fill'].map((v) => {
    const b = make('button');
    b.addEventListener('click', () => ((target.where = v), paint()));
    return b;
  });
  where.append(fresh, fill);
  const vector = make('button', 'control-button fg-vector');
  const put = make('button', 'control-button control-button-primary fg-put');
  const grip = make('div', 'fg-grip');
  grip.dataset.cur = 'resize';
  grip.dataset.deg = '45';
  bar.append(thumb, words, use, colors, where, vector, put);
  document.body.append(bar, grip);

  const svgButton = () => [...document.querySelectorAll('.ob-dock .dk-file')].find((b) => b.textContent.trim() === 'SVG' && !b.disabled);
  const pngButton = () => document.querySelector('.ob-dock .dk-png');
  function paint() {
    const has = sel.count > 0;
    bar.setAttribute('aria-label', tl('label'));
    name.textContent = has ? sel.name : tl('none');
    say.textContent = !has ? tl('noneSay') : sel.count > 1 ? tl('many')(sel.count) : '';
    say.hidden = !say.textContent;
    thumb.hidden = !has;
    use.hidden = !has;
    use.textContent = tl(sel.piece ? 'edit' : 'use');
    colors.hidden = sel.colors.length < 2;
    colorsName.textContent = tl('colors');
    dots.replaceChildren(...sel.colors.slice(0, 5).map((c) => {
      const i = make('i');
      i.style.background = c;
      return i;
    }));
    where.setAttribute('aria-label', tl('where'));
    fresh.textContent = tl('fresh');
    fill.textContent = tl('fill');
    fill.disabled = !sel.fillable;
    const inside = target.where === 'fill' && sel.fillable;
    fresh.setAttribute('aria-pressed', String(!inside));
    fill.setAttribute('aria-pressed', String(inside));
    vector.textContent = tl('vector');
    put.textContent = tl(busy ? 'busy' : 'put');
    put.disabled = vector.disabled = !!busy;
    grip.title = tl('size');
  }
  const seeButtons = () => {
    vector.hidden = !svgButton();
    put.hidden = !pngButton();
  };
  const free = () => (clearTimeout(busy), (busy = 0), paint());
  const go = (find) => () => {
    const b = find();
    if (!b || busy) return;
    if (target.where === 'fill' && !sel.fillable) target.where = 'new';
    // a aba avisa os próprios erros; se nada voltar, o botão se solta sozinho
    busy = setTimeout(free, 45000);
    paint();
    b.click();
  };
  put.addEventListener('click', go(pngButton));
  vector.addEventListener('click', go(svgButton));
  use.addEventListener('click', () => toFigma({ type: sel.piece ? 'open' : 'read' }));
  colors.addEventListener('click', () => {
    const b = brandFrom(sel.colors);
    if (!b) return showToast(tl('oneColor'));
    setBrand(b);
    applyBrandHere();
    showToast(tl('gotColors'), { kind: 'success', duration: 1800 });
  });

  // a folha do Studio fica do tamanho da camada: ela volta pro lugar sem corte
  async function pageLike(blob) {
    const bmp = await createImageBitmap(blob);
    const [w, h] = fitSize(bmp.width, bmp.height, 3840);
    bmp.close();
    for (let i = 0; i < 40 && !window.__kataStudio; i++) await new Promise((r) => setTimeout(r, 100));
    const st = window.__kataStudio;
    if (!st) return;
    st.state.format = 'own';
    st.state.page = { ...st.state.page, w, h, u: 'px' };
    st.layout();
    st.update();
    st.buildSidebar();
  }
  // a imagem entra na aba aberta, se ela usa imagem; senão, no Studio
  async function takeImage(blob) {
    rememberPhoto(blob);
    const tab = TAKES.includes(current()) ? current() : 'studio';
    target.from = true;
    if (tab !== current()) {
      setPendingImage(blob, tab);
      openTab(tab);
      return pageLike(blob);
    }
    const st = window.__kataStudio;
    // uma camada só: troca a foto e os efeitos continuam
    if (tab === 'studio' && st?.state.layers.length === 1) {
      st.leaveOpening();
      await pageLike(blob);
      return st.usePhoto(new File([blob], 'figma.png', { type: blob.type }), 0);
    }
    const data = new DataTransfer();
    data.items.add(new File([blob], 'figma.png', { type: blob.type }));
    window.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
  }
  async function openPiece({ hash, photo }) {
    if (!/^#[\w-]+=[\w%.~-]+$/.test(hash || '')) return showToast(tl('fail'), { kind: 'error' });
    target.where = 'fill';
    try {
      sessionStorage.removeItem(PHOTO);
      if (photo) {
        await rememberPhoto(bytesToBlob(photo));
        sessionStorage.setItem(PHOTO, '1');
      }
      sessionStorage.setItem('kata-figma-onde', 'fill');
    } catch {}
    history.replaceState(null, '', location.pathname + hash);
    location.reload(); // a aba lê a peça do endereço ao abrir
  }
  // a peça reaberta usa a foto original, que estava guardada na camada
  async function bringPhoto() {
    try {
      if (!sessionStorage.getItem(PHOTO)) return;
      sessionStorage.removeItem(PHOTO);
    } catch {
      return;
    }
    const blob = await lastPhoto();
    if (!blob) return;
    target.from = true;
    for (let i = 0; i < 40 && !document.querySelector('.ob-dock'); i++) await new Promise((r) => setTimeout(r, 150));
    await new Promise((r) => setTimeout(r, 700)); // a peça do endereço entra logo depois da aba
    if (current() === 'studio') return window.__kataStudio?.lendPhoto(blob);
    takeImage(blob);
  }

  onFigma(async (m) => {
    if (m.type === 'selection') {
      if (m.name !== sel.name || !m.count) target.from = target.from && m.count > 0;
      const thumbOf = m.thumb || null;
      sel = { ...m, colors: Array.isArray(m.colors) ? m.colors.filter((c) => /^#[0-9a-f]{6}$/.test(c)) : [] };
      if (thumbOf) {
        URL.revokeObjectURL(url);
        url = URL.createObjectURL(bytesToBlob(thumbOf));
        pic.src = url;
      }
      pic.hidden = !thumbOf;
      paint();
    } else if (m.type === 'image') takeImage(bytesToBlob(m.bytes));
    else if (m.type === 'piece') openPiece(m);
    else if (m.type === 'placing') {
      if (!busy) busy = setTimeout(free, 45000);
      paint();
    } else if (m.type === 'placed') {
      free();
      showToast(tl(m.where === 'fill' ? 'filled' : 'done'), { kind: 'success', duration: 2600 });
    } else if (m.type === 'error') {
      free();
      if (m.text) console.warn('Figma:', m.text);
      showToast(tl(['empty', 'video'].includes(m.code) ? m.code : 'fail'), { kind: 'error' });
    }
  });

  // a janela do plugin cresce pelo canto
  grip.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    grip.setPointerCapture(e.pointerId);
    const from = [innerWidth - e.clientX, innerHeight - e.clientY];
    let raf = 0;
    let last = null;
    const send = (end) => last && toFigma({ type: 'resize', w: last[0], h: last[1], end });
    const move = (ev) => {
      last = [ev.clientX + from[0], ev.clientY + from[1]];
      if (!raf) raf = requestAnimationFrame(() => ((raf = 0), send(false)));
    };
    const up = () => {
      grip.removeEventListener('pointermove', move);
      send(true);
    };
    grip.addEventListener('pointermove', move);
    grip.addEventListener('pointerup', up, { once: true });
    grip.addEventListener('pointercancel', up, { once: true });
  });

  try {
    if (sessionStorage.getItem('kata-figma-onde')) target.where = 'fill';
    sessionStorage.removeItem('kata-figma-onde');
  } catch {}
  onLangChange(paint);
  paint();
  setInterval(seeButtons, 400);
  seeButtons();
  let first = true;
  try {
    first = !sessionStorage.getItem('kata-figma-abriu');
    sessionStorage.setItem('kata-figma-abriu', '1');
  } catch {}
  toFigma({ type: 'ready', first });
  bringPhoto();
}
