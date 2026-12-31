// "Salvar projeto" e "Abrir projeto": a peça inteira num arquivo do computador.
import { getLang, words } from '../core/i18n.js';
import { isDesktop, getPiece } from '../core/desktop.js';
import { withWhy } from '../core/whyFailed.js';
import { downloadBlob } from '../core/export.js';
import { saveProject, projectJson, openProject, PROJECT_EXT } from '../core/projectFile.js';
import { createButton } from './controls/button.js';
import { showToast } from './toast.js';

const L = {
  pt: {
    json: 'Exportar em JSON', jsonOk: 'JSON salvo. Pra editar aqui de novo, use Abrir projeto.', save: 'Salvar projeto', open: 'Abrir projeto', hint: 'O projeto leva tudo num arquivo só: fotos, camadas, efeitos e cores. Abre em qualquer computador, e dá pra continuar editando.',
    ok: 'Projeto salvo. Pra continuar depois, é só arrastar ele pra cá.', okTap: 'Projeto salvo. Pra continuar depois, toque em Abrir projeto.', part: 'Projeto salvo, mas sem o vídeo ou a câmera: isso não cabe no arquivo.', opened: 'Projeto aberto', more: 'Projeto aberto. As outras {n} peças dele foram pra Galeria.',
    bad: 'Este arquivo não é um projeto do Kata.', failS: 'Não deu pra salvar o projeto', failO: 'Não deu pra abrir o projeto',
  },
  en: {
    json: 'Export as JSON', jsonOk: 'JSON saved. To edit it here again, use Open project.', save: 'Save project', open: 'Open project', hint: 'The project keeps everything in one file: photos, layers, effects and colors. It opens on any computer and you can keep editing.',
    ok: 'Project saved. To pick it up later, just drag it in here.', okTap: 'Project saved. To pick it up later, tap Open project.', part: 'Project saved, but without the video or camera: that doesn’t fit in the file.', opened: 'Project opened', more: 'Project opened. Its other {n} pieces went to the Gallery.',
    bad: 'This file isn’t a Kata project.', failS: 'Couldn’t save the project', failO: 'Couldn’t open the project',
  },
};
const tl = (k) => words(L)[k];
export const projectWord = tl;
const fail = (k, err) => (console.error(err), showToast(withWhy(tl(k), err, getLang()), { kind: 'error', duration: 6000 }));

// "kata-x.kata (1).json": o navegador numera quando já tem um igual na pasta
export const isProject = (f) => /\.kata( ?\(\d+\))?(\.json)?$/i.test(f?.name || '');
const fileName = (tab) => `kata-${tab === 'grid-icons' ? 'azulejo' : tab}-${new Date().toISOString().slice(0, 10)}${PROJECT_EXT}`;
export async function keepProject() {
  try {
    const { blob, tab, missing } = await saveProject();
    downloadBlob(blob, fileName(tab));
    showToast(tl(missing ? 'part' : matchMedia('(pointer: coarse)').matches ? 'okTap' : 'ok'), { kind: missing ? 'info' : 'success', duration: 6000 });
  } catch (err) {
    fail('failS', err);
  }
}
export async function keepJson() {
  try {
    const { blob, tab, missing } = await projectJson();
    downloadBlob(blob, `${fileName(tab)}.json`);
    showToast(tl(missing ? 'part' : 'jsonOk'), { kind: missing ? 'info' : 'success', duration: 6000 });
  } catch (err) {
    fail('failS', err);
  }
}
document.addEventListener('kata:open', () => askProject());

// "Salvar como": a janela do sistema, com nome e pasta. Só existe no Chrome e no Edge
export const canKeepAs = !isDesktop && typeof window.showSaveFilePicker === 'function';
export async function keepProjectAs() {
  if (!canKeepAs) return keepProject();
  try {
    const tab = getPiece()?.tab;
    // a janela vem antes de juntar as fotos: o navegador só deixa abrir logo depois do clique
    const file = await window.showSaveFilePicker({ suggestedName: fileName(tab), types: [{ description: 'Kata', accept: { 'application/octet-stream': [PROJECT_EXT] } }] });
    const { blob, missing } = await saveProject();
    const w = await file.createWritable();
    await w.write(blob);
    await w.close();
    showToast(tl(missing ? 'part' : 'ok'), { kind: missing ? 'info' : 'success', duration: 6000 });
  } catch (err) {
    if (err?.name !== 'AbortError') fail('failS', err);
  }
}
export async function bringProject(file) {
  try {
    const got = await openProject(file);
    if (!got) return showToast(tl('bad'), { kind: 'error' });
    if (got.more) showToast(tl('more').replace('{n}', got.more), { kind: 'success', duration: 6000 });
    else showToast(tl('opened'), { kind: 'success', duration: 1800 });
  } catch (err) {
    fail('failO', err);
  }
}
export function askProject() {
  const pick = Object.assign(document.createElement('input'), { type: 'file', accept: `${PROJECT_EXT},.json` });
  pick.addEventListener('change', () => pick.files[0] && bringProject(pick.files[0]));
  pick.click();
}
/** No fim de Exportar. Salvar e abrir o programa de computador já tem; o JSON não. */
export function projectRow(top = false) {
  const json = createButton({ label: tl('json'), onClick: keepJson }).el;
  if (isDesktop) return [json];
  const row = Object.assign(document.createElement('div'), { className: 'ob-dock-row pj-row' });
  row.append(createButton({ label: tl('save'), onClick: keepProject, variant: top ? undefined : 'primary' }).el, createButton({ label: tl('open'), onClick: askProject }).el);
  if (top) return [row, json];
  const p = Object.assign(document.createElement('p'), { className: 'ob-net-hint', textContent: tl('hint') });
  return [row, json, p];
}
