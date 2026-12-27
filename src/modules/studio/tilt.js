// Inclinar o celular muda o olhar, como o mouse no computador. O iPhone só
// libera o sensor depois de um toque da pessoa: aí aparece um botão em cima da
// imagem, uma vez.
import { getLang } from '../../core/i18n.js';

const KEY = 'kata-inclinar';
const REACH = 22; // graus de cada lado até a borda da imagem
const L = { pt: 'Inclinar o celular move a luz', en: 'Tilt the phone to move the light' };

/** wanted(): tem algum vidro ligado? move(x, y): 0 a 1. */
export function createTilt({ stage, wanted, move }) {
  const Sensor = window.DeviceOrientationEvent;
  const phone = matchMedia('(pointer: coarse)');
  let base = null;
  let on = false;
  let button = null;
  const read = (e) => {
    if (e.beta == null || e.gamma == null || !wanted()) return;
    // deitado, os eixos trocam de lugar
    const turn = ((screen.orientation?.angle ?? window.orientation ?? 0) + 360) % 360;
    const [x, y] = turn === 90 ? [e.beta, -e.gamma] : turn === 270 ? [-e.beta, e.gamma] : [e.gamma, e.beta];
    if (!base) base = [x, y];
    // o meio acompanha devagar o jeito que a pessoa segura
    base = [base[0] + (x - base[0]) * 0.01, base[1] + (y - base[1]) * 0.01];
    move(0.5 + (x - base[0]) / (REACH * 2), 0.5 + (y - base[1]) / (REACH * 2));
  };
  const listen = () => {
    if (on) return;
    on = true;
    window.addEventListener('deviceorientation', read);
  };
  const hide = () => (button?.remove(), (button = null));
  const ask = async () => {
    hide();
    const said = await Sensor.requestPermission().catch(() => 'denied');
    try {
      localStorage.setItem(KEY, said);
    } catch {}
    if (said === 'granted') listen();
  };
  return {
    /** Chamado a cada mudança na pilha de efeitos. */
    check() {
      if (!Sensor || !phone.matches || on) return;
      if (!wanted()) return hide();
      if (!Sensor.requestPermission) return listen();
      let said = null;
      try {
        said = localStorage.getItem(KEY);
      } catch {}
      if (button || said === 'denied') return;
      button = document.createElement('button');
      button.type = 'button';
      button.className = 'ph-tilt';
      button.textContent = L[getLang()] || L.pt;
      button.addEventListener('pointerdown', (e) => e.stopPropagation());
      button.addEventListener('click', ask);
      stage.appendChild(button);
    },
    stop() {
      hide();
      window.removeEventListener('deviceorientation', read);
    },
  };
}
