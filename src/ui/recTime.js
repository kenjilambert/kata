// Quanto tempo já passou enquanto um vídeo ou GIF grava, no próprio botão.
const since = new WeakMap();
let was = [];
setInterval(() => {
  const now = document.hidden ? was : [...document.querySelectorAll('.control-button.vt-recording')];
  for (const b of was) if (!now.includes(b)) (since.delete(b), delete b.dataset.time);
  for (const b of now) {
    if (!since.has(b)) since.set(b, performance.now());
    const s = Math.floor((performance.now() - since.get(b)) / 1000);
    // o botão que já conta no próprio nome não ganha um segundo relógio
    if (/\d:\d\d/.test(b.textContent)) continue;
    b.dataset.time = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  }
  was = now;
}, 250);
