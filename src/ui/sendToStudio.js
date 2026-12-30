// "Levar pro Studio": o botão que toda aba tem na barra azul. Parado manda a
// imagem; Animado grava uma volta do que está na tela e manda como vídeo. A
// peça voa do quadro até o botão do Studio no topo, e a aba abre.
import { steadyRecorder } from '../core/film.js';
import { getLang, words } from '../core/i18n.js';
import { createButton } from './controls/button.js';
import { showToast } from './toast.js';
import { canMove } from './motion.js';
import { setPendingImage, openTab } from '../core/gallery.js';
import { getPiece } from '../core/desktop.js';

const L = {
  pt: { still: 'Levar pro Studio', moving: 'Levar animado', movingFull: 'Levar pro Studio animado', at: '{a} de {b} s', busy: 'Levando…', fail: 'Não deu pra levar pro Studio.' },
  en: { still: 'Send to Studio', moving: 'Send animated', movingFull: 'Send to Studio animated', at: '{a} of {b} s', busy: 'Sending…', fail: "Couldn't send it to Studio." },
};
const tl = (k) => words(L)[k];
const SIDE = 1500;
const MIMES = ['video/mp4;codecs=avc1', 'video/webm;codecs=vp9', 'video/webm'];

// grava o que está na tela por `seconds`
function capture(canvas, seconds, onTime) {
  return new Promise((resolve, reject) => {
    const type = MIMES.find((m) => window.MediaRecorder?.isTypeSupported(m));
    if (!type || !canvas?.captureStream) return reject(new Error('sem gravação'));
    const stream = canvas.captureStream(30);
    const rec = steadyRecorder(canvas, { live: true, web: true }) || new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 14e6 });
    const chunks = [];
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    rec.onerror = () => reject(rec.error || new Error('gravação'));
    let timer = 0;
    rec.onstop = () => {
      clearInterval(timer);
      stream.getTracks().forEach((tr) => tr.stop());
      const blob = new Blob(chunks, { type: type.split(';')[0] });
      blob.size ? resolve(blob) : reject(new Error('vídeo vazio'));
    };
    rec.start();
    const t0 = performance.now();
    timer = setInterval(() => {
      const t = (performance.now() - t0) / 1000;
      onTime(t);
      // saiu da aba no meio: para já
      if (t >= seconds || !canvas.isConnected) rec.state !== 'inactive' && rec.stop();
    }, 40);
  });
}

/** A peça encolhe do quadro até o botão do Studio e ele responde. */
export async function flyToStudio(blob, from) {
  const goal = document.getElementById('module-tab-studio');
  if (!goal || !from || !canMove()) return;
  const url = URL.createObjectURL(blob);
  const img = new Image();
  img.src = url;
  try {
    await img.decode();
  } catch {
    return URL.revokeObjectURL(url);
  }
  const a = from.getBoundingClientRect();
  const b = goal.getBoundingClientRect();
  if (!a.width || !b.width) return URL.revokeObjectURL(url);
  img.alt = '';
  img.className = 'studio-fly';
  Object.assign(img.style, { left: `${a.left}px`, top: `${a.top}px`, width: `${a.width}px`, height: `${a.height}px` });
  document.body.appendChild(img);
  const dx = b.left + b.width / 2 - (a.left + a.width / 2);
  const dy = b.top + b.height / 2 - (a.top + a.height / 2);
  const end = 26 / Math.max(a.width, a.height);
  await img
    .animate(
      [
        { transform: 'none', borderRadius: '0px', easing: 'cubic-bezier(0.3, 0, 0.3, 1)' },
        // recolhe primeiro, como quem pega a peça da mesa
        { offset: 0.32, transform: `translate(${dx * 0.06}px, ${a.height * 0.05}px) scale(0.62) rotate(-3deg)`, borderRadius: '14px', easing: 'cubic-bezier(0.6, 0, 0.7, 0.4)' },
        { transform: `translate(${dx}px, ${dy}px) scale(${end}) rotate(8deg)`, borderRadius: '40px' },
      ],
      { duration: 620, fill: 'forwards' }
    )
    .finished.catch(() => {});
  img.remove();
  URL.revokeObjectURL(url);
  goal.classList.remove('is-landing');
  void goal.offsetWidth;
  goal.classList.add('is-landing');
  setTimeout(() => goal.classList.remove('is-landing'), 500);
}

// a peça da aba aberta, pra quem sai dela e chega no Studio pelo menu
let last = null;
export const stillOf = (tab) => (last?.row.isConnected && last.tab === tab ? last.still(SIDE) : null);

let busy = false;
/**
 * @param {object} o
 * @param {(long: number) => Promise<Blob>} o.still  PNG com esse lado maior
 * @param {() => HTMLCanvasElement} [o.canvas]       o que grava no Animado (sem isto não tem Animado)
 * @param {() => number} [o.seconds]                 duração de uma volta (padrão: 6)
 * @param {() => void} [o.play]                      liga o movimento, se estiver parado
 * @param {() => HTMLElement} [o.from]               de onde a peça sai voando
 */
export function createStudioRow({ still, canvas, seconds, play, from }) {
  const row = document.createElement('div');
  row.className = 'ob-dock-row dk-studio-row';
  // a aba pode estar montando: o nome dela só vale na hora de perguntar
  last = { row, still, get tab() { return getPiece()?.tab; } };
  const start = async (btn, moving) => {
    if (busy) return;
    busy = true;
    const lab = btn.querySelector('.control-button-label');
    const name = lab.textContent;
    lab.textContent = tl('busy');
    try {
      const view = canvas?.();
      let blob = null;
      if (moving) {
        play?.();
        const total = Math.min(60, Math.max(1, seconds?.() || 6)); // a volta inteira: cortada, ela não emenda
        btn.classList.add('is-busy');
        // o painel pode ser refeito ao ligar o movimento: pinta o botão atual
        await new Promise((r) => setTimeout(r, 120));
        const now = () => (btn.isConnected ? btn : document.querySelector('.dk-studio-moving')) || btn;
        blob = await capture(view, total, (t) => {
          const el = now();
          el.classList.add('is-busy');
          el.style.setProperty('--at', String(Math.min(1, t / total)));
          el.querySelector('.control-button-label').textContent = tl('at').replace('{a}', Math.min(Math.floor(t), Math.round(total))).replace('{b}', Math.round(total));
        });
        if (!view.isConnected) return;
      }
      const png = await still(moving ? 900 : SIDE);
      if (!png) return;
      const host = from?.() || view;
      if (host && !host.isConnected) return; // saiu da aba no meio
      setPendingImage(blob || png, 'studio');
      await flyToStudio(png, host);
      openTab('studio');
    } catch (err) {
      if (err?.quiet) return;
      console.error(err);
      showToast(tl('fail'), { kind: 'error' });
    } finally {
      busy = false;
      document.querySelectorAll('.dk-studio-moving').forEach((el) => {
        el.classList.remove('is-busy');
        el.querySelector('.control-button-label').textContent = tl('moving');
      });
      lab.textContent = name;
    }
  };
  const a = createButton({ label: tl('still'), onClick: () => start(a, false) }).el;
  a.classList.add('dk-studio');
  row.append(a);
  if (canvas && window.MediaRecorder) {
    const b = createButton({ label: tl('moving'), onClick: () => start(b, true) }).el;
    b.classList.add('dk-studio-moving');
    b.title = tl('movingFull');
    b.setAttribute('aria-label', tl('movingFull'));
    row.append(b);
  }
  return row;
}
