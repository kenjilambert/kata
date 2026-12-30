// Janela da tabela: editar célula por célula, ou colar tudo como texto.
import { getLang } from '../../core/i18n.js';
import { readText, tableOf, numberStyle, toNumber, toDates, MAX_ROWS, MAX_COLS, splitText } from './parse.js';
import { tl } from './words.js';

const SHOW = 200;
const make = (tag, cls = '', ...kids) => {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (tag === 'button') el.type = 'button';
  el.append(...kids);
  return el;
};
const button = (text, go, cls = '') => {
  const b = make('button', `control-button ${cls}`, text);
  b.addEventListener('click', go);
  return b;
};
const loose = (v) => (v == null ? '' : typeof v === 'number' && getLang() !== 'en' ? String(v).replace('.', ',') : String(v));

/** Lê o que foi digitado numa célula do tipo da coluna. */
export function readCell(raw, type, lang) {
  const s = String(raw).trim();
  if (!s) return type === 'text' ? '' : null;
  if (type === 'num') return toNumber(s, numberStyle([s], { lang }));
  if (type === 'date') return toDates([s], lang)?.[0] ?? null;
  return s;
}
/** Troca o tipo de uma coluna sem perder o que der pra ler. */
const typed = new WeakMap(); // coluna: o que cada linha dizia antes de trocar de tipo
export function castCol(table, c, type) {
  const lang = getLang();
  const was = typed.get(table.cols[c]);
  const list = table.rows.map((r) => (was?.get(r)?.now === r[c] ? was.get(r).raw : r[c]));
  const words = list.map((v) => (v == null ? '' : String(v)));
  let out = words;
  if (type === 'num') {
    // uma palavra no meio não muda o jeito de ler os números das outras linhas
    const style = numberStyle(words.filter((w) => /\d/.test(w) && !/\p{L}{2}/u.test(w)), { lang });
    out = list.map((v) => (typeof v === 'number' ? v : toNumber(String(v ?? ''), style)));
  } else if (type === 'date') out = toDates(words, lang) || words.map(() => null);
  table.rows.forEach((r, i) => (r[c] = out[i] ?? (type === 'text' ? '' : null)));
  table.cols[c] = { ...table.cols[c], type };
  typed.set(table.cols[c], new Map(table.rows.map((r, i) => [r, { raw: list[i], now: r[c] }])));
}

/** @param {object} table  @param {(table) => void} done */
export function openSheet(table, done) {
  document.querySelector('dialog.da-sheet')?.close();
  const lang = getLang();
  let T = { cols: table.cols.map((c) => ({ ...c })), rows: table.rows.map((r) => [...r]), cut: 0 };
  let mode = 'table';
  const d = make('dialog', 'keys-dialog da-sheet');
  d.setAttribute('aria-label', tl('table'));
  const body = make('div', 'da-sheet-body');
  const note = make('p', 'da-sheet-note');
  const area = make('textarea', 'control-textarea da-sheet-text');
  area.spellcheck = false;
  area.placeholder = tl('pasteHere');
  area.setAttribute('aria-label', tl('asText'));

  const asText = () => [T.cols.map((c) => c.name).join('\t'), ...T.rows.map((r) => r.map(loose).join('\t'))].join('\n');
  let typed = false;
  const fromText = () => (area.value.trim() ? readText(area.value, lang) : null);
  area.addEventListener('input', () => {
    typed = true;
    const t = fromText();
    note.textContent = t ? tl('size', { r: t.rows.length.toLocaleString(lang), c: t.cols.length }) : tl('noTable');
  });

  function grid() {
    const box = make('div', 'da-grid');
    box.tabIndex = -1;
    const tb = make('table');
    const head = make('tr');
    head.append(make('th', 'da-corner'));
    T.cols.forEach((col, c) => {
      const name = make('input', 'da-in da-head');
      name.value = col.name;
      name.maxLength = 80;
      name.setAttribute('aria-label', `${tl('column')} ${c + 1}`);
      name.addEventListener('input', () => (T.cols[c].name = name.value));
      const type = make('select', 'da-type');
      type.setAttribute('aria-label', `${col.name}: ${tl('rule')}`);
      for (const k of ['text', 'num', 'date']) {
        const o = make('option', '', tl('t_' + k));
        o.value = k;
        o.selected = k === col.type;
        type.append(o);
      }
      type.addEventListener('change', () => (castCol(T, c, type.value), paint()));
      const x = make('button', 'da-x', '×');
      x.title = tl('dropCol');
      x.setAttribute('aria-label', `${tl('dropCol')} ${col.name}`);
      x.hidden = T.cols.length < 2;
      x.addEventListener('click', () => (T.cols.splice(c, 1), T.rows.forEach((r) => r.splice(c, 1)), paint()));
      head.append(make('th', '', name, make('span', 'da-head-row', type, x)));
    });
    tb.append(make('thead', '', head));
    const rows = make('tbody');
    T.rows.slice(0, SHOW).forEach((r, i) => {
      const tr = make('tr');
      const x = make('button', 'da-x', '×');
      x.title = tl('dropRow');
      x.setAttribute('aria-label', `${tl('dropRow')} ${i + 1}`);
      x.hidden = T.rows.length < 2;
      x.addEventListener('click', () => (T.rows.splice(i, 1), paint()));
      tr.append(make('th', '', make('span', 'da-n', String(i + 1)), x));
      T.cols.forEach((col, c) => {
        const cell = make('input', 'da-in' + (col.type === 'num' ? ' is-num' : ''));
        cell.value = loose(r[c]);
        cell.dataset.at = `${i},${c}`;
        cell.setAttribute('aria-label', `${col.name}, ${i + 1}`);
        cell.addEventListener('change', () => {
          r[c] = readCell(cell.value, T.cols[c].type, lang);
          cell.value = loose(r[c]);
        });
        tr.append(make('td', '', cell));
      });
      rows.append(tr);
    });
    tb.append(rows);
    box.append(tb);
    // Enter desce uma linha, setas pra cima e pra baixo também: é o que a mão espera de planilha
    box.addEventListener('keydown', (e) => {
      const at = e.target.dataset?.at;
      if (!at || !['Enter', 'ArrowDown', 'ArrowUp'].includes(e.key)) return;
      e.preventDefault();
      const [i, c] = at.split(',').map(Number);
      const next = box.querySelector(`[data-at="${i + (e.key === 'ArrowUp' || (e.key === 'Enter' && e.shiftKey) ? -1 : 1)},${c}"]`);
      if (next) (next.focus(), next.select());
      else e.target.blur();
    });
    // colar um pedaço de planilha espalha pelas células, criando o que faltar
    box.addEventListener('paste', (e) => {
      const at = e.target.dataset?.at;
      const text = e.clipboardData?.getData('text/plain') || '';
      if (!at || !/[\t\n]/.test(text.trim())) return;
      e.preventDefault();
      const [i, c] = at.split(',').map(Number);
      splitText(text.replace(/\r/g, '').replace(/\n+$/, '')).rows.forEach((line, a) => {
        if (i + a >= MAX_ROWS) return;
        while (T.rows.length <= i + a) T.rows.push(T.cols.map((k) => (k.type === 'text' ? '' : null)));
        line.forEach((v, b) => {
          if (c + b >= MAX_COLS) return;
          while (T.cols.length <= c + b) addCol();
          T.rows[i + a][c + b] = readCell(v, T.cols[c + b].type, lang);
        });
      });
      paint();
    });
    return box;
  }
  const addCol = () => (T.cols.push({ name: `${tl('column')} ${T.cols.length + 1}`, type: 'num' }), T.rows.forEach((r) => r.push(null)));

  const tabs = make('div', 'da-tabs');
  tabs.setAttribute('role', 'tablist');
  function paint() {
    tabs.replaceChildren(...['table', 'text'].map((m) => {
      const b = make('button', 'da-tab' + (m === mode ? ' is-on' : ''), tl(m === 'table' ? 'table' : 'asText'));
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', String(m === mode));
      b.addEventListener('click', () => {
        if (m === mode) return;
        if (m === 'text') (area.value = asText()), (typed = false);
        else if (typed) T = fromText() || T;
        mode = m;
        paint();
      });
      return b;
    }));
    if (mode === 'text') {
      note.textContent = tl('size', { r: T.rows.length.toLocaleString(lang), c: T.cols.length });
      body.replaceChildren(area);
      return;
    }
    const old = body.querySelector('.da-grid');
    const keep = old ? [old.scrollLeft, old.scrollTop] : [0, 0];
    const box = grid();
    body.replaceChildren(box);
    [box.scrollLeft, box.scrollTop] = keep;
    note.textContent = T.rows.length > SHOW ? tl('first', { n: SHOW, m: (T.rows.length - SHOW).toLocaleString(lang) }) : tl('size', { r: T.rows.length, c: T.cols.length });
  }
  const more = make('div', 'da-sheet-more',
    button(tl('addRow'), () => {
      if (T.rows.length >= MAX_ROWS) return;
      T.rows.splice(Math.min(SHOW - 1, T.rows.length), 0, T.cols.map((k) => (k.type === 'text' ? '' : null)));
      paint();
      const box = body.querySelector('.da-grid');
      box.scrollTop = box.scrollHeight;
    }),
    button(tl('addCol'), () => T.cols.length < MAX_COLS && (addCol(), paint())));
  const use = () => {
    d.querySelector('.da-in:focus')?.blur(); // a célula que ainda está sendo digitada também conta
    if (mode === 'text' && typed) {
      const t = fromText();
      if (!t) return void (note.textContent = tl('noTable'));
      T = t;
    }
    const rows = T.rows.filter((r) => r.some((v) => v != null && v !== ''));
    if (!rows.length) return void (note.textContent = tl('noTable'));
    d.close();
    done({ ...T, rows });
  };
  d.append(make('div', 'da-sheet-top', make('h2', '', tl('table')), tabs), body, note, make('div', 'da-sheet-foot', more, make('div', 'da-sheet-go', button(tl('cancel'), () => d.close()), button(tl('use'), use, 'control-button-primary'))));
  new MutationObserver(() => (more.hidden = mode === 'text')).observe(body, { childList: true });
  let downOn = null;
  d.addEventListener('pointerdown', (e) => (downOn = e.target));
  d.addEventListener('click', (e) => e.target === d && downOn === d && d.close());
  d.addEventListener('close', () => d.remove());
  document.body.append(d);
  paint();
  d.showModal();
}
export { tableOf };
