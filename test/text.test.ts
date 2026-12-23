import { describe, expect, it } from "vitest";
import { clean, short, shortEnd } from "../src/text.js";

// Suuntamerkit (bidi): LRE RLE PDF LRO RLO, LRI RLI FSI PDI sekä LRM RLM ALM. Näkymättömät: ZWSP ZWNJ ZWJ, WJ, BOM.
const BIDI = ["\u202a", "\u202b", "\u202c", "\u202d", "\u202e", "\u2066", "\u2067", "\u2068", "\u2069", "\u200e", "\u200f", "\u061c"];
const INVISIBLE = ["\u200b", "\u200c", "\u200d", "\u2060", "\ufeff"];

describe("clean", () => {
  it("poistaa suuntamerkit, jotka voisivat kääntää rivin näkyvän järjestyksen (Trojan Source)", () => {
    for (const ch of BIDI) {
      const out = clean(`työkalu${ch}OK`);
      expect(out, `U+${ch.codePointAt(0)!.toString(16)}`).not.toContain(ch);
      expect(out).toMatch(/^työkalu ?OK$/);
    }
  });

  it("poistaa näkymättömät merkit, joilla nimen voi naamioida toiseksi", () => {
    for (const ch of INVISIBLE) {
      const out = clean(`hae${ch}_tiedosto`);
      expect(out, `U+${ch.codePointAt(0)!.toString(16)}`).not.toContain(ch);
    }
  });

  it("RLO ei käännä VIRHE-sanaa näyttämään OK:lta raportin rivillä", () => {
    expect(clean("x\u202eEHRIV")).toBe("x EHRIV");
  });

  it("säilyttää tavallisen tekstin, ääkköset, emojin ja oikealta vasemmalle kirjoitetun tekstin", () => {
    expect(clean("Äänestä öljyä 🚀 שלום مرحبا")).toBe("Äänestä öljyä 🚀 שלום مرحبا");
  });

  it("ohjausmerkit ja rivinvaihdot kuten ennen", () => {
    expect(clean("a\n::warning::b\u001b[31m")).toBe("a ::warning::b [31m");
  });
});

describe("short", () => {
  it("ei halkaise merkkiparia (emoji) katkaisukohdassa", () => {
    const text = "a".repeat(299) + "🚀🚀";
    const out = short(text);
    expect(out.endsWith("…")).toBe(true);
    expect(out).not.toMatch(/[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/);
    expect(Array.from(out.slice(0, -1))).toHaveLength(300);
  });

  it("alle rajan ei katkaista", () => {
    expect(short("lyhyt")).toBe("lyhyt");
  });

  it("300 merkkiä kirjaimina ei katkaista, vaikka UTF-16-pituus ylittyy", () => {
    const text = "a".repeat(298) + "🚀🚀";
    expect(short(text)).toBe(text);
  });
});

describe("shortEnd", () => {
  it("pitkästä tekstistä säilyy loppu ja alkuun tulee katkaisumerkki", () => {
    const out = shortEnd("alku ".repeat(200) + "LOPPU: varsinainen virhe");
    expect(out.startsWith("…")).toBe(true);
    expect(out.endsWith("LOPPU: varsinainen virhe")).toBe(true);
    expect(Array.from(out)).toHaveLength(301);
  });

  it("lyhyt teksti ja tasan 300 merkkiä palautuvat sellaisinaan", () => {
    expect(shortEnd("lyhyt")).toBe("lyhyt");
    expect(shortEnd("a".repeat(300))).toBe("a".repeat(300));
  });

  it("siivoaa ohjausmerkit kuten short eikä halkaise emojia", () => {
    expect(shortEnd("rivi1\nrivi2\u001b[31m")).toBe(short("rivi1\nrivi2\u001b[31m"));
    const out = shortEnd("x".repeat(10) + "😀".repeat(300));
    expect(Array.from(out).slice(1).every((c) => c === "😀")).toBe(true);
  });
});
