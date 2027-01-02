// A parte Acabamento do painel: a mesma em toda aba. Cada acabamento tem uma
// chave de ligar; o que depende dele só aparece embaixo, com ele ligado.
import { createSwitchList } from './switchList.js';
import { createSection } from './controls/section.js';
import { createButton } from './controls/button.js';
import { releaseHold } from './holdPlace.js';
import { switchPill } from '../modules/studio/fxRows.js';
import { getLang, words, say } from '../core/i18n.js';
import { paintFinishThumbs } from './finishThumbs.js';
import { FINISH, FINISH_LIVE, FINISH_ZERO, FINISH_GROUPS, FINISH_READY, FINISH_NEEDS, finishOn, finishNeeds } from '../core/finish.js';

const WORDS = {
  pt: { title: 'Efeitos', over: 'Por cima de tudo', clear: 'Tirar todos os efeitos', peek: 'Segure pra ver sem efeitos', ready: 'Prontos', tune: 'Ajustar este efeito', move: 'Movimento', svg: 'O SVG sai sem os efeitos. PNG, GIF e vídeo saem com eles.' },
  en: { title: 'Effects', over: 'Over everything', clear: 'Remove all effects', peek: 'Hold to see it without effects', ready: 'Ready-made', tune: 'Adjust this effect', move: 'Motion', svg: 'SVG leaves without the effects. PNG, GIF and video keep them.' },
};
// estes não são de ligar: zero é o lugar deles, e se acerta pros dois lados
const PLAIN = new Set(['fZoom', 'fTurn', 'fLite', 'fCon', 'fSat', 'fHue']);
const LOOK = { fTurn: 'dial', fFrom: 'dial', fSmearTurn: 'dial', fSliceTurn: 'dial', fRibTurn: 'dial', fChalkTurn: 'dial', fBleedTurn: 'dial', fSplitTurn: 'dial', fStarTurn: 'dial', fChromaTurn: 'dial', fEchoTurn: 'dial', fMisTurn: 'dial', fDotTurn: 'dial', fBlurX: 'pad', fBlurY: 'none', fSwirlX: 'pad', fSwirlY: 'none', fBulgeX: 'pad', fBulgeY: 'none', fHue: 'hue', fHaloHue: 'hue', fSat: 'sa' };
const ONLY_MOVING = new Set(['fElasStep', 'fFps']); // parado, estes não mudam nada
let open = true; // fica como a pessoa deixou
let group = '';
let picked = -1; // o último pronto escolhido: o atalho pros ajustes fica embaixo dele
const before = new WeakMap(); // o acabamento que estava antes de provar um pronto

/** O grupo de ajustes onde mora o efeito principal do pronto. */
export const groupOf = (i) => FINISH_GROUPS.find(([, , , keys]) => keys.includes(Object.keys(FINISH_READY[i]?.[3] || {})[0]))?.[0] || '';

export function createFinishSection({ state, update, rebuild, svg = false, over = false, extra = [], moves = () => true, hears = false, title = '', always = false }) {
  const w = words(WORDS);
  const en = getLang() === 'en' ? 1 : 0;
  let was = finishOn(state);
  const LIVE = FINISH_LIVE.map(([k]) => k);
  const isLive = () => finishOn(state) && moves();
  const list = createSwitchList({
    id: 'finish' + (over ? '-over' : ''),
    defs: [...FINISH, ...FINISH_LIVE.filter(([k]) => hears || k !== 'fHear')].map(([k, pt, eng, min, max, unit, luck]) => ({
      k, label: say(en ? eng : pt), min, max, unit, def: FINISH_ZERO[k],
      // nasce no meio do que já fica bonito
      start: luck ? Math.round((luck[0] + luck[1]) / 2) : Math.round(max / 2),
      plain: PLAIN.has(k), kid: k in FINISH_NEEDS, flat: k === 'fFps', look: LOOK[k],
    })),
    get: (k) => state[k] ?? FINISH_ZERO[k],
    put: (k, v) => (state[k] = v),
    // o que se mexe só aparece com algo ligado e a arte em movimento
    needs: (k) => LOOK[k] !== 'none' && (!(LIVE.includes(k) || ONLY_MOVING.has(k)) || isLive()) && finishNeeds(state, k),
    changed: () => (update(), shown()),
  });
  const groups = [];
  const shown = () => {
    list.sync();
    const live = isLive();
    for (const g of groups) g.paint(live);
    // o aviso e o botão de limpar só existem com algo ligado
    const on = finishOn(state);
    if (on !== was) ((was = on), (foot.hidden = !on));
    markReady();
  };
  // uma categoria aberta por vez; a fechada conta quantos ajustes tem ligados
  for (const [id, pt, eng, all] of [...FINISH_GROUPS, ['live', w.move, w.move, LIVE]]) {
    const keys = all.filter((k) => list.rows[k]);
    const wrap = document.createElement('div');
    wrap.className = 'da-fold';
    const head = document.createElement('button');
    head.type = 'button';
    head.className = 'da-fold-head';
    const name = document.createElement('span');
    name.textContent = say(en ? eng : pt);
    const count = document.createElement('span');
    count.className = 'da-fold-now';
    count.dataset.count = ''; // é quantos estão ligados, não o valor de um ajuste
    head.append(name, count);
    const body = document.createElement('div');
    body.className = 'da-fold-body';
    body.append(...keys.map((k) => list.rows[k]));
    wrap.append(head, body);
    const show = () => ((body.hidden = group !== id), head.setAttribute('aria-expanded', String(group === id)));
    head.addEventListener('click', () => ((group = group === id ? '' : id), groups.forEach((g) => g.show())));
    let sw = null;
    groups.push({
      id, el: wrap, show,
      paint(live) {
        wrap.hidden = id === 'live' && !live;
        const n = list.count(keys);
        count.textContent = n ? String(n) : '';
        // a chave do grupo apaga tudo dele e acende de novo o que estava
        if (n) list.forget(keys);
        const want = n > 0 || list.waiting(keys);
        wrap.classList.toggle('has-sw', want);
        if (!want) return (sw?.remove(), (sw = null));
        const next = switchPill(n > 0, say(en ? eng : pt), (on) => (list.turnAll(keys, on), wrap.querySelector(':scope > .fx-sw')?.focus({ preventScroll: true })));
        sw ? sw.replaceWith(next) : wrap.append(next);
        sw = next;
      },
    });
    show();
  }
  const ready = document.createElement('div');
  ready.className = 'fin-tiles';
  ready.setAttribute('role', 'group');
  ready.setAttribute('aria-label', w.ready);
  const isReady = (set) => FINISH.every(([k]) => (state[k] ?? FINISH_ZERO[k]) === (set[k] ?? FINISH_ZERO[k]));
  const tiles = [];
  const tune = createButton({
    label: w.tune,
    onClick: () => {
      group = groupOf(picked);
      groups.forEach((g) => g.show());
      const el = groups.find((g) => g.id === group)?.el;
      el?.querySelector('.da-fold-head').focus({ preventScroll: true });
      // aqui andar é o pedido: solta a trava do painel antes de rolar
      setTimeout(() => (releaseHold(), el?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })), 30);
    },
  }).el;
  tune.classList.add('fin-tune');
  const markReady = () => {
    tiles.forEach((b, i) => {
      const on = isReady(FINISH_READY[i][3]);
      if (on) picked = i;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-pressed', String(on));
    });
    if (!finishOn(state) || picked < 0 || !groupOf(picked)) tune.remove();
    else if (tiles[picked].nextSibling !== tune) tiles[picked].after(tune);
  };
  for (const [, pt, eng, set] of FINISH_READY) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'da-tile';
    b.append(document.createElement('canvas'), Object.assign(document.createElement('span'), { textContent: say(en ? eng : pt) }));
    // clicar no que já está ligado desliga; o movimento da pessoa fica
    b.addEventListener('click', () => {
      const off = isReady(set);
      const live = Object.fromEntries(FINISH_LIVE.map(([k]) => [k, state[k] ?? FINISH_ZERO[k]]));
      // provar um pronto não apaga o que já estava: desligar devolve
      if (!off && !FINISH_READY.some(([, , , s]) => isReady(s))) before.set(state, Object.fromEntries(FINISH.map(([k]) => [k, state[k] ?? FINISH_ZERO[k]])));
      Object.assign(state, FINISH_ZERO, live, off ? before.get(state) || {} : set);
      open = true;
      if (!off) group = groupOf((picked = FINISH_READY.findIndex((r) => r[3] === set))) || group;
      update();
      rebuild();
    });
    tiles.push(b);
    ready.append(b);
  }
  // as prévias só se pintam quando a lista aparece de verdade
  const eye = new IntersectionObserver((seen) => {
    if (!seen.some((s) => s.isIntersecting)) return;
    eye.disconnect();
    paintFinishThumbs(FINISH_READY.map(([id, , , set], i) => [id, set, tiles[i].firstChild]));
  });
  eye.observe(ready);
  const foot = document.createElement('div');
  foot.className = 'ob-stack';
  foot.hidden = !was;
  let note = null;
  if (svg) {
    const p = document.createElement('p');
    p.className = 'control-hint';
    p.textContent = w.svg;
    note = p;
  }
  // antes e depois: enquanto o botão está apertado, a arte aparece sem nada por cima
  const peek = createButton({ label: w.peek, onClick: () => {} }).el;
  let kept = null;
  const hide = () => {
    if (kept) return;
    kept = Object.fromEntries(Object.keys(FINISH_ZERO).map((k) => [k, state[k] ?? FINISH_ZERO[k]]));
    Object.assign(state, FINISH_ZERO);
    update(true);
    for (const e of ['pointerup', 'pointercancel', 'blur']) window.addEventListener(e, back);
  };
  const back = () => {
    for (const e of ['pointerup', 'pointercancel', 'blur']) window.removeEventListener(e, back);
    if (!kept) return;
    Object.assign(state, kept);
    kept = null;
    update(true);
  };
  peek.style.touchAction = 'pan-y'; // começou a rolar em cima dele: solta e deixa a lista andar
  peek.addEventListener('pointerdown', (e) => e.button === 0 && hide());
  peek.addEventListener('contextmenu', (e) => e.preventDefault());
  peek.addEventListener('keydown', (e) => (e.key === ' ' || e.key === 'Enter') && (e.preventDefault(), hide()));
  peek.addEventListener('keyup', back);
  peek.addEventListener('blur', back);
  foot.append(createButton({ label: w.clear, onClick: () => (Object.assign(state, FINISH_ZERO), update(), rebuild()) }).el, peek);
  const els = [ready, ...extra, ...groups.map((g) => g.el)];
  shown();
  const box = createSection(title || (over ? w.over : w.title), [foot, ...els, ...(note ? [note] : [])], { id: 'finish', collapsed: !always && !open && !was, onToggleCollapse: (c) => (open = !c) });
  // o movimento pode ter sido ligado noutra parte do painel
  for (const e of ['pointerenter', 'focusin']) box.addEventListener(e, () => list.sync());
  return box;
}
