/** Chama fn quando o botão GIF terminar (ou falhar): ele fica com .is-busy enquanto trabalha. */
export function whenGifDone(fn) {
  let free = 0;
  const timer = setInterval(() => {
    free = document.querySelector('.dk-gif.is-busy') ? 0 : free + 1;
    if (free < 3) return;
    clearInterval(timer);
    fn();
  }, 500);
}
