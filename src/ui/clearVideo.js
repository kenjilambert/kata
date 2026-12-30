// Vídeo sem fundo: MP4 não guarda transparência, então sai um PNG por quadro,
// num .zip, que o After e o Premiere abrem como um vídeo só.
import { getLang, words } from '../core/i18n.js';
import { filmFrames } from '../core/film.js';
import { downloadBlob } from '../core/export.js';
import { createButton } from './controls/button.js';
import { createSegmented } from './controls/segmented.js';
import { showToast } from './toast.js';

const L = {
  pt: {
    go: 'Vídeo sem fundo pro After (PNGs)', at: '{i} de {n} frames', zip: 'Juntando os PNGs…', fps: 'Frames por segundo dos PNGs',
    hint: 'Uma volta inteira, um PNG transparente por frame, num .zip. No After, importa o primeiro PNG e marca "Sequência PNG".',
    open: 'Esse movimento não fecha volta: saem {s} segundos.',
    fail: 'Não deu pra gravar. Tenta de novo.',
  },
  en: {
    go: 'Transparent video for After Effects (PNGs)', at: '{i} of {n} frames', zip: 'Packing the PNGs…', fps: 'PNG frames per second',
    hint: 'One full loop, one transparent PNG per frame, in a .zip. In After Effects, import the first PNG and tick "PNG Sequence".',
    open: "This motion doesn't loop: you get {s} seconds.",
    fail: "Couldn't record it. Try again.",
  },
};
const tl = (k) => words(L)[k];
let fps = 30;
let busy = false;

/**
 * @param {object} o
 * @param {string|(() => string)} o.name
 * @param {() => number} o.seconds                 duração da volta
 * @param {() => boolean} [o.loops]                o movimento fecha volta?
 * @param {() => boolean} o.locked                 a aba já está gravando
 * @param {() => Promise<Blob|null>} o.run         grava uma volta sem fundo; null = a pessoa saiu
 */
export function createClearVideo({ name, seconds, loops = () => true, locked, run }) {
  const now = () => document.querySelector('.clear-video');
  const say = (text) => now() && (now().querySelector('.control-button-label').textContent = text);
  const b = createButton({
    label: tl('go'),
    onClick: async () => {
      if (busy || locked()) return;
      busy = true;
      const file = typeof name === 'function' ? name() : name;
      try {
        if (!loops()) showToast(tl('open').replace('{s}', seconds()));
        filmFrames({
          fps,
          name: file,
          onFrame(i) {
            const n = Math.max(i, Math.round(seconds() * fps));
            now()?.classList.add('is-busy');
            say(i ? tl('at').replace('{i}', i).replace('{n}', n) : tl('zip'));
          },
        });
        const blob = await run();
        if (blob?.size) downloadBlob(blob, `${file}-${fps}fps.zip`);
      } catch (err) {
        console.error(err);
        showToast(tl('fail'), { kind: 'error' });
      } finally {
        filmFrames(null);
        busy = false;
        now()?.classList.remove('is-busy');
        say(tl('go'));
      }
    },
  });
  b.el.classList.add('clear-video');
  const rate = createSegmented({ label: tl('fps'), options: [24, 30, 60].map((v) => ({ value: v, label: String(v) })), value: fps, onChange: (v) => (fps = v) });
  const hint = document.createElement('p');
  hint.className = 'ob-net-hint';
  hint.textContent = tl('hint');
  return [b.el, rate.el, hint];
}
