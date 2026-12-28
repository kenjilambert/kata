/** Manda uma imagem pra conta pesada. kind: 'trace', 'seamless' ou 'material'. */
export function heavy(kind, img, opts) {
  return new Promise((ok, no) => {
    const w = new Worker(new URL('./heavy.worker.js', import.meta.url), { type: 'module' });
    w.onmessage = ({ data }) => {
      w.terminate();
      data.error ? no(new Error(data.error)) : ok(data.out);
    };
    w.onerror = (e) => {
      w.terminate();
      no(new Error(e.message || 'worker'));
    };
    w.postMessage({ kind, img, opts }, [img.data.buffer]);
  });
}

/** PNG (ou outra imagem) em pontos: { data, w, h }, no máximo com esse lado. */
export async function pixelsOf(blob, side = Infinity) {
  const pic = await createImageBitmap(blob);
  const k = Math.min(1, side / Math.max(pic.width, pic.height));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(pic.width * k));
  c.height = Math.max(1, Math.round(pic.height * k));
  const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(pic, 0, 0, c.width, c.height);
  pic.close();
  return { data: x.getImageData(0, 0, c.width, c.height).data, w: c.width, h: c.height };
}

export function canvasOf({ data, w, h }) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  c.getContext('2d').putImageData(new ImageData(data, w, h), 0, 0);
  return c;
}
