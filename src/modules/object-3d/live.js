// Escanear ao vivo: a câmera 3D do celular Android (WebXR com profundidade,
// no Chrome) vira pontos do Kata enquanto a pessoa anda. No fim, a nuvem vai
// pra aba Objeto como qualquer scan. O Safari do iPhone não abre a
// profundidade pra sites: lá vale a câmera comum (roomCam.js) ou abrir o GLB.
const CELL = 0.025; // um ponto a cada 2,5 cm
const MAX = 200000;
const COLS = 48;
const ROWS = 64;

export const canScanLive = async () => {
  try {
    return !!(await navigator.xr?.isSessionSupported('immersive-ar'));
  } catch {
    return false;
  }
};

// o erro do navegador não aceita código novo: vai dentro de um nosso
const noCamera = (cause) => Object.assign(new Error('live_no', { cause }), { code: 'live_no' });
const inverse = (m) => new DOMMatrix([...m]).inverse().toFloat32Array();
const VERT = `attribute vec3 p; attribute float t; uniform mat4 vp; uniform float size; varying float v; void main(){ gl_Position = vp * vec4(p, 1.0); gl_PointSize = clamp(size / gl_Position.w, 2.0, 40.0); v = t; }`;
const FRAG = `precision mediump float; uniform vec3 pal[4]; varying float v; void main(){ vec2 q = gl_PointCoord - 0.5; if (dot(q, q) > 0.25) discard; gl_FragColor = vec4(v < 1.0 ? pal[0] : v < 2.0 ? pal[1] : v < 3.0 ? pal[2] : pal[3], 1.0); }`;

/**
 * abre a câmera e escaneia. colors = hex do tema; words(k) = textos.
 * Resolve com { points } (ou null se quase nada foi visto).
 */
export async function scanLive({ colors, words }) {
  const panel = document.createElement('div');
  panel.className = 'xr-panel';
  const count = document.createElement('p');
  count.textContent = words('live_go');
  const done = document.createElement('button');
  done.type = 'button';
  done.textContent = words('live_done');
  panel.append(count, done);
  document.body.append(panel);
  let session = null;
  try {
    session = await navigator.xr.requestSession('immersive-ar', {
      requiredFeatures: ['depth-sensing', 'local'],
      optionalFeatures: ['dom-overlay'],
      domOverlay: { root: panel },
      depthSensing: { usagePreference: ['cpu-optimized'], dataFormatPreference: ['luminance-alpha', 'float32', 'unsigned-short'] },
    });
  } catch (e) {
    panel.remove();
    throw noCamera(e);
  }
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl', { xrCompatible: true, alpha: true });
  const seen = new Set();
  const pos = new Float32Array(MAX * 3);
  const tone = new Float32Array(MAX);
  let n = 0;
  let sent = 0;
  const end = new Promise((ok) => session.addEventListener('end', ok, { once: true }));
  done.addEventListener('click', () => session.end().catch(() => {}));
  try {
    await gl.makeXRCompatible?.().catch(() => {}); // se faltar, quem avisa é a camada logo abaixo
    session.updateRenderState({ baseLayer: new XRWebGLLayer(session, gl) });
    const space = await session.requestReferenceSpace('local');
    const make = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return s;
    };
    const prog = gl.createProgram();
    gl.attachShader(prog, make(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, make(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    gl.useProgram(prog);
    const at = (k) => gl.getUniformLocation(prog, k);
    const four = [0, 1, 2, 3].map((i) => colors[i % colors.length]);
    gl.uniform3fv(at('pal'), four.flatMap((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255)));
    const buffer = (name, data, w) => {
      const b = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
      const loc = gl.getAttribLocation(prog, name);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, w, gl.FLOAT, false, 0, 0);
      return b;
    };
    const bp = buffer('p', pos, 3);
    const bt = buffer('t', tone, 1);
    gl.enable(gl.DEPTH_TEST);
    let tick = 0;
    const frame = (_, f) => {
      session.requestAnimationFrame(frame);
      const pose = f.getViewerPose(space);
      const layer = session.renderState.baseLayer;
      gl.bindFramebuffer(gl.FRAMEBUFFER, layer.framebuffer);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      if (!pose) return;
      tick++;
      for (const view of pose.views) {
        // uma leitura a cada cinco quadros: anda sem pesar
        const d = tick % 5 === 0 && n < MAX ? f.getDepthInformation?.(view) : null;
        if (d) n = gather(d, view, { pos, tone, seen, n });
        const port = layer.getViewport(view);
        gl.viewport(port.x, port.y, port.width, port.height);
        const vp = new DOMMatrix([...view.projectionMatrix]).multiply(new DOMMatrix([...view.transform.inverse.matrix]));
        gl.uniformMatrix4fv(at('vp'), false, vp.toFloat32Array());
        gl.uniform1f(at('size'), port.height * CELL * 0.75);
      }
      if (n > sent) {
        gl.bindBuffer(gl.ARRAY_BUFFER, bp);
        gl.bufferSubData(gl.ARRAY_BUFFER, sent * 12, pos.subarray(sent * 3, n * 3));
        gl.bindBuffer(gl.ARRAY_BUFFER, bt);
        gl.bufferSubData(gl.ARRAY_BUFFER, sent * 4, tone.subarray(sent, n));
        sent = n;
        count.textContent = `${n.toLocaleString()} ${words('live_points')}`;
      }
      gl.drawArrays(gl.POINTS, 0, n);
    };
    session.requestAnimationFrame(frame);
    await end;
  } catch (e) {
    await session.end().catch(() => {});
    throw noCamera(e);
  } finally {
    panel.remove();
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
  }
  return n > 400 ? { points: { pos: pos.slice(0, n * 3), col: null }, name: new Date().toISOString().slice(0, 10) } : null;
}

/** uma leitura de profundidade → pontos novos no espaço, sem repetir lugar. */
export function gather(depth, view, { pos, tone, seen, n }) {
  const back = inverse(view.projectionMatrix);
  const M = view.transform.matrix;
  for (let r = 0; r < ROWS && n < MAX; r++)
    for (let c = 0; c < COLS && n < MAX; c++) {
      const u = (c + 0.5) / COLS;
      const v = (r + 0.5) / ROWS;
      const m = depth.getDepthInMeters(u, v);
      if (!(m > 0.2 && m < 6)) continue; // longe demais o celular chuta
      // o raio do pixel, esticado até a distância medida
      const x = u * 2 - 1;
      const y = 1 - v * 2;
      const w = back[3] * x + back[7] * y - back[11] + back[15];
      const ex = (back[0] * x + back[4] * y - back[8] + back[12]) / w;
      const ey = (back[1] * x + back[5] * y - back[9] + back[13]) / w;
      const ez = (back[2] * x + back[6] * y - back[10] + back[14]) / w;
      const k = -m / ez;
      const p = [ex * k, ey * k, -m];
      const q = [0, 1, 2].map((i) => M[i] * p[0] + M[4 + i] * p[1] + M[8 + i] * p[2] + M[12 + i]);
      const key = q.map((a) => Math.round(a / CELL)).join();
      if (seen.has(key)) continue;
      seen.add(key);
      pos.set(q, n * 3);
      tone[n] = Math.min(3.99, Math.max(0, (q[1] + 1.6) * 1.5 + ((n * 7) % 10) * 0.06));
      n++;
    }
  return n;
}
