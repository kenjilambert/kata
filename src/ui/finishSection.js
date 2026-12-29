// A parte Acabamento do painel: a mesma em Textura, Fontes e Ilusão.
import { createSlider } from './controls/slider.js';
import { createSection } from './controls/section.js';
import { createButton } from './controls/button.js';
import { getLang } from '../core/i18n.js';
import { FINISH, FINISH_LIVE, FINISH_ZERO, FINISH_GROUPS, FINISH_READY, finishOn, finishNeeds } from '../core/finish.js';

const WORDS = {
  pt: { title: 'Acabamento', over: 'Por cima de tudo', clear: 'Limpar acabamento', ready: 'Prontos', move: 'Movimento', svg: 'O SVG sai sem o acabamento. PNG, GIF e vídeo saem com ele.' },
  en: { title: 'Finishing', over: 'Over everything', clear: 'Clear finishing', ready: 'Ready-made', move: 'Motion', svg: 'SVG leaves without the finishing. PNG, GIF and video keep it.' },
};
let open = false; // fica como a pessoa deixou
let group = '';

export function createFinishSection({ state, update, rebuild, svg = false, over = false, extra = [], moves = () => true, hears = false }) {
  const w = WORDS[getLang()] || WORDS.pt;
  const en = getLang() === 'en' ? 1 : 0;
  let was = finishOn(state);
  const rows = {};
  const LIVE = FINISH_LIVE.map(([k]) => k);
  // o que se mexe só aparece com algo ligado e a arte em movimento
  const shown = () => {
    const live = finishOn(state) && moves();
    for (const k in rows) rows[k].hidden = (LIVE.includes(k) && !live) || !finishNeeds(state, k);
    for (const g of groups) g.paint(live);
  };
  const groups = [];
  [...FINISH, ...FINISH_LIVE.filter(([k]) => hears || k !== 'fHear')].forEach(([k, ...names]) => {
    const [, , min, max, unit] = names;
    rows[k] = createSlider({
      label: names[en], min, max, step: 1, soft: max > 200, value: state[k] ?? FINISH_ZERO[k], def: FINISH_ZERO[k], formatValue: (v) => `${v}${unit}`,
      onChange: (v) => {
        state[k] = v;
        update();
        shown();
        // o aviso e o botão de limpar só existem com algo ligado
        const on = finishOn(state);
        if (on !== was) ((was = on), (foot.hidden = !on));
        markReady();
      },
    }).el;
  });
  // uma categoria aberta por vez; a fechada conta quantos ajustes tem ligados
  for (const [id, pt, eng, keys] of [...FINISH_GROUPS, ['live', w.move, w.move, LIVE]]) {
    const wrap = document.createElement('div');
    wrap.className = 'da-fold';
    const head = document.createElement('button');
    head.type = 'button';
    head.className = 'da-fold-head';
    const name = document.createElement('span');
    name.textContent = en ? eng : pt;
    const count = document.createElement('span');
    count.className = 'da-fold-now';
    head.append(name, count);
    const body = document.createElement('div');
    body.className = 'da-fold-body';
    body.append(...keys.filter((k) => rows[k]).map((k) => rows[k]));
    wrap.append(head, body);
    const show = () => ((body.hidden = group !== id), head.setAttribute('aria-expanded', String(group === id)));
    head.addEventListener('click', () => ((group = group === id ? '' : id), groups.forEach((g) => g.show())));
    groups.push({
      el: wrap, show,
      paint(live) {
        wrap.hidden = id === 'live' && !live;
        const n = keys.filter((k) => state[k] && state[k] !== FINISH_ZERO[k] && finishNeeds(state, k)).length;
        count.textContent = n ? String(n) : '';
      },
    });
    show();
  }
  const ready = document.createElement('div');
  ready.className = 'da-chips';
  ready.setAttribute('role', 'group');
  ready.setAttribute('aria-label', w.ready);
  const isReady = (set) => FINISH.every(([k]) => (state[k] ?? FINISH_ZERO[k]) === (set[k] ?? FINISH_ZERO[k]));
  const markReady = () => [...ready.children].forEach((b, i) => {
    const on = isReady(FINISH_READY[i][3]);
    b.classList.toggle('is-on', on);
    b.setAttribute('aria-pressed', String(on));
  });
  for (const [, pt, eng, set] of FINISH_READY) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'da-chip';
    b.textContent = en ? eng : pt;
    // clicar no que já está ligado desliga; o movimento da pessoa fica
    b.addEventListener('click', () => {
      const off = isReady(set);
      const live = Object.fromEntries(FINISH_LIVE.map(([k]) => [k, state[k] ?? FINISH_ZERO[k]]));
      Object.assign(state, FINISH_ZERO, live, off ? {} : set);
      open = true;
      update();
      rebuild();
    });
    ready.append(b);
  }
  markReady();
  const els = [ready, ...extra, ...groups.map((g) => g.el)];
  shown();
  const foot = document.createElement('div');
  foot.className = 'ob-stack';
  foot.hidden = !was;
  if (svg) {
    const p = document.createElement('p');
    p.className = 'control-hint';
    p.textContent = w.svg;
    foot.appendChild(p);
  }
  foot.appendChild(createButton({ label: w.clear, onClick: () => (Object.assign(state, FINISH_ZERO), update(), rebuild()) }).el);
  const box = createSection(over ? w.over : w.title, [...els, foot], { id: 'finish', collapsed: !open && !was, onToggleCollapse: (c) => (open = !c) });
  // o movimento pode ter sido ligado noutra parte do painel
  for (const e of ['pointerenter', 'focusin']) box.addEventListener(e, shown);
  return box;
}
