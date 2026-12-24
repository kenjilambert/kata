// Modo palco: a arte na tela inteira, sem menu, trocando de cena na batida.
// Manda nele o teclado, o toque ou uma controladora MIDI. A peça que estava
// aberta volta igual na saída.
import { getLang } from '../../core/i18n.js';

const L = {
  pt: { touch: 'Deslize pro lado pra trocar a cena. Toque pra ver os botões.', scene: 'Cena', every: 'Troca a cada', beats: 'batidas', secs: 'segundos', auto: 'Trocar sozinho', prev: 'Cena anterior', next: 'Próxima cena', mic: 'Ouvir o microfone', music: 'Tocar uma música', mute: 'Parar o som', out: 'Sair do palco', midi: 'Controladora', noMidi: 'Ligar controladora MIDI', midiFail: 'Nenhuma controladora MIDI encontrada', keys: 'Setas trocam a cena. 1 a 9 vão direto. Espaço pausa a troca. Esc sai.', deaf: 'Não consegui abrir esse som' },
  en: { touch: 'Swipe sideways to change the scene. Tap to see the buttons.', scene: 'Scene', every: 'Changes every', beats: 'beats', secs: 'seconds', auto: 'Change by itself', prev: 'Previous scene', next: 'Next scene', mic: 'Listen to the mic', music: 'Play a song', mute: 'Stop the sound', out: 'Leave the stage', midi: 'Controller', noMidi: 'Connect a MIDI controller', midiFail: 'No MIDI controller found', keys: 'Arrows change the scene. 1 to 9 jump. Space holds the change. Esc leaves.', deaf: "Couldn't open that sound" },
};
const tl = (k) => (L[getLang()] || L.pt)[k];
const icon = (d) => `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="square">${d}</svg>`;
const ICON = {
  prev: icon('<path d="M15 5l-7 7 7 7"/>'),
  next: icon('<path d="M9 5l7 7-7 7"/>'),
  auto: icon('<path d="M5 12a7 7 0 0 1 12-5l2 2M19 12a7 7 0 0 1-12 5l-2-2M19 4v5h-5M5 20v-5h5"/>'),
  mic: icon('<path d="M9 3h6v10H9zM5 11a7 7 0 0 0 14 0M12 18v3"/>'),
  music: icon('<path d="M9 18V5l10-2v13"/><path d="M4 16h5v4H4zM14 14h5v4h-5z" fill="currentColor"/>'),
  mute: icon('<path d="M4 9v6h4l5 4V5L8 9zM17 9l5 6M22 9l-5 6"/>'),
  midi: icon('<path d="M3 5h18v14H3zM8 5v8M12 5v8M16 5v8"/>'),
  out: icon('<path d="M6 6l12 12M18 6L6 18"/>'),
};
const EVERY = [4, 8, 16, 32];
const HIDE = 2600;

/** Conta batidas pelo grave: sobe de repente, com um descanso entre uma e outra. */
export function beatCounter() {
  let slow = 0;
  let last = -1e9;
  let up = false;
  return (low, now) => {
    slow += (low - slow) * 0.08;
    const hit = low > 0.28 && low > slow * 1.35;
    const beat = hit && !up && now - last > 260;
    up = hit;
    if (beat) last = now;
    return beat;
  };
}

/**
 * host: a caixa da imagem. scenes: [{ name, go }]. levels(): { low, high } ou null.
 * knob(i, 0..1) mexe no controle i e devolve o nome dele.
 */
export function openStage({ host, scenes, levels, listen, hush, knob, point, onClose }) {
  const make = (tag, cls, ...kids) => {
    const el = document.createElement(tag);
    el.className = cls;
    if (tag === 'button') el.type = 'button';
    el.append(...kids);
    return el;
  };
  const btn = (name, label, go) => {
    const b = make('button', 'stg-b');
    b.innerHTML = ICON[name];
    b.setAttribute('aria-label', tl(label));
    b.title = tl(label);
    b.addEventListener('click', (e) => (e.stopPropagation(), go(), b.blur(), wake()));
    return b;
  };
  let at = 0;
  let every = 1;
  let auto = scenes.length > 1;
  let count = 0;
  let closed = false;
  let midi = null;
  const knobs = [];
  const hear = beatCounter();
  const word = make('span', 'stg-word');
  const dots = make('div', 'stg-dots');
  const say = make('div', 'stg-say');
  say.setAttribute('role', 'status');
  const song = make('input', '');
  song.type = 'file';
  song.accept = 'audio/*';
  song.hidden = true;
  song.addEventListener('change', () => song.files[0] && listen(song.files[0]).then(() => (paint(), levels() || tell(tl('deaf')))));
  const autoB = btn('auto', 'auto', () => ((auto = !auto), (count = 0), paint()));
  const pace = make('button', 'stg-pace');
  pace.addEventListener('click', (e) => (e.stopPropagation(), (every = (every + 1) % EVERY.length), (count = 0), pace.blur(), paint()));
  const heard = () => (paint(), levels() || tell(tl('deaf')));
  const mic = btn('mic', 'mic', () => listen('mic').then(heard));
  const music = btn('music', 'music', () => song.click());
  const mute = btn('mute', 'mute', () => (hush(), paint()));
  const midiB = btn('midi', 'noMidi', () => plug(true));
  const bar = make('div', 'stg-bar', btn('prev', 'prev', () => go(at - 1)), word, btn('next', 'next', () => go(at + 1)), dots, autoB, pace, mic, music, mute, midiB, btn('out', 'out', () => close()));
  const tips = make('p', 'stg-tips', tl(matchMedia('(pointer: coarse)').matches ? 'touch' : 'keys'));
  const box = make('div', 'stg', song, say, tips, bar);

  function paint() {
    if (closed) return;
    word.textContent = `${at + 1}/${scenes.length} ${scenes[at].name}`;
    dots.replaceChildren(...Array.from({ length: EVERY[every] }, (_, i) => make('i', i < count ? 'is-on' : '')));
    dots.hidden = !auto || EVERY[every] > 16;
    autoB.setAttribute('aria-pressed', String(auto));
    pace.textContent = `${EVERY[every]} ${tl(levels() ? 'beats' : 'secs')}`;
    pace.setAttribute('aria-label', `${tl('every')} ${pace.textContent}`);
    pace.hidden = !auto;
    mic.hidden = music.hidden = !!levels();
    mute.hidden = !levels();
    midiB.hidden = !navigator.requestMIDIAccess;
  }
  function go(i) {
    at = (i + scenes.length) % scenes.length;
    count = 0;
    scenes[at].go();
    paint();
  }
  let sayT = 0;
  function tell(text) {
    say.textContent = text;
    clearTimeout(sayT);
    sayT = setTimeout(() => (say.textContent = ''), 1400);
  }
  // sem mexer, os botões e o cursor somem
  let hideT = 0;
  function wake() {
    box.classList.remove('is-quiet');
    clearTimeout(hideT);
    hideT = setTimeout(() => box.classList.add('is-quiet'), HIDE);
  }
  // ---- controladora: nota troca a cena, botão giratório mexe nos efeitos ----
  function hearMidi({ data: [kind, a, b] }) {
    if (closed) return;
    if ((kind & 0xf0) === 0x90 && b) go(a % scenes.length);
    else if ((kind & 0xf0) === 0xb0) {
      if (!knobs.includes(a)) knobs.push(a);
      const name = knob(knobs.indexOf(a), b / 127);
      if (name) tell(`${name} ${Math.round((b / 127) * 100)}%`);
    }
  }
  const wire = () => midi && [...midi.inputs.values()].forEach((i) => (i.onmidimessage = hearMidi));
  async function plug(asked) {
    try {
      midi ||= await navigator.requestMIDIAccess();
      if (closed) return unplug();
      midi.onstatechange = wire;
      wire();
      const first = [...midi.inputs.values()][0];
      if (asked) tell(first ? `${tl('midi')}: ${first.name}` : tl('midiFail'));
    } catch {
      if (asked) tell(tl('midiFail'));
    }
  }
  function unplug() {
    if (!midi) return;
    midi.onstatechange = null;
    midi.inputs.forEach((i) => (i.onmidimessage = null));
  }
  function onKey(e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key;
    let run = null;
    if (k === 'ArrowRight' || k === 'PageDown') run = () => go(at + 1);
    else if (k === 'ArrowLeft' || k === 'PageUp') run = () => go(at - 1);
    else if (k === ' ') run = () => ((auto = !auto), (count = 0), paint(), wake());
    else if (/^[1-9]$/.test(k) && scenes[+k - 1]) run = () => go(+k - 1);
    else if (k === 'Escape') run = close;
    // no palco só valem as teclas do palco, menos o Tab e o Enter dos botões
    if (k !== 'Tab' && k !== 'Enter') (e.preventDefault(), e.stopImmediatePropagation());
    else wake();
    run?.();
  }
  let sec = performance.now();
  let raf = 0;
  function tick(now) {
    raf = requestAnimationFrame(tick);
    const l = levels();
    let step = false;
    if (l) step = hear(l.low, now);
    else if (now - sec >= 1000) step = true;
    if (step) sec = now;
    if (!step || !auto) return;
    if (++count >= EVERY[every]) go(at + 1);
    else paint();
  }
  const onFull = () => !document.fullscreenElement && was && close();
  let was = false;
  function close() {
    if (closed) return;
    closed = true;
    cancelAnimationFrame(raf);
    clearTimeout(hideT);
    clearTimeout(sayT);
    unplug();
    window.removeEventListener('keydown', onKey, true);
    document.removeEventListener('fullscreenchange', onFull);
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    try {
      host.hidePopover?.();
    } catch {}
    host.removeAttribute('popover');
    host.classList.remove('on-stage');
    box.remove();
    onClose();
  }
  // popover põe a imagem por cima de tudo mesmo onde não há tela cheia (iPhone)
  host.classList.add('on-stage');
  host.append(box);
  if (host.showPopover) {
    host.setAttribute('popover', 'manual');
    host.showPopover();
  }
  document.documentElement.requestFullscreen?.().then(() => (was = true), () => {});
  document.addEventListener('fullscreenchange', onFull);
  window.addEventListener('keydown', onKey, true);
  box.addEventListener('pointermove', (e) => (point?.(e.clientX / innerWidth, e.clientY / innerHeight), wake()));
  box.addEventListener('pointerdown', wake);
  // no dedo, deslizar pro lado troca a cena
  let from = null;
  box.addEventListener('pointerdown', (e) => (from = e.pointerType === 'touch' && !bar.contains(e.target) ? [e.clientX, e.clientY] : null));
  box.addEventListener('pointerup', (e) => {
    if (!from) return;
    const dx = e.clientX - from[0];
    if (Math.abs(dx) > 60 && Math.abs(dx) > 2 * Math.abs(e.clientY - from[1])) go(at + (dx < 0 ? 1 : -1));
    from = null;
  });
  // o Studio embaixo prenderia o ponteiro pra arrastar a foto, e o clique se perdia
  for (const n of ['pointerdown', 'pointermove', 'pointerup', 'dblclick', 'contextmenu', 'wheel']) box.addEventListener(n, (e) => e.stopPropagation());
  navigator.permissions?.query({ name: 'midi' }).then((p) => p.state === 'granted' && plug(false), () => {});
  paint();
  wake();
  setTimeout(() => tips.classList.add('is-gone'), 5200);
  raf = requestAnimationFrame(tick);
  return { close, repaint: paint };
}
