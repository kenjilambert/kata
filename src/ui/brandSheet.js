// Janela "Minha marca": cores, fonte e logo de uma vez, pra todas as abas.
import { getLang, words } from '../core/i18n.js';
import { getBrand, setBrand } from '../core/brand.js';
import { savePhoto, loadPhoto, shrinkPhoto } from '../core/photos.js';
import { addFont, loadFonts, ownFonts, fontCss } from '../core/fonts.js';
import { patternState } from '../core/patternState.js';
import { showToast } from './toast.js';
import { offDialog } from './offDialog.js';

const L = {
  pt: { title: 'Minha marca', hint: 'Vale em todas as abas. Fica guardada só neste navegador.', name: 'Nome', colors: 'Cores', bg: 'Fundo', add: 'Adicionar cor', drop: 'Remover cor', color: 'Cor', font: 'Fonte dos textos', kata: 'A do Kata', sendFont: 'Enviar fonte', logo: 'Logo', sendLogo: 'Enviar logo', swapLogo: 'Trocar logo', take: 'Usar as cores da tela', save: 'Usar minha marca', off: 'Desligar a marca', cancel: 'Fechar', fontBad: 'Não consegui abrir essa fonte.', logoBad: 'Não consegui abrir esse logo.', done: 'Sua marca está em todas as abas' },
  en: { title: 'My brand', hint: 'Works in every tab. Kept only in this browser.', name: 'Name', colors: 'Colors', bg: 'Background', add: 'Add color', drop: 'Remove color', color: 'Color', font: 'Text font', kata: "Kata's own", sendFont: 'Upload font', logo: 'Logo', sendLogo: 'Upload logo', swapLogo: 'Change logo', take: 'Use the colors on screen', save: 'Use my brand', off: 'Turn brand off', cancel: 'Close', fontBad: "Couldn't open that font.", logoBad: "Couldn't open that logo.", done: 'Your brand is in every tab' },
};
const tl = (k) => words(L)[k];
const make = (tag, cls = '', ...kids) => {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (tag === 'button') el.type = 'button';
  el.append(...kids);
  return el;
};
const button = (text, go, main) => {
  const b = make('button', 'control-button' + (main ? ' control-button-primary' : ''), text);
  b.addEventListener('click', go);
  return b;
};
const hex = (c) => (/^#[0-9a-f]{6}$/i.test(c) ? c : '#888888');
const fromScreen = () => ({ bg: hex(patternState.background), colors: patternState.colors.slice(0, 6).map((c) => hex(c.color)) });

/** onSave(ligada) roda depois de guardar. */
export async function openBrand(onSave) {
  document.querySelector('dialog.brand-dialog')?.close();
  await loadFonts();
  const had = getBrand();
  const B = had || { on: true, name: '', font: '', logo: '', ...fromScreen() };
  const d = make('dialog', 'keys-dialog brand-dialog');
  d.setAttribute('aria-label', tl('title'));
  const row = (name, ...kids) => make('div', 'brand-row', make('span', 'brand-name', name), ...kids);
  const pickFile = (accept, go) => {
    const f = make('input');
    f.type = 'file';
    f.accept = accept;
    f.hidden = true;
    f.addEventListener('change', () => f.files[0] && go(f.files[0]).finally(() => (f.value = '')));
    return f;
  };
  const input = (value, label, go) => {
    const c = make('input', 'brand-color');
    c.type = 'color';
    c.value = value;
    c.setAttribute('aria-label', label);
    c.addEventListener('input', () => go(c.value));
    return c;
  };
  let url = '';
  const body = make('div', 'brand-body');
  function paint() {
    const name = make('input', 'preset-name-input');
    name.maxLength = 30;
    name.value = B.name;
    name.setAttribute('aria-label', tl('name'));
    name.addEventListener('input', () => (B.name = name.value));
    const colors = make('div', 'brand-colors');
    B.colors.forEach((c, i) => {
      const x = make('button', 'brand-x', '×');
      x.setAttribute('aria-label', `${tl('drop')} ${i + 1}`);
      x.hidden = B.colors.length < 2;
      x.addEventListener('click', () => (B.colors.splice(i, 1), paint()));
      colors.append(make('span', 'brand-one', input(c, `${tl('color')} ${i + 1}`, (v) => (B.colors[i] = v)), x));
    });
    if (B.colors.length < 6) {
      const plus = make('button', 'brand-add', '+');
      plus.setAttribute('aria-label', tl('add'));
      plus.addEventListener('click', () => (B.colors.push('#ffffff'), paint()));
      colors.append(plus);
    }
    const sel = make('select', 'brand-select');
    sel.setAttribute('aria-label', tl('font'));
    [['', tl('kata')], ...ownFonts().map((n) => ['own:' + n, n])].forEach(([v, n]) => {
      const o = make('option', '', n);
      o.value = v;
      o.selected = v === B.font;
      sel.append(o);
    });
    sel.addEventListener('change', () => ((B.font = sel.value), paint()));
    const see = make('span', 'brand-see', B.name || 'Kata');
    if (B.font) see.style.fontFamily = fontCss(B.font, 'sans-serif');
    const fontFile = pickFile('.ttf,.otf,.woff,.woff2', async (f) => {
      try {
        B.font = await addFont(f);
        paint();
      } catch (err) {
        console.warn('Marca: fonte', err);
        showToast(tl('fontBad'), { kind: 'error' });
      }
    });
    const logoFile = pickFile('image/*', async (f) => {
      try {
        const small = await shrinkPhoto(f);
        (await createImageBitmap(small)).close();
        B.logo = await savePhoto(small);
        await showLogo();
        paint();
      } catch (err) {
        console.warn('Marca: logo', err);
        showToast(tl('logoBad'), { kind: 'error' });
      }
    });
    const pic = make('span', 'brand-logo');
    if (url) {
      const img = make('img');
      img.src = url;
      img.alt = '';
      pic.append(img);
    }
    body.replaceChildren(
      row(tl('name'), name),
      row(tl('colors'), colors),
      row(tl('bg'), input(B.bg, tl('bg'), (v) => (B.bg = v))),
      button(tl('take'), () => (Object.assign(B, fromScreen()), paint())),
      row(tl('font'), sel, see, fontFile, button(tl('sendFont'), () => fontFile.click())),
      row(tl('logo'), pic, logoFile, button(tl(url ? 'swapLogo' : 'sendLogo'), () => logoFile.click()))
    );
    pic.hidden = !url;
  }
  async function showLogo() {
    URL.revokeObjectURL(url);
    const blob = B.logo && (await loadPhoto(B.logo).catch(() => null));
    url = blob ? URL.createObjectURL(blob) : '';
  }
  await showLogo();
  paint();
  const end = (on) => {
    B.on = on;
    setBrand(B);
    d.close();
    if (on) showToast(tl('done'), { kind: 'success' });
    onSave?.(on);
  };
  d.append(make('h2', '', tl('title')), make('p', 'brand-hint', tl('hint')), body, make('div', 'brand-foot', button(tl('save'), () => end(true), true), ...(had?.on ? [button(tl('off'), () => end(false))] : []), button(tl('cancel'), () => d.close())));
  d.addEventListener('click', (e) => offDialog(e, d) && d.close());
  d.addEventListener('close', () => (URL.revokeObjectURL(url), d.remove()));
  document.body.append(d);
  d.showModal();
}
