// Clique fora da janela, de verdade: a margem de dentro também chega como
// clique no <dialog>, e fechar ali jogava fora o que a pessoa digitou.
export function offDialog(e, d) {
  if (e.target !== d) return false;
  const r = d.getBoundingClientRect();
  return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
}
