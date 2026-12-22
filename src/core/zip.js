// Um .zip sem compressão, pra baixar vários arquivos de uma vez (PNG já vem
// comprimido). Só o necessário do formato: cabeçalhos, índice e fim.
const TABLE = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? (n >>> 1) ^ 0xedb88320 : n >>> 1;
  return n >>> 0;
});
export function crc32(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = TABLE[(c ^ bytes[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
/** files: [{ name, blob }] → Blob .zip */
export async function zipFiles(files) {
  const parts = [];
  const index = [];
  let at = 0;
  for (const { name, blob } of files) {
    const data = new Uint8Array(await blob.arrayBuffer());
    const n = new TextEncoder().encode(name);
    const head = (central) => {
      const v = new DataView(new ArrayBuffer(central ? 46 : 30));
      const o = central ? 2 : 0;
      v.setUint32(0, central ? 0x02014b50 : 0x04034b50, true);
      if (central) v.setUint16(4, 20, true);
      v.setUint16(4 + o, 20, true);
      v.setUint16(6 + o, 0x0800, true); // nome em UTF-8
      v.setUint16(12 + o, 0x21, true); // 1/1/1980
      v.setUint32(14 + o, crc32(data), true);
      v.setUint32(18 + o, data.length, true);
      v.setUint32(22 + o, data.length, true);
      v.setUint16(26 + o, n.length, true);
      if (central) v.setUint32(42, at, true);
      return v.buffer;
    };
    index.push(head(true), n);
    parts.push(head(false), n, data);
    at += 30 + n.length + data.length;
  }
  const size = index.reduce((s, b) => s + b.byteLength, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, files.length, true);
  end.setUint16(10, files.length, true);
  end.setUint32(12, size, true);
  end.setUint32(16, at, true);
  return new Blob([...parts, ...index, end.buffer], { type: 'application/zip' });
}
