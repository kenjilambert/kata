// Aba Galeria: tudo o que a pessoa guardou nas outras abas (botão marcador
// ao lado do Histórico; no Azulejo, ao lado de "Estou com sorte"). Clicar
// numa peça abre ela de novo, editável, na aba de onde veio.
import { getLang, onLangChange, t } from '../../core/i18n.js';
import { listGallery, removeFromGallery, onGalleryChange, setPendingOpen, openTab } from '../../core/gallery.js';
import { exportGallery, importGallery } from '../../core/galleryBackup.js';
import { downloadBlob } from '../../core/export.js';
import { createButton } from '../../ui/controls/button.js';
import { showToast } from '../../ui/toast.js';
import { flipChildren, ghostOut, slidePill, swapIn } from '../../ui/motion.js';

const L = {
  pt: {
    title: 'Galeria',
    count: (n) => (n === 1 ? '1 peça guardada' : `${n} peças guardadas`),
    all: 'Todas',
    open: 'Abrir',
    del: 'Apagar',
    delSure: 'Apagar mesmo?',
    deleted: 'Apagado da galeria',
    emptyTitle: 'Nada guardado ainda',
    emptyBody: 'Em qualquer aba, aperte o marcador ao lado do Histórico. No Azulejo, ele fica ao lado de "Estou com sorte". A peça aparece aqui e abre de novo do jeito que estava.',
    note: 'A galeria fica neste navegador. Limpar os dados do site apaga ela: baixe uma cópia de vez em quando.',
    backup: 'Baixar cópia',
    restore: 'Abrir cópia',
    backupFail: 'Não deu pra montar a cópia.',
    restoreBad: 'Esse arquivo não é uma cópia da galeria do Kata.',
    restored: (n) => (n === 1 ? '1 peça trazida' : `${n} peças trazidas`),
    restoredNone: 'Tudo dessa cópia já estava aqui',
    fail: 'Não deu pra abrir a galeria neste navegador.',
  },
  en: {
    title: 'Gallery',
    count: (n) => (n === 1 ? '1 saved piece' : `${n} saved pieces`),
    all: 'All',
    open: 'Open',
    del: 'Delete',
    delSure: 'Delete for real?',
    deleted: 'Deleted from the gallery',
    emptyTitle: 'Nothing saved yet',
    emptyBody: 'In any tab, press the bookmark next to History. In Tile, it sits next to "I\'m feeling lucky". The piece shows up here and opens again just as it was.',
    note: 'The gallery lives in this browser. Clearing the site data deletes it: download a copy now and then.',
    backup: 'Download a copy',
    restore: 'Open a copy',
    backupFail: "Couldn't build the copy.",
    restoreBad: "That file isn't a Kata gallery copy.",
    restored: (n) => (n === 1 ? '1 piece brought in' : `${n} pieces brought in`),
    restoredNone: 'Everything in that copy was already here',
    fail: "Couldn't open the gallery in this browser.",
  },
};
const tl = (k) => (L[getLang()] || L.pt)[k];

// mesma ordem e mesmas cores das abas no topo (vermelho/azul revezando)
const TABS = [
  ['grid-icons', 'tabGridIcons'],
  ['mosaic', 'tabMosaic'],
  ['object', 'tabObject'],
  ['gradient', 'tabGradient'],
  ['illusion', 'tabIllusion'],
  ['texture', 'tabTexture'],
  ['studio', 'tabStudio'],
  ['type', 'tabType'],
  ['sound', 'tabSound'],
  ['video', 'tabVideo'],
];
const tabName = (id) => t(TABS.find(([k]) => k === id)?.[1] || id);
const tabColor = (id) => (TABS.findIndex(([k]) => k === id) % 2 === 0 ? 'var(--accent)' : 'var(--accent-2)');

const BOOKMARK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12v18l-6-5-6 5z" fill="currentColor"/></svg>';

let cleanup = [];

export const galleryModule = {
  id: 'gallery',
  async mount(container) {
    let items = [];
    let filter = 'all';

    const root = document.createElement('div');
    root.className = 'gl-page';
    const head = document.createElement('div');
    head.className = 'gl-head';
    const titleWrap = document.createElement('div');
    const title = document.createElement('h2');
    title.className = 'gl-title';
    const count = document.createElement('p');
    count.className = 'gl-count';
    titleWrap.append(title, count);
    const filters = document.createElement('div');
    filters.className = 'gl-filters';
    filters.setAttribute('role', 'group');
    // cópia de segurança: baixar tudo num arquivo, e abrir de volta
    const copyRow = document.createElement('div');
    copyRow.className = 'gl-copy';
    head.append(titleWrap, filters);
    const grid = document.createElement('div');
    grid.className = 'gl-grid';
    const note = document.createElement('p');
    note.className = 'gl-note';
    const foot = document.createElement('div');
    foot.className = 'gl-foot';
    foot.append(note, copyRow);
    root.append(head, grid, foot);
    const pick = document.createElement('input');
    pick.type = 'file';
    pick.accept = '.json,application/json';
    pick.hidden = true;
    pick.addEventListener('change', async () => {
      const file = pick.files[0];
      pick.value = '';
      if (!file) return;
      const res = await file
        .text()
        .then((text) => importGallery(text, TABS.map(([id]) => id)))
        .catch((err) => (console.error(err), null));
      if (!res) return showToast(tl('restoreBad'), { kind: 'error' });
      showToast(res.added ? tl('restored')(res.added) : tl('restoredNone'), { kind: res.added ? 'success' : 'info' });
    });
    async function download() {
      try {
        const { blob } = await exportGallery();
        downloadBlob(blob, `kata-galeria-${new Date().toISOString().slice(0, 10)}.json`);
      } catch (err) {
        console.error(err);
        showToast(tl('backupFail'), { kind: 'error' });
      }
    }
    container.appendChild(root);

    // a miniatura continua a mesma quando a lista se refaz, senão ela pisca
    const thumbs = new Map();
    const filterIndex = () => [...filters.children].findIndex((b) => b.classList.contains('is-active'));
    function render() {
      const from = filterIndex();
      flipChildren(grid, draw, { stagger: 40 });
      slidePill(filters.children[from], filters.children[filterIndex()]);
    }

    function draw() {
      title.textContent = tl('title');
      count.textContent = tl('count')(items.length);
      note.textContent = tl('note');
      note.hidden = !items.length;
      copyRow.replaceChildren(...(items.length ? [createButton({ label: tl('backup'), onClick: download }).el] : []), createButton({ label: tl('restore'), onClick: () => pick.click() }).el);

      // filtros: só as abas que têm alguma peça
      filters.innerHTML = '';
      const used = TABS.filter(([id]) => items.some((it) => it.tab === id));
      if (filter !== 'all' && !used.some(([id]) => id === filter)) filter = 'all';
      if (used.length > 1) {
        for (const [id] of [['all'], ...used]) {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'gl-filter' + (filter === id ? ' is-active' : '');
          b.setAttribute('aria-pressed', String(filter === id));
          const n = id === 'all' ? items.length : items.filter((it) => it.tab === id).length;
          b.textContent = `${id === 'all' ? tl('all') : tabName(id)} ${n}`;
          if (id !== 'all') b.style.setProperty('--gl-c', tabColor(id));
          b.addEventListener('click', () => {
            filter = id;
            render();
          });
          filters.appendChild(b);
        }
      }

      const shown = new Set(items.filter((it) => filter === 'all' || it.tab === filter).map((it) => String(it.id)));
      for (const card of grid.children) if (card.dataset.key && !shown.has(card.dataset.key)) ghostOut(card);
      grid.innerHTML = '';
      if (!items.length) {
        grid.classList.add('is-empty');
        const empty = document.createElement('div');
        empty.className = 'gl-empty';
        const icon = document.createElement('div');
        icon.className = 'gl-empty-icon';
        icon.innerHTML = BOOKMARK;
        const h = document.createElement('p');
        h.className = 'gl-empty-title';
        h.textContent = tl('emptyTitle');
        const p = document.createElement('p');
        p.className = 'gl-empty-body';
        p.textContent = tl('emptyBody');
        empty.append(icon, h, p);
        grid.appendChild(empty);
        return;
      }
      grid.classList.remove('is-empty');
      const fmt = new Intl.DateTimeFormat(getLang() === 'en' ? 'en' : 'pt-BR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
      for (const it of items) {
        if (filter !== 'all' && it.tab !== filter) continue;
        const card = document.createElement('figure');
        card.className = 'gl-item';
        card.dataset.key = it.id;
        card.style.setProperty('--gl-c', tabColor(it.tab));
        const open = document.createElement('button');
        open.type = 'button';
        open.className = 'gl-thumb';
        open.setAttribute('aria-label', `${tl('open')}: ${tabName(it.tab)}, ${fmt.format(it.createdAt)}`);
        if (it.thumb) {
          let img = thumbs.get(it.id);
          if (!img) {
            img = new Image();
            img.alt = '';
            img.loading = 'lazy';
            img.src = it.thumb;
            thumbs.set(it.id, img);
          }
          open.appendChild(img);
        }
        open.addEventListener('click', () => {
          setPendingOpen(it.tab, it.snap, it.id);
          openTab(it.tab);
        });
        const cap = document.createElement('figcaption');
        cap.className = 'gl-cap';
        const tag = document.createElement('span');
        tag.className = 'gl-tag';
        tag.textContent = tabName(it.tab);
        const date = document.createElement('span');
        date.className = 'gl-date';
        date.textContent = fmt.format(it.createdAt);
        const del = document.createElement('button');
        del.type = 'button';
        del.className = 'gl-del';
        const delText = document.createElement('span');
        del.appendChild(delText);
        const say = (k, animate = true) => {
          delText.textContent = tl(k);
          if (animate) swapIn(delText);
        };
        say('del', false);
        let sure = 0;
        del.addEventListener('click', async () => {
          // dois cliques: o primeiro só pergunta
          if (!sure) {
            say('delSure');
            del.classList.add('is-sure');
            sure = setTimeout(() => {
              sure = 0;
              say('del');
              del.classList.remove('is-sure');
            }, 3000);
            return;
          }
          clearTimeout(sure);
          await removeFromGallery(it.id);
          showToast(tl('deleted'), { duration: 1600 });
        });
        cap.append(tag, date, del);
        card.append(open, cap);
        grid.appendChild(card);
      }
    }

    async function load() {
      try {
        items = await listGallery();
      } catch (err) {
        console.error(err);
        showToast(tl('fail'), { kind: 'error' });
        items = [];
      }
      if (root.isConnected) render();
    }

    render();
    await load();
    const offChange = onGalleryChange(load);
    const offLang = onLangChange(render);
    cleanup = [offChange, offLang];
    window.__kataGallery = { load, get items() { return items; } };
  },
  unmount() {
    cleanup.forEach((f) => f?.());
    cleanup = [];
  },
};
