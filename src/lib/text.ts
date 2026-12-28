/** Browsers submit line breaks as CRLF, which would make unchanged text look edited. */
export const normalizeText = (value: string) => value.replaceAll("\r\n", "\n").trim();

/** Removes what XML and Postgres reject: control characters, lone surrogates and non-characters. */
export const cleanText = (value: string) =>
  normalizeText(value)
    .replace(/(?!\n)[\p{Cc}\p{Cs}\uFFFE\uFFFF]/gu, (character) => (character === "\t" ? " " : ""))
    .trim();

/** The same, for text that must stay on one line. */
export const cleanLine = (value: string) => cleanText(value).replace(/\s+/g, " ");
