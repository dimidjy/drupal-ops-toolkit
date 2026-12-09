/**
 * Parses a screen size such as "390x844".
 *
 * @param {string} text
 * @returns {{ width: number, height: number }}
 */
export function parseViewport(text) {
  const match = /^(\d{2,5})x(\d{2,5})$/.exec(String(text).trim());
  if (!match) throw new Error(`Bad viewport "${text}": use WIDTHxHEIGHT, e.g. 390x844`);
  return { width: Number(match[1]), height: Number(match[2]) };
}
