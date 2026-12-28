// O que passa da beirada da folha, meio apagado: dá pra ver onde a camada
// continua. É só um desenho por baixo da peça; não entra em nada que se baixa.
export function createGhost({ stage, wrap, S, P, boxOf, pic, can }) {
  const cv = document.createElement('canvas');
  cv.className = 'ph-ghost';
  cv.setAttribute('aria-hidden', 'true');
  stage.prepend(cv);
  return function paint() {
    const on = P.outside > 0 && can();
    cv.hidden = !on;
    if (!on) return;
    const s = stage.getBoundingClientRect();
    const r = wrap.getBoundingClientRect();
    const [w, h] = [stage.clientWidth, stage.clientHeight];
    if (cv.width !== w || cv.height !== h) (cv.width = w), (cv.height = h);
    const q = cv.getContext('2d');
    q.clearRect(0, 0, w, h);
    const [X, Y] = [r.left - s.left - stage.clientLeft, r.top - s.top - stage.clientTop];
    for (const l of S.layers) {
      if (!l.on) continue;
      const b = boxOf(l);
      const img = b && pic(l);
      if (!img) continue;
      const f = b.frame;
      q.save();
      q.globalAlpha = ((P.outside / 100) * l.op) / 100;
      q.translate(X + f.cx * r.width, Y + f.cy * r.height);
      q.rotate((f.rot * Math.PI) / 180);
      const [fw, fh] = [f.w * r.height, f.h * r.height];
      q.beginPath();
      q.rect(-fw / 2, -fh / 2, fw, fh);
      q.clip();
      // o corte tira das beiradas: a foto inteira anda por trás da janela
      const [W, H] = [b.W * r.height, b.H * r.height];
      q.translate(((l.cr - l.cl) / 200) * W, ((l.cb - l.ct) / 200) * H);
      q.scale(l.flip ? -1 : 1, l.flipV ? -1 : 1);
      q.drawImage(img, -W / 2, -H / 2, W, H);
      q.restore();
    }
    q.clearRect(X, Y, r.width, r.height);
  };
}
