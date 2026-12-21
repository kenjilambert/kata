import { patternState } from './patternState.js';

// Pedaço do patternState (a receita compartilhada) que uma aba usa, pronto
// pro histórico dela (ui/history.js): só valores simples, copiados.
export function pickPattern(keys) {
  const out = {};
  for (const k of keys) {
    const v = patternState[k];
    if (v !== undefined) out[k] = v && typeof v === 'object' ? structuredClone(v) : v;
  }
  return out;
}

// Devolve um pedaço salvo pro patternState. As formas personalizadas são
// somadas (nunca apagadas): uma versão antiga não pode sumir com uma forma
// criada depois no Azulejo.
export function restorePattern(snap) {
  if (!snap || typeof snap !== 'object') return;
  for (const [k, v] of Object.entries(snap)) {
    if (!(k in patternState)) continue;
    if (k === 'customShapes') {
      if (!Array.isArray(v)) continue;
      const have = new Set((patternState.customShapes || []).map((s) => s.key));
      const add = v.filter((s) => s && s.key && !have.has(s.key));
      if (add.length) patternState.customShapes = [...(patternState.customShapes || []), ...add];
      continue;
    }
    if (k === 'customShapeCounter') {
      patternState.customShapeCounter = Math.max(patternState.customShapeCounter || 0, Number(v) || 0);
      continue;
    }
    patternState[k] = v;
  }
}
