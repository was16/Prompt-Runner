import "server-only";

import { readFile } from "node:fs/promises";
import { join } from "node:path";

import JSZip from "jszip";

import type { DeckFace } from "@/config/deck-style";
import { toEot } from "@/server/deck/eot";

const RELATIONSHIP = "http://schemas.openxmlformats.org/officeDocument/2006/relationships/font";
const WEIGHTS = { regular: "Regular", bold: "Bold" } as const;

/** Corrects what the library writes and adds what it cannot: the fonts. */
export async function finishPptx(pptx: Buffer, faces: DeckFace[]): Promise<Buffer> {
  const zip = await JSZip.loadAsync(pptx);
  await removeRepeatedProperties(zip);
  await embedFonts(zip, faces);
  return zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
}

/**
 * The library repeats the paragraph's properties before every piece of text. Only the first ones
 * are valid, and the others would remove the bullet of a point that has a label.
 */
async function removeRepeatedProperties(zip: JSZip) {
  for (const file of zip.file(/^ppt\/slides\/slide\d+\.xml$/)) {
    const xml = await file.async("string");
    zip.file(file.name, xml.replace(/<\/a:r><a:pPr[^>]*?(?:\/>|>[\s\S]*?<\/a:pPr>)/g, "</a:r>"));
  }
}

/**
 * Puts the fonts inside the file, so the slides look right on computers that do not have them.
 * They are complete, so people can also edit the text. Programs that cannot read embedded fonts
 * use an installed font instead.
 */
async function embedFonts(zip: JSZip, faces: DeckFace[]) {
  // PowerPoint refuses a font that is listed twice.
  const embedded = [...new Set(faces)].filter((face) => face !== "Arial");
  if (embedded.length === 0) return;

  const relationships: string[] = [];
  const list: string[] = [];
  for (const face of embedded) {
    const weights: string[] = [];
    for (const [element, weight] of Object.entries(WEIGHTS)) {
      const id = `rIdFont${relationships.length + 1}`;
      const file = `font${relationships.length + 1}.fntdata`;
      zip.file(`ppt/fonts/${file}`, toEot(await readFont(face, weight)));
      relationships.push(`<Relationship Id="${id}" Type="${RELATIONSHIP}" Target="fonts/${file}"/>`);
      weights.push(`<p:${element} r:id="${id}"/>`);
    }
    list.push(`<p:embeddedFont><p:font typeface="${face}"/>${weights.join("")}</p:embeddedFont>`);
  }

  await edit(zip, "[Content_Types].xml", /<Types[^>]*>/, (tag) =>
    `${tag}<Default Extension="fntdata" ContentType="application/x-fontdata"/>`,
  );
  await edit(zip, "ppt/_rels/presentation.xml.rels", /<\/Relationships>/, (tag) =>
    `${relationships.join("")}${tag}`,
  );
  await edit(zip, "ppt/presentation.xml", /<p:notesSz[^>]*\/>/, (tag) =>
    `${tag}<p:embeddedFontLst>${list.join("")}</p:embeddedFontLst>`,
  );
  // Keeps the complete fonts when someone saves the file again in PowerPoint.
  await edit(zip, "ppt/presentation.xml", /<p:presentation[^>]*>/, (tag) =>
    tag.replace(/ saveSubsetFonts="[^"]*"/, "").replace("<p:presentation", '<p:presentation embedTrueTypeFonts="1"'),
  );
}

const readFont = (face: DeckFace, weight: string) =>
  readFile(join(process.cwd(), "assets", "fonts", `${face}-${weight}.ttf`));

/** Fails instead of writing a file without its fonts, in case the library changes its output. */
async function edit(zip: JSZip, path: string, pattern: RegExp, replace: (match: string) => string) {
  const xml = await zip.file(path)?.async("string");
  if (!xml || !pattern.test(xml)) throw new Error(`Unexpected content in ${path}`);
  zip.file(path, xml.replace(pattern, replace));
}
