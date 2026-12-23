const MAX_MESSAGE = 300;

/**
 * Ohjausmerkit (C0, DEL, C1), rivin- ja kappaleenerottimet, suuntamerkit (U+061C, U+200E-U+200F,
 * U+202A-U+202E, U+2066-U+2069) sekä näkymättömät merkit (U+200B-U+200D, U+2060, U+FEFF).
 */
const UNSAFE = /[\u0000-\u001f\u007f-\u009f\u061c\u200b-\u200f\u2028-\u202e\u2060\u2066-\u2069\ufeff]/g;

/**
 * Siivoaa palvelimelta tulevan tekstin tulostettavaksi: ohjausmerkit (rivinvaihto, ESC jne.) muuttuvat
 * välilyönneiksi ja tyhjät tiivistetään. Näin palvelimen teksti ei voi aloittaa uutta riviä
 * (esim. GitHub Actionsin `::warning::`-komento) eikä lähettää terminaalille escape-sekvenssejä.
 * Myös suuntamerkit poistetaan, jotta palvelimen nimi tai viesti ei voi kääntää rivin näkyvää
 * järjestystä (Trojan Source, CVE-2021-42574), eikä näkymätön merkki naamioi nimeä toiseksi.
 */
export function clean(text: string): string {
  return text
    .replace(UNSAFE, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Kuten clean, mutta lyhentää yli 300 merkin tekstin. Merkit lasketaan koodipisteinä, joten emoji ei halkea kahtia. */
export function short(text: string): string {
  const one = clean(text);
  if (one.length <= MAX_MESSAGE) return one;
  const chars = Array.from(one);
  return chars.length > MAX_MESSAGE ? chars.slice(0, MAX_MESSAGE).join("") + "…" : one;
}

/**
 * Kuten short, mutta pitkästä tekstistä säilyy LOPPU. Kaatuneen ohjelman stderr päättyy varsinaiseen virheeseen
 * (esim. Pythonin jäljityksen viimeinen rivi), joten alun näyttäminen piilottaisi syyn.
 */
export function shortEnd(text: string): string {
  const one = clean(text);
  const chars = Array.from(one);
  return chars.length > MAX_MESSAGE ? "…" + chars.slice(-MAX_MESSAGE).join("") : one;
}
