// Abre um .zip que veio de outro app (Polycam e companhia mandam o modelo e as
// imagens juntos) e devolve os arquivos soltos. Tudo no aparelho.
const bad = () => Object.assign(new Error('scan_bad'), { code: 'scan_bad' });
const TOP = 600e6; // depois de aberto: zip malfeito não enche a memória

/** @returns {Promise<File[]>} sem pastas e sem os arquivos escondidos do Mac */
export async function unzipFiles(file, want = /./) {
  const buf = await file.arrayBuffer();
  const v = new DataView(buf);
  let end = buf.byteLength - 22;
  const floor = Math.max(0, end - 65536);
  while (end >= floor && v.getUint32(end, true) !== 0x06054b50) end--;
  if (end < floor) throw bad();
  const out = [];
  let total = 0;
  let at = v.getUint32(end + 16, true);
  for (let i = v.getUint16(end + 10, true); i > 0; i--) {
    if (at + 46 > buf.byteLength || v.getUint32(at, true) !== 0x02014b50) throw bad();
    const [method, size, full] = [v.getUint16(at + 10, true), v.getUint32(at + 20, true), v.getUint32(at + 24, true)];
    const [n, x, c, head] = [v.getUint16(at + 28, true), v.getUint16(at + 30, true), v.getUint16(at + 32, true), v.getUint32(at + 42, true)];
    const path = new TextDecoder().decode(new Uint8Array(buf, at + 46, n));
    at += 46 + n + x + c;
    const name = path.split(/[\\/]/).at(-1);
    if (!name || name.startsWith('._') || path.startsWith('__MACOSX') || !want.test(name)) continue;
    total += full;
    if (total > TOP) throw Object.assign(new Error('scan_big'), { code: 'scan_big' });
    if (head + 30 > buf.byteLength || (method !== 0 && method !== 8)) throw bad();
    const from = head + 30 + v.getUint16(head + 26, true) + v.getUint16(head + 28, true);
    const part = new Blob([new Uint8Array(buf, from, size)]);
    const blob = method === 8 ? await new Response(part.stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob() : part;
    out.push(new File([blob], name));
  }
  return out;
}
