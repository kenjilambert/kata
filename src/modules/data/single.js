// A peça de um item só: clicou nela na arte, a cor e o ícone mudam só ali (ou em
// tudo que é do mesmo grupo). Fica guardado junto das edições de texto, com um
// nome que nenhum texto tem.
export const pieceId = (scope, name) => `peça|${scope}|${name}`;
/** O nome de uma peça só, quando ela tem nome e grupo. */
export const oneOf = (name, group) => `${name}\u0001${group}`;
const PIECE = /^peça\|([ngo])\|([\s\S]*)$/;

/** O que se muda numa peça: luz não tem cor própria por item, ela vem da paleta. */
export const canTint = (m) => !!m && !m.ghost && m.c != null && m.k !== 'optic';
export const infoOf = (m) => (m.tip || m.tips?.[0]?.slice(2) || []).map((v) => (v == null ? '' : String(v)));

export function dressPieces(marks, edits, symbols) {
  const by = { n: new Map(), g: new Map(), o: new Map() }; // nome, grupo, e só aquela
  for (const [id, e] of Object.entries(edits || {})) {
    const hit = PIECE.exec(id);
    if (hit) by[hit[1]].set(hit[2], e);
  }
  if (!by.n.size && !by.g.size && !by.o.size) return;
  const ruleOf = (name, group) => by.o.get(oneOf(name, group)) || by.n.get(name) || by.g.get(group) || (group ? null : by.g.get(name));
  let key = null; // a bolinha da legenda vem antes do nome dela
  for (const m of marks) {
    if (m.role === 'legend') {
      if (m.k !== 'text') key = m;
      else {
        const e = by.g.get(m.t) || by.n.get(m.t);
        if (e?.c != null && key) key.c = e.c;
        key = null;
      }
      continue;
    }
    if (m.k === 'text') {
      if (m.on === undefined || m.role) continue;
      const e = by.n.get(m.t);
      if (e?.c != null) m.on = e.c;
      continue;
    }
    if (!m.tip && !m.tips) continue;
    const e = ruleOf(...infoOf(m));
    if (!e) continue;
    if (e.c != null && canTint(m)) {
      // figura em cima de um quadro: a cor é a do quadro, e a figura continua aparecendo
      if (m.g != null) {
        if (m.c === e.c) m.c = m.g !== e.c ? m.g : 'bg';
        m.g = e.c;
      } else m.c = e.c;
    }
    if (e.t && m.k === 'glyph' && symbols.includes(e.t)) (m.kind = e.t), (m.mine = true);
    // no pictograma o ícone de um item é uma das formas do Kata
    if (m.k === 'tile' && !m.art && String(e.t || '').startsWith('k:') && symbols.includes(e.t)) m.only = e.t.slice(2);
  }
}
