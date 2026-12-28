// Fader e knob de verdade (MIDI) mexendo nos sliders. Mexeu num controle que
// ainda não tem dono: ele pega o último slider que a pessoa tocou.
const KEY = 'kata-midi';
export function readMidi(data) {
  const [st, a, b] = data;
  const ch = st & 15;
  if ((st & 0xf0) === 0xb0) return { id: `${ch}:${a}`, v: b / 127, raw: b };
  if ((st & 0xf0) === 0xe0) return { id: `${ch}:bend`, v: ((b << 7) | a) / 16383, raw: null };
  return null;
}
export function createMidi({ root, P, say, done }) {
  let map = {};
  try {
    map = JSON.parse(localStorage.getItem(KEY)) || {};
  } catch {}
  let access = null;
  let last = null;
  const sliders = () => [...root.querySelectorAll('[role=slider]')].filter((e) => e.checkVisibility());
  const nameOf = (e) => (e.closest('.ph-fxnow') ? 'fx ' : '') + e.getAttribute('aria-label');
  const touch = (e) => {
    const s = e.target.closest?.('[role=slider]');
    if (s && root.contains(s)) last = nameOf(s);
  };
  root.addEventListener('pointerdown', touch, true);
  root.addEventListener('focusin', touch);
  let timer = 0;
  const want = new Map();
  let raf = 0;
  function flush() {
    raf = 0;
    const list = sliders();
    for (const [id, m] of want) {
      const el = list.find((s) => nameOf(s) === map[id]);
      if (!el) continue;
      const step = P.endless && m.raw != null;
      el.dispatchEvent(new CustomEvent(step ? 'kata-step' : 'kata-set', { detail: step ? m.sum : m.v }));
    }
    want.clear();
    clearTimeout(timer);
    timer = setTimeout(done, 400);
  }
  function onMessage(e) {
    const m = readMidi(e.data);
    if (!m) return;
    if (!map[m.id]) {
      const taken = new Set(Object.values(map));
      const list = sliders();
      const el = (last && !taken.has(last) && list.find((s) => nameOf(s) === last)) || list.find((s) => nameOf(s).startsWith('fx ') && !taken.has(nameOf(s)));
      if (!el) return;
      map[m.id] = nameOf(el);
      keep();
      say(el.getAttribute('aria-label'));
    }
    const was = want.get(m.id)?.sum || 0;
    want.set(m.id, { ...m, sum: was + (m.raw > 64 ? m.raw - 128 : m.raw) });
    raf ||= requestAnimationFrame(flush);
  }
  const keep = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify(map));
    } catch {}
  };
  const plug = () => access?.inputs.forEach((i) => (i.onmidimessage = onMessage));
  return {
    can: () => typeof navigator.requestMIDIAccess === 'function',
    async on() {
      if (access) return plug(), access.inputs.size;
      access = await navigator.requestMIDIAccess();
      access.onstatechange = plug;
      plug();
      return access.inputs.size;
    },
    off() {
      access?.inputs.forEach((i) => (i.onmidimessage = null));
    },
    count: () => Object.keys(map).length,
    forget: () => ((map = {}), keep()),
  };
}
