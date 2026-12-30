// "Material pra 3D": a arte vira cor, relevo, altura, aspereza, metal e sombra
// dos vãos, com a prévia na luz, pra abrir no Blender, Unity, Unreal ou Godot.
import { getLang, words } from '../core/i18n.js';
import { createSlider } from './controls/slider.js';
import { createSegmented } from './controls/segmented.js';
import { createToggleSwitch } from './controls/toggleSwitch.js';
import { createButton } from './controls/button.js';
import { downloadBlob } from '../core/export.js';
import { heavy, pixelsOf, canvasOf } from '../core/heavy.js';
import { MATERIAL, mainInks } from '../core/material.js';
import { showToast } from './toast.js';
import { offDialog } from './offDialog.js';
import { materialView } from './materialView.js';

const L = {
  pt: {
    title: 'Material pra 3D', close: 'Fechar', wait: 'Lendo a imagem', form: 'Prévia em', ball: 'Bola', cube: 'Cubo', wall: 'Parede', see: 'O que mostrar', all: 'Pronto', color: 'Cor', normal: 'Normal', height: 'Height', rough: 'Roughness', metal: 'Metallic', ao: 'AO',
    tip: 'O mouse leva a luz. Arraste pra girar.', tipTouch: 'Arraste pra girar e mudar a luz.', repeat: 'Repetições na prévia',
    from: 'A altura vem de', light: 'Luz', ink: 'Cores', inkH: 'Altura desta cor', amt: 'Força do normal', soft: 'Suavizar bordas', crisp: 'Contraste do height', detail: 'Detalhe miúdo', invert: 'Inverter altura',
    roughAmt: 'Roughness', roughBy: 'Roughness muda com a altura', metalIn: 'Onde é metal', none: 'Nada', every: 'Tudo', high: 'No alto', low: 'No baixo', cut: 'Altura do corte', aoAmt: 'Ambient occlusion',
    seam: 'Emenda', as: 'Já é seamless', sew: 'Costurar', mirror: 'Espelhar', no: 'Não repete', seamHint: { as: 'O desenho já continua de um lado pro outro.', sew: 'Junta as bordas onde elas são mais parecidas.', mirror: 'Espelha a imagem em cada lado, sem emenda visível.', no: 'Uma peça só, sem repetir.' },
    app: 'Vai abrir em', gl: 'Blender, Unity, Godot', dx: 'Unreal, 3ds Max', size: 'Tamanho', glb: 'Baixar .glb', zip: 'Baixar imagens (.zip)', busy: 'Montando', files: 'O .glb abre pronto no Blender. O .zip traz cada imagem separada, com a altura em 16 bits.',
    done: 'Material salvo', fail: 'Não deu pra montar o material. Tente um tamanho menor.', noGl: 'Este navegador não mostra a prévia em 3D, mas os arquivos saem iguais.',
    readme: 'Material feito no Kata, kata.kenjilambert.com\n\nBaseColor: cor. No programa 3D, use como sRGB.\nNormal: relevo ({gl}). Use como Non-Color.\nHeight: altura, 16 bits. Non-Color. Pro Displacement, comece em 0.02.\nRoughness: Non-Color.\nMetallic: Non-Color.\nAO: sombra dos vãos. Non-Color.\n\nUse como quiser, em trabalho pago também.\n',
  },
  en: {
    title: '3D material', close: 'Close', wait: 'Reading the image', form: 'Preview on', ball: 'Ball', cube: 'Cube', wall: 'Wall', see: 'Show', all: 'Finished', color: 'Color', normal: 'Normal', height: 'Height', rough: 'Roughness', metal: 'Metallic', ao: 'AO',
    tip: 'The mouse moves the light. Drag to rotate.', tipTouch: 'Drag to rotate and move the light.', repeat: 'Repeats in the preview',
    from: 'Height comes from', light: 'Light', ink: 'Colors', inkH: 'Height of this color', amt: 'Normal strength', soft: 'Smooth edges', crisp: 'Height contrast', detail: 'Fine detail', invert: 'Invert height',
    roughAmt: 'Roughness', roughBy: 'Roughness follows height', metalIn: 'Where it is metal', none: 'None', every: 'All', high: 'High parts', low: 'Low parts', cut: 'Cut height', aoAmt: 'Ambient occlusion',
    seam: 'Seam', as: 'Already seamless', sew: 'Blend edges', mirror: 'Mirror', no: 'No repeat', seamHint: { as: 'The drawing already carries on from side to side.', sew: 'Joins the edges where they look most alike.', mirror: 'Mirrors the image on each side, with no visible seam.', no: 'A single piece, no repeating.' },
    app: 'It will open in', gl: 'Blender, Unity, Godot', dx: 'Unreal, 3ds Max', size: 'Size', glb: 'Download .glb', zip: 'Download images (.zip)', busy: 'Building', files: 'The .glb opens ready in Blender. The .zip has each image on its own, with 16-bit height.',
    done: 'Material saved', fail: "Couldn't build the material. Try a smaller size.", noGl: "This browser can't show the 3D preview, but the files come out the same.",
    readme: 'Material made in Kata, kata.kenjilambert.com\n\nBaseColor: color. Use as sRGB in your 3D app.\nNormal: relief ({gl}). Use as Non-Color.\nHeight: 16-bit height. Non-Color. For Displacement, start at 0.02.\nRoughness: Non-Color.\nMetallic: Non-Color.\nAO: shadow in the gaps. Non-Color.\n\nUse it however you like, paid work included.\n',
  },
};
const tl = (k) => words(L)[k];
const make = (tag, cls = '', ...kids) => {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (tag === 'button') el.type = 'button';
  el.append(...kids);
  return el;
};
const SEE = 512;
// o que a pessoa ajustou vale na próxima arte também
const kept = { ...MATERIAL, form: 'ball', see: 'all', repeat: 2, size: 2048, seam: '', from: '' };

/** A arte já continua de um lado pro outro? Compara o salto da borda com o salto comum. */
export function tiles({ data, w, h }) {
  const jump = (a, b) => Math.abs(data[a] - data[b]) + Math.abs(data[a + 1] - data[b + 1]) + Math.abs(data[a + 2] - data[b + 2]);
  let edge = 0, common = 0;
  for (let y = 0; y < h; y++) {
    edge += jump(y * w * 4, (y * w + w - 1) * 4) / h;
    common += jump(y * w * 4, (y * w + 1) * 4) / h;
    common += jump((y * w + w - 2) * 4, (y * w + w - 1) * 4) / h;
  }
  for (let x = 0; x < w; x++) {
    edge += jump(x * 4, ((h - 1) * w + x) * 4) / w;
    common += jump(x * 4, (w + x) * 4) / w;
    common += jump(((h - 2) * w + x) * 4, ((h - 1) * w + x) * 4) / w;
  }
  return edge < 24 + common * 1.5;
}

/** A arte com a emenda resolvida. */
async function seamed(img, how) {
  if (how === 'sew') return heavy('seamless', { ...img, data: img.data.slice() }, { mode: 'cut', over: 0.2, soft: 0.1 });
  if (how !== 'mirror') return img;
  const src = canvasOf(img);
  const c = make('canvas');
  [c.width, c.height] = [img.w, img.h];
  const x = c.getContext('2d');
  for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
    x.setTransform(a ? -0.5 : 0.5, 0, 0, b ? -0.5 : 0.5, a * img.w, b * img.h);
    x.drawImage(src, 0, 0);
  }
  return { data: x.getImageData(0, 0, img.w, img.h).data, w: img.w, h: img.h };
}

/** art(lado) devolve o PNG da arte no tamanho pedido. */
export async function openMaterial(art) {
  document.querySelector('dialog.mt-dialog')?.close();
  const O = { ...kept, inks: [] };
  const d = make('dialog', 'mt-dialog');
  d.setAttribute('aria-label', tl('title'));
  const canvas = make('canvas', 'mt-canvas');
  const note = make('p', 'mt-note', tl('wait'));
  const x = make('button', 'mt-close', '×');
  x.setAttribute('aria-label', tl('close'));
  x.addEventListener('click', () => d.close());
  const panel = make('div', 'mt-panel');
  const stage = make('div', 'mt-stage', canvas, note);
  d.append(make('div', 'mt-head', make('h2', '', tl('title')), x), stage, panel);
  let view = null;
  let raw = null; // a arte, pequena
  let img = null; // com a emenda
  let shut = false;
  d.addEventListener('click', (e) => offDialog(e, d) && d.close());
  d.addEventListener('close', () => ((shut = true), view?.destroy(), Object.assign(kept, { ...O, inks: [], from: '', seam: '' }), d.remove()));
  document.body.append(d);
  d.showModal();
  view = materialView(canvas);

  // só a última mexida conta: a conta velha não atrasa a nova
  let busy = false;
  let again = false;
  async function refresh(edge) {
    if (edge) img = null;
    if (busy) return void (again = true);
    busy = true;
    try {
      do {
        again = false;
        if (!img) img = await seamed(raw, O.seam);
        const m = await heavy('material', { ...img, data: img.data.slice() }, opts());
        if (shut) return;
        view?.maps(img, m);
        look();
      } while (again || !img);
    } catch (err) {
      console.error('Material:', err);
    } finally {
      busy = false;
    }
  }
  const opts = (big) => {
    const o = Object.fromEntries(Object.keys(MATERIAL).map((k) => [k, O[k]]));
    // a prévia é sempre desenhada do mesmo jeito: o verde virado é só no arquivo
    return { ...o, wrap: O.seam !== 'no', flip: big ? O.flip : false };
  };
  // mapa plano não gira nem tem bola: a dica e os botões da prévia só aparecem no Pronto
  const look = () => (note.classList.toggle('is-flat', !!view && O.see !== 'all'), view?.look({ form: O.form, see: O.see, repeat: O.seam === 'no' ? 1 : O.repeat }));

  const range = (k, label, min, max, unit, center) => createSlider({ label, min, max, step: 1, value: O[k], defaultValue: MATERIAL[k], ...(center ? { center } : {}), formatValue: (v) => v + unit, onChange: (v) => ((O[k] = v), refresh()) }).el;
  const pick = (k, label, list, then) => createSegmented({ label, options: list.map(([value, name]) => ({ value, label: name })), value: O[k], onChange: (v) => ((O[k] = v), then ? then() : refresh()) }).el;
  const block = (...kids) => make('section', 'mt-block', ...kids);
  function paint() {
    const top = panel.scrollTop;
    const inks = O.inks.map((ink) => {
      const s = createSlider({ label: tl('inkH'), min: 0, max: 100, step: 1, value: ink.h, formatValue: (v) => v + '%', onChange: (v) => ((ink.h = v), refresh()) }).el;
      const chip = make('i', 'mt-chip');
      chip.style.background = ink.color;
      return make('div', 'mt-ink', chip, s);
    });
    const hint = make('p', 'ob-net-hint', tl('seamHint')[O.seam]);
    panel.replaceChildren(
      block(
        pick('see', tl('see'), ['all', 'color', 'normal', 'height', 'rough', 'metal', 'ao'].map((k) => [k, tl(k)]), () => (look(), paint())),
        ...(O.see !== 'all' ? [] : [pick('form', tl('form'), [['ball', tl('ball')], ['cube', tl('cube')], ['wall', tl('wall')]], look)]),
        ...(O.seam === 'no' || O.see !== 'all' ? [] : [createSlider({ label: tl('repeat'), min: 1, max: 8, step: 1, value: O.repeat, formatValue: (v) => v + '×', onChange: (v) => ((O.repeat = v), look()) }).el])
      ),
      block(
        pick('from', tl('from'), [['light', tl('light')], ['ink', tl('ink')]], () => (paint(), refresh())),
        ...(O.from === 'ink' ? inks : []),
        range('amt', tl('amt'), 0, 400, '%'),
        range('soft', tl('soft'), 0, 100, '%'),
        range('crisp', tl('crisp'), 0, 100, '%'),
        range('detail', tl('detail'), 0, 300, '%'),
        createToggleSwitch({ label: tl('invert'), value: O.invert, onChange: (v) => ((O.invert = v), refresh()) }).el
      ),
      block(
        range('rough', tl('roughAmt'), 0, 100, '%'),
        range('roughBy', tl('roughBy'), -100, 100, '%'),
        pick('metal', tl('metalIn'), [['none', tl('none')], ['all', tl('every')], ['high', tl('high')], ['low', tl('low')]], () => (paint(), refresh())),
        ...(O.metal === 'high' || O.metal === 'low' ? [range('metalCut', tl('cut'), 0, 100, '%')] : []),
        range('ao', tl('aoAmt'), 0, 100, '%')
      ),
      block(
        pick('seam', tl('seam'), ['as', 'sew', 'mirror', 'no'].map((k) => [k, tl(k)]), () => (paint(), refresh(true))),
        hint,
        createSegmented({ label: tl('app'), options: [['gl', tl('gl')], ['dx', tl('dx')]].map(([value, label]) => ({ value, label })), value: O.flip ? 'dx' : 'gl', onChange: (v) => (O.flip = v === 'dx') }).el,
        createSegmented({ label: tl('size'), options: [1024, 2048, ...(matchMedia('(pointer: coarse)').matches ? [] : [4096])].map((v) => ({ value: v, label: String(v) })), value: O.size, onChange: (v) => (O.size = v) }).el
      ),
      foot
    );
    panel.scrollTop = top;
  }

  // ---- arquivos ----
  let saving = false;
  async function save(kind, b) {
    if (saving || !raw) return;
    saving = true;
    const lab = b.querySelector('.control-button-label');
    const name = lab.textContent;
    lab.textContent = tl('busy');
    try {
      const big = await seamed(await pixelsOf(await art(O.size), O.size), O.seam);
      const png = (data) => new Promise((ok, no) => canvasOf({ data, w: big.w, h: big.h }).toBlob((v) => (v ? ok(v) : no(new Error('png'))), 'image/png'));
      for (let i = 3; i < big.data.length; i += 4) big.data[i] = 255;
      const F = await import('../core/materialFiles.js');
      // o .glb é sempre OpenGL: é a regra do formato
      const m = await heavy('material', { ...big, data: big.data.slice() }, { ...opts(true), flip: kind === 'zip' && O.flip });
      const [color, normal] = await Promise.all([png(big.data), png(m.normal)]);
      if (kind === 'glb') downloadBlob(await F.glbOf({ color, normal, orm: await png(m.orm), w: big.w, h: big.h, name: 'Kata' }), 'kata-material.glb');
      else {
        const one = (c) => {
          const g = new Uint8ClampedArray(m.orm.length);
          for (let i = 0; i < g.length; i += 4) ((g[i] = g[i + 1] = g[i + 2] = m.orm[i + c]), (g[i + 3] = 255));
          return png(g);
        };
        const [ao, rough, metal, height] = await Promise.all([one(0), one(1), one(2), F.png16(m.height, big.w, big.h)]);
        const files = { BaseColor: color, Normal: normal, Height: height, Roughness: rough, Metallic: metal, AO: ao };
        const list = Object.entries(files).map(([k, v]) => ({ name: `Kata_${k}.png`, blob: v }));
        list.push({ name: getLang() === 'pt' ? 'LEIA.txt' : 'README.txt', blob: new Blob([tl('readme').replace('{gl}', O.flip ? 'DirectX' : 'OpenGL')]) });
        downloadBlob(await F.zipFiles(list), 'kata-material.zip');
      }
      showToast(tl('done'), { kind: 'success' });
    } catch (err) {
      console.error('Material:', err);
      showToast(tl('fail'), { kind: 'error' });
    } finally {
      saving = false;
      lab.textContent = name;
    }
  }
  const glb = createButton({ label: tl('glb'), variant: 'primary', onClick: () => save('glb', glb.el) });
  const zip = createButton({ label: tl('zip'), onClick: () => save('zip', zip.el) });
  const foot = make('div', 'mt-foot', glb.el, zip.el, make('p', 'ob-net-hint', tl('files')));

  try {
    raw = await pixelsOf(await art(1024), SEE);
    if (shut) return;
    for (let i = 3; i < raw.data.length; i += 4) raw.data[i] = 255;
    const found = mainInks(raw);
    O.inks = found.inks;
    O.from = found.flat ? 'ink' : 'light';
    O.seam = tiles(raw) ? 'as' : 'no';
    paint();
    await refresh(true);
    note.textContent = view ? tl(matchMedia('(pointer: coarse)').matches ? 'tipTouch' : 'tip') : tl('noGl');
  } catch (err) {
    if (shut) return;
    d.close();
    if (err?.quiet) return;
    console.error('Material:', err);
    showToast(tl('fail'), { kind: 'error' });
  }
}
