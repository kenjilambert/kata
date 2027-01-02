import { askDaily } from '../../core/daily.js';
import { EXAMPLES, askPreset } from '../../ui/examples.js';
import { V } from '../../ui/presetPics.js';
// Aba Galeria: tudo o que a pessoa guardou nas outras abas (botão marcador
// ao lado do Histórico; no Azulejo, ao lado de "Estou com sorte"). Clicar
// numa peça abre ela de novo, editável, na aba de onde veio.
import { onLangChange, t, words, dateLang } from '../../core/i18n.js';
import { listGallery, removeFromGallery, onGalleryChange, renameInGallery, setPendingOpen, openTab } from '../../core/gallery.js';
import { exportGallery, importGallery } from '../../core/galleryBackup.js';
import { canFolder, folderState, pickFolder, allowFolder, dropFolder, onFolderChange, uncopied, markCopied } from '../../core/folder.js';
import { account, onAccount, isIn } from '../../core/account.js';
import { openAccount, accountText } from '../../ui/accountSheet.js';
import { downloadBlob } from '../../core/export.js';
import { createButton } from '../../ui/controls/button.js';
import { showToast } from '../../ui/toast.js';
import { matches } from '../../core/find.js';
import { flipChildren, ghostOut, slidePill, swapIn } from '../../ui/motion.js';

const L = {
  pt: {
    title: 'Galeria',
    cloudWhy: 'Entre e esta galeria aparece em qualquer aparelho seu.',
    noteIn: 'A galeria fica neste navegador e na sua conta.',
    count: (n) => (n === 1 ? '1 peça guardada' : `${n} peças guardadas`),
    all: 'Todas',
    find: 'Buscar por nome, aba ou data',
    name: 'Dar um nome',
    nameOf: 'Nome da peça',
    none: (q) => `Nada com "${q}".`,
    clear: 'Limpar busca',
    open: 'Abrir',
    del: 'Apagar',
    delSure: 'Apagar mesmo?',
    deleted: 'Apagado da galeria',
    emptyTitle: 'Nada guardado ainda', startWith: 'Comece por um destes',
    emptyBody: 'Em qualquer modo, aperte S, ou abra a barra azul do painel e clique no marcador. No celular, toque em Salvar e depois em Guardar na galeria.',
    note: 'A galeria fica neste navegador. Limpar os dados do site apaga ela: baixe uma cópia de vez em quando.',
    backup: 'Baixar cópia',
    folder: 'Guardar numa pasta',
    daily: 'Ver o Kata do dia',
    folderWhy: 'Escolha uma pasta do computador e cada peça guardada vai pra lá sozinha.',
    folderOn: (n) => `Tudo o que você guarda também vai pra pasta ${n}, sozinho. Pode limpar o navegador sem medo.`,
    folderAsk: (n) => `O navegador quer confirmar a pasta ${n} de novo.`,
    folderAllow: 'Confirmar pasta',
    folderDrop: 'Parar de usar a pasta',
    folderFail: 'Não deu pra usar essa pasta. Tente outra.',
    folderOk: 'Pronto: agora ela guarda sozinha',
    loose: (n) => (n === 1 ? '1 peça ainda sem cópia. ' : `${n} peças ainda sem cópia. `),
    restore: 'Abrir cópia',
    backupFail: 'Não deu pra montar a cópia.',
    restoreBad: 'Esse arquivo não é uma cópia da galeria do Kata.',
    restored: (n) => (n === 1 ? '1 peça trazida' : `${n} peças trazidas`),
    restoredNone: 'Tudo dessa cópia já estava aqui',
    fail: 'Não deu pra abrir a galeria neste navegador.',
  },
  en: {
    title: 'Gallery',
    cloudWhy: 'Sign in and this gallery shows up on any device you use.',
    noteIn: 'The gallery lives in this browser and in your account.',
    count: (n) => (n === 1 ? '1 saved piece' : `${n} saved pieces`),
    all: 'All',
    find: 'Search by name, tab or date',
    name: 'Add a name',
    nameOf: 'Piece name',
    none: (q) => `Nothing with "${q}".`,
    clear: 'Clear search',
    open: 'Open',
    del: 'Delete',
    delSure: 'Delete for real?',
    deleted: 'Deleted from the gallery',
    emptyTitle: 'Nothing saved yet', startWith: 'Start with one of these',
    emptyBody: 'In any mode, press S, or open the blue bar in the panel and click the bookmark. On a phone, tap Save, then Keep in the gallery.',
    note: 'The gallery lives in this browser. Clearing the site data deletes it: download a copy now and then.',
    backup: 'Download a copy',
    folder: 'Keep in a folder',
    daily: "See today's Kata",
    folderWhy: 'Pick a folder on your computer and every saved piece goes there by itself.',
    folderOn: (n) => `Everything you save also goes to the ${n} folder by itself. You can clear the browser without worry.`,
    folderAsk: (n) => `The browser wants to confirm the ${n} folder again.`,
    folderAllow: 'Confirm folder',
    folderDrop: 'Stop using the folder',
    folderFail: "Couldn't use that folder. Try another one.",
    folderOk: 'Done: it now saves by itself',
    loose: (n) => (n === 1 ? '1 piece with no copy yet. ' : `${n} pieces with no copy yet. `),
    restore: 'Open a copy',
    backupFail: "Couldn't build the copy.",
    restoreBad: "That file isn't a Kata gallery copy.",
    restored: (n) => (n === 1 ? '1 piece brought in' : `${n} pieces brought in`),
    restoredNone: 'Everything in that copy was already here',
    fail: "Couldn't open the gallery in this browser.",
  },
};
const tl = (k) => words(L)[k];

// mesma ordem e mesmas cores das abas no topo (vermelho/azul revezando)
const TABS = [
  ['grid-icons', 'tabGridIcons'],
  ['mosaic', 'tabMosaic'],
  ['object', 'tabObject'],
  ['gradient', 'tabGradient'],
  ['illusion', 'tabIllusion'],
  ['data', 'tabData'],
  ['texture', 'tabTexture'],
  ['studio', 'tabStudio'],
  ['type', 'tabType'],
  ['sound', 'tabSound'],
  ['video', 'tabVideo'],
  ['camera', 'tabCamera'],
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
    let query = '';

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
    const today = createButton({ label: tl('daily'), onClick: () => (askDaily(), openTab('studio')), variant: 'primary' });
    today.el.classList.add('gl-daily');
    titleWrap.append(today.el);
    const search = document.createElement('input');
    search.type = 'search';
    search.className = 'gl-search';
    search.autocomplete = 'off';
    search.addEventListener('input', () => {
      query = search.value;
      render();
    });
    search.addEventListener('keydown', (e) => e.stopPropagation());
    const side = document.createElement('div');
    side.className = 'gl-side';
    side.append(search, filters);
    head.append(titleWrap, side);
    const grid = document.createElement('div');
    grid.className = 'gl-grid';
    const note = document.createElement('p');
    note.className = 'gl-note';
    const foot = document.createElement('div');
    foot.className = 'gl-foot';
    const copies = document.createElement('div');
    copies.className = 'gl-folder';
    copies.append(note, copyRow);
    foot.append(copies);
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
        markCopied();
        paintFolder();
      } catch (err) {
        console.error(err);
        showToast(tl('backupFail'), { kind: 'error' });
      }
    }
    // conta: a mesma galeria em outros aparelhos
    const cloudRow = document.createElement('div');
    cloudRow.className = 'gl-folder gl-cloud';
    foot.append(cloudRow);
    function paintCloud() {
      const S = account();
      const p = document.createElement('p');
      p.textContent = isIn() ? accountText('s_' + (S.state === 'out' ? 'wait' : S.state), S.big) : tl('cloudWhy');
      cloudRow.classList.toggle('is-on', isIn());
      cloudRow.replaceChildren(p, createButton({ label: accountText(isIn() ? 'mine' : 'in'), onClick: openAccount, variant: isIn() ? undefined : 'primary' }).el);
    }
    paintCloud();
    // pasta do computador: guarda sozinha a cada peça
    const folderRow = document.createElement('div');
    folderRow.className = 'gl-folder';
    foot.append(folderRow);
    const tryFolder = (fn, ok) => async () => {
      try {
        if ((await fn()) !== false && ok) showToast(tl(ok), { kind: 'success' });
      } catch (err) {
        if (err.name === 'AbortError') return;
        console.error(err);
        showToast(tl('folderFail'), { kind: 'error' });
      }
    };
    let warn = ''; // quantas ainda não têm cópia
    async function paintFolder() {
      const [{ state, name }, loose] = await Promise.all([folderState(), uncopied().catch(() => 0)]);
      if (!root.isConnected) return;
      const p = document.createElement('p');
      const act = (label, go, variant) => createButton({ label: tl(label), onClick: go, variant }).el;
      const bring = (text) => importGallery(text, TABS.map(([id]) => id)).catch(() => null);
      const kids = [];
      if (state === 'on') kids.push(p, act('folderDrop', () => dropFolder()));
      else if (state === 'ask') kids.push(p, act('folderAllow', tryFolder(allowFolder, 'folderOk'), 'primary'));
      else if (canFolder()) kids.push(p, act('folder', tryFolder(() => pickFolder(bring), 'folderOk'), 'primary'));
      p.textContent = state === 'on' ? tl('folderOn')(name) : state === 'ask' ? tl('folderAsk')(name) : tl('folderWhy');
      folderRow.classList.toggle('is-on', state === 'on');
      folderRow.replaceChildren(...kids);
      folderRow.hidden = !kids.length;
      warn = state !== 'on' && loose ? tl('loose')(loose) : '';
      note.textContent = isIn() ? tl('noteIn') : warn + tl('note');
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
      today.el.querySelector('.control-button-label').textContent = tl('daily');
      count.textContent = tl('count')(items.length);
      note.textContent = isIn() ? tl('noteIn') : warn + tl('note');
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
            filters.querySelector('.is-active')?.focus({ preventScroll: true });
          });
          filters.appendChild(b);
        }
      }

      search.placeholder = tl('find');
      search.setAttribute('aria-label', tl('find'));
      search.hidden = items.length < 4 && !query;
      const fmt = new Intl.DateTimeFormat(dateLang(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
      const long = new Intl.DateTimeFormat(dateLang(), { day: 'numeric', month: 'long', year: 'numeric' });
      const visible = (it) => (filter === 'all' || it.tab === filter) && (!query.trim() || matches(query, it.name, tabName(it.tab), fmt.format(it.createdAt), long.format(it.createdAt)));
      const shown = new Set(items.filter(visible).map((it) => String(it.id)));
      for (const card of grid.children) if (card.dataset.key && !shown.has(card.dataset.key)) ghostOut(card);
      grid.innerHTML = '';
      if (!items.length) {
        grid.classList.add('is-empty');
        const empty = document.createElement('div');
        empty.className = 'gl-empty';
        const h = document.createElement('p');
        h.className = 'gl-empty-title';
        h.textContent = tl('emptyTitle');
        const p = document.createElement('p');
        p.className = 'gl-empty-body';
        p.textContent = tl('emptyBody');
        const say = document.createElement('p');
        say.className = 'gl-start-title';
        say.textContent = tl('startWith');
        const wall = document.createElement('div');
        wall.className = 'gl-start';
        for (const [tab, id, key] of EXAMPLES) {
          const b = document.createElement('button');
          b.type = 'button';
          const im = new Image(360, 360);
          im.alt = '';
          im.src = `/prontos/galeria/${id}-${key}.webp?v=${V}`;
          b.append(im, Object.assign(document.createElement('span'), { textContent: tabName(tab) }));
          b.addEventListener('click', () => {
            askPreset(id, key);
            document.getElementById('module-tab-' + tab)?.click();
          });
          wall.append(b);
        }
        empty.append(h, p, say, wall);
        grid.appendChild(empty);
        return;
      }
      grid.classList.remove('is-empty');
      if (!shown.size) {
        const p = document.createElement('p');
        p.className = 'gl-none';
        p.textContent = tl('none')(query.trim());
        grid.append(p, createButton({ label: tl('clear'), onClick: () => ((search.value = query = ''), render(), search.focus()) }).el);
        return;
      }
      for (const it of items) {
        if (!visible(it)) continue;
        const card = document.createElement('figure');
        card.className = 'gl-item';
        card.dataset.key = it.id;
        card.style.setProperty('--gl-c', tabColor(it.tab));
        const open = document.createElement('button');
        open.type = 'button';
        open.className = 'gl-thumb';
        open.setAttribute('aria-label', `${tl('open')}: ${it.name || tabName(it.tab)}, ${fmt.format(it.createdAt)}`);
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
        // o nome se escreve no lugar; sem nome, o convite fica apagadinho
        const name = document.createElement('input');
        name.className = 'gl-name';
        name.value = it.name || '';
        name.placeholder = tl('name');
        name.maxLength = 60;
        name.setAttribute('aria-label', tl('nameOf'));
        name.addEventListener('keydown', (e) => {
          e.stopPropagation();
          if (e.key === 'Enter') name.blur();
          if (e.key === 'Escape') ((name.value = it.name || ''), name.blur());
        });
        name.addEventListener('change', () => renameInGallery(it.id, name.value));
        cap.append(tag, date, del);
        card.append(open, name, cap);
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
      if (root.isConnected) (render(), paintFolder());
    }

    render();
    await load();
    const offChange = onGalleryChange(load);
    const offLang = onLangChange(render);
    cleanup = [offChange, offLang, onFolderChange(paintFolder), onLangChange(paintFolder), onAccount(() => (paintCloud(), paintFolder())), onLangChange(paintCloud)];
    window.__kataGallery = { load, get items() { return items; } };
  },
  unmount() {
    cleanup.forEach((f) => f?.());
    cleanup = [];
  },
};
