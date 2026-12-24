// A arte do Studio sozinha, pra morar dentro de outro site (/embed/). O
// endereço traz a peça e, se houver, a foto pequena da pessoa. Nada é guardado.
import { studioModule } from './modules/studio/index.js';

const args = new URLSearchParams(location.hash.slice(1));
const code = args.get('studio') || '';
const photo = args.get('p') || '';
history.replaceState(null, '', location.pathname + (code ? '#studio=' + code : ''));

const app = document.getElementById('app');
// quem visita só passa o mouse: não arrasta a foto nem usa atalho
const glass = document.createElement('div');
glass.className = 'embed-glass';
const at = (e) => {
  const s = window.__kataStudio;
  if (s) s.point(e.clientX / innerWidth, e.clientY / innerHeight);
};
glass.addEventListener('pointermove', at);
glass.addEventListener('contextmenu', (e) => e.preventDefault());
for (const n of ['keydown', 'keyup', 'paste']) window.addEventListener(n, (e) => e.stopImmediatePropagation(), true);

await studioModule.mount(app);
document.body.append(glass);
if (photo) {
  try {
    const bin = atob(photo.replace(/-/g, '+').replace(/_/g, '/'));
    const blob = new Blob([Uint8Array.from(bin, (c) => c.charCodeAt(0))], { type: 'image/webp' });
    // a peça do endereço entra logo depois da aba montar
    setTimeout(() => window.__kataStudio?.lendPhoto(blob).catch((err) => console.warn('Kata: foto', err)), 420);
  } catch (err) {
    console.warn('Kata: foto', err);
  }
}
document.getElementById('boot')?.remove();
