import { swapIn } from '../motion.js';

// Número inteiro exato numa faixa pequena (quantos cubinhos, quantos giros,
// semente): − valor +. Slider é pra valor contínuo, onde o número exato não
// importa; aqui importa. Segurar o botão repete; seta pra cima/baixo também.
export function createStepper({ label, min, max, step = 1, value, formatValue = (v) => String(v), onChange, extra }) {
  const wrap = document.createElement('div');
  wrap.className = 'control control-stepper';

  const labelSpan = document.createElement('span');
  labelSpan.className = 'control-label';
  labelSpan.textContent = label;

  const row = document.createElement('div');
  row.className = 'stepper-row';

  const minus = document.createElement('button');
  minus.type = 'button';
  minus.className = 'stepper-button';
  minus.textContent = '−';
  minus.setAttribute('aria-label', `${label}: −${step}`);

  const out = document.createElement('output');
  out.className = 'stepper-value';
  out.setAttribute('aria-live', 'polite');

  const plus = document.createElement('button');
  plus.type = 'button';
  plus.className = 'stepper-button';
  plus.textContent = '+';
  plus.setAttribute('aria-label', `${label}: +${step}`);

  row.append(minus, out, plus);
  if (extra) row.appendChild(extra);
  wrap.append(labelSpan, row);

  let current = clamp(value);
  // Enter segurado gera clique repetido: depois que o foco pula de botão, o
  // resto da repetição não pode clicar no outro (ia e voltava sem parar)
  let swapped = false;
  function clamp(v) {
    return Math.min(max, Math.max(min, Math.round(v / step) * step));
  }
  function paint() {
    out.textContent = formatValue(current);
    // botão desligado com foco joga o foco no <body>: passa pro outro antes
    const to = current >= max && current > min ? [plus, minus] : current <= min && current < max ? [minus, plus] : null;
    if (to && document.activeElement === to[0]) {
      to[1].focus();
      swapped = true;
    }
    minus.disabled = current <= min;
    plus.disabled = current >= max;
  }
  function set(v) {
    const next = clamp(v);
    if (next === current) return;
    const up = next > current;
    current = next;
    paint();
    swapIn(out, up ? 1 : -1); // sobe pra mais, desce pra menos
    onChange(current);
  }

  // segurar repete (depois de uma pausa), como num controle físico
  function hold(btn, dir) {
    let timer = null;
    // o painel pode se refazer no meio do clique (mudar cubinhos refaz tudo):
    // aí o botão sai da página e nunca recebe o pointerup. Por isso o soltar é
    // ouvido na janela e o repetir para se o botão sumiu.
    const stop = () => {
      clearTimeout(timer);
      timer = null;
      window.removeEventListener('pointerup', stop);
      window.removeEventListener('pointercancel', stop);
      window.removeEventListener('blur', stop);
    };
    btn.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      stop();
      window.addEventListener('pointerup', stop);
      window.addEventListener('pointercancel', stop);
      window.addEventListener('blur', stop);
      // no toque espera soltar: rolar a página com o dedo no botão não muda nada
      let waits = e.pointerType !== 'mouse';
      if (waits) {
        const up = () => {
          window.removeEventListener('pointerup', up, true);
          window.removeEventListener('pointercancel', no, true);
          if (waits) set(current + dir * step);
          waits = false;
        };
        const no = () => ((waits = false), up());
        window.addEventListener('pointerup', up, true);
        window.addEventListener('pointercancel', no, true);
      } else set(current + dir * step);
      const repeat = (delay) => {
        timer = setTimeout(() => {
          if (!btn.isConnected) return stop();
          waits = false;
          set(current + dir * step);
          repeat(Math.max(40, delay * 0.8));
        }, delay);
      };
      repeat(380);
    });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => btn.addEventListener(ev, stop));
    // teclado (Enter/Espaço) gera click sem pointerdown
    btn.addEventListener('click', (e) => {
      if (e.detail === 0 && !swapped) set(current + dir * step);
    });
  }
  hold(minus, -1);
  hold(plus, 1);
  wrap.addEventListener('keydown', (e) => {
    if (!e.repeat) swapped = false;
    if (e.key === 'ArrowUp' || e.key === 'ArrowRight') set(current + step);
    else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') set(current - step);
    else return;
    e.preventDefault();
  });

  paint();
  return { el: wrap, setValue: (v) => ((current = clamp(v)), paint()) };
}
