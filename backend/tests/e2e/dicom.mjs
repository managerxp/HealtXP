// A tiny valid DICOM file (explicit little endian, 16-bit greyscale gradient) for tests.
export function makeDicom({ name = "Rao^Meena", id = "UMR1", size = 64 } = {}) {
  const parts = [];
  const even = (b) => (b.length % 2 ? Buffer.concat([b, Buffer.from([0])]) : b);
  const el = (group, elem, vr, value) => {
    const v = Buffer.isBuffer(value) ? value : even(Buffer.from(String(value), "latin1"));
    const head = Buffer.alloc(vr === "OW" ? 12 : 8);
    head.writeUInt16LE(group, 0); head.writeUInt16LE(elem, 2); head.write(vr, 4, "latin1");
    if (vr === "OW") head.writeUInt32LE(v.length, 8); else head.writeUInt16LE(v.length, 6);
    return Buffer.concat([head, v]);
  };
  const us = (n) => { const b = Buffer.alloc(2); b.writeUInt16LE(n); return b; };
  const meta = el(0x0002, 0x0010, "UI", "1.2.840.10008.1.2.1\0");
  const metaLen = Buffer.alloc(4); metaLen.writeUInt32LE(meta.length);
  parts.push(Buffer.alloc(128), Buffer.from("DICM"), el(0x0002, 0x0000, "UL", metaLen), meta);
  parts.push(el(0x0008, 0x0060, "CS", "DX"), el(0x0008, 0x0020, "DA", "20261224"));
  parts.push(el(0x0010, 0x0010, "PN", name), el(0x0010, 0x0020, "LO", id));
  parts.push(el(0x0028, 0x0002, "US", us(1)), el(0x0028, 0x0004, "CS", "MONOCHROME2"), el(0x0028, 0x0010, "US", us(size)), el(0x0028, 0x0011, "US", us(size)));
  parts.push(el(0x0028, 0x0100, "US", us(16)), el(0x0028, 0x0101, "US", us(12)), el(0x0028, 0x0102, "US", us(11)), el(0x0028, 0x0103, "US", us(0)));
  const pixels = Buffer.alloc(size * size * 2);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) pixels.writeUInt16LE(Math.round(((x + y) / (2 * size - 2)) * 4000), (y * size + x) * 2);
  parts.push(el(0x7fe0, 0x0010, "OW", pixels));
  return Buffer.concat(parts);
}
