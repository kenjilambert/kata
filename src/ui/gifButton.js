// Botão GIF das abas que desenham direto na tela: lê uma volta do que está
// passando e baixa. O fim funde com o começo, pra emendar.
import { getLang, words } from '../core/i18n.js';
import { gifOfLoop, gifOfScreen } from '../core/gifMaker.js';
import { downloadBlob } from '../core/export.js';
import { createButton } from './controls/button.js';
import { showToast } from './toast.js';

const L = {
  pt: { at: 'GIF {n}%', making: 'Montando…', fail: 'Não deu pra fazer o GIF. Tenta de novo.' },
  en: { at: 'GIF {n}%', making: 'Building…', fail: "Couldn't make the GIF. Try again." },
};
const tl = (k) => words(L)[k];
let busy = false;

/**
 * @param {object} o
 * @param {() => HTMLCanvasElement} o.canvas
 * @param {string|(() => string)} o.name
 * @param {() => number} [o.seconds]  duração da volta (padrão: 4)
 * @param {() => void} [o.play]       liga o movimento, se estiver parado
 * @param {() => (p: number) => HTMLCanvasElement} [o.whole]  volta maior que o GIF: desenha
 *   quadro a quadro e ela cabe inteira, mais rápida (null = grava o que está na tela)
 * @param {() => boolean} [o.locked]  true enquanto a aba grava vídeo
 */
export function createGifButton({ canvas, name, seconds, whole, play, locked }) {
  const b = createButton({
    label: 'GIF',
    onClick: async () => {
      if (busy || locked?.()) return;
      busy = true;
      const now = () => document.querySelector('.dk-gif');
      const say = (text) => now() && (now().querySelector('.control-button-label').textContent = text);
      try {
        play?.();
        await new Promise((r) => setTimeout(r, 120));
        const onTime = (p) => {
          now()?.classList.add('is-busy');
          say(p >= 1 ? tl('making') : tl('at').replace('{n}', Math.round(p * 100)));
        };
        const frame = whole?.();
        const blob = frame
          ? await gifOfLoop({ frame, seconds: seconds(), ratio: canvas().width / canvas().height, onTime })
          : await gifOfScreen({ canvas, seconds: seconds?.() || 4, fade: 0.8, onTime });
        if (canvas()?.isConnected) downloadBlob(blob, `${typeof name === 'function' ? name() : name}.gif`);
      } catch (err) {
        if (err?.quiet) return;
        console.error(err);
        showToast(tl('fail'), { kind: 'error' });
      } finally {
        busy = false;
        now()?.classList.remove('is-busy');
        say('GIF');
      }
    },
  });
  b.el.classList.add('dk-gif');
  return b;
}

