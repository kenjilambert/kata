import { say } from './i18n.js';
// Por que deu errado, em palavras de gente. O erro cru fica só no console.
const WHY = [
  [/ENOSPC|no space left|QuotaExceeded/i, 'acabou o espaço no disco', 'the disk is full'],
  [/NotFoundError|Overconstrained/, 'nenhum aparelho encontrado', 'no device was found'],
  [/NotReadableError/, 'outro programa está usando', 'another program is using it'],
  [/EBUSY|being used by another/i, 'o arquivo está aberto em outro programa', 'the file is open in another program'],
  [/EACCES|EPERM|NotAllowedError|SecurityError|permission/i, 'faltou permissão', 'permission was denied'],
  [/ENOENT|no such file/i, 'o arquivo ou a pasta não está mais lá', 'the file or folder is no longer there'],
  [/reiniciou|context.?lost/i, 'a placa de vídeo reiniciou', 'the graphics card restarted'],
  [/placa de vídeo|webgl/i, 'este aparelho está sem placa de vídeo', 'this device has no graphics card available'],
  [/grande demais|too (large|big)|out of memory|allocation|RangeError/i, 'o arquivo é grande demais pra este aparelho', 'the file is too big for this device'],
  [/codificador|encoder|codec|sem gravação|falha ao gravar/i, 'a gravação parou no meio', 'the recording stopped halfway'],
  [/NetworkError|Failed to fetch|timeout/i, 'a internet caiu', 'the connection dropped'],
];
/** Frase curta ou '' quando o motivo não ajuda em nada. */
export function whyFailed(err, lang = 'pt') {
  const raw = `${err?.name || ''} ${err?.message || err || ''}`;
  const hit = WHY.find(([re]) => re.test(raw));
  return hit ? (lang === 'en' ? say(hit[2]) : hit[1]) : '';
}
/** O aviso com o motivo entre parênteses, antes do ponto final. */
export const withWhy = (text, err, lang) => {
  const w = whyFailed(err, lang);
  return w ? text.replace(/\.?$/, (dot) => ` (${w})${dot}`) : text;
};
