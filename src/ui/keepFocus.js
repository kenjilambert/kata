// Quem usa teclado não perde o lugar: muita escolha refaz o painel inteiro, e o
// botão que estava em foco some. Aqui o foco volta pro mesmo controle, no novo.
const PANEL = '.gi-controls, .mo-controls, .ph-side, .ph-panel';
const name = (e) => `${e.tagName}|${e.getAttribute('role') || ''}|${e.getAttribute('aria-label') || e.textContent.trim().slice(0, 60)}`;
const all = (box) => [...box.querySelectorAll('button, input, select, textarea, [tabindex="0"]')];
window.addEventListener('keydown', (e) => {
  if (!['Enter', ' ', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return;
  const el = document.activeElement;
  const box = el?.closest?.(PANEL);
  if (!box) return;
  const key = name(el);
  const at = all(box).filter((x) => name(x) === key).indexOf(el);
  const back = () => {
    if (el.isConnected || (document.activeElement && document.activeElement !== document.body)) return;
    const now = box.isConnected ? box : document.querySelector(PANEL);
    const same = now ? all(now).filter((x) => name(x) === key) : [];
    (same[at] || same[0])?.focus({ preventScroll: true });
  };
  // na hora, e de novo pros painéis que se refazem no quadro seguinte
  setTimeout(back, 0);
  setTimeout(back, 80);
}, true);
