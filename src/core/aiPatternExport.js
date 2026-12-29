import { downloadBlob } from './export.js';
import { readPath } from './weldRead.js';

// Converte o SVG do mosaico (já gerado, "Padrão sem emenda" ligado) num PDF
// com um Tiling Pattern DE VERDADE (PatternType 1 do PDF puro — a mesma
// estrutura que o próprio Illustrator usa por baixo dos panos quando salva
// um pattern com "Create PDF Compatible File" ligado). Abrindo esse arquivo
// no Illustrator, o preenchimento do retângulo já deve aparecer como pattern
// reconhecido, pronto pra virar swatch.
//
// Suporta só o que o Kata realmente desenha (visto direto em shapes.js/
// generator.js): <rect>/<polygon>/<circle>/<path> com M/L/H/V/C/A/Z,
// fill OU stroke direto (nunca herdado de um <g> ancestral), fill-rule
// evenodd, e transform="translate(...)"/"rotate(...)"/"scale(...)" (o scale
// é o azulejo espelhado do Mosaico; skew o Kata não emite). Formas customizadas (ícone
// colado/enviado pelo usuário, que usa <mask>/<image>) não são suportadas
// aqui — a célula fica em branco no PDF nesse caso.

const IDENTITY = [1, 0, 0, 1, 0, 0];

// formas com "buraco" (anel, círculo, prisma, canto cortado, arco invertido)
// desenham um contorno externo (bate exato com a célula vizinha) + um
// recorte interno subtraído via evenodd. O antialiasing de renderizadores
// vetoriais (Illustrator incluso) pode deixar escapar uma fresta do fundo
// bem em cima da curva do recorte — um traço "reforçando por dentro" não
// resolve (só repinta área que já era preenchida, nunca chega na fresta,
// que fica do lado de FORA do recorte). A correção real é encolher o
// recorte em si por uma fração mínima, em direção ao próprio centro, pra o
// preenchimento cobrir um pouco além da linha teórica.
const HOLE_SHRINK_FACTOR = 0.985;

function matMul(A, B) {
  const [a1, b1, c1, d1, e1, f1] = A;
  const [a2, b2, c2, d2, e2, f2] = B;
  return [
    a1 * a2 + c1 * b2,
    b1 * a2 + d1 * b2,
    a1 * c2 + c1 * d2,
    b1 * c2 + d1 * d2,
    a1 * e2 + c1 * f2 + e1,
    b1 * e2 + d1 * f2 + f1,
  ];
}

function applyMatrix([a, b, c, d, e, f], x, y) {
  return { x: a * x + c * y + e, y: b * x + d * y + f };
}

function translateMatrix(tx, ty) {
  return [1, 0, 0, 1, tx, ty];
}

function rotateMatrix(deg, cx = 0, cy = 0) {
  const rad = (deg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const rot = [cos, sin, -sin, cos, 0, 0];
  if (!cx && !cy) return rot;
  return matMul(matMul(translateMatrix(cx, cy), rot), translateMatrix(-cx, -cy));
}

// translate()/rotate()/scale() — o único subconjunto de `transform` que o Kata
// emite pros ícones nativos (conferido em shapes.js e generator.js).
export function parseTransform(str) {
  let m = IDENTITY;
  if (!str) return m;
  const re = /(\w+)\(([^)]*)\)/g;
  let match;
  while ((match = re.exec(str))) {
    const args = match[2]
      .trim()
      .split(/[\s,]+/)
      .filter(Boolean)
      .map(Number);
    if (match[1] === 'translate') {
      m = matMul(m, translateMatrix(args[0] || 0, args[1] || 0));
    } else if (match[1] === 'rotate') {
      m = matMul(m, rotateMatrix(args[0] || 0, args[1] || 0, args[2] || 0));
    } else if (match[1] === 'scale') {
      m = matMul(m, [args[0] ?? 1, 0, 0, args[1] ?? args[0] ?? 1, 0, 0]);
    }
  }
  return m;
}

function parseColor(str) {
  if (!str || str === 'none') return null;
  const m6 = /^#([0-9a-f]{6})$/i.exec(str.trim());
  if (m6) {
    const n = parseInt(m6[1], 16);
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  }
  const m3 = /^#([0-9a-f]{3})$/i.exec(str.trim());
  if (m3) {
    return m3[1].split('').map((c) => parseInt(c + c, 16) / 255);
  }
  return [0, 0, 0];
}

// o degradê interno de cada forma (ver src/modules/grid-icons/generator.js)
// usa fill="url(#id)" referenciando um <linearGradient> — este exportador
// não suporta gradientes/sombreamento de verdade em PDF (Shading Patterns
// ficam de fora de propósito, escopo grande demais). Em vez de a forma
// sumir (parseColor retornaria null pra um valor "url(...)"), usa a cor do
// PRIMEIRO stop como aproximação sólida — a forma continua visível no
// pattern exportado, só sem o degradê.
function resolveFillColor(fillStr, doc) {
  if (!fillStr) return null;
  const m = /^url\(#([^)]+)\)$/.exec(fillStr.trim());
  if (!m) return parseColor(fillStr);
  const gradEl = doc.querySelector(`[id="${m[1]}"]`);
  const firstStop = gradEl?.querySelector('stop');
  return parseColor(firstStop?.getAttribute('stop-color') || null);
}

// o mesmo leitor do montador (weldRead.js): relativo, S, T e arco, tudo entra
function parsePathD(d) {
  return (readPath(d) || []).map(({ es, shut }) => {
    const out = [{ op: 'm', x: es[0]?.[0] ?? 0, y: es[0]?.[1] ?? 0 }];
    for (const e of es) {
      const [x0, y0] = e;
      const [x, y] = [e.at(-2), e.at(-1)];
      if (e.length === 4) out.push({ op: 'l', x, y });
      else if (e.length === 6) out.push({ op: 'c', x1: x0 + (2 / 3) * (e[2] - x0), y1: y0 + (2 / 3) * (e[3] - y0), x2: x + (2 / 3) * (e[2] - x), y2: y + (2 / 3) * (e[3] - y), x, y });
      else out.push({ op: 'c', x1: e[2], y1: e[3], x2: e[4], y2: e[5], x, y });
    }
    if (shut) out.push({ op: 'h' });
    return out;
  });
}

function rectToSubpaths(el) {
  const x = parseFloat(el.getAttribute('x')) || 0;
  const y = parseFloat(el.getAttribute('y')) || 0;
  const w = parseFloat(el.getAttribute('width')) || 0;
  const h = parseFloat(el.getAttribute('height')) || 0;
  return [
    [
      { op: 'm', x, y },
      { op: 'l', x: x + w, y },
      { op: 'l', x: x + w, y: y + h },
      { op: 'l', x, y: y + h },
      { op: 'h' },
    ],
  ];
}

function polygonToSubpaths(el) {
  const pts = (el.getAttribute('points') || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((pair) => {
      const [px, py] = pair.split(',').map(Number);
      return { x: px, y: py };
    });
  if (!pts.length) return [];
  const sub = [{ op: 'm', x: pts[0].x, y: pts[0].y }];
  for (let i = 1; i < pts.length; i++) sub.push({ op: 'l', x: pts[i].x, y: pts[i].y });
  sub.push({ op: 'h' });
  return [sub];
}

function circleToSubpaths(el) {
  const cx = parseFloat(el.getAttribute('cx')) || 0;
  const cy = parseFloat(el.getAttribute('cy')) || 0;
  const r = parseFloat(el.getAttribute('r')) || 0;
  const k = 0.5522847498;
  return [
    [
      { op: 'm', x: cx + r, y: cy },
      { op: 'c', x1: cx + r, y1: cy + r * k, x2: cx + r * k, y2: cy + r, x: cx, y: cy + r },
      { op: 'c', x1: cx - r * k, y1: cy + r, x2: cx - r, y2: cy + r * k, x: cx - r, y: cy },
      { op: 'c', x1: cx - r, y1: cy - r * k, x2: cx - r * k, y2: cy - r, x: cx, y: cy - r },
      { op: 'c', x1: cx + r * k, y1: cy - r, x2: cx + r, y2: cy - r * k, x: cx + r, y: cy },
      { op: 'h' },
    ],
  ];
}

function centroidOf(subpath) {
  let sx = 0;
  let sy = 0;
  let n = 0;
  subpath.forEach((seg) => {
    if (seg.op === 'h') return;
    sx += seg.x;
    sy += seg.y;
    n++;
    if (seg.op === 'c') {
      sx += seg.x1 + seg.x2;
      sy += seg.y1 + seg.y2;
      n += 2;
    }
  });
  return n ? { x: sx / n, y: sy / n } : { x: 0, y: 0 };
}

function scaleSubpathToward(subpath, factor, center) {
  const scalePt = (px, py) => ({ x: center.x + (px - center.x) * factor, y: center.y + (py - center.y) * factor });
  return subpath.map((seg) => {
    if (seg.op === 'h') return seg;
    if (seg.op === 'c') {
      const p1 = scalePt(seg.x1, seg.y1);
      const p2 = scalePt(seg.x2, seg.y2);
      const p = scalePt(seg.x, seg.y);
      return { op: 'c', x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y, x: p.x, y: p.y };
    }
    const p = scalePt(seg.x, seg.y);
    return { op: seg.op, x: p.x, y: p.y };
  });
}

function shapeElementToSubpaths(el) {
  switch (el.tagName.toLowerCase()) {
    case 'rect':
      return rectToSubpaths(el);
    case 'polygon':
      return polygonToSubpaths(el);
    case 'circle':
      return circleToSubpaths(el);
    case 'path':
      return parsePathD(el.getAttribute('d') || '');
    default:
      return [];
  }
}

function transformSubpaths(subpaths, m) {
  return subpaths.map((sp) =>
    sp.map((seg) => {
      if (seg.op === 'h') return seg;
      if (seg.op === 'c') {
        const p1 = applyMatrix(m, seg.x1, seg.y1);
        const p2 = applyMatrix(m, seg.x2, seg.y2);
        const p = applyMatrix(m, seg.x, seg.y);
        return { op: 'c', x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y, x: p.x, y: p.y };
      }
      const p = applyMatrix(m, seg.x, seg.y);
      return { op: seg.op, x: p.x, y: p.y };
    })
  );
}

function num(n) {
  return n.toFixed(3);
}

// SVG cresce pra baixo, PDF cresce pra cima — inverter Y é o suficiente pra
// manter a orientação certa desde que TODO ponto (incluindo pontos de
// controle de curva) passe por aqui, o que subpathsToPdfOps garante.
function subpathsToPdfOps(subpaths, tileH) {
  const flip = (y) => tileH - y;
  const lines = [];
  subpaths.forEach((sp) => {
    sp.forEach((seg) => {
      if (seg.op === 'm') lines.push(`${num(seg.x)} ${num(flip(seg.y))} m`);
      else if (seg.op === 'l') lines.push(`${num(seg.x)} ${num(flip(seg.y))} l`);
      else if (seg.op === 'c') {
        lines.push(
          `${num(seg.x1)} ${num(flip(seg.y1))} ${num(seg.x2)} ${num(flip(seg.y2))} ${num(seg.x)} ${num(flip(seg.y))} c`
        );
      } else if (seg.op === 'h') lines.push('h');
    });
  });
  return lines.join('\n');
}

function drawLeaf(el, matrix, ops, tileH) {
  // a cor pode morar no grupo de fora
  const fill = el.getAttribute('fill') ?? el.closest('[fill]')?.getAttribute('fill');
  const stroke = el.getAttribute('stroke');
  const strokeWidth = parseFloat(el.getAttribute('stroke-width')) || 1;
  const evenOdd = el.getAttribute('fill-rule') === 'evenodd';

  let localSubpaths = shapeElementToSubpaths(el);
  // subpath 0 é sempre o contorno externo (bate exato com a célula vizinha
  // — não pode mudar); subpaths seguintes são o recorte vazado (o "buraco").
  // Encolhe só o recorte, em direção ao próprio centro, pra fechar a fresta
  // de antialiasing na curva (ver comentário de HOLE_SHRINK_FACTOR).
  if (evenOdd && localSubpaths.length > 1 && !el.ownerDocument.welded) {
    localSubpaths = localSubpaths.map((sp, idx) =>
      idx === 0 ? sp : scaleSubpathToward(sp, HOLE_SHRINK_FACTOR, centroidOf(sp))
    );
  }

  const subpaths = bleedOut(transformSubpaths(localSubpaths, matrix), ...el.ownerDocument.tileSize);
  if (!subpaths.length) return;
  const pathOps = subpathsToPdfOps(subpaths, tileH);

  if (fill === 'none' && stroke && stroke !== 'none') {
    const color = parseColor(stroke) || [0, 0, 0];
    ops.push('q');
    ops.push(`${num(color[0])} ${num(color[1])} ${num(color[2])} RG`);
    ops.push(`${num(strokeWidth)} w`);
    ops.push(pathOps);
    ops.push('S');
    ops.push('Q');
    return;
  }

  const color = resolveFillColor(fill, el.ownerDocument);
  if (!color) return; // sem fill nem stroke usável (ex.: forma customizada não suportada aqui)
  ops.push('q');
  ops.push(`${num(color[0])} ${num(color[1])} ${num(color[2])} rg`);
  ops.push(pathOps);
  ops.push(evenOdd ? 'f*' : 'f');
  ops.push('Q');
}

// junta a geometria de um <clipPath> (filhos, grupos aninhados e transforms
// próprios) num só conjunto de subpaths, já no espaço da página.
function collectClipSubpaths(el, matrix, out) {
  const own = parseTransform(el.getAttribute && el.getAttribute('transform'));
  const effective = matMul(matrix, own);
  const tag = el.tagName ? el.tagName.toLowerCase() : '';
  if (['rect', 'polygon', 'circle', 'path'].includes(tag)) {
    out.subpaths.push(...transformSubpaths(shapeElementToSubpaths(el), effective));
    if (el.getAttribute('clip-rule') === 'evenodd' || el.getAttribute('fill-rule') === 'evenodd') out.evenOdd = true;
    return;
  }
  Array.from(el.children || []).forEach((child) => collectClipSubpaths(child, effective, out));
}

// clip-path É aplicado: o Contorno desenha o traço com o dobro da espessura
// e recorta pela silhueta da forma (só a metade de dentro aparece), e as
// faixas de supressão de borda também são clips. Ignorar isso dobrava o
// traço no PDF e trazia de volta as linhas duplas. A exceção é o clip de
// tile do mosaico: ele coincide com a borda do tile e só criaria uma
// costura de antialiasing na repetição.
function clipOpsFor(el, matrix, tileH) {
  const ref = el.getAttribute && el.getAttribute('clip-path');
  const match = ref && /url\(\s*#([^)\s]+)\s*\)/.exec(ref);
  if (!match || match[1].startsWith('mosaic-tile-clip')) return null;
  const clipEl = el.ownerDocument.getElementById(match[1]);
  if (!clipEl) return null;
  const out = { subpaths: [], evenOdd: false };
  // o clipPath vive no espaço do elemento que o usa (com o transform dele)
  collectClipSubpaths(clipEl, matrix, out);
  // clip sem geometria suportada (ex.: forma customizada) apagaria tudo:
  // nesse caso desenha sem recorte
  if (!out.subpaths.length) return null;
  return `${subpathsToPdfOps(out.subpaths, tileH)}\n${out.evenOdd ? 'W*' : 'W'} n`;
}

function walk(el, matrix, ops, tileH) {
  const tag = el.tagName ? el.tagName.toLowerCase() : '';
  if (tag === 'defs' || tag === 'clippath' || tag === 'mask') return;

  const own = parseTransform(el.getAttribute && el.getAttribute('transform'));
  const effective = matMul(matrix, own);
  const clipOps = clipOpsFor(el, effective, tileH);
  if (clipOps) {
    ops.push('q');
    ops.push(clipOps);
  }

  if (['rect', 'polygon', 'circle', 'path'].includes(tag)) {
    drawLeaf(el, effective, ops, tileH);
  } else {
    Array.from(el.children || []).forEach((child) => walk(child, effective, ops, tileH));
  }

  if (clipOps) ops.push('Q');
}

function buildPatternContentStream(svgDoc, tileH) {
  const ops = [];
  Array.from(svgDoc.documentElement.children).forEach((child) => walk(child, IDENTITY, ops, tileH));
  return ops.join('\n');
}

export function buildPdf(contentStream, tileW, tileH, bleed = 0) {
  const B = num(bleed);
  const W = num(tileW);
  const H = num(tileH);
  const pageContentStream = `q\n/Pattern cs /P0 scn\n0 0 ${W} ${H} re\nf\nQ`;

  let pdf = '%PDF-1.4\n';
  const offsets = {};

  function addDictObject(n, dictBody) {
    offsets[n] = pdf.length;
    pdf += `${n} 0 obj\n${dictBody}\nendobj\n`;
  }
  function addStreamObject(n, dictOpenBody, streamText) {
    offsets[n] = pdf.length;
    const dict = `${dictOpenBody} /Length ${streamText.length} >>`;
    pdf += `${n} 0 obj\n${dict}\nstream\n${streamText}\nendstream\nendobj\n`;
  }

  addDictObject(1, '<< /Type /Catalog /Pages 2 0 R >>');
  addDictObject(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
  addDictObject(
    3,
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Pattern << /P0 5 0 R >> >> /Contents 4 0 R >>`
  );
  addStreamObject(4, '<<', pageContentStream);
  addStreamObject(
    5,
    `<< /Type /Pattern /PatternType 1 /PaintType 1 /TilingType 1 /BBox [${bleed ? `-${B} -${B} ${num(tileW + bleed)} ${num(tileH + bleed)}` : `0 0 ${W} ${H}`}] /XStep ${W} /YStep ${H} /Resources <<>>`,
    contentStream
  );

  const xrefOffset = pdf.length;
  const count = 6; // objetos 1..5 + a entrada 0 (cabeça da lista livre)
  let xref = `xref\n0 ${count}\n0000000000 65535 f\r\n`;
  for (let n = 1; n < count; n++) {
    xref += `${String(offsets[n]).padStart(10, '0')} 00000 n\r\n`;
  }
  pdf += xref;
  pdf += `trailer\n<< /Size ${count} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;

  return pdf;
}

// o que encosta na borda do ladrilho passa um fio pra fora dela: a repetição
// seguinte pinta por cima e não sobra linha entre as duas
const BLEED = 0.4;
export function bleedOut(subpaths, w, h, by = BLEED) {
  const at = (v, max) => (Math.abs(v) < 0.02 ? -by : Math.abs(v - max) < 0.02 ? max + by : v);
  return subpaths.map((sp) => sp.map((s) => (s.op === 'h' ? s : { ...s, x: at(s.x, w), y: at(s.y, h), ...(s.op === 'c' && { x1: at(s.x1, w), y1: at(s.y1, h), x2: at(s.x2, w), y2: at(s.y2, h) }) })));
}

/** cm: largura real de uma repetição (0 = o tamanho do desenho). welded: o SVG já veio montado. */
export function exportSeamlessPatternAsAi(svgString, filename = 'padrao.ai', cm = 0, welded = false) {
  const doc = new DOMParser().parseFromString(svgString, 'image/svg+xml');
  doc.welded = welded;
  const root = doc.documentElement;
  const tileW = parseFloat(root.getAttribute('width'));
  const tileH = parseFloat(root.getAttribute('height'));

  doc.tileSize = [tileW, tileH];
  const contentStream = buildPatternContentStream(doc, tileH);
  // um ponto do PDF é 1/72 de polegada
  const k = cm > 0 ? ((cm / 2.54) * 72) / tileW : 1;
  const pdfText = buildPdf(k === 1 ? contentStream : `q\n${k.toFixed(6)} 0 0 ${k.toFixed(6)} 0 0 cm\n${contentStream}\nQ`, tileW * k, tileH * k, BLEED * k);

  const blob = new Blob([pdfText], { type: 'application/pdf' });
  downloadBlob(blob, filename);
}
