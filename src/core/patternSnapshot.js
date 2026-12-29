import { patternState } from './patternState.js';
import { cleanLoose } from './loose.js';
import { cleanForms } from './shapeForm.js';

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
  // versão de antes das peças soltas: volta com tudo no lugar
  if ('resolution' in snap && !('loose' in snap)) patternState.loose = {};
  if ('shapesAllowed' in snap && !('shapeForms' in snap)) patternState.shapeForms = {};
  for (const [k, v] of Object.entries(snap)) {
    if (!(k in patternState)) continue;
    if (k === 'shapeForms') {
      patternState.shapeForms = cleanForms(v);
      continue;
    }
    if (k === 'loose') {
      patternState.loose = cleanLoose(v);
      continue;
    }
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
