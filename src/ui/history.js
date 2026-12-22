// Histórico de qualquer aba: Voltar, Avançar e uma faixa com miniaturas de
// cada versão. Cada versão guarda TUDO o que a aba precisa pra voltar igual
// (a aba decide o que é isso em capture/restore). O histórico fica na memória
// por aba: trocar de aba e voltar não perde nada; recarregar a página perde.
import { getLang } from '../core/i18n.js';
import { createButton, flashExportSuccess } from './controls/button.js';
import { addToGallery, thumbFromCanvas, takePendingOpen } from '../core/gallery.js';
import { showToast } from './toast.js';
import { bindShortcuts } from './shortcuts.js';
import { copyPngToClipboard } from '../core/export.js';
import { buildLink, takeLinkState, matchShape, MAX_LINK_CODE } from '../core/share.js';

// marcador: guardar na galeria
const SAVE_ICON = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M6 3h12v18l-6-5-6 5z" fill="currentColor"/></svg>';

const LINK_ICON = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M10 14a4 4 0 0 0 5.7 0l3.6-3.6a4 4 0 0 0-5.7-5.7L12.4 6M14 10a4 4 0 0 0-5.7 0l-3.6 3.6a4 4 0 0 0 5.7 5.7l1.2-1.3" fill="none" stroke="currentColor" stroke-width="2.4"/></svg>';
const COPY_ICON = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M8 8h12v12H8z" fill="currentColor"/><path d="M16 5H5v11" fill="none" stroke="currentColor" stroke-width="2.4"/></svg>';
// lado maior da imagem copiada: nítida no Figma e nos Slides sem pesar
const COPY_SIZE = 2000;

const L = {
  pt: { link: 'Copiar link', linkOk: 'Link copiado', linkFail: 'Não deu pra copiar o link', linkBig: 'Esta peça é grande demais pra caber num link. Guarde na galeria.', linkBad: 'O link não tinha uma peça válida', linkOpened: 'Aberto do link', copy: 'Copiar imagem', copyOk: 'Imagem copiada: é só colar', copyFail: 'Este navegador não deixou copiar a imagem', back: 'Voltar', forward: 'Avançar', history: 'Histórico', empty: 'Ainda não tem nada aqui: mexa em algo ou aperte Sorte.', pick: 'Versão', save: 'Guardar na galeria', saved: 'Guardado na galeria', saveFail: 'Não deu pra guardar neste navegador', opened: 'Aberto da galeria' },
  en: { link: 'Copy link', linkOk: 'Link copied', linkFail: "Couldn't copy the link", linkBig: 'This piece is too big for a link. Save it to the gallery.', linkBad: "The link didn't hold a valid piece", linkOpened: 'Opened from the link', copy: 'Copy image', copyOk: 'Image copied: just paste it', copyFail: "This browser didn't allow copying the image", back: 'Back', forward: 'Forward', history: 'History', empty: 'Nothing here yet: change something or press Lucky.', pick: 'Version', save: 'Save to gallery', saved: 'Saved to the gallery', saveFail: "Couldn't save in this browser", opened: 'Opened from the gallery' },
};
const tl = (k) => (L[getLang()] || L.pt)[k];

// guardado fora da aba montada, pra sobreviver à troca de aba
const stores = new Map();

/**
 * A linha ‹ › 3/5 guardar link copiar. Quem usa manda o que cada botão faz.
 * @param {object} o  { back, forward, list, save, link?, copy? }
 */
export function createHistoryRow({ back, forward, list, save, link, copy }) {
  const row = document.createElement('div');
  row.className = 'ob-dock-row kh-row';
  const backBtn = createButton({ label: '‹', onClick: back }).el;
  const fwdBtn = createButton({ label: '›', onClick: forward }).el;
  const listBtn = createButton({ label: '', onClick: list }).el;
  backBtn.classList.add('kh-back');
  fwdBtn.classList.add('kh-forward');
  listBtn.classList.add('kh-toggle');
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
  // nomes no idioma atual: roda de novo quando a língua muda
  function paint(index, count, open) {
    for (const [b, k, key] of [[backBtn, 'back', ' (Ctrl+Z)'], [fwdBtn, 'forward', ' (Ctrl+Shift+Z)'], [saveBtn, 'save', ' (S)'], [linkBtn, 'link', ''], [copyBtn, 'copy', ' (Ctrl+C)']]) {
      if (!b) continue;
      b.title = tl(k) + key;
      b.setAttribute('aria-label', tl(k));
    }
    const at = count ? index + 1 : 0;
    backBtn.disabled = index <= 0;
    fwdBtn.disabled = index >= count - 1;
    // a palavra some quando a barra é estreita (ver .kh-word); o número fica
    const word = document.createElement('span');
    word.className = 'kh-word';
    word.textContent = tl('history') + ' ';
    listBtn.querySelector('.control-button-label').replaceChildren(word, `${at}/${count}`);
    listBtn.title = tl('history');
    listBtn.setAttribute('aria-label', `${tl('history')} ${at}/${count}`);
    listBtn.setAttribute('aria-expanded', String(!!open));
    listBtn.classList.toggle('is-active', !!open);
  }
  return { el: row, saveBtn, linkBtn, copyBtn, paint };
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
 * @param {(snap: any) => any} [o.cleanLink]  confere limites do que veio de um link; null recusa
 * @param {boolean} [o.readLink]  false quando a própria aba lê o #<aba>= (padrão: sim)
 */
export function createHistory({ id, capture, restore, canvas, limit = 40, skipKeys, exportBlob, actions = {}, stage, share = true, forLink, cleanLink, readLink = true }) {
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
    if (st.list[st.index]?.snap === snap) return;
    st.list = st.list.slice(0, st.index + 1);
    st.list.push({ snap, thumb: thumb() });
    if (st.list.length > limit) st.list.shift();
    st.index = st.list.length - 1;
    render();
  }
  // mexendo num slider: grava quando a mão para
  function recordSoon(ms = 700) {
    if (restoring || paused) return;
    clearTimeout(timer);
    timer = setTimeout(record, ms);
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
    restoring = true;
    try {
      restore(JSON.parse(st.list[i].snap));
    } finally {
      // o restore costuma disparar update() → recordSoon; ignora até assentar
      setTimeout(() => (restoring = false), 50);
    }
    render();
  }

  // ---- interface: Voltar / Avançar / Histórico, e a faixa de miniaturas ----
  const el = document.createElement('div');
  el.className = 'kh-history';
  // link: a peça inteira no endereço, editável por quem abrir
  async function copyLink() {
    flush();
    try {
      const raw = JSON.parse(JSON.stringify(capture()));
      const url = buildLink(id, forLink ? forLink(raw) : raw);
      if (url.length > MAX_LINK_CODE) return showToast(tl('linkBig'), { kind: 'info' });
      await navigator.clipboard.writeText(url);
      flashExportSuccess(linkBtn);
      showToast(tl('linkOk'), { kind: 'success', duration: 1800 });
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
      flashExportSuccess(copyBtn);
      showToast(tl('copyOk'), { kind: 'success', duration: 1800 });
    } catch (err) {
      if (quiet) return;
      console.error(err);
      showToast(tl('copyFail'), { kind: 'error' });
    } finally {
      copying = false;
    }
  }
  // guardar na galeria: o estado inteiro (igual ao do histórico) + miniatura
  async function saveToGallery() {
    flush();
    let snap;
    try {
      snap = JSON.parse(JSON.stringify(capture()));
    } catch {
      return showToast(tl('saveFail'), { kind: 'error' });
    }
    const src = canvas?.();
    try {
      await addToGallery({ tab: id, snap, thumb: thumbFromCanvas(src), ratio: src?.width && src?.height ? src.width / src.height : 1 });
      flashExportSuccess(saveBtn);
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
      render();
    },
    save: saveToGallery,
    link: share ? copyLink : null,
    copy: exportBlob ? copyImage : null,
  });
  const { saveBtn, linkBtn, copyBtn } = bar;
  const strip = document.createElement('div');
  strip.className = 'kh-strip';
  strip.setAttribute('role', 'list');
  el.append(strip, bar.el);

  function render() {
    const n = st.list.length;
    bar.paint(st.index, n, st.open);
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
    strip.querySelector('.is-current')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }


  render();

  // veio da Galeria ou de um link: aplica assim que a aba terminar de montar
  let incoming = takePendingOpen(id);
  let openedMsg = 'opened';
  const fromLink = !incoming && readLink ? takeLinkState(id) : undefined;
  if (fromLink !== undefined) {
    let clean = null;
    try {
      clean = fromLink && matchShape(fromLink, JSON.parse(JSON.stringify(capture())));
      if (clean && !Object.keys(clean).length) clean = null;
      if (clean && cleanLink) clean = cleanLink(clean);
    } catch (err) {
      console.error(err);
      clean = null;
    }
    if (clean) {
      incoming = clean;
      openedMsg = 'linkOpened';
    } else showToast(tl('linkBad'), { kind: 'error' });
  }
  if (incoming) {
    setTimeout(() => {
      if (!el.isConnected) return;
      restoring = true;
      try {
        restore(incoming);
      } catch (err) {
        console.error(err);
      }
      setTimeout(() => {
        restoring = false;
        record();
        showToast(tl(openedMsg), { kind: 'success', duration: 1800 });
      }, 120);
    }, 150);
  }

  return {
    el,
    record,
    recordSoon,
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
    listenKeys() {
      return bindShortcuts(
        { ...actions, undo: () => step(-1), redo: () => step(1), save: saveToGallery, copy: exportBlob && copyImage, stage },
        skipKeys
      );
    },
    // depois de reconstruir o painel, devolve o mesmo elemento atualizado
    refresh: render,
    destroy() {
      flush();
      paused = 0;
    },
  };
}
