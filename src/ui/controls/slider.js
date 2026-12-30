// slider customizado (era um <input type="range"> nativo) — resolve de
// vez o cursor do sistema (mãozinha) que insistia em aparecer por cima da
// bolinha/trilho nativos mesmo com cursor:none explícito nos pseudo-
// elementos (parte do controle é desenhada pelo SO, fora do alcance do
// CSS em alguns navegadores). O toque "elástico" (estica ao arrastar além
// do mínimo/máximo) foi removido de novo — não pegou bem, voltou pro
// comportamento simples de travar na borda.

// hideLabel/hideValueBox — opcionais, só usados pela barra de progresso do
// player de áudio (aba Som): ali o "rótulo" e o "valor" de sempre (nome da
// seção em cima, caixinha de número do lado) não cabem no layout de player
// de música de verdade (tempo decorrido/total nas PONTAS da trilha, ver
// sound-tiles/index.js) — em vez de duplicar toda a lógica de arraste/
// teclado só por isso, os elementos continuam existindo (menos DOM
// condicional == menos bug), só ficam com `hidden` (nunca ocupam espaço
// nem saem do layout normal dos outros sliders do site).
import { rulerSvg, ticksOf } from './ruler.js';
import { pick as pickLang } from '../../core/i18n.js';

const BACK = () => pickLang(['Voltar ao original', 'Back to original']);

function createTrackSlider({
  label,
  min,
  max,
  step = 1,
  value,
  onChange,
  formatValue = (v) => String(v),
  hideLabel = false,
  hideValueBox = false,
  // 'horizontal' (padrão, sempre) ou 'vertical' — só o volume do player de
  // áudio (aba Som) usa vertical até agora (ver sound-tiles/index.js), como
  // um fader de mesa de som/player de música de verdade, não um slider
  // deitado comum. Muda o eixo que o arraste lê (clientY em vez de
  // clientX) e a direção do preenchimento (de baixo pra cima, não da
  // esquerda pra direita) — o resto (steps, teclado, min/max) é idêntico.
  orientation = 'horizontal',
}) {
  const vertical = orientation === 'vertical';
  const wrap = document.createElement('div');
  wrap.className = `control control-slider${vertical ? ' control-slider-vertical' : ''}`;

  const labelSpan = document.createElement('span');
  labelSpan.className = 'control-label';
  labelSpan.textContent = label;

  const row = document.createElement('div');
  row.className = 'slider-row';

  const trackWrap = document.createElement('div');
  trackWrap.className = 'slider-track-wrap';
  trackWrap.tabIndex = 0;
  trackWrap.setAttribute('role', 'slider');
  trackWrap.setAttribute('aria-valuemin', String(min));
  trackWrap.setAttribute('aria-valuemax', String(max));
  trackWrap.setAttribute('aria-label', label);

  const inner = document.createElement('div');
  inner.className = 'slider-track-inner';

  const track = document.createElement('div');
  track.className = 'slider-track';

  const fill = document.createElement('div');
  fill.className = 'slider-fill';

  const thumb = document.createElement('div');
  thumb.className = 'slider-thumb';

  track.appendChild(fill);
  inner.appendChild(track);
  inner.appendChild(thumb);
  trackWrap.appendChild(inner);

  const valueBox = document.createElement('span');
  valueBox.className = 'slider-value-box';

  let currentValue = clamp(value);
  let dragging = false;

  function clamp(v) {
    return Math.min(max, Math.max(min, v));
  }

  function stepify(v) {
    const stepped = Math.round((v - min) / step) * step + min;
    return Math.round(stepped * 1e6) / 1e6; // evita sobra de ponto flutuante (0.1+0.2 etc.)
  }

  function percentFor(v) {
    return max === min ? 0 : ((v - min) / (max - min)) * 100;
  }

  function updateVisual() {
    const pct = percentFor(currentValue);
    if (vertical) {
      // preenche de BAIXO pra cima (0 no rodapé, como um fader de mesa de
      // som/volume de player de música) — thumb.top é medido do TOPO, daí
      // o (100-pct).
      fill.style.height = `${pct}%`;
      thumb.style.top = `${100 - pct}%`;
    } else {
      fill.style.width = `${pct}%`;
      thumb.style.left = `${pct}%`;
    }
    trackWrap.setAttribute('aria-valuenow', String(currentValue));
  }

  function updateValueLabel() {
    valueBox.textContent = formatValue(neat(currentValue));
    // quanto mais perto do máximo, mais o fundo da caixinha do valor vira
    // vermelho (--accent) e o número fica preto — só um reforço visual de
    // "tá quase no teto". --value-proximity vai de 0 (no mínimo) a 1 (no
    // máximo); o resto é feito em CSS (ver .slider-value-box).
    valueBox.style.setProperty('--value-proximity', String(percentFor(currentValue) / 100));
  }

  function valueFromPointer(e) {
    const rect = track.getBoundingClientRect();
    if (vertical) {
      // eixo Y invertido: topo da trilha = valor MÁXIMO, rodapé = mínimo
      // (o oposto do padrão vertical do CSS, mas o normal pra um fader).
      const ratio = rect.height === 0 ? 0 : (rect.bottom - e.clientY) / rect.height;
      return stepify(clamp(min + ratio * (max - min)));
    }
    const ratio = rect.width === 0 ? 0 : (e.clientX - rect.left) / rect.width;
    return stepify(clamp(min + ratio * (max - min)));
  }

  function commit(v, { silent = false } = {}) {
    const next = clamp(v);
    if (next === currentValue) return;
    currentValue = next;
    updateVisual();
    updateValueLabel();
    if (!silent) onChange(currentValue);
  }

  function handlePointerMove(e) {
    if (!dragging) return;
    commit(valueFromPointer(e));
  }

  function handlePointerUp(e) {
    if (!dragging) return;
    dragging = false;
    trackWrap.classList.remove('dragging');
    // releasePointerCapture pode lançar (ex.: captura já foi liberada
    // sozinha pelo navegador antes, tipo o ponteiro saindo da janela) —
    // sem o try/catch descartando o erro, isso quebrava o resto do
    // handler (inofensivo agora que não há mais nada depois, mas mantido
    // por segurança).
    try {
      trackWrap.releasePointerCapture?.(e.pointerId);
    } catch {
      /* ignora */
    }
  }

  trackWrap.addEventListener('pointerdown', (e) => {
    dragging = true;
    trackWrap.classList.add('dragging');
    try {
      trackWrap.setPointerCapture(e.pointerId);
    } catch {
      /* mesma cautela do releasePointerCapture no pointerup — o arraste
         em si (via clientX no pointermove) funciona mesmo sem captura
         garantida, só perde o "segue mesmo saindo da área" em algum
         browser raro. */
    }
    commit(valueFromPointer(e));
  });
  trackWrap.addEventListener('pointermove', handlePointerMove);
  trackWrap.addEventListener('pointerup', handlePointerUp);
  trackWrap.addEventListener('pointercancel', handlePointerUp);

  trackWrap.addEventListener('keydown', (e) => {
    const bigStep = (max - min) / 10 || step;
    const actions = {
      ArrowRight: step,
      ArrowUp: step,
      ArrowLeft: -step,
      ArrowDown: -step,
      PageUp: bigStep,
      PageDown: -bigStep,
      Home: min - currentValue,
      End: max - currentValue,
    };
    if (!(e.key in actions)) return;
    e.preventDefault();
    commit(stepify(currentValue + actions[e.key]));
  });

  updateVisual();
  updateValueLabel();

  row.appendChild(trackWrap);
  row.appendChild(valueBox);
  valueBox.hidden = hideValueBox;

  wrap.appendChild(labelSpan);
  wrap.appendChild(row);
  labelSpan.hidden = hideLabel;

  return {
    el: wrap,
    set value(v) {
      currentValue = clamp(v);
      updateVisual();
      updateValueLabel();
    },
    get value() {
      return currentValue;
    },
  };
}

// ---------------------------------------------------------------------------
// O slider padrão do site: nome à esquerda e valor à direita em cima, trilho na
// largura toda embaixo. O bloco inteiro é área de arraste.
// O trilho é uma régua: um risco a cada passo redondo, e o ponteiro gruda de leve
// nos riscos grandes e no padrão. Poucos valores viram blocos.
//   - − e + ao lado do número: um passo de cada vez, segurando repete
//   - afastar o dedo ou o mouse do trilho enquanto arrasta: vai mais devagar
//   - Shift ao arrastar (ou nas setas): ajuste fino / passo ×10 nas setas
//   - clicar no número: digitar o valor exato (Enter confirma, Esc cancela)
//   - arrastar pelo número: ajusta a partir do valor atual, sem pular
//   - dois cliques (ou Delete): volta ao padrão `def`, quando a aba informa
//     um; o pontinho no trilho mostra onde ele fica
// O trilho antigo (createTrackSlider acima) continua só pros usos sem
// rótulo ou em pé (player da aba Som).
function parseShown(s) {
  // o primeiro número do texto: 53×40 é 53, e não 5340
  let t = String(s).replace(/−/g, '-').match(/[+-]?\s*(\d[\d.,]*|[.,]\d+)/)?.[0].replace(/\s/g, '');
  if (!t) return NaN;
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
  else if (/^[+-]?\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');
  return parseFloat(t);
}

// passo do arrasto: de 1 em 1 no comecinho, depois 5, 10, 25, 50
export const softStep = (v, step) => {
  const a = Math.abs(v);
  return Math.max(step, a < 20 ? 1 : a < 100 ? 5 : a < 200 ? 10 : a < 500 ? 25 : 50);
};
// `soft`: faixa comprida. Metade da barra cuida do primeiro quarto dos valores,
// então dá pra pôr bem pouquinho e também ir longe.
const KNOB = 6;
// até este tanto de valores, cada um vira um bloco: clica no que quer
const BLOCKS = 10;
function createRowSlider({ label, min, max, step = 1, value, def, soft = false, formatValue = (v) => String(v), onChange, single = false, fine = 0 }) {
  const el = document.createElement('div');
  el.className = 'control rs';
  el.tabIndex = 0;
  el.setAttribute('role', 'slider');
  el.setAttribute('aria-label', label);
  el.setAttribute('aria-valuemin', String(min));
  el.setAttribute('aria-valuemax', String(max));

  // nome e valor em cima, trilho embaixo: nada passa por cima do texto
  const make = (tag, cls, text = '') => Object.assign(document.createElement(tag), { className: cls, textContent: text });
  const head = make('div', 'rs-layer');
  const num = make('span', 'rs-num');
  const nudge = (dir) => {
    const b = make('button', 'rs-nudge', dir < 0 ? '−' : '+');
    b.type = 'button';
    b.tabIndex = -1; // no teclado, as setas do próprio slider fazem isso
    b.setAttribute('aria-hidden', 'true');
    let timer = 0;
    let held = false;
    const stop = () => ((held = false), clearTimeout(timer));
    b.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      e.stopPropagation();
      // página ocupada: o aviso de soltar pode estar na fila. Só repete depois de
      // um quadro inteiro, quando ele já teria chegado
      const go = (wait) => (commit(cur + dir * step), (timer = setTimeout(() => requestAnimationFrame(() => held && (timer = setTimeout(() => held && el.isConnected && go(40)))), wait)));
      held = true;
      go(380);
      addEventListener('pointerup', stop, { once: true });
      addEventListener('pointercancel', stop, { once: true });
    });
    b.addEventListener('dblclick', (e) => e.stopPropagation());
    // depois do clique as setas do teclado continuam daqui
    b.addEventListener('click', () => el.focus?.({ preventScroll: true }));
    return b;
  };
  num.append(nudge(-1), make('span', 'rs-val'), nudge(1));
  // mexeu: aparece a setinha que devolve o valor de fábrica
  const back = make('button', 'rs-back');
  back.type = 'button';
  back.tabIndex = -1;
  back.hidden = true;
  back.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3 2.5 6.5 6 10M3 6.5h6.2a3.6 3.6 0 0 1 0 7.2H6"/></svg>';
  back.setAttribute('aria-label', BACK());
  back.dataset.tip = BACK();
  back.addEventListener('pointerdown', (e) => e.stopPropagation());
  back.addEventListener('dblclick', (e) => e.stopPropagation());
  back.addEventListener('click', () => (commit(def), el.focus({ preventScroll: true })));
  const side = make('div', 'rs-side');
  side.append(back, num);
  head.append(make('span', 'rs-name', label), side);
  const track = make('div', 'rs-track');
  track.append(make('i', 'rs-fill'), make('i', 'rs-def'), make('i', 'rs-edge'));
  el.append(head, track);
  const vals = el.querySelectorAll('.rs-val');

  const clamp = (v) => Math.min(max, Math.max(min, v));
  const stepify = (v) => Math.round((Math.round((v - min) / step) * step + min) * 1e6) / 1e6;
  const long = soft && max - min >= 150;
  const mid = min < 0 && max > 0 ? -min / (max - min) : 0; // onde fica o zero
  const base = min < 0 && max > 0 ? 0 : min;
  const ratioOf = (v) => {
    if (max === min) return 0;
    if (!long) return (v - min) / (max - min);
    return v >= base ? mid + (1 - mid) * Math.sqrt((v - base) / (max - base)) : mid - mid * Math.sqrt((base - v) / (base - min));
  };
  const at = (t, fine) => {
    if (!long) return min + t * (max - min);
    const v = t >= mid ? base + (max - base) * ((t - mid) / (1 - mid)) ** 2 : base - (base - min) * ((mid - t) / mid) ** 2;
    if (fine || t <= 0 || t >= 1) return v;
    const s = softStep(v, step);
    return Math.round(v / s) * s;
  };
  const count = Math.round((max - min) / step) + 1;
  const blocks = count >= 2 && count <= BLOCKS && Math.abs((max - min) / step - (count - 1)) < 1e-6;
  const cells = [];
  if (blocks) {
    el.classList.add('rs-blocks');
    const words = Array.from({ length: count }, (_, i) => formatValue(stepify(min + i * step)));
    // Automático não cabe no quadradinho; Auto cabe, e os outros mostram o número
    if (/^autom/i.test(words[0]) && words.slice(1).every((w) => w.length <= 3)) words[0] = 'Auto';
    const said = words.every((w, i) => w.length <= (i ? 3 : 4));
    el.classList.toggle('rs-said', said);
    track.replaceChildren(...words.map((w) => (cells.push(make('i', 'rs-cell' + (w.length > 2 ? ' is-long' : ''), said ? w : '')), cells.at(-1))));
  } else {
    const ticks = ticksOf({ min, max, step, ratio: ratioOf, soft: long });
    track.prepend(rulerSvg(ticks));
    track.querySelector('.rs-fill').append(rulerSvg(ticks));
    el.stops = ticks.filter((t) => t[1]).map((t) => t[0]);
  }
  // o valor de um ponto do trilho: no bloco, o que está embaixo do ponteiro;
  // na régua, gruda de leve no risco grande e no padrão
  const pick = (t, fine) => {
    if (blocks) return min + Math.min(count - 1, Math.floor(Math.min(0.9999, Math.max(0, t)) * count)) * step;
    if (!fine) {
      const near = 3 / Math.max(80, el.clientWidth);
      for (const p of [...(hasDef ? [ratioOf(clamp(def))] : []), ...el.stops]) if (Math.abs(p - t) < near) t = p;
    }
    return at(t, fine);
  };
  const hasDef = typeof def === 'number' && Number.isFinite(def);
  let cur = clamp(value);
  if (hasDef) el.style.setProperty('--d', String(ratioOf(clamp(def))));
  el.classList.toggle('rs-has-def', hasDef);
  if (min < 0 && max > 0) el.style.setProperty('--z', String(ratioOf(0)));

  function paint() {
    el.style.setProperty('--p', String(ratioOf(cur)));
    // valor quebrado do sorteio aparece no passo do controle, nunca com 15 casas
    const txt = formatValue(fine && Math.abs(cur * fine - Math.round(cur * fine)) < 1e-6 ? cur : stepify(cur));
    vals.forEach((v) => (v.textContent = txt));
    const on = blocks ? Math.round((cur - min) / step) : 0;
    cells.forEach((c, i) => ((c.classList.toggle('is-in', !single && i < on), c.classList.toggle('is-now', i === on))));
    back.hidden = !hasDef || Math.abs(cur - stepify(clamp(def))) < step / 2;
    el.setAttribute('aria-valuenow', String(cur));
    el.setAttribute('aria-valuetext', txt);
  }
  // `fine`: digitando dá pra ser mais exato que o passo (37,5°)
  function commit(v, typed = false) {
    if (!Number.isFinite(v)) return;
    const next = typed && fine ? Math.round(clamp(v) * fine) / fine : stepify(clamp(v));
    if (next === cur) return;
    cur = next;
    paint();
    onChange?.(cur);
  }

  // valor digitado está na unidade MOSTRADA (ex.: o Zoom mostra % mas guarda
  // outra escala): acha o valor interno cujo texto chega mais perto
  function fromTyped(n) {
    const count = Math.round((max - min) / step);
    if (!(count <= 5000)) return n;
    let best = n;
    let bestD = Infinity;
    for (let i = 0; i <= count; i++) {
      const v = stepify(min + i * step);
      const said = parseShown(formatValue(v));
      // Contínuo, Auto: quem digita o número por trás da palavra também acerta
      const d = Math.abs((Number.isFinite(said) ? said : v) - n);
      if (d < bestD) {
        bestD = d;
        best = v;
      }
    }
    return best;
  }

  let drag = null;
  // Esc no meio do arrasto: volta pro valor de antes
  const undo = (e) => {
    if (e.key !== 'Escape' || !drag) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    const { startVal } = drag;
    drag = null;
    removeEventListener('keydown', undo, true);
    el.classList.remove('dragging', 'fine');
    commit(startVal);
  };
  // fader ou knob de verdade: posição de 0 a 1, ou tantos passos
  el.addEventListener('kata-set', (e) => commit(at(Math.min(1, Math.max(0, e.detail)), true)));
  el.addEventListener('kata-step', (e) => commit(cur + e.detail * step));
  el.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || el.querySelector('.rs-input')) return;
    const onValue = Boolean(e.target.classList?.contains('rs-val'));
    const r = el.getBoundingClientRect();
    // o pegador anda por dentro do trilho: o centro dele é o valor
    const k = blocks ? 0 : KNOB;
    const w = Math.max(1, r.width - k);
    const left = r.left + k / 2;
    // dedo/caneta: o painel rola na vertical (touch-action: pan-y), então o
    // toque só vale quando vira arrasto de lado ou toque parado (no pointerup)
    const touch = e.pointerType !== 'mouse';
    drag = { x: e.clientX, x0: e.clientX, y0: e.clientY, left, w, raw: onValue ? (blocks ? (Math.round((cur - min) / step) + 0.5) / count : ratioOf(cur)) : (e.clientX - left) / w, moved: false, onValue, touch, armed: !touch, startVal: cur };
    addEventListener('keydown', undo, true);
    try {
      el.setPointerCapture(e.pointerId);
    } catch {
      /* segue sem captura */
    }
    if (!onValue && !touch) {
      el.classList.add('dragging');
      commit(pick(Math.min(1, Math.max(0, drag.raw))));
    }
  });
  el.addEventListener('pointermove', (e) => {
    if (!drag) return;
    if (!drag.armed) {
      const ax = Math.abs(e.clientX - drag.x0);
      const ay = Math.abs(e.clientY - drag.y0);
      if (ax <= 4 || ax <= ay) return;
      drag.armed = true;
      if (!drag.onValue) {
        // arrasto de lado confirmado: pula pro ponto do dedo e segue dali
        drag.raw = (e.clientX - drag.left) / drag.w;
        drag.x = e.clientX;
        drag.moved = true;
        el.classList.add('dragging');
        commit(pick(Math.min(1, Math.max(0, drag.raw))));
        return;
      }
    }
    const dx = e.clientX - drag.x;
    if (drag.onValue && !drag.moved && Math.abs(dx) < 3) return;
    drag.moved = true;
    drag.x = e.clientX;
    el.classList.add('dragging');
    // longe do trilho, o mesmo gesto anda menos
    const away = Math.abs(e.clientY - drag.y0);
    const pace = blocks ? 1 : e.shiftKey || away > 130 ? 0.1 : away > 60 ? 0.35 : 1;
    el.classList.toggle('fine', pace < 1);
    // passou da ponta e voltou: o que passou também conta, senão a bolinha descola
    drag.raw += (dx / drag.w) * pace;
    commit(pick(Math.min(1, Math.max(0, drag.raw)), pace < 1));
  });
  const end = (e) => {
    if (!drag) return;
    const d = drag;
    drag = null;
    removeEventListener('keydown', undo, true);
    el.classList.remove('dragging', 'fine');
    try {
      el.releasePointerCapture(e.pointerId);
    } catch {
      /* ok */
    }
    if (e.type === 'pointercancel') {
      // o navegador assumiu a rolagem: desfaz o que o toque mudou
      if (d.touch && cur !== d.startVal) commit(d.startVal);
      return;
    }
    if (d.onValue && !d.moved) openInput();
    // toque parado (sem arrasto) num ponto da barra: vai pra lá. No nome, não
    // (nem quando o dedo passou por cima pra rolar o painel)
    else if (d.touch && !d.armed && !d.onValue && Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < 9 && e.clientY > track.getBoundingClientRect().top - 10) commit(pick(Math.min(1, Math.max(0, d.raw))));
  };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
  el.addEventListener('dblclick', (e) => {
    if (!hasDef || e.target.classList?.contains('rs-val') || el.querySelector('.rs-input')) return;
    commit(def);
  });

  function openInput() {
    if (el.querySelector('.rs-input')) return;
    const input = document.createElement('input');
    input.className = 'rs-input';
    input.inputMode = 'decimal';
    input.value = formatValue(cur);
    input.setAttribute('aria-label', label);
    el.appendChild(input);
    input.focus();
    input.select();
    let done = false;
    const close = (apply, back = true) => {
      if (done) return;
      done = true;
      const n = parseShown(input.value);
      input.remove();
      if (apply && Number.isFinite(n)) commit(fine ? n : fromTyped(n), true);
      // saiu clicando em outro campo: o foco é dele
      if (back) el.focus({ preventScroll: true });
    };
    input.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Enter') close(true);
      else if (e.key === 'Escape') close(false);
    });
    input.addEventListener('blur', () => close(true, false));
    input.addEventListener('pointerdown', (e) => e.stopPropagation());
    input.addEventListener('dblclick', (e) => e.stopPropagation());
  }

  el.addEventListener('keydown', (e) => {
    if (e.target !== el) return;
    const big = (max - min) / 10 || step;
    const k = e.shiftKey ? 10 : 1;
    const moves = { ArrowRight: step * k, ArrowUp: step * k, ArrowLeft: -step * k, ArrowDown: -step * k, PageUp: big, PageDown: -big, Home: min - cur, End: max - cur };
    if (e.key in moves) {
      e.preventDefault();
      commit(cur + moves[e.key]);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      openInput();
    } else if ((e.key === 'Delete' || e.key === 'Backspace') && hasDef) {
      e.preventDefault();
      commit(def);
    }
  });

  paint();
  return {
    el,
    set value(v) {
      cur = fine ? Math.round(clamp(v) * fine) / fine : stepify(clamp(v));
      paint();
    },
    get value() {
      return cur;
    },
  };
}

// o Sorte guarda números quebrados: na tela eles saem com duas casas, no máximo
const neat = (v) => (Number.isFinite(v) ? Math.round(v * 100) / 100 : v);

export function createSlider(opts) {
  if (opts.orientation === 'vertical' || opts.hideLabel || opts.hideValueBox) return createTrackSlider(opts);
  return createRowSlider(opts);
}
