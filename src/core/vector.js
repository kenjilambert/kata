// O caminho de todo SVG do Kata até o arquivo: aqui ele é montado sem emenda
// (weld.js). Desenho grande vai pro worker, pra tela não travar.
import { weldSvg } from './weld.js';
import { heavy } from './heavy.js';
import { downloadBlob } from './export.js';
import { finishOn } from './finish.js';
import { pick } from './i18n.js';
import { showToast } from '../ui/toast.js';

const INLINE = 150000; // letras de SVG que dão pra juntar na hora
/** O mesmo SVG, com as peças juntas de verdade. Nunca falha: na dúvida, devolve o original. */
export async function weldText(text) {
  if (text.length < INLINE) return weldSvg(text);
  try {
    return (await heavy('weld', text)).svg;
  } catch (err) {
    console.error('Kata: juntando sem o worker', err);
    return weldSvg(text);
  }
}
/**
 * Põe o desenho na tela já, e troca pelo montado assim que a mão para: arrastar
 * um slider continua leve, e parado não sobra linha entre as peças.
 */
export function createSvgView(host, wait = 140) {
  let timer = 0;
  let now = '';
  return (svg, ready) => {
    host.innerHTML = now = svg;
    clearTimeout(timer);
    timer = setTimeout(async () => {
      const text = await weldText(svg);
      if (now !== svg || !host.isConnected) return;
      host.innerHTML = text;
      ready?.(text);
    }, wait);
  };
}
/**
 * Baixa um SVG (texto ou Blob) já montado.
 * @param {object} [look]  o estado da aba: com efeito ligado, avisa que ele não vai junto
 */
export async function saveVector(svg, filename, look) {
  const text = await weldText(typeof svg === 'string' ? svg : await svg.text());
  downloadBlob(new Blob([text.startsWith('<?xml') ? text : `<?xml version="1.0" encoding="UTF-8"?>\n${text}`], { type: 'image/svg+xml' }), filename);
  if (finishOn(look)) showToast(pick(['O SVG foi sem os efeitos. Com eles, só em PNG, GIF ou vídeo.', 'The SVG went without the effects. They only come in PNG, GIF or video.']), { duration: 6000 });
}
