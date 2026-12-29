// O nome que escorre de dentro de um botão redondo do topo, igual ao dos
// ícones dos modos (module-switcher.js). Quem mostra é o CSS, no mouse e no foco.
export function dressTip(b, name) {
  for (const old of [...b.children]) if (old.matches('.mode-goo, .mode-icon-tip')) old.remove();
  if (!b.classList.contains('has-tip')) {
    b.classList.add('has-tip');
    // depois do clique ela sai da frente, até o mouse voltar
    b.addEventListener('click', () => b.classList.add('is-quiet'));
    b.addEventListener('pointerleave', () => b.classList.remove('is-quiet'));
  }
  const span = (cls) => Object.assign(document.createElement('span'), { className: cls });
  const goo = span('mode-goo');
  const pill = span('mode-icon-tip mode-tip-shape');
  const text = span('mode-icon-tip mode-tip-text');
  pill.textContent = text.textContent = name;
  goo.append(document.createElement('i'), pill);
  for (const el of [goo, text]) el.setAttribute('aria-hidden', 'true');
  b.append(goo, text);
  b.removeAttribute('title');
}
