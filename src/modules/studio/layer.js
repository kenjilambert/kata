// Uma camada do Studio do jeito que ela nasce. A Câmera usa a mesma.
import { WARPS } from './place.js';

// ajustes de cada foto: 0 = como veio
export const LIGHT = [['br', 'light'], ['co', 'contrast'], ['sh', 'shadows'], ['hi', 'highlights'], ['sa', 'sat'], ['te', 'temp'], ['shp', 'sharp'], ['blu', 'blurry'], ['ex', 'ex'], ['gm', 'gm'], ['vi', 'vi'], ['fd', 'fd'], ['cla', 'cla'], ['gra', 'gra'], ['vig', 'vig'], ['hue', 'hue']];
export const STYLE = { sk: 0, sop: 0, sdist: 12, sang: 45, sblu: 20 };
export const CROPS = ['cl', 'cr', 'ct', 'cb'];
export const zeros = (list) => Object.fromEntries(list.map((k) => [k, 0]));
export const newLayer = (src, over = {}) => ({ src, x: 0, y: 0, zoom: 100, rot: 0, flip: false, op: 100, blend: 0, tint: 0, auto: true, neg: false, cut: 0, kc: '', kt: 30, ks: 25, shape: 0, copy: false, top: false, set: false, hole: '', on: true, lock: false, flipV: false, sx: 100, sy: 100, ...zeros(CROPS), ...zeros(LIGHT.map(([k]) => k)), ...zeros(WARPS), ...STYLE, skc: 1, sc: 0, clip: false, cv: null, mk: '', pe: '', name: '', id: '', g: '', a: null, ...over });
