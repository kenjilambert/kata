// O navegador corta a tela da placa de vídeo em uns 33 milhões de pontos
// (5760 × 5760), sem avisar: pedia 8192 e saía um pedaço menor. Aqui a imagem
// grande é desenhada fora da tela e copiada em faixas pra um canvas comum.

/** A tela da placa ficou menor do que se pediu? */
export const isCut = (gl, canvas) => gl.drawingBufferWidth !== canvas.width || gl.drawingBufferHeight !== canvas.height;

/**
 * Desenha (paint) no tamanho do canvas e devolve um canvas com a imagem
 * inteira: o próprio, ou um 2D quando a placa cortaria. Sem memória, dá erro
 * em vez de entregar menor.
 */
export function drawWhole(gl, canvas, paint) {
  // placa caída: quem chamou descobre e liga de novo
  if (gl.isContextLost() || !isCut(gl, canvas)) {
    paint();
    return canvas;
  }
  const [W, H] = [canvas.width, canvas.height];
  const fb = gl.createFramebuffer();
  const rb = gl.createRenderbuffer();
  const bind = gl.bindFramebuffer;
  const { alpha, premultipliedAlpha } = gl.getContextAttributes();
  try {
    while (gl.getError() !== gl.NO_ERROR); // só o que acontecer daqui pra frente
    gl.bindRenderbuffer(gl.RENDERBUFFER, rb);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.RGBA8, W, H);
    bind.call(gl, gl.FRAMEBUFFER, fb);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, rb);
    if (gl.getError() !== gl.NO_ERROR || gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('out of memory');
    // quem desenha manda "pra tela": aqui a tela é a imagem grande
    gl.bindFramebuffer = (target, f) => bind.call(gl, target, f || fb);
    paint();
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    const out = document.createElement('canvas');
    out.width = W;
    out.height = H;
    const ctx = out.getContext('2d');
    if (!ctx) throw new Error('out of memory');
    const step = 512;
    for (let y = 0; y < H; y += step) {
      const h = Math.min(step, H - y);
      const px = new Uint8Array(W * h * 4);
      gl.readPixels(0, H - y - h, W, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
      const img = ctx.createImageData(W, h);
      for (let r = 0; r < h; r++) img.data.set(px.subarray((h - 1 - r) * W * 4, (h - r) * W * 4), r * W * 4);
      const d = img.data;
      if (!alpha) for (let i = 3; i < d.length; i += 4) d[i] = 255;
      else if (premultipliedAlpha)
        for (let i = 0; i < d.length; i += 4) {
          const a = d[i + 3];
          if (a && a < 255) for (let k = 0; k < 3; k++) d[i + k] = (d[i + k] * 255) / a;
        }
      ctx.putImageData(img, 0, y);
    }
    if (gl.getError() !== gl.NO_ERROR) throw new Error('out of memory');
    return out;
  } finally {
    delete gl.bindFramebuffer;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.bindRenderbuffer(gl.RENDERBUFFER, null);
    gl.deleteFramebuffer(fb);
    gl.deleteRenderbuffer(rb);
  }
}
