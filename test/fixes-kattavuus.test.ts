import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";

const src = new URL("../src/", import.meta.url);
const opas = readFileSync(new URL("../docs/fixes.md", import.meta.url), "utf8");

describe("docs/fixes.md", () => {
  it("jokaiselle lähdekoodin löydöstunnukselle on oma otsikko", () => {
    const tunnukset = new Set<string>();
    for (const nimi of readdirSync(src).filter((n) => n.endsWith(".ts"))) {
      const teksti = readFileSync(new URL(nimi, src), "utf8");
      for (const m of teksti.matchAll(/"([A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+)"/g)) tunnukset.add(m[1]);
    }
    expect(tunnukset.size).toBeGreaterThan(30);
    const puuttuu = [...tunnukset].filter((t) => !opas.includes(`### \`${t}\``));
    expect(puuttuu).toEqual([]);
  });
});

describe("README.md ja README.fi.md", () => {
  it.each(["README.md", "README.fi.md"])("%s mainitsee jokaisen lähdekoodin löydöstunnuksen", (nimi) => {
    // 23.12.2026: suomenkielisestä README:stä puuttui neljä tunnusta, jotka englanninkielisessä oli.
    const readme = readFileSync(new URL(`../${nimi}`, import.meta.url), "utf8");
    const tunnukset = new Set<string>();
    for (const tiedosto of readdirSync(src).filter((n) => n.endsWith(".ts"))) {
      const teksti = readFileSync(new URL(tiedosto, src), "utf8");
      for (const m of teksti.matchAll(/"([A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+)"/g)) tunnukset.add(m[1]);
    }
    expect([...tunnukset].filter((t) => !readme.includes(`\`${t}\``))).toEqual([]);
  });
});
