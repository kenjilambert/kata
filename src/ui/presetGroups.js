/** Presets em categorias pro dropdown. groups: [{ pt, en, ids: 'a b c' }].
 * Preset sem categoria aparece no fim, solto: nunca some. */
export function presetsIn(groups, presets, lang, before = '') {
  const opt = (p, group) => ({ value: before + p.id, label: p.name[lang] || p.name.pt, ...(group ? { group } : {}) });
  const used = new Set();
  const out = groups.flatMap((g) =>
    g.ids.split(' ').flatMap((id) => {
      const p = presets.find((x) => x.id === id);
      return p ? (used.add(id), [opt(p, g[lang] || g.pt)]) : [];
    })
  );
  return [...out, ...presets.filter((p) => !used.has(p.id)).map((p) => opt(p))];
}
