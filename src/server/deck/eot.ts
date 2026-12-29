/**
 * Wraps a TrueType font as Embedded OpenType, the form in which PowerPoint files carry fonts.
 * Layout: https://www.w3.org/submissions/EOT/ (version 0x00020001, not compressed).
 */
export function toEot(font: Buffer): Buffer {
  const tables = readTables(font);
  const [os2, head, name] = ["OS/2", "head", "name"].map((tag) => {
    const table = tables.get(tag);
    if (!table) throw new Error(`The font has no ${tag} table`);
    return table;
  });

  const fixed = Buffer.alloc(82);
  fixed.writeUInt32LE(font.length, 4);
  fixed.writeUInt32LE(0x00020001, 8);
  os2.copy(fixed, 16, 32, 42); // PANOSE
  fixed.writeUInt8(1, 26); // Default character set
  fixed.writeUInt8(os2.readUInt16BE(62) & 1, 27); // Italic
  fixed.writeUInt32LE(os2.readUInt16BE(4), 28); // Weight
  fixed.writeUInt16LE(os2.readUInt16BE(8), 32); // Embedding permission
  fixed.writeUInt16LE(0x504c, 34); // Magic number
  for (let index = 0; index < 4; index++) {
    fixed.writeUInt32LE(os2.readUInt32BE(42 + index * 4), 36 + index * 4); // Unicode ranges
  }
  for (let index = 0; index < 2; index++) {
    fixed.writeUInt32LE(os2.readUInt32BE(78 + index * 4), 52 + index * 4); // Code pages
  }
  fixed.writeUInt32LE(head.readUInt32BE(8), 60); // Checksum
  // 64 to 81 stay zero: four reserved numbers and padding.

  const strings = [1, 2, 5, 4].map((id) => {
    const text = readName(name, id);
    const size = Buffer.alloc(2);
    size.writeUInt16LE(text.length);
    return Buffer.concat([size, text, Buffer.alloc(2)]);
  });
  const noRootString = Buffer.alloc(2);
  const file = Buffer.concat([fixed, ...strings, noRootString, font]);
  file.writeUInt32LE(file.length, 0);
  return file;
}

function readTables(font: Buffer): Map<string, Buffer> {
  const count = font.readUInt16BE(4);
  return new Map(
    Array.from({ length: count }, (_, index) => {
      const entry = 12 + index * 16;
      const start = font.readUInt32BE(entry + 8);
      return [
        font.toString("latin1", entry, entry + 4),
        font.subarray(start, start + font.readUInt32BE(entry + 12)),
      ];
    }),
  );
}

const WINDOWS = 3;
const ENGLISH = 0x409;

/** The English name in little-endian UTF-16. The font stores it in big-endian. */
function readName(table: Buffer, id: number): Buffer {
  const strings = table.readUInt16BE(4);
  for (let index = 0; index < table.readUInt16BE(2); index++) {
    const entry = 6 + index * 12;
    const [platform, , language, nameId, length, offset] = [0, 2, 4, 6, 8, 10].map((at) =>
      table.readUInt16BE(entry + at),
    );
    if (platform === WINDOWS && language === ENGLISH && nameId === id) {
      return Buffer.from(table.subarray(strings + offset, strings + offset + length)).swap16();
    }
  }
  return Buffer.alloc(0);
}
