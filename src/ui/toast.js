import { t, getLang } from '../core/i18n.js';
import { withWhy } from '../core/whyFailed.js';
import { flipChildren } from './motion.js';

// Aviso curto no canto da tela ("toast") — pra falhas que antes só
// apareciam no console (imagem que não carregou, PNG que não gerou, aba
// que não baixou) ou pra confirmar uma ação sem elemento próprio pra
// piscar (link copiado). Um único contêiner `role="status"` + aria-live
// no <body>, criado na primeira chamada: leitor de tela anuncia o texto
// sem roubar o foco de onde a pessoa está.
//
// kind: 'error' (vermelho da marca) | 'success' (azul) | 'info' (neutro).
// Some sozinho depois de `duration` ms; passar o mouse em cima segura.
let region = null;
let seq = 0;

function ensureRegion() {
  if (region) return region;
  region = document.createElement('div');
  region.className = 'toast-region';
  region.setAttribute('role', 'status');
  region.setAttribute('aria-live', 'polite');
  document.body.appendChild(region);
  return region;
}

export function showToast(message, { kind = 'info', duration = 4200, actions = [], until } = {}) {
  if (!message) return;
  const host = ensureRegion();
  const el = document.createElement('div');
  el.dataset.key = ++seq;
  el.className = `toast toast-${kind}`;
  el.textContent = message;

  // actions: [[nome, fn]] → botões que resolvem ali mesmo
  if (actions.length) {
    const row = document.createElement('div');
    row.className = 'toast-acts';
    for (const [label, run] of actions) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = label;
      b.addEventListener('click', run);
      row.append(b);
    }
    el.append(row);
  }

  // no máximo 3 na tela — o mais velho sai pra entrar o novo (uma rajada
  // de erros iguais não empilha uma coluna inteira).
  // Os que ficam deslizam pro lugar novo em vez de pular; a entrada do novo é
  // a animação de CSS (.toast).
  flipChildren(
    host,
    () => {
      // o mesmo aviso de novo entra no lugar do anterior
      for (const old of [...host.children]) if (old.textContent === el.textContent) old.remove();
      while (host.children.length >= 3) host.firstChild.remove();
      host.appendChild(el);
    },
    { enter: false }
  );

  let timer = null;
  const dismiss = () => {
    if (!el.isConnected || el.classList.contains('toast-leaving')) return;
    el.classList.add('toast-leaving');
    // .toast-leaving anima a saída (ver style.css); remove depois da
    // animação, ou na hora se prefers-reduced-motion cortar a animação.
    const gone = () => el.isConnected && flipChildren(host, () => el.remove(), { enter: false });
    el.addEventListener('animationend', gone, { once: true });
    setTimeout(gone, 400);
  };
  const arm = () => {
    clearTimeout(timer);
    timer = setTimeout(dismiss, duration);
  };
  el.addEventListener('mouseenter', () => clearTimeout(timer));
  el.addEventListener('mouseleave', arm);
  el.addEventListener('click', dismiss);
  // aviso de espera: some junto com o que ele anuncia
  until?.then(dismiss, dismiss);
  arm();
}

// atalho pros erros: mensagem amigável (chave i18n) e o motivo entre
// parênteses, quando ele ajuda. O erro cru vai pro console.
export function showError(i18nKey, err) {
  if (err) console.warn(i18nKey, err);
  showToast(withWhy(t(i18nKey), err, getLang()), { kind: 'error', duration: 6000 });
}
