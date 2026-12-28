// A parte Acabamento do painel: a mesma em Textura, Fontes e Ilusão.
import { createSlider } from './controls/slider.js';
import { createSection } from './controls/section.js';
import { createButton } from './controls/button.js';
import { getLang } from '../core/i18n.js';
import { FINISH, FINISH_LIVE, FINISH_NEEDS, FINISH_ZERO, finishOn } from '../core/finish.js';

const WORDS = {
  pt: { title: 'Acabamento', over: 'Por cima de tudo', clear: 'Limpar acabamento', svg: 'O SVG sai sem o acabamento. PNG, GIF e vídeo saem com ele.' },
  en: { title: 'Finishing', over: 'Over everything', clear: 'Clear finishing', svg: 'SVG leaves without the finishing. PNG, GIF and video keep it.' },
};
let open = false; // fica como a pessoa deixou

export function createFinishSection({ state, update, rebuild, svg = false, over = false, moves = () => true, hears = false }) {
  const w = WORDS[getLang()] || WORDS.pt;
  const en = getLang() === 'en' ? 1 : 0;
  let was = finishOn(state);
  const rows = {};
  const LIVE = FINISH_LIVE.map(([k]) => k);
  // o que se mexe só aparece com algo ligado e a arte em movimento
  const shown = () => {
    const live = finishOn(state) && moves();
    for (const k in rows) rows[k].hidden = (LIVE.includes(k) && !live) || (!!FINISH_NEEDS[k] && !state[FINISH_NEEDS[k]]);
  };
  const els = [...FINISH, ...FINISH_LIVE.filter(([k]) => hears || k !== 'fHear')].map(([k, ...names]) => {
    const [, , min, max, unit] = names;
    return (rows[k] = createSlider({
      label: names[en], min, max, step: 1, soft: max > 200, value: state[k] ?? FINISH_ZERO[k], def: FINISH_ZERO[k], formatValue: (v) => `${v}${unit}`,
      onChange: (v) => {
        state[k] = v;
        update();
        shown();
        // o aviso e o botão de limpar só existem com algo ligado
        const on = finishOn(state);
        if (on !== was) ((was = on), (foot.hidden = !on));
      },
    }).el);
  });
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
