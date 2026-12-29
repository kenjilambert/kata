// As contas demoradas dos arquivos, fora da tela pra ela não travar.
import { traceSvg } from './trace.js';
import { seamless } from './seamless.js';
import { materialOf } from './material.js';
import { weldSvg } from './weld.js';

const JOBS = { trace: traceSvg, seamless, material: materialOf, weld: (text) => ({ svg: weldSvg(text) }) };
self.onmessage = ({ data: { kind, img, opts } }) => {
  try {
    const out = JOBS[kind](img, opts);
    self.postMessage({ out }, Object.values(out).filter((v) => v?.buffer instanceof ArrayBuffer).map((v) => v.buffer));
  } catch (err) {
    self.postMessage({ error: String(err?.message || err) });
  }
};
