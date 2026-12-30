// O painel do Scan 3D: de onde vem, como aparece, cores e movimento.
import { words, dateLang } from '../../core/i18n.js';
import { SCAN_FILES } from '../../core/scanFile.js';

const L = {
  pt: {
    kind: 'O que é', k_rubik: 'Quebra-cabeça', k_grow: 'Estrutura', k_marks: 'Símbolos', k_hatch: 'Hachuras', k_figures: 'Figuras', k_pipes: 'Canos', k_scan: 'Scan 3D', k_obj: 'Modelo',
    open: 'Abrir scan ou modelo 3D', live: 'Escanear em pontos (sensor 3D)', byCam: 'Escanear o cômodo (câmera)', keep: 'Baixar este scan em GLB', room: 'Voltar pra sala de exemplo',
    front: 'Esconder as paredes da frente', startTitle: 'Use o seu scan', startNote: 'A sala da imagem é só um exemplo.', startCam: 'Escanear o cômodo', startLive: 'Escanear em pontos', startOpen: 'Abrir arquivo', startHow: 'Como escanear', startSample: 'Ficar com o exemplo',
    how1: 'iPhone com LiDAR: escaneie no Scaniverse ou no Polycam, exporte em GLB ou PLY e abra aqui. O navegador do iPhone não dá acesso ao LiDAR, por isso ele passa por um app.',
    how2: 'Sem app: abra o Kata no celular, escolha Objeto, Scan 3D e Escanear o cômodo. A câmera mede as paredes e fotografa tudo. Os móveis ficam planos nas paredes.',
    room_sensor: 'O Kata precisa do sensor de movimento do celular. Libere o acesso no navegador e tente de novo.', now: 'Aberto', reading: 'Lendo o scan…',
    openHint: 'Escaneie um lugar com Polycam, Scaniverse ou outro app, exporte em GLB e abra aqui. Também lê PLY, SPZ, SPLAT, OBJ, STL, XYZ e ZIP. O arquivo não sai do seu aparelho.',
    
    look: 'Aparência', skin: 'Superfície', points: 'Pontos', tiles: 'Ladrilhos', blocks: 'Blocos',
    shape: 'Forma', n: 'Quantos pontos', size: 'Tamanho', vary: 'Tamanho varia', res: 'Blocos por lado', cell: 'Tamanho do dither', scatter: 'Espalha',
    slice: 'Fatias', slices: 'Quantas fatias', cut: 'Altura que aparece', cutLow: 'de', cutHigh: 'até', cutHint: 'Baixe o fim da barra pra tirar o teto e olhar o lugar por dentro.',
    colors: 'Cores do scan', from: 'De onde vem a cor', photo: 'Scan no tema', real: 'Scan original', height: 'Altura', light: 'Luz',
    contrast: 'Contraste', dither: 'Mistura das cores', noColor: 'Este arquivo veio sem cor. As cores saem da altura.',
    moving: 'Movimento do scan', sweep: 'Varredura', wave: 'Ondular', waveAmount: 'Força da onda', pace: 'Velocidade', still: 'Ligue o movimento pra usar a varredura e a onda.',
    scan_bad: 'Não deu pra ler este arquivo. Tente exportar em GLB.', scan_empty: 'Este arquivo não tem malha nem pontos.', scan_packed: 'Este GLB está comprimido (Draco). Exporte sem compressão e abra de novo.', scan_missing: 'Faltou um arquivo do scan. Escolha o .gltf junto com o .bin e as imagens.', scan_big: 'Este scan passa de 400 MB. Exporte uma versão mais leve.', scan_other: 'Este formato ainda não abre. Exporte em GLB, PLY ou OBJ.',
    live_no: 'A câmera 3D não abriu neste celular.', live_empty: 'Quase nada foi escaneado. Ande devagar, apontando pras paredes e objetos.', live_go: 'Ande devagar pelo lugar', live_done: 'Pronto', live_points: 'pontos',
  },
  en: {
    kind: 'What it is', k_rubik: 'Puzzle', k_grow: 'Structure', k_marks: 'Symbols', k_hatch: 'Hatching', k_figures: 'Figures', k_pipes: 'Pipes', k_scan: '3D scan', k_obj: 'Model',
    open: 'Open a scan or 3D model', live: 'Scan as points (3D sensor)', byCam: 'Scan the room (camera)', keep: 'Download this scan as GLB', room: 'Back to the sample room',
    front: 'Hide the front walls', startTitle: 'Use your own scan', startNote: 'The room in the picture is only a sample.', startCam: 'Scan the room', startLive: 'Scan as points', startOpen: 'Open a file', startHow: 'How to scan', startSample: 'Keep the sample',
    how1: 'iPhone with LiDAR: scan with Scaniverse or Polycam, export as GLB or PLY and open it here. The iPhone browser gives no access to LiDAR, so it goes through an app.',
    how2: 'No app: open Kata on the phone, choose Object, 3D scan and Scan the room. The camera measures the walls and photographs everything. Furniture stays flat on the walls.',
    room_sensor: 'Kata needs the phone’s motion sensor. Allow access in the browser and try again.', now: 'Open now', reading: 'Reading the scan…',
    openHint: 'Scan a place with Polycam, Scaniverse or another app, export as GLB and open it here. PLY, SPZ, SPLAT, OBJ, STL, XYZ and ZIP work too. The file never leaves your device.',
    
    look: 'Look', skin: 'Surface', points: 'Points', tiles: 'Laid tiles', blocks: 'Voxels',
    shape: 'Shape', n: 'How many points', size: 'Size', vary: 'Size varies', res: 'Voxels per side', cell: 'Dither size', scatter: 'Scatter',
    slice: 'Slices', slices: 'How many slices', cut: 'Visible height', cutLow: 'from', cutHigh: 'to', cutHint: 'Lower the end of the bar to take the ceiling off and look inside.',
    colors: 'Scan colors', from: 'Color comes from', photo: 'Scan, themed', real: 'Scan, original', height: 'Height', light: 'Light',
    contrast: 'Contrast', dither: 'Color blend', noColor: 'This file came with no color. Colors come from height.',
    moving: 'Scan motion', sweep: 'Scan sweep', wave: 'Ripple', waveAmount: 'Ripple strength', pace: 'Speed', still: 'Turn motion on to use the sweep and the ripple.',
    scan_bad: 'Couldn’t read this file. Try exporting as GLB.', scan_empty: 'This file has no mesh and no points.', scan_packed: 'This GLB is compressed (Draco). Export it with no compression and open it again.', scan_missing: 'A file from the scan is missing. Pick the .gltf together with the .bin and the images.', scan_big: 'This scan is over 400 MB. Export a lighter version.', scan_other: 'This format doesn’t open yet. Export as GLB, PLY or OBJ.',
    live_no: 'The 3D camera didn’t open on this phone.', live_empty: 'Almost nothing was scanned. Walk slowly, pointing at walls and objects.', live_go: 'Walk slowly around the place', live_done: 'Done', live_points: 'points',
  },
};
export const scanWord = (k) => words(L)[k];

/** o seletor de arquivos: um só, usado pelo painel e pelo cartão de entrada. */
export function scanPicker(onFiles) {
  const pickFile = document.createElement('input');
  pickFile.type = 'file';
  pickFile.multiple = true;
  // no celular a lista de tipos escondia o .glb e o .ply
  if (!matchMedia('(pointer: coarse)').matches) pickFile.accept = '.glb,.gltf,.bin,.ply,.splat,.spz,.zip,.obj,.mtl,.stl,.xyz,.pts,.png,.jpg,.jpeg,.webp';
  pickFile.hidden = true;
  pickFile.addEventListener('change', () => {
    const list = [...(pickFile.files || [])];
    pickFile.value = '';
    if (list.length) onFiles(list);
  });
  return pickFile;
}

/** o começo da seção Forma: escanear, abrir, salvar, voltar pra sala. */
export function scanSource({ S, h, engine, onOpen, onLive, onCam, onKeep, onRoom, canLive, canCam, canKeep }) {
  const w = scanWord;
  const mine = engine.scanInfo();
  const els = [];
  if (canCam) els.push(h.button(w('byCam'), onCam));
  if (canLive) els.push(h.button(w('live'), onLive));
  els.push(h.button(w('open'), onOpen));
  if (S.shape === 'scan' && mine.own) {
    els.push(h.hint(`${w('now')}: ${mine.name}`));
    if (canKeep) els.push(h.button(w('keep'), onKeep));
    els.push(h.button(w('room'), onRoom));
  }
  els.push(h.hint(w('openHint')));
  return els;
}
/** o cartão em cima da sala de exemplo: de onde vem o scan da pessoa. */
export function scanStart({ canCam, canLive, onCam, onLive, onOpen, onSample }) {
  const w = scanWord;
  const el = Object.assign(document.createElement('section'), { className: 'sc-start' });
  el.setAttribute('aria-label', w('startTitle'));
  const make = (tag, cls, text) => Object.assign(document.createElement(tag), { className: cls, textContent: text });
  const row = make('div', 'sc-row', '');
  const btn = (text, on, main) => {
    const b = make('button', main ? 'is-main' : '', text);
    b.type = 'button';
    b.addEventListener('click', on);
    return b;
  };
  const how = make('div', 'sc-how', '');
  how.append(make('p', '', w('how1')), make('p', '', w('how2')));
  how.hidden = true;
  const more = btn(w('startHow'), () => ((how.hidden = !how.hidden), more.setAttribute('aria-expanded', String(!how.hidden))));
  more.setAttribute('aria-expanded', 'false');
  if (canCam) row.append(btn(w('startCam'), onCam, true));
  if (canLive) row.append(btn(w('startLive'), onLive));
  row.append(btn(w('startOpen'), onOpen, !canCam), more, btn(w('startSample'), onSample));
  // mexer no cartão não gira a peça embaixo dele
  for (const t of ['pointerdown', 'wheel', 'touchstart']) el.addEventListener(t, (e) => e.stopPropagation(), { passive: true });
  el.append(make('b', '', w('startTitle')), make('span', 'sc-note', w('startNote')), row, how);
  return el;
}
export const isScanFile = (f) => SCAN_FILES.test(f.name);

/** as três seções do scan: como aparece, cores e movimento. */
export function scanSections({ S, h, engine, still, rebuild }) {
  const w = scanWord;
  const info = engine.scanInfo();
  const looks = ['skin', 'points', 'tiles', 'blocks'].filter((k) => (k !== 'skin' || info.mesh) && (k !== 'tiles' || info.normals));
  const pct = (v) => `${v}%`;
  const of = (key, name, min, max, step, o = {}) => h.slider(key, min, max, step, { label: w(name), structural: false, ...o });
  const look = [h.seg('scanLook', looks.map((k) => ({ value: k, label: w(k) })), { label: w('look'), after: rebuild })];
  if (S.scanLook === 'skin' && info.mesh) look.push(of('scanCell', 'cell', 1, 14, 1, { fmt: (v) => `${v}px` }));
  else if (S.scanLook === 'blocks') look.push(of('scanRes', 'res', 8, 90, 1, { structural: true }), h.icon('scanShape', w('shape')), of('scanSize', 'size', 20, 120, 1, { fmt: pct, scale: 100 }), of('scanVary', 'vary', 0, 100, 1, { fmt: pct, scale: 100 }));
  else look.push(h.icon('scanShape', w('shape')), of('scanN', 'n', 1, 200, 1, { fmt: (v) => (v * 1000).toLocaleString(dateLang()), soft: true }), of('scanSize', 'size', 20, 500, 1, { fmt: pct, scale: 100, soft: true }), of('scanVary', 'vary', 0, 200, 1, { fmt: pct, scale: 100 }));
  if (S.scanLook !== 'skin') look.push(of('scanScatter', 'scatter', 0, 200, 1, { fmt: pct, scale: 100, soft: true }));
  look.push(h.span('scanLow', 'scanHigh', w('cut'), w('cutLow'), w('cutHigh')), h.hint(w('cutHint')), ...(info.own && info.normals ? [h.toggle('scanFront', w('front'))] : []), h.toggle('scanSliceOn', w('slice'), rebuild));
  if (S.scanSliceOn) look.push(of('scanSlices', 'slices', 3, 120, 1));
  const color = [h.seg('scanColor', (info.color ? ['photo', 'real', 'height', 'light'] : ['height', 'light']).map((k) => ({ value: k, label: w(k) })), { label: w('from'), value: info.color ? S.scanColor : S.scanColor === 'light' ? 'light' : 'height', after: rebuild })];
  if (!info.color) color.push(h.hint(w('noColor')));
  if (info.color && ['photo', 'real'].includes(S.scanColor)) color.push(of('scanContrast', 'contrast', 20, 300, 1, { fmt: pct, scale: 100 }));
  if (S.scanColor !== 'real' || !info.color) color.push(of('scanDither', 'dither', 0, 100, 1, { fmt: pct, scale: 100 }));
  const move = still ? [h.hint(w('still'))] : [h.toggle('scanSweep', w('sweep'), rebuild), h.toggle('scanWaveOn', w('wave'), rebuild)];
  if (!still && S.scanWaveOn) move.push(of('scanWave', 'waveAmount', 5, 200, 1, { fmt: pct, scale: 100 }));
  if (!still && (S.scanWaveOn || S.scanSweep)) move.push(of('scanPace', 'pace', 20, 400, 5, { fmt: (v) => `${v / 100}×`, scale: 100, soft: true }));
  return [
    [w('look'), look, 'scan-look'],
    [w('colors'), color, 'scan-color'],
    [w('moving'), move, 'scan-move'],
  ];
}
