// Histórico de qualquer aba: Voltar, Avançar e uma faixa com miniaturas de
// cada versão. Cada versão guarda TUDO o que a aba precisa pra voltar igual
// (a aba decide o que é isso em capture/restore). O histórico fica na memória
// por aba, e as últimas versões também neste navegador (core/work.js):
// recarregar a página volta de onde parou.
import { track } from '../core/usage.js';
import { getLang, words } from '../core/i18n.js';
import { burst } from './press.js';
import { createButton } from './controls/button.js';
import { setPiece, isDesktop } from '../core/desktop.js';
import { keepProject, projectWord } from './projectRow.js';
import { addToGallery, removeFromGallery, galleryIds, onGalleryChange, takeOpenedId, thumbFromCanvas, takePendingOpen } from '../core/gallery.js';
import { showToast } from './toast.js';
import { iconIn, swapIn, foldIn, foldOut } from './motion.js';
import { bindShortcuts } from './shortcuts.js';
import { copyPngToClipboard } from '../core/export.js';
import { saveWork, loadWork, trimWork, lastWork, wasReloaded } from '../core/work.js';
import { buildLink, takeLinkState, matchShape, MAX_LINK_CODE } from '../core/share.js';
import { macKeys } from '../core/keys.js';

// marcador: guardar na galeria
// marcador: só contorno; cheio e vermelho quando a versão da tela está guardada
const CLOCK = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12a8 8 0 1 0 2.6-5.9L4 8.5M4 4v4.5h4.5M12 8v4.5l3 2"/></svg>';
const SAVE_ICON = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M6.5 4h11v15.5L12 15l-5.5 4.5z" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/></svg>';
const CHECK_ICON = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const ARROW = (d) => `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

// link ou imagem copiados: o próprio ícone vira um ✓ azul por um instante
export function confirmIcon(btn) {
  if (!btn) return;
  const icon = btn.dataset.icon || (btn.dataset.icon = btn.innerHTML);
  clearTimeout(Number(btn.dataset.t));
  btn.innerHTML = CHECK_ICON;
  iconIn(btn.firstElementChild);
  btn.classList.add('is-done');
  btn.dataset.t = setTimeout(() => {
    btn.innerHTML = icon;
    iconIn(btn.firstElementChild);
    btn.classList.remove('is-done');
  }, 1400);
}

const LINK_ICON = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M10 14a4 4 0 0 0 5.7 0l3.6-3.6a4 4 0 0 0-5.7-5.7L12.4 6M14 10a4 4 0 0 0-5.7 0l-3.6 3.6a4 4 0 0 0 5.7 5.7l1.2-1.3" fill="none" stroke="currentColor" stroke-width="2.4"/></svg>';
const COPY_ICON = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M8 8h12v12H8z" fill="currentColor"/><path d="M16 5H5v11" fill="none" stroke="currentColor" stroke-width="2.4"/></svg>';
// lado maior da imagem copiada: nítida no Figma e nos Slides sem pesar
const COPY_SIZE = 2000;

const L = {
  pt: { again: 'Começar de novo', fresh: 'De volta ao começo. A versão de antes continua no histórico.', link: 'Copiar link', linkOk: 'Link copiado', linkFail: 'Não deu pra copiar o link', linkBig: 'Esta peça é grande demais pra caber num link. Guarde na galeria.', linkLost: 'Link copiado, mas a sua foto não cabe nele: quem abrir vê os ajustes numa imagem de exemplo.', linkImg: 'Baixar imagem pra mandar', linkLostIn: 'O link não leva a foto original, só os ajustes. Adicione a sua.', linkBad: 'O link não tinha uma peça válida', linkOpened: 'Aberto por link. As suas mudanças não alteram o original.', copy: 'Copiar imagem', copyOk: 'Imagem copiada: é só colar', copyFail: 'Este navegador não deixou copiar a imagem', back: 'Desfazer', forward: 'Refazer', history: 'Histórico', empty: 'Ainda não tem nada aqui: mexa em algo ou aperte Sorte.', pick: 'Versão', inGallery: 'Guardado na galeria', save: 'Guardar na galeria do Kata', unsave: 'Guardado. Clique pra tirar da galeria', removed: 'Tirado da galeria', saved: 'Guardado na galeria', saveFail: 'Não deu pra guardar neste navegador', opened: 'Aberto da galeria' },
  en: { again: 'Start over', fresh: 'Back to the start. The version before is still in the history.', link: 'Copy link', linkOk: 'Link copied', linkFail: "Couldn't copy the link", linkBig: 'This piece is too big for a link. Save it to the gallery.', linkLost: 'Link copied, but your photo doesn’t fit in it: whoever opens it sees your settings on an example image.', linkImg: 'Download image to send', linkLostIn: 'The link carries the settings, not the original photo. Add your own.', linkBad: "The link didn't hold a valid piece", linkOpened: 'Opened from a link. Your changes don’t affect the original.', copy: 'Copy image', copyOk: 'Image copied: just paste it', copyFail: "This browser didn't allow copying the image", back: 'Undo', forward: 'Redo', history: 'History', empty: 'Nothing here yet: change something or press Lucky.', pick: 'Version', inGallery: 'Saved to gallery', save: 'Save to Kata gallery', unsave: 'Saved. Click to remove it from the gallery', removed: 'Removed from the gallery', saved: 'Saved to the gallery', saveFail: "Couldn't save in this browser", opened: 'Opened from the gallery' },
};
const tl = (k) => words(L)[k];

// guardado fora da aba montada, pra sobreviver à troca de aba
const stores = new Map();

// a miniatura do que está na tela da aba aberta (presets guardados usam)
let nowThumb = null;
export const thumbNow = () => nowThumb?.() || '';
/** Aba com histórico próprio diz aqui de onde sai a miniatura. */
export const setThumb = (fn) => (nowThumb = fn);

/**
 * A linha ‹ › 3/5 guardar link copiar. Quem usa manda o que cada botão faz.
 * @param {object} o  { back, forward, list, save, link?, copy? }
 */
export function createHistoryRow({ back, forward, list, save, link, copy }) {
  const row = document.createElement('div');
  row.className = 'ob-dock-row kh-row';
  const backBtn = createButton({ label: '', onClick: back }).el;
  const fwdBtn = createButton({ label: '', onClick: forward }).el;
  backBtn.innerHTML = ARROW('M9 5L4.5 9.5 9 14M5 9.5h8.5a5.5 5.5 0 0 1 0 11H10');
  fwdBtn.innerHTML = ARROW('M15 5l4.5 4.5L15 14M19 9.5h-8.5a5.5 5.5 0 0 0 0 11H14');
  const listBtn = createButton({ label: '', onClick: list }).el;
  backBtn.classList.add('kh-back');
  fwdBtn.classList.add('kh-forward');
  listBtn.classList.add('kh-toggle');
  // enquanto a aba carrega, o relógio já nasce com o número do lado
  const empty = listBtn.querySelector('.control-button-label');
  if (empty) empty.innerHTML = `${CLOCK}<span class="kh-number">0/0</span>`;
  const iconButton = (icon, onClick) => {
    if (!onClick) return null;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'control-button control-button-default kh-save';
    b.innerHTML = icon;
    b.addEventListener('click', onClick);
    return b;
  };
  const saveBtn = iconButton(SAVE_ICON, save);
  saveBtn.classList.add('kh-gallery');
  const linkBtn = iconButton(LINK_ICON, link);
  const copyBtn = iconButton(COPY_ICON, copy);
  const icons = [saveBtn, linkBtn, copyBtn].filter(Boolean);
  row.style.setProperty('--kh-icons', icons.length);
  row.append(backBtn, fwdBtn, listBtn, ...icons);
  // recolocado na página, o botão repetiria o pulinho
  saveBtn.addEventListener('animationend', () => saveBtn.classList.remove('just-saved'));
  let shownAt = 0;
  let saved = false;
  function setSaved(v) {
    if (v && !saved) saveBtn.classList.add('just-saved');
    if (!v) saveBtn.classList.remove('just-saved');
    saved = !!v;
    saveBtn.classList.toggle('is-saved', saved);
    saveBtn.setAttribute('aria-pressed', String(saved));
    const name = tl(saved ? 'unsave' : 'save');
    saveBtn.dataset.tip = name + ' (S)';
    saveBtn.setAttribute('aria-label', name);
    saveBtn.dataset.short = tl(saved ? 'inGallery' : 'save');
  }
  // nomes no idioma atual: roda de novo quando a língua muda
  function paint(index, count, open) {
    for (const [b, k, key] of [[backBtn, 'back', ' (Ctrl+Z)'], [fwdBtn, 'forward', ' (Ctrl+Shift+Z)'], [linkBtn, 'link', ''], [copyBtn, 'copy', ' (Ctrl+C)']]) {
      if (!b) continue;
      b.dataset.tip = tl(k) + macKeys(key);
      b.setAttribute('aria-label', tl(k));
    }
    setSaved(saved);
    const at = count ? index + 1 : 0;
    backBtn.disabled = index <= 0;
    fwdBtn.disabled = index >= count - 1;
    // a palavra some quando a barra é estreita (ver .kh-word); o número fica
    const word = document.createElement('span');
    word.className = 'kh-word';
    word.textContent = tl('history') + ' ';
    const number = document.createElement('span');
    number.className = 'kh-number';
    number.textContent = `${at}/${count}`;
    const label = listBtn.querySelector('.control-button-label');
    label.innerHTML = CLOCK;
    label.append(word, number);
    listBtn.classList.toggle('is-long', count > 9);
    if (shownAt && at !== shownAt) swapIn(number, at > shownAt ? 1 : -1);
    shownAt = at;
    listBtn.dataset.tip = tl('history');
    listBtn.setAttribute('aria-label', `${tl('history')} ${at}/${count}`);
    listBtn.setAttribute('aria-expanded', String(!!open));
    listBtn.classList.toggle('is-active', !!open);
  }
  return { el: row, saveBtn, linkBtn, copyBtn, paint, setSaved };
}

/**
 * @param {object} o
 * @param {string} o.id          chave da aba (uma memória por aba)
 * @param {() => any} o.capture  o estado inteiro, serializável
 * @param {(snap: any) => void} o.restore  aplica um estado salvo
 * @param {() => (HTMLCanvasElement|null)} [o.canvas]  de onde tirar a miniatura
 * @param {number} [o.limit]
 * @param {() => boolean} [o.skipKeys]  true quando o Ctrl+Z é de outra coisa (ex.: girar à mão)
 * @param {(long: number) => Promise<Blob>} [o.exportBlob]  PNG com esse lado maior (liga o Copiar imagem)
 * @param {{lucky?: () => void, png?: () => void, pause?: () => void}} [o.actions]  atalhos Espaço, E e P
 * @param {() => HTMLElement} [o.stage]  o que vai pra tela cheia (tecla F)
 * @param {boolean} [o.share]  botão Link (padrão: sim)
 * @param {(snap: any) => any} [o.forLink]  tira do estado o que não cabe num link
 * @param {(snap: any) => boolean} [o.losesPhoto]  true quando a peça usa foto ou vídeo da pessoa, que o link não leva
 * @param {(snap: any) => any} [o.cleanLink]  confere limites do que veio de um link; null recusa
 * @param {(snap: any) => any} [o.linkShape]  completa o estado de agora com o que um link pode trazer a mais
 * @param {(snap: any) => string} [o.sample]  nome do exemplo de abertura que ninguém tocou: ele não conta como trabalho
 * @param {boolean} [o.readLink]  false quando a própria aba lê o #<aba>= (padrão: sim)
 */
export function createHistory({ id, capture, restore, canvas, limit = 40, skipKeys, exportBlob, actions = {}, stage, onPaint, share = true, forLink, losesPhoto, cleanLink, linkShape, sample, readLink = true }) {
  if (!stores.has(id)) stores.set(id, { list: [], index: -1, open: false });
  const st = stores.get(id);
  let restoring = false;
  let timer = 0;
  let paused = 0;

  function thumb() {
    const src = canvas?.();
    if (!src || !src.width) return '';
    try {
      const k = 120 / Math.max(src.width, src.height);
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(src.width * k));
      c.height = Math.max(1, Math.round(src.height * k));
      c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
      return c.toDataURL('image/jpeg', 0.7);
    } catch {
      return '';
    }
  }

  nowThumb = thumb;
  function record() {
    clearTimeout(timer);
    timer = 0;
    if (restoring || paused) return;
    let snap;
    try {
      snap = JSON.stringify(capture());
    } catch {
      return;
    }
    const was = st.list[st.index];
    if (was?.snap === snap) return paintSaved();
    // um exemplo no lugar do outro, sem ninguém mexer: troca, não vira versão
    const name = sample?.(JSON.parse(snap)) || '';
    if (name && was?.sample && was.sample !== name) {
      Object.assign(was, { snap, thumb: thumb(), sample: name, saved: null });
      return render();
    }
    st.start ??= snap;
    st.list = st.list.slice(0, st.index + 1);
    st.list.push({ snap, thumb: thumb(), sample: name });
    if (st.list.length > limit) st.list.shift();
    st.index = st.list.length - 1;
    render();
    keepWork();
  }
  // guarda no navegador logo depois de cada versão. Só o que a pessoa fez: a
  // peça sorteada ao abrir sozinha não passa por cima do trabalho guardado
  let keepTimer = 0;
  function keepWork(now) {
    clearTimeout(keepTimer);
    if (!st.loaded || !(st.touched ||= st.list.length > st.base)) return;
    const put = () => saveWork(id, trimWork(st.list, st.index));
    if (now) put();
    else keepTimer = setTimeout(put, 400);
  }
  const leaving = () => {
    if (document.visibilityState !== 'hidden') return;
    flush();
    if (keepTimer) keepWork(true);
  };
  document.addEventListener('visibilitychange', leaving);
  let held = false;
  const hold = (e) => (held = e.type === 'pointerdown');
  const HOLD = ['pointerdown', 'pointerup', 'pointercancel'];
  HOLD.forEach((n) => window.addEventListener(n, hold, true));
  // mexendo num slider: grava quando a mão para
  function recordSoon(ms = 700) {
    if (restoring || paused) return;
    clearTimeout(timer);
    bar.setSaved(false); // já não é mais a versão guardada
    // no meio de um arrasto espera soltar, senão o Voltar para no meio do caminho
    timer = setTimeout(() => (held ? recordSoon(ms) : record()), ms);
  }
  // um ajuste ainda esperando a mão parar entra na lista antes de voltar,
  // senão o Voltar descartava a última mudança e pulava duas versões
  function flush() {
    if (timer) record();
  }
  function step(d) {
    flush();
    go(st.index + d);
  }

  function go(i) {
    if (i < 0 || i >= st.list.length || i === st.index) return;
    clearTimeout(timer);
    timer = 0;
    st.index = i;
    keepWork();
    restoring = true;
    try {
      restore(JSON.parse(st.list[i].snap));
    } finally {
      // o restore costuma disparar update() → recordSoon; ignora até assentar
      setTimeout(() => {
        restoring = false;
        // a aba completa o que faltava na versão antiga: sem isto, um clique que não muda
        // nada virava versão nova e apagava o Avançar
        if (st.index === i && st.list[i]) try { st.list[i].snap = JSON.stringify(capture()); } catch { /* fica como estava */ }
      }, 50);
    }
    render();
  }

  // ---- interface: Voltar / Avançar / Histórico, e a faixa de miniaturas ----
  const el = document.createElement('div');
  el.className = 'kh-history';
  // link: a peça inteira no endereço, editável por quem abrir
  function makeLink() {
    const raw = JSON.parse(JSON.stringify(capture()));
    const lost = !!losesPhoto?.(raw);
    const piece = forLink ? forLink(raw) : raw;
    return { url: buildLink(id, lost ? { ...piece, noPhoto: true } : piece), lost };
  }
  async function copyLink() {
    flush();
    try {
      const { url, lost } = makeLink();
      if (url.length > MAX_LINK_CODE) return showToast(tl('linkBig'), { kind: 'info' });
      await navigator.clipboard.writeText(url);
      confirmIcon(linkBtn);
      showToast(tl(lost ? 'linkLost' : 'linkOk'), {
        kind: lost ? 'info' : 'success',
        duration: lost ? 12000 : 1800,
        // o link não serve pra quem só quer ver a arte: a saída fica ali mesmo
        actions: lost ? [...(actions.png ? [[tl('linkImg'), () => actions.png()]] : []), ...(isDesktop ? [] : [[projectWord('save'), keepProject]])] : [],
      });
    } catch (err) {
      console.error(err);
      showToast(tl('linkFail'), { kind: 'error' });
    }
  }
  let copying = false;
  async function copyImage() {
    if (copying) return;
    copying = true;
    let quiet = false; // a aba já avisou o motivo (ex.: vídeo gravando)
    try {
      const png = Promise.resolve(exportBlob(COPY_SIZE)).catch((err) => {
        quiet = !!err?.quiet; // o navegador troca o erro pelo dele: guarda aqui
        throw err;
      });
      await copyPngToClipboard(png);
      confirmIcon(copyBtn);
      showToast(tl('copyOk'), { kind: 'success', duration: 1800 });
    } catch (err) {
      if (quiet) return;
      console.error(err);
      showToast(tl('copyFail'), { kind: 'error' });
    } finally {
      copying = false;
    }
  }
  function paintSaved() {
    bar.setSaved(st.list[st.index]?.saved != null);
  }
  // apagou lá na Galeria: a versão volta a ficar sem marca
  async function checkSaved() {
    if (!st.list.some((e) => e.saved != null)) return;
    try {
      const ids = await galleryIds();
      st.list.forEach((e) => {
        if (e.saved != null && !ids.has(e.saved)) e.saved = null;
      });
      paintSaved();
    } catch {}
  }
  let saving = false;
  // guardar na galeria (de novo na mesma versão: tira): o estado inteiro (igual ao do histórico) + miniatura
  async function saveToGallery() {
    if (saving) return;
    record(); // a versão da tela entra na lista, e é ela que fica marcada
    const entry = st.list[st.index];
    saving = true;
    try {
      if (entry?.saved != null) {
        const id = entry.saved;
        await removeFromGallery(id);
        entry.saved = null;
        paintSaved();
        showToast(tl('removed'), { duration: 1800 });
      } else await addCurrent(entry);
    } catch (err) {
      console.error(err);
      showToast(tl('saveFail'), { kind: 'error' });
    } finally {
      saving = false;
    }
  }
  async function addCurrent(entry) {
    let snap;
    try {
      snap = JSON.parse(JSON.stringify(capture()));
    } catch {
      return showToast(tl('saveFail'), { kind: 'error' });
    }
    const src = canvas?.();
    try {
      const saved = await addToGallery({ tab: id, snap, thumb: thumbFromCanvas(src), ratio: src?.width && src?.height ? src.width / src.height : 1 });
      if (entry) entry.saved = saved;
      paintSaved();
      burst(bar.saveBtn, 8);
      showToast(tl('saved'), { kind: 'success', duration: 1800 });
    } catch (err) {
      console.error(err);
      showToast(tl('saveFail'), { kind: 'error' });
    }
  }
  const bar = createHistoryRow({
    back: () => step(-1),
    forward: () => step(1),
    list: () => {
      st.open = !st.open;
      if (st.open) {
        render();
        foldIn(strip);
      } else {
        bar.paint(st.index, st.list.length, false);
        foldOut(strip, () => {
          strip.getAnimations().forEach((a) => a.cancel());
          render();
        });
      }
    },
    save: saveToGallery,
    link: share ? copyLink : null,
    copy: exportBlob ? copyImage : null,
  });
  const { linkBtn, copyBtn } = bar;
  const strip = document.createElement('div');
  strip.className = 'kh-strip';
  strip.setAttribute('role', 'list');
  el.append(strip, bar.el);

  function render() {
    const n = st.list.length;
    bar.paint(st.index, n, st.open);
    onPaint?.({ back: st.index > 0, forward: st.index < n - 1 });
    paintSaved();
    strip.hidden = !st.open;
    if (!st.open) return;
    strip.innerHTML = '';
    if (!n) {
      const p = document.createElement('p');
      p.className = 'ob-net-hint';
      p.textContent = tl('empty');
      strip.appendChild(p);
      return;
    }
    st.list.forEach((e, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'kh-item' + (i === st.index ? ' is-current' : '');
      b.setAttribute('role', 'listitem');
      b.setAttribute('aria-label', `${tl('pick')} ${i + 1}`);
      if (e.thumb) {
        const img = new Image();
        img.alt = '';
        img.src = e.thumb;
        b.appendChild(img);
      } else b.textContent = String(i + 1);
      b.addEventListener('click', () => {
        flush();
        go(Math.min(i, st.list.length - 1));
      });
      strip.appendChild(b);
    });
    const again = createButton({ label: tl('again'), onClick: startOver }).el;
    again.classList.add('kh-again');
    // nada mudou ainda: não tem de onde voltar
    if (st.list.length > 1) strip.append(again);
    strip.querySelector('.is-current')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }


  const link = () => {
    const { url, lost } = makeLink();
    return { hash: url.slice(url.indexOf('#')), lost };
  };
  setPiece({ tab: id, link, fresh: () => !st.touched && st.list.length <= (st.base || 1), open: (snap) => openHere(snap), capture: () => JSON.parse(JSON.stringify(capture())), thumb: () => thumbFromCanvas(canvas?.()), keep: () => (record(), clearTimeout(keepTimer), (st.touched = true), saveWork(id, trimWork(st.list, st.index))) });
  render();
  checkSaved();
  const offGallery = onGalleryChange(checkSaved);

  // veio da Galeria ou de um link: aplica assim que a aba terminar de montar
  let gone = false;
  let incoming = takePendingOpen(id);
  const incomingId = incoming ? takeOpenedId() : null;
  let openedMsg = 'opened';
  const fromLink = !incoming && readLink ? takeLinkState(id) : undefined;
  if (fromLink !== undefined) {
    let clean = null;
    try {
      clean = fromLink && matchShape(fromLink, JSON.parse(JSON.stringify(linkShape ? linkShape(capture()) : capture())));
      if (clean && !Object.keys(clean).length) clean = null;
      if (clean && cleanLink) clean = cleanLink(clean);
    } catch (err) {
      console.error(err);
      clean = null;
    }
    if (clean) {
      incoming = clean;
      openedMsg = fromLink.noPhoto === true ? 'linkLostIn' : 'linkOpened';
      track('link', 'abriu');
    } else showToast(tl('linkBad'), { kind: 'error' });
  }
  // um projeto aberto por cima desta peça entra como versão nova
  function openHere(snap) {
    flush();
    record();
    restoring = true;
    try {
      restore(snap);
    } catch (err) {
      console.error(err);
    }
    setTimeout(() => ((restoring = false), record()), 200);
  }
  // volta pra peça com que a aba abriu; a de agora continua na lista
  function startOver() {
    if (!st.start || st.list.length < 2) return;
    openHere(JSON.parse(st.start));
    showToast(tl('fresh'), { kind: 'success', duration: 5000, actions: [[tl('back'), () => step(-1)]] });
  }
  if (incoming) {
    setTimeout(() => {
      // no celular a barra só entra na tela em Salvar: o que vale é a aba ainda estar aberta
      if (gone) return;
      restoring = true;
      try {
        restore(incoming);
      } catch (err) {
        console.error(err);
      }
      setTimeout(() => {
        restoring = false;
        record();
        if (incomingId != null && st.list[st.index]) st.list[st.index].saved = incomingId;
        paintSaved();
        // da Câmera pro Studio a pessoa acabou de tocar no botão: não veio da Galeria
        if (incoming?.from !== 'camera') showToast(tl(openedMsg), { kind: 'success', duration: openedMsg === 'opened' ? 1800 : 6500 });
      }, 120);
    }, 150);
  }

  // o trabalho da outra vez entra no começo da lista
  if (st.loaded === undefined) {
    st.loaded = false;
    const again = !incoming && fromLink === undefined && wasReloaded();
    // enquanto não sabe se tem trabalho pra trazer, a prévia espera: senão a
    // peça de abertura aparecia e trocava sozinha
    const veil = (on) => stage?.()?.classList.toggle('is-returning', on);
    if (again) {
      queueMicrotask(() => !st.loaded && veil(true));
      setTimeout(() => veil(false), 2500);
    }
    // espera a aba registrar a peça com que abriu
    const opened = async () => {
      for (let i = 0; i < 30 && !st.list.length; i++) await new Promise((r) => setTimeout(r, 60));
    };
    loadWork(id).then(async (w) => {
      const { list: old, at: landed } = lastWork(w, sample);
      const back = again && landed >= 0;
      if (!back) {
        veil(false);
        await opened();
      } else await new Promise((r) => setTimeout(r, 60)); // a aba termina de montar
      const mine = st.list.length;
      st.list = [...old, ...st.list];
      while (st.list.length > limit) st.list.shift();
      const kept = st.list.length - mine;
      st.index = st.index < 0 ? st.list.length - 1 : st.index + kept;
      st.base = kept + 1;
      st.loaded = true;
      // recarregou e ainda não mexeu em nada: volta pra versão em que estava
      if (kept && back && mine <= 1) {
        const at = Math.min(kept - 1, Math.max(0, landed - (old.length - kept)));
        // a peça sorteada ao abrir não vira versão
        if (mine) st.list.pop();
        try { st.start ??= JSON.stringify(capture()); } catch { /* fica sem o começar de novo */ }
        st.base = kept;
        st.index = -1;
        try {
          go(at);
        } finally {
          // já desenhada; em aba de fundo o quadro demora, então tem prazo
          requestAnimationFrame(() => requestAnimationFrame(() => veil(false)));
          setTimeout(() => veil(false), 200);
        }
      } else render();
      if (st.list.length > st.base) keepWork();
    });
  }

  return {
    el,
    record,
    recordSoon,
    /** A tela mudou de tamanho e a peça se ajustou sozinha: não é uma versão nova. */
    amend() {
      const now = st.list[st.index];
      // com um ajuste da pessoa ainda por guardar, a versão dela já leva os dois
      if (!now || timer || restoring || paused) return;
      try {
        now.snap = JSON.stringify(capture());
      } catch {
        /* fica como estava */
      }
    },
    back: () => step(-1),
    forward: () => step(1),
    // prévias (ex.: Variações) mexem no estado sem virar versão
    pause() {
      paused += 1;
      clearTimeout(timer);
      timer = 0;
    },
    resume() {
      paused = Math.max(0, paused - 1);
    },
    isRestoring: () => restoring,
    /** Veio peça da Galeria ou de um link. */
    arriving: !!incoming,
    /** Ninguém mexeu nesta aba ainda: o que está na tela é só o exemplo. */
    isFresh: () => !st.touched && st.list.length <= (st.base || 1),
    listenKeys() {
      return bindShortcuts(
        { ...actions, undo: () => step(-1), redo: () => step(1), reset: startOver, save: saveToGallery, copy: exportBlob && copyImage, stage },
        skipKeys
      );
    },
    // depois de reconstruir o painel, devolve o mesmo elemento atualizado
    refresh: render,
    destroy() {
      gone = true;
      offGallery();
      flush();
      if (keepTimer) keepWork(true);
      document.removeEventListener('visibilitychange', leaving);
      HOLD.forEach((n) => window.removeEventListener(n, hold, true));
      paused = 0;
    },
  };
}
