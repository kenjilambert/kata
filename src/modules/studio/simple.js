// O Studio de entrada: foto, onze efeitos prontos, cores, formato, movimento e baixar. "Avançado"
// abre o resto e fica lembrado. Quem já usava o Studio continua no completo.
import { loadWork } from '../../core/work.js';
import { isDesktop } from '../../core/desktop.js';
import { STYLES } from './styles.js';

const KEY = 'kata-studio-modo';
export const EASY = ['tiles', 'kata', 'felt', 'gouge', 'inks', 'inkbleed', 'inkmix', 'inkaqua', 'inkriso', 'glass', 'vhs', 'bands', 'grain', 'softglow', 'softfilm'];
export const easyStyles = () => EASY.map((id) => STYLES.find((s) => s.id === id)).filter(Boolean);
let mode = '';
export const isSimple = () => mode === 'simple';
export function setSimple(on) {
  mode = on ? 'simple' : 'full';
  try {
    localStorage.setItem(KEY, mode);
  } catch {}
}
/** Uma vez, antes de montar a aba. */
export async function readMode(bare) {
  if (mode) return;
  if (bare || isDesktop) return void (mode = 'full');
  try {
    const said = localStorage.getItem(KEY);
    if (said) return void (mode = said === 'simple' ? 'simple' : 'full');
    // alguma coisa do Studio já guardada aqui: é de casa
    const used = ['panels', 'prefs', 'midi'].some((k) => localStorage.getItem('kata-studio-' + k)) || !!(await loadWork('studio'))?.list?.length;
    setSimple(!used);
  } catch {
    mode = 'full';
  }
}
