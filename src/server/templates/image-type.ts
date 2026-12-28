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
