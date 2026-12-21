// Histórico de qualquer aba: Voltar, Avançar e uma faixa com miniaturas de
// cada versão. Cada versão guarda TUDO o que a aba precisa pra voltar igual
// (a aba decide o que é isso em capture/restore). O histórico fica na memória
// por aba: trocar de aba e voltar não perde nada; recarregar a página perde.
import { getLang } from '../core/i18n.js';
import { createButton } from './controls/button.js';

const L = {
  pt: { back: 'Voltar', forward: 'Avançar', history: 'Histórico', empty: 'Ainda não tem nada aqui: mexa em algo ou aperte Sorte.', pick: 'Versão' },
  en: { back: 'Back', forward: 'Forward', history: 'History', empty: 'Nothing here yet: change something or press Lucky.', pick: 'Version' },
};
const tl = (k) => (L[getLang()] || L.pt)[k];

// guardado fora da aba montada, pra sobreviver à troca de aba
const stores = new Map();

/**
 * @param {object} o
 * @param {string} o.id          chave da aba (uma memória por aba)
 * @param {() => any} o.capture  o estado inteiro, serializável
 * @param {(snap: any) => void} o.restore  aplica um estado salvo
 * @param {() => (HTMLCanvasElement|null)} [o.canvas]  de onde tirar a miniatura
 * @param {number} [o.limit]
 * @param {() => boolean} [o.skipKeys]  true quando o Ctrl+Z é de outra coisa (ex.: girar à mão)
 */
export function createHistory({ id, capture, restore, canvas, limit = 40, skipKeys }) {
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
  const row = document.createElement('div');
  row.className = 'ob-dock-row kh-row';
  const backBtn = createButton({ label: tl('back'), onClick: () => step(-1) });
  const fwdBtn = createButton({ label: tl('forward'), onClick: () => step(1) });
  const listBtn = createButton({
    label: tl('history'),
    onClick: () => {
      st.open = !st.open;
      render();
    },
  });
  backBtn.el.classList.add('kh-back');
  fwdBtn.el.classList.add('kh-forward');
  // setas curtas no botão; o nome completo vai no title e no leitor de tela
  for (const [b, k, g] of [[backBtn, 'back', '‹'], [fwdBtn, 'forward', '›']]) {
    const lab = b.el.querySelector('.control-button-label');
    if (lab) lab.textContent = g;
    b.el.title = tl(k) + (k === 'back' ? ' (Ctrl+Z)' : ' (Ctrl+Shift+Z)');
    b.el.setAttribute('aria-label', tl(k));
  }
  listBtn.el.classList.add('kh-toggle');
  row.append(backBtn.el, fwdBtn.el, listBtn.el);
  const strip = document.createElement('div');
  strip.className = 'kh-strip';
  strip.setAttribute('role', 'list');
  el.append(strip, row);

  function render() {
    const n = st.list.length;
    backBtn.el.disabled = st.index <= 0;
    fwdBtn.el.disabled = st.index >= n - 1;
    const lab = listBtn.el.querySelector('.control-button-label');
    if (lab) lab.textContent = n ? `${tl('history')} ${st.index + 1}/${n}` : tl('history');
    listBtn.el.setAttribute('aria-expanded', String(st.open));
    listBtn.el.classList.toggle('is-active', st.open);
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

  // Ctrl+Z / Ctrl+Shift+Z (ou Ctrl+Y), fora de campos de texto
  function onKey(e) {
    if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
    if (e.target?.closest?.('input, textarea, select, [contenteditable]')) return;
    if (skipKeys?.()) return;
    const k = e.key.toLowerCase();
    if (k === 'z' && !e.shiftKey) step(-1);
    else if ((k === 'z' && e.shiftKey) || k === 'y') step(1);
    else return;
    e.preventDefault();
  }

  render();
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
      window.addEventListener('keydown', onKey);
      return () => window.removeEventListener('keydown', onKey);
    },
    // depois de reconstruir o painel, devolve o mesmo elemento atualizado
    refresh: render,
    destroy() {
      flush();
      paused = 0;
    },
  };
}
