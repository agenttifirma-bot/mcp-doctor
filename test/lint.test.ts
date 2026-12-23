import { describe, expect, it } from "vitest";
import { lintTools } from "../src/lint.js";

const okSchema = { type: "object", properties: { a: { type: "string", description: "kuvaus" } }, required: ["a"] };
const good = { name: "hyva", description: "Riittävän pitkä kuvaus työkalulle.", inputSchema: okSchema };

const ids = (tools: Parameters<typeof lintTools>[0]) => lintTools(tools).map((f) => f.id);

describe("lintTools", () => {
  it("kunnossa oleva työkalu ei anna löydöksiä", () => {
    expect(lintTools([good])).toEqual([]);
  });

  it("raportoi päällekkäiset nimet kerran ja virheenä", () => {
    const f = lintTools([good, good]);
    expect(f.filter((x) => x.id === "TOOL_DUPLICATE")).toHaveLength(1);
    expect(f.find((x) => x.id === "TOOL_DUPLICATE")?.severity).toBe("error");
    expect(f).toHaveLength(1); // duplikaatin skeemaa ei tarkisteta kahdesti
  });

  it("duplikaatin muut löydökset raportoidaan vain kerran", () => {
    const bad = { name: "x", inputSchema: okSchema }; // kuvaus puuttuu
    const f = lintTools([bad, bad]);
    expect(f.filter((x) => x.id === "TOOL_DESC_MISSING")).toHaveLength(1);
    expect(f.filter((x) => x.id === "TOOL_DUPLICATE")).toHaveLength(1);
  });

  it("nimi: virhe kielletyistä merkeistä, varoitus pisteestä tai yli 64 merkistä", () => {
    expect(lintTools([{ ...good, name: "a b" }]).find((x) => x.id === "TOOL_NAME_INVALID")?.severity).toBe("error");
    expect(lintTools([{ ...good, name: "" }]).find((x) => x.id === "TOOL_NAME_INVALID")).toBeDefined();
    expect(lintTools([{ ...good, name: "a".repeat(129) }]).find((x) => x.id === "TOOL_NAME_INVALID")).toBeDefined();
    expect(lintTools([{ ...good, name: "a.b" }]).find((x) => x.id === "TOOL_NAME_PORTABILITY")?.severity).toBe("warning");
    expect(lintTools([{ ...good, name: "a".repeat(65) }]).find((x) => x.id === "TOOL_NAME_PORTABILITY")).toBeDefined();
    expect(ids([{ ...good, name: "a".repeat(64) }])).toEqual([]);
  });

  it("kuvaus: puuttuva ja tyhjä on varoitus, lyhyt on huomio", () => {
    expect(lintTools([{ name: "x", inputSchema: okSchema }]).find((f) => f.id === "TOOL_DESC_MISSING")?.severity).toBe("warning");
    expect(ids([{ name: "x", description: "   ", inputSchema: okSchema }])).toContain("TOOL_DESC_MISSING");
    expect(lintTools([{ name: "x", description: "lyhyt", inputSchema: okSchema }]).find((f) => f.id === "TOOL_DESC_SHORT")?.severity).toBe("info");
  });

  it("syöteskeema: puuttuva tai muu kuin object on virhe", () => {
    expect(ids([{ ...good, inputSchema: undefined }])).toContain("SCHEMA_NOT_OBJECT");
    expect(ids([{ ...good, inputSchema: { type: "string" } }])).toContain("SCHEMA_NOT_OBJECT");
  });

  it("required: tuntematon kenttä ja väärä muoto ovat virheitä", () => {
    const unknown = lintTools([{ ...good, inputSchema: { type: "object", properties: {}, required: ["puuttuu"] } }]);
    expect(unknown.find((f) => f.id === "SCHEMA_REQUIRED_UNKNOWN")?.message).toContain("puuttuu");
    expect(ids([{ ...good, inputSchema: { type: "object", required: ["x"] } }])).toContain("SCHEMA_REQUIRED_UNKNOWN");
    expect(ids([{ ...good, inputSchema: { type: "object", properties: {}, required: "x" } }])).toContain("SCHEMA_REQUIRED_INVALID");
    expect(ids([{ ...good, inputSchema: { type: "object", properties: {}, required: [1] } }])).toContain("SCHEMA_REQUIRED_INVALID");
  });

  // Tapaukset ovat oikeista palvelimista (ajo 23.12.2026): Notionin palvelin kuvaa kentän anyOf-haarassa,
  // ja Pythonin docstringistä syntyvät kuvaukset luettelevat kentät työkalun kuvauksessa ("Args:").
  it("kenttä: kuvaus anyOf-, oneOf- tai allOf-haarassa riittää", () => {
    for (const key of ["anyOf", "oneOf", "allOf"]) {
      const schema = { type: "object", properties: { sort: { [key]: [{ type: "object", description: "Järjestysehdot." }, { type: "string" }] } } };
      expect(ids([{ ...good, inputSchema: schema }])).toEqual([]);
    }
  });

  it("kenttä: haarat ilman kuvausta tai tyhjällä kuvauksella eivät riitä", () => {
    const schema = { type: "object", properties: { sort: { anyOf: [{ type: "object", description: "  " }, { type: "string" }, "roska"] } } };
    expect(lintTools([{ ...good, inputSchema: schema }]).map((f) => [f.id, f.severity])).toEqual([["SCHEMA_PROP_DESC_MISSING", "warning"]]);
  });

  it("kenttä: työkalun kuvauksessa omalla rivillään kuvattu kenttä on huomio, ei varoitus", () => {
    const description = "Search the web.\n\nArgs:\n    query: The search query string\n    max_results (int): Maximum number of results\n- `region`: Region code";
    const schema = { type: "object", properties: { query: { type: "string" }, max_results: { type: "integer" }, region: { type: "string" }, other: { type: "string" } } };
    const f = lintTools([{ name: "search", description, inputSchema: schema }]);
    expect(f.map((x) => [x.id, x.severity, x.message])).toEqual([
      ["SCHEMA_PROP_DESC_IN_TOOL_DESC", "info", "kentän 'query' kuvaus on vain työkalun kuvauksessa, ei skeemassa"],
      ["SCHEMA_PROP_DESC_IN_TOOL_DESC", "info", "kentän 'max_results' kuvaus on vain työkalun kuvauksessa, ei skeemassa"],
      ["SCHEMA_PROP_DESC_IN_TOOL_DESC", "info", "kentän 'region' kuvaus on vain työkalun kuvauksessa, ei skeemassa"],
      ["SCHEMA_PROP_DESC_MISSING", "warning", "kentältä 'other' puuttuu kuvaus"],
    ]);
  });

  it("kenttä: pelkkä maininta lauseen keskellä ei ole kuvaus", () => {
    const description = "Write content to the given path. Use the path: prefix carefully, and see query for details.";
    const schema = { type: "object", properties: { path: { type: "string" }, query: { type: "string" } } };
    expect(ids([{ name: "write", description, inputSchema: schema }])).toEqual(["SCHEMA_PROP_DESC_MISSING", "SCHEMA_PROP_DESC_MISSING"]);
  });

  it("kenttä: nimen erikoismerkit eivät riko riviehtoa eivätkä osu väärään kenttään", () => {
    const description = "Tool.\n\nArgs:\n    a.b: first\n    axb: second";
    const schema = { type: "object", properties: { "a.b": { type: "string" }, "a(b": { type: "string" }, ab: { type: "string" } } };
    expect(ids([{ name: "t", description, inputSchema: schema }])).toEqual(["SCHEMA_PROP_DESC_IN_TOOL_DESC", "SCHEMA_PROP_DESC_MISSING", "SCHEMA_PROP_DESC_MISSING"]);
  });

  // Tarkastajan löydökset PR:ssä #61: viivaerotin vaatii välilyönnin, muuten yhdyssana näyttäisi kentän kuvaukselta.
  it("kenttä: viivaerotin välilyöntien kanssa ('nimi - teksti', 'nimi \u2013 teksti') kuvaa kentän", () => {
    const description = "Tool.\n\nParameters:\n    query - The search query\n    limit \u2013 Maximum number of results\n    - `region` - Region code\n    max (int) - Upper bound";
    const schema = { type: "object", properties: { query: { type: "string" }, limit: { type: "integer" }, region: { type: "string" }, max: { type: "integer" } } };
    expect(ids([{ name: "t", description, inputSchema: schema }])).toEqual([
      "SCHEMA_PROP_DESC_IN_TOOL_DESC",
      "SCHEMA_PROP_DESC_IN_TOOL_DESC",
      "SCHEMA_PROP_DESC_IN_TOOL_DESC",
      "SCHEMA_PROP_DESC_IN_TOOL_DESC",
    ]);
  });

  it("kenttä: yhdyssana rivin alussa ei kuvaa kenttää ('- file-based paths only', 'query-string: x')", () => {
    const description = "Read files.\n\n- file-based paths only\nquery-string: x\nmode\u2013specific: y\nlimit -1 means no limit";
    const schema = { type: "object", properties: { file: { type: "string" }, query: { type: "string" }, mode: { type: "string" }, limit: { type: "integer" } } };
    expect(lintTools([{ name: "read", description, inputSchema: schema }]).map((f) => [f.id, f.severity])).toEqual([
      ["SCHEMA_PROP_DESC_MISSING", "warning"],
      ["SCHEMA_PROP_DESC_MISSING", "warning"],
      ["SCHEMA_PROP_DESC_MISSING", "warning"],
      ["SCHEMA_PROP_DESC_MISSING", "warning"],
    ]);
  });

  // Tarkastajan löydökset PR:ssä #63: tyhjä tai pelkästä tyhjämerkistä koostuva nimi teki regexistä neliöllisen
  // (50 000 välilyöntiä vei noin 8 s) ja osui riveihin kuten ": teksti". Palvelin hallitsee sekä nimeä että kuvausta.
  it("kenttä: tyhjä tai tyhjämerkkinen nimi ei jumita eikä osu riviin ': teksti'", () => {
    const schema = { type: "object", properties: { "": { type: "string" }, " ": { type: "string" }, "\t": { type: "string" } } };
    const slow = "Tool.\n" + " ".repeat(50_000) + "x\n" + "\t".repeat(50_000) + "x";
    const start = performance.now();
    const f = lintTools([{ name: "t", description: slow, inputSchema: schema }]);
    expect(performance.now() - start).toBeLessThan(1000);
    expect(f.map((x) => x.id)).toEqual(["SCHEMA_PROP_DESC_MISSING", "SCHEMA_PROP_DESC_MISSING", "SCHEMA_PROP_DESC_MISSING"]);
    const wrongHit = "Tool.\n: teksti\n(x): teksti\n - teksti";
    expect(ids([{ name: "t", description: wrongHit, inputSchema: schema }])).toEqual(["SCHEMA_PROP_DESC_MISSING", "SCHEMA_PROP_DESC_MISSING", "SCHEMA_PROP_DESC_MISSING"]);
  });

  it("kenttä: yli 128 merkin nimeä ei etsitä työkalun kuvauksesta (40 000 merkin nimi kaatoi regexin)", () => {
    const long = "a".repeat(129);
    const huge = "b".repeat(40_000);
    const description = `Tool.\n${"c".repeat(128)}: kuvattu\n${long}: kuvattu\n${huge}: kuvattu`;
    const schema = { type: "object", properties: { [long]: { type: "string" }, [huge]: { type: "string" }, ["c".repeat(128)]: { type: "string" } } };
    expect(ids([{ name: "t", description, inputSchema: schema }])).toEqual([
      "SCHEMA_PROP_DESC_MISSING",
      "SCHEMA_PROP_DESC_MISSING",
      "SCHEMA_PROP_DESC_IN_TOOL_DESC",
    ]);
  });

  it("kenttä: työkalun kuvauksesta etsitään vain 20 000 ensimmäistä merkkiä (työ = kentät x kuvauksen pituus)", () => {
    const schema = { type: "object", properties: { early: { type: "string" }, late: { type: "string" } } };
    const description = "Tool.\nearly: alussa\n" + "x".repeat(20_000) + "\nlate: lopussa";
    expect(ids([{ name: "t", description, inputSchema: schema }])).toEqual(["SCHEMA_PROP_DESC_IN_TOOL_DESC", "SCHEMA_PROP_DESC_MISSING"]);
  });

  it("sisäkkäinen kenttä: kuvaus anyOf-haarassa riittää, mutta työkalun kuvaus ei", () => {
    const description = "Tool.\n\nArgs:\n    b: described only here";
    const withBranch = { type: "object", properties: { opts: { type: "object", description: "Options.", properties: { a: { anyOf: [{ type: "string", description: "A." }, { type: "null" }] } } } } };
    expect(ids([{ ...good, inputSchema: withBranch }])).toEqual([]);
    const withoutBranch = { type: "object", properties: { opts: { type: "object", description: "Options.", properties: { b: { anyOf: [{ type: "string" }, { type: "null" }] } } } } };
    expect(lintTools([{ name: "t", description, inputSchema: withoutBranch }]).map((f) => [f.id, f.severity])).toEqual([["SCHEMA_NESTED_DESC_MISSING", "info"]]);
  });

  it("kenttä: puuttuva kuvaus ja tyyppi ovat varoituksia", () => {
    const f = lintTools([{ ...good, inputSchema: { type: "object", properties: { x: {}, y: { type: "string" }, z: { type: "string", description: " " } } } }]);
    expect(f.filter((x) => x.id === "SCHEMA_PROP_UNTYPED")).toHaveLength(1);
    expect(f.filter((x) => x.id === "SCHEMA_PROP_DESC_MISSING")).toHaveLength(3);
    expect(f.every((x) => x.severity === "warning")).toBe(true);
  });

  it("anyOf/enum/$ref riittävät tyypiksi", () => {
    const props = { a: { anyOf: [{ type: "string" }], description: "k" }, b: { enum: [1, 2], description: "k" }, c: { $ref: "#/x", description: "k" } };
    expect(lintTools([{ ...good, inputSchema: { type: "object", properties: props } }])).toEqual([]);
  });

  it("tulosskeema: väärä tyyppi on virhe, kunnollinen ei anna löydöksiä", () => {
    expect(ids([{ ...good, outputSchema: { type: "array" } }])).toContain("OUTPUT_SCHEMA_NOT_OBJECT");
    expect(lintTools([{ ...good, outputSchema: { type: "object", properties: { sum: { type: "number" } } } }])).toEqual([]);
  });

  it("required ei anna virhettä, kun kentät voivat tulla allOf/anyOf/oneOf/$ref-rakenteen kautta", () => {
    for (const k of ["allOf", "anyOf", "oneOf", "$ref"]) {
      const schema = { type: "object", [k]: k === "$ref" ? "#/$defs/x" : [{}], required: ["a"] };
      expect(ids([{ ...good, inputSchema: schema }])).not.toContain("SCHEMA_REQUIRED_UNKNOWN");
    }
  });

  it("required: perityt avaimet (constructor) eivät ole kenttiä", () => {
    const schema = { type: "object", properties: { a: { type: "string", description: "kuvaus" } }, required: ["constructor"] };
    expect(ids([{ ...good, inputSchema: schema }])).toContain("SCHEMA_REQUIRED_UNKNOWN");
  });

  it("boolean-skeema kentän määrittelynä on kelvollinen eikä anna varoitusta", () => {
    const schema = { type: "object", properties: { a: true } };
    expect(ids([{ ...good, inputSchema: schema }])).toEqual([]);
  });

  describe("sisäkkäiset skeemat", () => {
    // Muoto kuten server-memoryn create_entities: taulukko objekteja, joiden kentät on kuvattu.
    const entities = (item: Record<string, unknown>) => ({
      ...good,
      inputSchema: { type: "object", properties: { entities: { type: "array", description: "Lisättävät entiteetit", items: item } }, required: ["entities"] },
    });
    const okItem = {
      type: "object",
      properties: { name: { type: "string", description: "Nimi" }, tags: { type: "array", items: { type: "string" }, description: "Tunnisteet" } },
      required: ["name"],
    };

    it("hyvin kuvattu sisäkkäinen rakenne ei anna löydöksiä", () => {
      expect(lintTools([entities(okItem)])).toEqual([]);
    });

    it("taulukon alkion kentän puuttuva kuvaus ja tyyppi ovat huomioita polun kanssa", () => {
      const f = lintTools([entities({ type: "object", properties: { name: { type: "string" }, extra: {} } })]);
      const desc = f.filter((x) => x.id === "SCHEMA_NESTED_DESC_MISSING");
      expect(desc.map((x) => x.message)).toEqual(["kentältä 'entities[].name' puuttuu kuvaus", "kentältä 'entities[].extra' puuttuu kuvaus"]);
      expect(f.find((x) => x.id === "SCHEMA_NESTED_PROP_UNTYPED")?.message).toContain("'entities[].extra'");
      expect(f.every((x) => x.severity === "info")).toBe(true);
    });

    it("sisäkkäisen objektin tuntematon required-kenttä on virhe", () => {
      const f = lintTools([entities({ ...okItem, required: ["name", "nimi"] })]);
      expect(f).toHaveLength(1);
      expect(f[0]).toMatchObject({ id: "SCHEMA_REQUIRED_UNKNOWN", severity: "error" });
      expect(f[0].message).toContain("'entities[].nimi'");
      expect(ids([entities({ ...okItem, required: "name" })])).toEqual(["SCHEMA_REQUIRED_INVALID"]);
    });

    it("taulukko ilman items-määrittelyä on varoitus ylä- ja alatasolla", () => {
      const top = lintTools([{ ...good, inputSchema: { type: "object", properties: { ids: { type: "array", description: "Tunnisteet" } } } }]);
      expect(top).toEqual([expect.objectContaining({ id: "SCHEMA_ARRAY_ITEMS_MISSING", severity: "warning" })]);
      expect(top[0].message).toContain("'ids'");
      const deep = lintTools([entities({ ...okItem, properties: { ...okItem.properties, tags: { type: "array", description: "Tunnisteet" } } })]);
      expect(deep.map((x) => x.id)).toEqual(["SCHEMA_ARRAY_ITEMS_MISSING"]);
      expect(deep[0].message).toContain("'entities[].tags'");
      // type-lista ja prefixItems tunnistetaan
      expect(ids([{ ...good, inputSchema: { type: "object", properties: { x: { type: ["array", "null"], description: "x" } } } }])).toEqual(["SCHEMA_ARRAY_ITEMS_MISSING"]);
      expect(ids([{ ...good, inputSchema: { type: "object", properties: { x: { type: "array", description: "x", prefixItems: [{ type: "string" }] } } } }])).toEqual([]);
    });

    it("sisäkkäinen objekti ilman taulukkoa tarkistetaan pistepolulla", () => {
      const schema = { type: "object", properties: { opts: { type: "object", description: "Valinnat", properties: { depth: { type: "integer" } } } } };
      expect(lintTools([{ ...good, inputSchema: schema }]).map((x) => x.message)).toEqual(["kentältä 'opts.depth' puuttuu kuvaus"]);
    });

    it("syvä rakenne katkaistaan eikä kaada tarkistusta", () => {
      let node: Record<string, unknown> = { type: "string" };
      for (let i = 0; i < 50; i++) node = { type: "object", description: "taso", properties: { a: node } };
      const f = lintTools([{ ...good, inputSchema: { type: "object", properties: { root: node } } }]);
      expect(f.filter((x) => x.severity !== "info")).toEqual([]);
      expect(f.length).toBeLessThan(15);
    });

    it("tulosskeeman sisältöä ei tarkisteta (kuten ennenkin)", () => {
      expect(ids([{ ...good, outputSchema: { type: "object", properties: { x: { type: "array" } } } }])).toEqual([]);
    });
  });
  describe("yhdistelmähaarat ja tuple-taulukot", () => {
    const withProp = (def: Record<string, unknown>) => [{ ...good, inputSchema: { type: "object", properties: { x: def } } }];

    it("nullable-taulukko anyOf-haarassa ilman items-määrittelyä on varoitus", () => {
      const f = lintTools(withProp({ description: "x", anyOf: [{ type: "array" }, { type: "null" }] }));
      expect(f).toEqual([expect.objectContaining({ id: "SCHEMA_ARRAY_ITEMS_MISSING", severity: "warning" })]);
      expect(f[0].message).toContain("'x.anyOf[0]'");
    });

    it("haaroilta ei vaadita omaa kuvausta, eikä kunnossa oleva haara anna löydöksiä", () => {
      expect(ids(withProp({ description: "x", anyOf: [{ type: "string" }, { type: "null" }] }))).toEqual([]);
      expect(ids(withProp({ description: "x", oneOf: [{ type: "array", items: { type: "string" } }, { type: "string" }] }))).toEqual([]);
    });

    it("oneOf-haaran objekti tarkistetaan kuten sisäkkäinen objekti", () => {
      const f = lintTools(withProp({ description: "x", oneOf: [{ type: "object", properties: { nimi: { type: "string" } } }] }));
      expect(f.map((y) => [y.id, y.severity])).toEqual([["SCHEMA_NESTED_DESC_MISSING", "info"]]);
      expect(f[0].message).toContain("'x.oneOf[0].nimi'");
    });

    it("allOf-haaran rikkinäinen required on virhe", () => {
      expect(ids(withProp({ description: "x", type: "object", properties: {}, allOf: [{ properties: { a: { type: "string", description: "a" } }, required: "a" }] }))).toEqual(["SCHEMA_REQUIRED_INVALID"]);
    });

    it("haaran required saa viitata vanhemman kenttiin (ei väärää virhettä)", () => {
      const schema = { type: "object", properties: { a: { type: "string", description: "a" }, b: { type: "string", description: "b" } }, anyOf: [{ required: ["a"] }, { required: ["b"] }] };
      expect(ids([{ ...good, inputSchema: schema }])).toEqual([]);
      const wrong = { ...schema, anyOf: [{ required: ["c"] }] };
      expect(ids([{ ...good, inputSchema: wrong }])).toEqual(["SCHEMA_REQUIRED_UNKNOWN"]);
    });

    it("ylätason allOf-haaran kentät tarkistetaan", () => {
      const schema = { type: "object", properties: {}, allOf: [{ properties: { q: { type: "array", description: "q" } } }] };
      const f = lintTools([{ ...good, inputSchema: schema }]);
      expect(f.map((y) => y.id)).toEqual(["SCHEMA_ARRAY_ITEMS_MISSING"]);
      expect(f[0].message).toContain("'allOf[0].q'");
    });

    it("tuple-muotoisen items-taulukon ja prefixItemsin alkiot tarkistetaan", () => {
      const f = lintTools(withProp({ type: "array", description: "x", items: [{ type: "string" }, { type: "array" }] }));
      expect(f.map((y) => y.id)).toEqual(["SCHEMA_ARRAY_ITEMS_MISSING"]);
      expect(f[0].message).toContain("'x[1]'");
      const g = lintTools(withProp({ type: "array", description: "x", prefixItems: [{ type: "object", properties: { a: { type: "string" } } }] }));
      expect(g.map((y) => y.message)).toEqual(["kentältä 'x[0].a' puuttuu kuvaus"]);
    });

    it("syvästi sisäkkäiset haarat katkaistaan eikä kaada tarkistusta", () => {
      let node: Record<string, unknown> = { type: "array" };
      for (let i = 0; i < 50; i++) node = { anyOf: [node, { type: "null" }] };
      const f = lintTools(withProp({ description: "x", ...node }));
      expect(f.length).toBeLessThanOrEqual(1);
    });
  });
});
