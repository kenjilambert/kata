// O Kata também existe como programa de computador, que é este mesmo site
// dentro de uma janela própria. No navegador nada aqui faz diferença: o
// programa é que se pendura nestes ganchos.
export const isDesktop = !!globalThis.kataDesktop;
export const hooks = {
  /** (canvas, opções) → gravador com a cara do MediaRecorder, ou null */
  film: null,
  /** (blob, nome) → true quando o programa já cuidou de salvar */
  save: null,
  /** lado menor do vídeo, em px */
  videoSide: 0,
};

// a peça aberta agora: quem monta a aba conta como ler o estado dela
let piece = null;
const listeners = new Set();
/** p: { tab, capture(), thumb() } */
export function setPiece(p) {
  piece = p;
  listeners.forEach((f) => f(p));
}
export const getPiece = () => piece;
export const onPiece = (fn) => (listeners.add(fn), () => listeners.delete(fn));
