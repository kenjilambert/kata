// Quem deixa o Kata aberto o dia todo continua na versão que carregou. Ao
// voltar pra aba (e de tempos em tempos) confere se saiu outra e oferece
// atualizar. Nunca recarrega sozinho: pode ter coisa no meio.
import { VERSION } from '../generated/version.js';
import { showToast } from './toast.js';
import { t } from '../core/i18n.js';

const EVERY = 10 * 60e3;
const FILE = '/src/generated/version.js';

export const newerThan = (text, mine) => {
  const n = +(/\bn:\s*(\d+)/.exec(text)?.[1] ?? 0);
  return n > mine ? n : 0;
};

export function watchVersion() {
  let last = Date.now();
  let told = VERSION.n;
  async function look() {
    if (document.visibilityState === 'hidden' || Date.now() - last < EVERY) return;
    last = Date.now();
    try {
      const r = await fetch(FILE, { cache: 'no-store' });
      const n = r.ok ? newerThan(await r.text(), told) : 0;
      if (!n) return;
      told = n;
      showToast(t('newVersion'), { duration: 30 * 60e3, actions: [[t('newVersionGo'), () => location.reload()], [t('newVersionLater'), () => {}]] });
    } catch {
      // sem internet: tenta na próxima
    }
  }
  document.addEventListener('visibilitychange', look);
  window.addEventListener('focus', look);
  setInterval(look, 60e3);
}
