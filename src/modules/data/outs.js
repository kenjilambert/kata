// Tudo que o Dataviz sabe virar além de PNG, SVG, GIF e vídeo: papel, camadas,
// objeto 3D, página que responde ao mouse e a tabela já arrumada.
import { getLang, words } from '../../core/i18n.js';
import { createButton } from '../../ui/controls/button.js';
import { createSegmented } from '../../ui/controls/segmented.js';
import { createToggleSwitch } from '../../ui/controls/toggleSwitch.js';
import { svgTextLive, setSvgTextLive } from '../../core/letterCurves.js';
import { createSelect } from '../../ui/controls/select.js';
import { createClearVideo } from '../../ui/clearVideo.js';
import { downloadBlob } from '../../core/export.js';
import { showToast } from '../../ui/toast.js';
import { getPngChoice } from '../../core/exportSize.js';
import { PAPERS, blocksOf, csvOf, glbOf, jsonOf, pageOf, pdfOf, rgbOf, solidOf, stlOf } from './outFiles.js';

const L = {
  pt: {
    kind: 'Outros formatos', svgText: 'Texto editável no SVG', svgHint: 'Desligado, a letra sai em curva e abre igual em qualquer programa. Ligado, dá pra reescrever, mas o computador precisa ter a fonte.', page: 'Página interativa (HTML)', pdf: 'PDF pra imprimir', psd: 'Photoshop em camadas (PSD)', glb: 'Modelo 3D (GLB)', stl: 'Impressão 3D (STL)', csv: 'Tabela (CSV)', json: 'Tabela (JSON)',
    h_page: 'Um arquivo só. Abre em qualquer navegador e mostra o valor de cada peça no mouse ou no toque.', h_pdf: 'Alta resolução, centralizado na folha, com o fundo até a borda.', h_psd: 'Fundo, desenho e textos separados.',
    h_glb: 'Cada peça vira um bloco, com a altura do valor e a cor dela. Abre no Blender, Cinema 4D e Spline.', h_stl: 'Os mesmos blocos em milímetros, com base, prontos pro fatiador.', h_csv: 'Já filtrada e calculada, do jeito que está no gráfico.', h_json: 'Já filtrada e calculada, do jeito que está no gráfico.',
    paper: 'Papel', save: 'Salvar', busy: 'Montando…', fail: 'Não deu pra salvar. Tenta de novo.', light: 'Este visual é feito de luz: a altura seguiu o brilho.', l_bg: 'Fundo', l_art: 'Desenho', l_text: 'Textos', l_done: 'Com acabamento', wide: 'Largura', table: 'Ver a tabela', more: 'Mostrando as primeiras {n} de {all} linhas.',
  },
  en: {
    kind: 'Other formats', svgText: 'Editable text in the SVG', svgHint: 'Off, letters leave as curves and look the same in any app. On, you can rewrite them, but the computer needs the font.', page: 'Interactive page (HTML)', pdf: 'PDF for print', psd: 'Layered Photoshop (PSD)', glb: '3D model (GLB)', stl: '3D print (STL)', csv: 'Table (CSV)', json: 'Table (JSON)',
    h_page: 'A single file. Opens in any browser and shows each piece’s value on hover or tap.', h_pdf: 'High resolution, centered on the sheet, with the background running to the edge.', h_psd: 'Background, drawing and text on separate layers.',
    h_glb: 'Each piece becomes a block with its value as height and its own color. Opens in Blender, Cinema 4D and Spline.', h_stl: 'The same blocks in millimeters, on a base, ready for the slicer.', h_csv: 'Already filtered and calculated, as shown in the chart.', h_json: 'Already filtered and calculated, as shown in the chart.',
    paper: 'Paper', save: 'Save', busy: 'Building…', fail: 'Couldn’t save it. Try again.', light: 'This look is made of light, so height followed brightness.', l_bg: 'Background', l_art: 'Drawing', l_text: 'Text', l_done: 'With finishing', wide: 'Width', table: 'See the table', more: 'Showing the first {n} of {all} rows.',
  },
};
const tl = (k) => words(L)[k];
const breathe = () => new Promise((r) => setTimeout(r, 0));

/** Um mapa da imagem: em cada casinha, qual peça está ali. */
async function mapOf(eng, ratio) {
  const cols = Math.round(260 * Math.min(1, Math.sqrt(ratio)) + 40);
  const rows = Math.round(cols / ratio);
  const tips = [];
  const seen = new Map();
  const runs = [];
  let was = -2;
  let began = performance.now();
  const at = eng.hitGrid(cols, rows);
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const m = at(x, y);
      let id = -1;
      if (m?.tip) {
        const key = m.tip.join('\u0001');
        if (!seen.has(key)) (seen.set(key, tips.length), tips.push(m.tip.map((v) => String(v ?? ''))));
        id = seen.get(key);
      }
      if (id === was) runs[runs.length - 1]++;
      else (runs.push(id, 1), (was = id));
    }
    if (performance.now() - began > 40) (await breathe(), (began = performance.now()));
  }
  return { cols, rows, tips, runs };
}
const jpeg = (c, q = 0.94) => new Promise((r, no) => c.toBlob((b) => (b ? r(b) : no(new Error('imagem vazia'))), 'image/jpeg', q));
const dataUrl = (blob) => new Promise((r, no) => {
  const f = new FileReader();
  f.onload = () => r(f.result);
  f.onerror = () => no(f.error);
  f.readAsDataURL(blob);
});
const KINDS = ['page', 'pdf', 'psd', 'glb', 'stl', 'csv', 'json'];
let kind = 'page';
let paper = 'a3';
let picked = false; // a pessoa escolheu a folha do PDF à mão
let wide = 120;

/** Os controles que entram no fim da seção Exportar. */
export function createOuts({ eng, name, table, info, size, seconds, moving, record }) {
  let busy = false;
  const hint = document.createElement('p');
  hint.className = 'ob-net-hint';
  const papers = createSegmented({ label: tl('paper'), options: Object.keys(PAPERS).map((v) => ({ value: v, label: v.toUpperCase() })), value: paper, onChange: (v) => ((picked = true), (paper = v)) });
  const width = createSegmented({ label: tl('wide'), options: [60, 120, 180, 240].map((v) => ({ value: v, label: `${v} mm` })), value: wide, onChange: (v) => (wide = v) });
  const paint = () => {
    hint.textContent = tl('h_' + kind);
    // a mesma folha do Tamanho pra imprimir
    const sheet = String(getPngChoice()).toLowerCase();
    if (!picked && PAPERS[sheet]) papers.setValue((paper = sheet));
    papers.el.hidden = kind !== 'pdf';
    width.el.hidden = kind !== 'stl';
  };
  // peça de luz não tem contorno: a imagem vira uma cidade de blocos
  async function solids() {
    const s = eng.solids();
    if (s.list.length) return s;
    const [w, h] = size(150);
    const bg = info().bg;
    const d = (await eng.still(w, h)).getContext('2d').getImageData(0, 0, w, h).data;
    const lum = (r, g, b) => (r * 0.299 + g * 0.587 + b * 0.114) / 255;
    const ground = lum(...rgbOf(bg).map((v) => v * 255));
    const list = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const [r, g, b] = d.subarray((y * w + x) * 4);
      const z = Math.abs(lum(r, g, b) - ground);
      if (z > 0.035) list.push({ p: [[x, y], [x + 1, y], [x + 1, y + 1], [x, y + 1]], z: Math.min(1, z * 1.2), color: '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('') });
    }
    showToast(tl('light'));
    return { list, W: w, H: h, bg };
  }
  const make = {
    async page() {
      const { ratio, bg, fg, title, sub, source } = info();
      const c = await eng.still(...size(2400));
      return [new Blob([pageOf({ title, sub, source, ratio, bg, fg, img: await dataUrl(await jpeg(c, 0.92)), map: await mapOf(eng, ratio), table: table(), lang: getLang(), words: { table: tl('table'), more: tl('more') } })], { type: 'text/html' }), 'html'];
    },
    async pdf() {
      // 300 pontos por polegada até onde o navegador aguenta
      const c = await eng.still(...size(Math.min(8192, Math.round((PAPERS[paper][1] / 25.4) * 300))));
      return [pdfOf({ jpg: new Uint8Array(await (await jpeg(c, 0.95)).arrayBuffer()), w: c.width, h: c.height, paper, rgb: rgbOf(info().bg) }), 'pdf'];
    },
    async psd() {
      const [{ createPsd }, [w, h]] = [await import('../../core/psd.js'), size(3000)];
      const file = createPsd(w, h, 300);
      const px = (c) => c.getContext('2d').getImageData(0, 0, w, h).data;
      const ground = document.createElement('canvas');
      ((ground.width = w), (ground.height = h));
      const g = ground.getContext('2d');
      g.fillStyle = info().bg;
      g.fillRect(0, 0, w, h);
      file.add({ name: tl('l_bg'), data: px(ground) });
      file.add({ name: tl('l_art'), data: px(await eng.still(w, h, { clear: true, only: 'art' })) });
      await breathe();
      file.add({ name: tl('l_text'), data: px(await eng.still(w, h, { clear: true, only: 'text' })) });
      const flat = px(await eng.still(w, h));
      if (eng.dressed()) file.add({ name: tl('l_done'), data: flat });
      return [file.finish(flat), 'psd'];
    },
    async glb() {
      return [glbOf(solidOf(blocksOf(await solids(), { wide: 2 }))), 'glb'];
    },
    async stl() {
      return [stlOf(solidOf(blocksOf(await solids(), { wide, base: 2 }))), 'stl'];
    },
    csv: async () => [new Blob([csvOf(table())], { type: 'text/csv;charset=utf-8' }), 'csv'],
    json: async () => [new Blob([jsonOf(table())], { type: 'application/json' }), 'json'],
  };
  const go = createButton({
    label: tl('save'),
    onClick: async () => {
      if (busy || eng.isBusy()) return;
      busy = true;
      const text = go.el.querySelector('.control-button-label');
      text.textContent = tl('busy');
      await new Promise((r) => setTimeout(r, 30));
      try {
        const got = await make[kind]();
        downloadBlob(got[0], `${name()}.${got[1]}`);
      } catch (err) {
        console.error(err);
        showToast(tl('fail'), { kind: 'error' });
      } finally {
        busy = false;
        text.textContent = tl('save');
      }
    },
  });
  go.el.classList.add('da-out');
  const pick = createSelect({ label: tl('kind'), value: kind, options: KINDS.map((v) => ({ value: v, label: tl(v) })), onChange: (v) => ((kind = v), paint()) });
  const live = createToggleSwitch({ label: tl('svgText'), value: svgTextLive(), onChange: setSvgTextLive });
  const about = document.createElement('p');
  about.className = 'ob-net-hint';
  about.textContent = tl('svgHint');
  paint();
  return [live.el, about, pick.el, hint, papers.el, width.el, go.el, ...createClearVideo({ name, seconds, loops: moving, locked: () => eng.isBusy(), run: record })];
}
