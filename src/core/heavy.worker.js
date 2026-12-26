// As contas demoradas dos arquivos, fora da tela pra ela não travar.
import { traceSvg } from './trace.js';
import { seamless } from './seamless.js';

self.onmessage = ({ data: { kind, img, opts } }) => {
  try {
    const out = kind === 'trace' ? traceSvg(img, opts) : seamless(img, opts);
    self.postMessage({ out }, out.data ? [out.data.buffer] : []);
  } catch (err) {
    self.postMessage({ error: String(err?.message || err) });
  }
};
