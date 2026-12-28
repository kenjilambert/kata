// Soltar uma foto ou vídeo em qualquer aba abre no Studio. As abas que já
// sabem o que fazer com o arquivo (Textura, Objeto, Fontes, Studio) mandam nele.
import { getLang } from '../core/i18n.js';
import { setPendingImage, openTab } from '../core/gallery.js';
import { showToast } from './toast.js';
import { bringProject, isProject } from './projectRow.js';

const L = {
  pt: { drop: 'Solte pra abrir no Studio', bad: 'Aqui entra foto ou vídeo.' },
  en: { drop: 'Drop to open in Studio', bad: 'Drop a photo or a video here.' },
};
const tl = (k) => (L[getLang()] || L.pt)[k];
const OWN = ['texture', 'object', 'type', 'studio'];

/** @param {() => string} current  id da aba aberta */
export function initDropToStudio(current) {
  const veil = document.createElement('div');
  veil.className = 'drop-veil';
  veil.hidden = true;
  document.body.append(veil);
  let timer = 0;
  const hide = () => (clearTimeout(timer), (veil.hidden = true));
  const files = (e) => [...(e.dataTransfer?.types || [])].includes('Files');
  window.addEventListener('dragover', (e) => {
    if (!files(e)) return;
    e.preventDefault(); // sem isto o navegador abre o arquivo e a pessoa perde a arte
    if (OWN.includes(current())) return;
    veil.textContent = tl('drop');
    veil.hidden = false;
    clearTimeout(timer);
    timer = setTimeout(hide, 250); // dragover repete enquanto está em cima
  });
  // projeto abre em qualquer aba, antes de a aba olhar o arquivo
  window.addEventListener('drop', (e) => {
    const p = [...(e.dataTransfer?.files || [])].find(isProject);
    if (!p) return;
    hide();
    e.preventDefault();
    e.stopImmediatePropagation();
    document.querySelectorAll('.is-dropping, .is-drag, .drag-over').forEach((x) => x.classList.remove('is-dropping', 'is-drag', 'drag-over'));
    bringProject(p);
  }, true);
  window.addEventListener('drop', (e) => {
    hide();
    if (!files(e) || e.defaultPrevented) return;
    e.preventDefault();
    const f = [...e.dataTransfer.files].find((x) => /^(image|video)\//.test(x.type));
    if (!f) return showToast(tl('bad'), { kind: 'error' });
    if (current() === 'studio') return;
    setPendingImage(f, 'studio');
    openTab('studio');
  });
}
