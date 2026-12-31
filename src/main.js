import './ui/recTime.js';
import './ui/keepFocus.js';
import { initAccount } from './core/account.js';
import { mountMainMenu, mountSaveButton, mountAccountName } from './ui/mainMenu.js';
import { openAccount, dressAccountButton, initAccountSheet, PERSON } from './ui/accountSheet.js';
import { mountPins, dressModePanel } from './ui/phonePins.js';
import { createModuleSwitcher } from './ui/module-switcher.js';
import { paintUi } from './core/uiPrefs.js';
import { initSettings } from './ui/settings.js';
import { initCustomCursor } from './ui/customCursor.js';
import { initPress } from './ui/press.js';
import { initHoldPlace } from './ui/holdPlace.js';
import { tabOpened, answerGuide, endGuide } from './ui/guide.js';
import { MODE_WORDS } from './core/nicknames.js';
import { wantsOpening, showOpening } from './ui/opening.js';
import { mountAbout } from './ui/about.js';
import { dressTip } from './ui/tip.js';
import { renderDynamicLogo, renderMirrorLogo, renderSoundLogo, renderIllusionLogo, renderTextureLogo, renderStudioLogo, renderCameraLogo, irisSvg, renderGradientLogo, renderDataLogo, renderTypeLogo, renderGalleryLogo } from './ui/dynamicLogo.js';
import { renderObjectLogo } from './ui/objectLogo.js';
import { t, setLang, onLangChange, readStoredLang, LANGS, pick, langNow, readyLang } from './core/i18n.js';
import { showToast } from './ui/toast.js';
import { setTabNavigator, noteTab } from './core/gallery.js';
import { watchGallery } from './core/folder.js';
import { openShortcuts, listenHelpKey, shortcutsLabel } from './ui/shortcuts.js';
import { initWhy } from './ui/why.js';
import { initFind, openFind, findLabel, listenRightClick } from './ui/command.js';
import { initDropToStudio } from './ui/dropToStudio.js';
import { slidePill } from './ui/motion.js';
import { isDesktop } from './core/desktop.js';
import { track, trackTab } from './core/usage.js';
import { initCookies } from './ui/cookies.js';
import { initSkipLink } from './ui/skipLink.js';
import { macKeys } from './core/keys.js';
import { isFigma } from './core/figma.js';
import { initFigmaBar } from './ui/figmaBar.js';
import { watchVersion } from './ui/newVersion.js';

const openOpening = () => (endGuide(), showOpening(answerGuide));
// em japonês, o dicionário chega antes do primeiro texto, até o da abertura
if (langNow() === 'ja') await readyLang().catch(() => {});
if (!isDesktop && !isFigma && wantsOpening()) openOpening(); // o programa tem a abertura dele

paintUi();
initCustomCursor();
initPress();
initHoldPlace();
window.addEventListener('kata:baixou', (e) => showToast(`${t('downloadedToast')} ${e.detail}`, { kind: 'success', duration: 5000 }));
watchGallery();
initSkipLink();
if (!isDesktop && !isFigma) initCookies();

// erro que ninguém tratou (exceção solta, promise rejeitada) — além do
// console, mostra UM aviso genérico na tela pra pessoa saber que algo falhou
// e o que fazer, em vez de um botão que "não fez nada". Limitado a 1 aviso
// a cada 8s: um erro em loop (ex.: dentro de um requestAnimationFrame) não
// pode virar chuva de toast.
let lastGlobalErrorToastAt = 0;
function reportUnhandledError(err) {
  console.error(err);
  track('erro', String(err?.message || err).replace(/(https?|blob|data):\S+/g, ''));
  const now = Date.now();
  if (now - lastGlobalErrorToastAt < 8000) return;
  lastGlobalErrorToastAt = now;
  showToast(t('unexpectedErrorToast'), { kind: 'error', duration: 7000 });
}
// Avisos que o navegador dispara como 'error' mas não quebram nada: o
// ResizeObserver (painel mudando de tamanho no mesmo quadro) e o 'Script
// error.' de extensões/scripts de outro domínio (sem detalhe nenhum). Eles
// mostravam o aviso vermelho de erro a cada 8 s sem nada ter falhado.
const BENIGN_ERROR = /ResizeObserver loop|^Script error\.?$/;
window.addEventListener('error', (e) => {
  if (!e.error && BENIGN_ERROR.test(String(e.message || ''))) return;
  reportUnhandledError(e.error ?? e.message);
});
window.addEventListener('unhandledrejection', (e) => reportUnhandledError(e.reason));

// Módulos carregados SOB DEMANDA (import() dinâmico) — só o código da aba
// que a pessoa está olhando desce na primeira visita. Antes, os 5 módulos
// (e os motores de Som/Espelho/Gradiente, que são pesados) eram importados
// estaticamente aqui e chegavam TODOS antes da primeira aba sequer pintar:
// ~260 KB de JS a mais na carga inicial que ninguém tinha pedido ainda.
// Cada entrada aqui é só um "cartão de visita" (id + rótulo, o suficiente
// pra desenhar a aba); o módulo de verdade (mount/unmount) vem via load()
// na primeira ativação — e é pré-buscado ao passar o mouse/focar a aba
// (ver module-switcher.js), então o clique já encontra tudo pronto.
// Ordem = ordem das abas no header.
const MODULES = [
  {
    id: 'grid-icons',
    label: () => t('tabGridIcons'),
    load: () => import('./modules/grid-icons/index.js').then((m) => m.gridIconsModule),
  },
  {
    id: 'mosaic',
    label: () => t('tabMosaic'),
    load: () => import('./modules/mosaic/index.js').then((m) => m.mosaicModule),
  },
  {
    id: 'texture',
    label: () => t('tabTexture'),
    load: () => import('./modules/texture/index.js').then((m) => m.textureModule),
  },
  {
    id: 'object',
    label: () => t('tabObject'),
    load: () => import('./modules/object-3d/index.js').then((m) => m.objectModule),
  },
  {
    id: 'gradient',
    label: () => t('tabGradient'),
    load: () => import('./modules/gradient-tiles/index.js').then((m) => m.gradientTilesModule),
  },
  {
    id: 'illusion',
    label: () => t('tabIllusion'),
    load: () => import('./modules/illusion/index.js').then((m) => m.illusionModule),
  },
  {
    id: 'data',
    label: () => t('tabData'),
    load: () => import('./modules/data/index.js').then((m) => m.dataModule),
  },
  {
    id: 'type',
    label: () => t('tabType'),
    load: () => import('./modules/type/index.js').then((m) => m.typeModule),
  },
  {
    id: 'sound',
    label: () => t('tabSound'),
    load: () => import('./modules/sound-tiles/index.js').then((m) => m.soundTilesModule),
  },
  {
    id: 'video',
    label: () => t('tabVideo'),
    load: () => import('./modules/video-tiles/index.js').then((m) => m.videoTilesModule),
  },
  {
    id: 'camera',
    aside: true,
    asideButton: document.getElementById('module-tab-camera'),
    label: () => t('tabCamera'),
    load: () => import('./modules/camera/index.js').then((m) => m.cameraModule),
  },
  {
    id: 'studio',
    aside: true,
    asideButton: document.getElementById('module-tab-studio'),
    label: () => t('tabStudio'),
    load: () => import('./modules/studio/index.js').then((m) => m.studioModule),
  },
  {
    id: 'gallery',
    aside: true,
    asideButton: document.getElementById('module-tab-gallery'),
    label: () => t('tabGallery'),
    load: () => import('./modules/gallery/index.js').then((m) => m.galleryModule),
  },
];

const logoEl = document.getElementById('app-logo');
const langSwitcherEl = document.getElementById('lang-switcher');

// mesmo SVG do logo do header vira o favicon — mesma composição gerada
// (seed nova a cada carregamento/troca de módulo), só reaproveitada como
// imagem da aba também. SVG cru como data URI: navegador moderno já lê
// favicon em SVG direto, sem precisar converter pra PNG/canvas.
// Grade muda com o módulo ativo (2x2 no Azulejo, 3x3 no Mosaico) — mesmo
// tamanho em pixels sempre (ver LOGO_ICON_SIZE em dynamicLogo.js), só a
// densidade da grade sinaliza qual dos dois tá aberto.
let currentModuleId = null;

// o logo de cada aba (o do topo e os do menu de modos usam o mesmo)
function logoSvgFor(id) {
  // Som: 3 barrinhas de espectrômetro; Objeto: cubo mágico 2×2 girando as
  // camadas; Ilusão, Textura, Gradiente, Fontes e Galeria têm desenho próprio; as outras
  // sorteiam uma grade de formas (3×3 no Mosaico, 2×2 nas demais)
  if (id === 'sound') return renderSoundLogo();
  if (id === 'object') return renderObjectLogo();
  if (id === 'illusion') return renderIllusionLogo();
  if (id === 'texture') return renderTextureLogo();
  if (id === 'studio') return renderStudioLogo();
  if (id === 'camera') return renderCameraLogo();
  if (id === 'gradient') return renderGradientLogo();
  if (id === 'data') return renderDataLogo();
  if (id === 'type') return renderTypeLogo();
  if (id === 'gallery') return renderGalleryLogo();
  if (id === 'video') return renderMirrorLogo();
  return renderDynamicLogo(id === 'mosaic' ? 3 : 2);
}

let lastLogoSvg = '';
function updateLogoAndFavicon(moduleId) {
  if (moduleId) currentModuleId = moduleId;
  const logoSvg = logoSvgFor(currentModuleId);
  // os intervalos chamam isto várias vezes por segundo; só mexe no DOM
  // (logo e favicon) quando o desenho mudou de verdade
  if (logoSvg === lastLogoSvg) return;
  lastLogoSvg = logoSvg;
  logoEl.innerHTML = logoSvg;

  // troca o <link> inteiro (tira o antigo, bota um novo) em vez de só
  // mudar o href do que já existe — alguns navegadores (esp. Chrome) não
  // refazem o ícone da aba se só o href muda, mas sempre pegam um <link>
  // novo inserido no <head>.
  document.querySelectorAll('link[rel="icon"]').forEach((el) => el.remove());
  const faviconEl = document.createElement('link');
  faviconEl.rel = 'icon';
  faviconEl.type = 'image/svg+xml';
  faviconEl.href = `data:image/svg+xml,${encodeURIComponent(logoSvg)}`;
  document.head.appendChild(faviconEl);
}

// os dois relógios abaixo só fazem trabalho com a aba do NAVEGADOR
// visível — em segundo plano (outra aba, janela minimizada) regenerar
// SVG+favicon a cada 198ms era CPU/bateria jogada fora sem ninguém ver.
const pageVisible = () => document.visibilityState !== 'hidden';

// logo/favicon regeneram sozinhos enquanto a aba Espelho (id 'video') está
// ativa — nas outras abas o logo continua do jeito de sempre (só muda ao
// trocar de módulo/aba, nunca sozinho). renderDynamicLogo já sorteia uma
// seed nova a cada chamada (ver ui/dynamicLogo.js), então só precisa ser
// chamado nesse intervalo; moduleId omitido reaproveita currentModuleId
// (não muda o tamanho da grade, só gera outra composição).
setInterval(() => {
  if (currentModuleId !== 'video' || !pageVisible()) return;
  updateLogoAndFavicon();
}, 1000);

// Som troca num ritmo próprio — 1s dava um "pulo" esquisito, mas rápido
// demais (a primeira tentativa, 140ms) ficou caótico com 3 barras
// independentes. Agora é uma onda de verdade (ver soundLogoPhase em
// dynamicLogo.js), então o movimento em si já é ordeiro — esse intervalo só
// controla a velocidade que ela desliza, não pulos aleatórios.
setInterval(() => {
  if (currentModuleId !== 'sound' || !pageVisible()) return;
  updateLogoAndFavicon();
}, 198);

// Ilusão: os quadrados giram; Textura: a retícula respira; Gradiente: a
// mancha passeia pela grade
setInterval(() => {
  if (currentModuleId !== 'illusion' || !pageVisible()) return;
  updateLogoAndFavicon();
}, 120);
setInterval(() => {
  if (currentModuleId !== 'texture' || !pageVisible()) return;
  updateLogoAndFavicon();
}, 140);

setInterval(() => {
  if (currentModuleId !== 'studio' || !pageVisible()) return;
  updateLogoAndFavicon();
}, 140);

setInterval(() => {
  if (currentModuleId !== 'camera' || !pageVisible()) return;
  updateLogoAndFavicon();
}, 140);

setInterval(() => {
  if (currentModuleId !== 'gradient' || !pageVisible()) return;
  updateLogoAndFavicon();
}, 120);

setInterval(() => {
  if (currentModuleId !== 'data' || !pageVisible()) return;
  updateLogoAndFavicon();
}, 130);

// Objeto: o cubinho do logo gira uma camada por vez (6 quadros por giro)
setInterval(() => {
  if (currentModuleId !== 'object' || !pageVisible()) return;
  updateLogoAndFavicon();
}, 110);

const nameTab = () => {
  document.title = pick(['Kata: gerador de padrões, dither e arte geométrica', 'Kata: pattern, dither and geometric art generator']);
  const h = document.querySelector('h1.visually-hidden');
  if (h) h.textContent = document.title;
};
// o título em português do HTML é o que a busca indexa pra este endereço (o robô
// navega em inglês); a versão em inglês mora em /en/
if (readStoredLang()) nameTab(); // já escolheu um idioma: não é robô
for (const e of ['pointerdown', 'keydown']) window.addEventListener(e, nameTab, { once: true, capture: true }); // mexeu: é gente
if (/[?&]lang=/.test(location.search)) {
  history.replaceState(history.state, '', location.pathname + location.hash); // já anotado (core/i18n.js)
}
onLangChange(nameTab);

// botão do Studio: junta o que as outras abas fazem, então fica fora da grade
const studioButton = document.getElementById('module-tab-studio');
studioButton.innerHTML = '<span class="studio-ico" aria-hidden="true"></span><span class="gallery-button-label"></span>';
const paintStudioIcon = () => (studioButton.firstElementChild.innerHTML = renderStudioLogo({ bare: true }));
function labelStudioButton() {
  studioButton.children[1].textContent = t('tabStudio');
  studioButton.setAttribute('aria-label', t('tabStudio'));
  dressTip(studioButton, t('tabStudio'));
}
paintStudioIcon();
labelStudioButton();
onLangChange(labelStudioButton);
// anima com o mouse em cima; parado, fica quieto
let studioTick = 0;
studioButton.addEventListener('pointerenter', () => (clearInterval(studioTick), (studioTick = setInterval(paintStudioIcon, 90))));
studioButton.addEventListener('pointerleave', () => clearInterval(studioTick));

// botão da Câmera: o disparador, redondo, diferente dos modos
const cameraButton = document.getElementById('module-tab-camera');
cameraButton.innerHTML = irisSvg('cam-iris', 4.6, 0, true);
cameraButton.hidden = isFigma; // o Figma não empresta a câmera a um plugin
function labelCameraButton() {
  cameraButton.setAttribute('aria-label', t('tabCamera'));
  dressTip(cameraButton, t('tabCamera'));
}
labelCameraButton();
onLangChange(labelCameraButton);

// botão da Galeria (fora da fileira de modos, ao lado do PT/EN)
const GALLERY_ICON = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M6 3h12v18l-6-5-6 5z" fill="currentColor"/></svg>';
function renderGalleryButton() {
  const b = document.getElementById('module-tab-gallery');
  b.innerHTML = GALLERY_ICON + '<span class="gallery-button-label"></span>';
  b.querySelector('span').textContent = t('tabGallery');
  b.setAttribute('aria-label', t('tabGallery'));
  dressTip(b, t('tabGallery'));
}
renderGalleryButton();
onLangChange(renderGalleryButton);

// lista de atalhos: botão "?" (só em tela com teclado) e a tecla ?
const keysButton = document.getElementById('keys-button');
const labelKeysButton = () => {
  dressTip(keysButton, shortcutsLabel());
  keysButton.setAttribute('aria-label', shortcutsLabel());
};
labelKeysButton();
onLangChange(labelKeysButton);
keysButton.addEventListener('click', openShortcuts);
listenHelpKey();
// busca geral: lupa no topo e Ctrl+K
const findButton = document.getElementById('find-button');
findButton.innerHTML = '<svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true"><path d="M10.5 4.5a6 6 0 1 0 0 12 6 6 0 0 0 0-12Zm4.5 10.5 5 5" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="square"/></svg>';
const labelFindButton = () => {
  dressTip(findButton, macKeys(`${findLabel()} (Ctrl+K)`));
  findButton.setAttribute('aria-label', findLabel());
};
labelFindButton();
onLangChange(labelFindButton);
findButton.addEventListener('click', openFind);
initWhy(document.querySelector('#app') || document.body);
initFind(() => MODULES.map((m) => ({ id: m.id, name: typeof m.label === 'function' ? m.label() : m.label, icon: logoSvgFor(m.id), words: MODE_WORDS[m.id] })));
listenRightClick();
// conta: a galeria que acompanha a pessoa entre aparelhos
const accountButton = document.getElementById('account-button');
accountButton.innerHTML = PERSON;
dressAccountButton(accountButton);
mountAccountName(accountButton);
initSettings(() => MODULES.map((m) => ({ id: m.id, name: typeof m.label === 'function' ? m.label() : m.label })));
mountSaveButton(document.getElementById('save-button'));
mountMainMenu(document.getElementById('kata-menu'), { opening: () => openOpening(), modes: () => MODULES.map((m) => ({ id: m.id, name: m.label() })) });
accountButton.addEventListener('click', openAccount);
initAccountSheet();
initAccount();

function renderLangSwitcher() {
  const before = [...langSwitcherEl.children].findIndex((b) => b.classList.contains('active'));
  langSwitcherEl.innerHTML = '';
  LANGS.forEach(([lang, short, name]) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'lang-button';
    btn.textContent = short;
    dressTip(btn, name);
    btn.setAttribute('aria-label', name);
    btn.classList.toggle('active', lang === langNow());
    btn.setAttribute('aria-pressed', String(lang === langNow()));
    btn.setAttribute('lang', lang === 'pt' ? 'pt-BR' : lang);
    btn.addEventListener('click', () => setLang(lang));
    langSwitcherEl.appendChild(btn);
  });
  const [from, to] = [before, LANGS.findIndex(([l]) => l === langNow())].map((i) => langSwitcherEl.children[i]);
  slidePill(from, to);
}

renderLangSwitcher();
onLangChange(renderLangSwitcher);

const app = document.getElementById('app');
const moduleTabsSlot = document.getElementById('module-tabs-slot');
// o aria-label do <nav> vem fixo em português no index.html
const labelModesNav = () => moduleTabsSlot.setAttribute('aria-label', t('modesMenu'));
labelModesNav();
onLangChange(labelModesNav);
const switcher = createModuleSwitcher(app, MODULES, moduleTabsSlot, {
  onActivate: (id) => {
    updateLogoAndFavicon(id);
    if (!isFigma) tabOpened(id);
    trackTab(id);
    noteTab(id);
  },
  onMark: (id) => updateLogoAndFavicon(id),
  iconFor: logoSvgFor,
  logoEl,
  panelHost: document.querySelector('.app-header'),
});
setTabNavigator((id) => switcher.activateById(id));
initDropToStudio(() => currentModuleId);
initFigmaBar(() => currentModuleId, () => { const m = MODULES.find((x) => x.id === currentModuleId); return typeof m?.label === 'function' ? m.label() : ''; });
mountPins(renderStudioLogo({ bare: true }));
dressModePanel(document.getElementById('mode-panel'), renderStudioLogo({ bare: true }), () => switcher.closeMenu());
mountAbout(document.getElementById('mode-panel'), openOpening, () => switcher.closeMenu());

// Service worker (ver sw.js): offline + cache-first do que tem ?v=. Só em
// produção — no dev (`py -m http.server`) um SW servindo do cache é
// exatamente o "navegador insiste em versão antiga" que o README já avisa,
// e o hash do build não é rodado a cada edição. Registrado depois do `load`
// pra não competir com a carga inicial pela rede.
const isLocalDev = location.hostname === 'localhost' || location.hostname === '127.0.0.1';
// o programa de computador tem o próprio aviso
if (!isDesktop && !isFigma) watchVersion();
if ('serviceWorker' in navigator && !isLocalDev && !isDesktop && !isFigma) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((err) => {
      // falhar aqui não pode derrubar o site — só perde o offline.
      console.warn('Kata: service worker não registrado', err);
    });
  });
}
