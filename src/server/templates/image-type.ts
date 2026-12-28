export type ImageSize = { width: number; height: number };
export type BannerType = { mime: "image/png" | "image/jpeg"; extension: "png" | "jpg" };

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const PNG_FIRST_CHUNK = [0x49, 0x48, 0x44, 0x52]; // "IHDR", after the signature and a length
const JPEG_START = [0xff, 0xd8, 0xff];

const matches = (bytes: Uint8Array, expected: number[], offset = 0) =>
  expected.every((byte, index) => bytes[offset + index] === byte);

/** Looks at the content: the file name and the browser's declared type can both be wrong. */
export function detectBannerType(bytes: Uint8Array): BannerType | null {
  if (matches(bytes, PNG_SIGNATURE) && matches(bytes, PNG_FIRST_CHUNK, 12)) {
    return { mime: "image/png", extension: "png" };
  }
  if (matches(bytes, JPEG_START)) return { mime: "image/jpeg", extension: "jpg" };
  return null;
}

/** Null when the file is damaged. */
export function readImageSize(bytes: Uint8Array): ImageSize | null {
  const type = detectBannerType(bytes);
  if (!type) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const size = type.extension === "png" ? readPngSize(view) : readJpegSize(view);
  return size && size.width > 0 && size.height > 0 ? size : null;
}

function readPngSize(view: DataView): ImageSize | null {
  if (view.byteLength < 24) return null;
  return { width: view.getUint32(16), height: view.getUint32(20) };
}

/** Walks the segments until the frame header (SOF), which holds the size. */
function readJpegSize(view: DataView): ImageSize | null {
  let offset = 2;
  while (offset + 9 <= view.byteLength) {
    if (view.getUint8(offset) !== 0xff) return null;
    const marker = view.getUint8(offset + 1);
    if (marker === 0xff) {
      offset += 1; // Padding before a marker.
      continue;
    }
    // C4, C8 and CC share the range but are not frame headers.
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      return { height: view.getUint16(offset + 5), width: view.getUint16(offset + 7) };
    }
    offset += 2 + view.getUint16(offset + 2);
  }
  return null;
}
