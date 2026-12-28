/** Browsers submit line breaks as CRLF, which would make unchanged text look edited. */
export const normalizeText = (value: string) => value.replaceAll("\r\n", "\n").trim();
