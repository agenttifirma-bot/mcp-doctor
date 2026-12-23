import { describe, expect, it } from "vitest";
import { main } from "../src/cli.js";
import { knownSecrets, maskSecrets, maskSecretsTail } from "../src/redact.js";
import { NODE, fixture, makeIo } from "./helpers.js";

const AVAIN = "ghp_TESTIARVO_0123456789abcdef";
const kaiku = ["--", NODE, fixture("echo-secret-server.mjs")];

describe("tunnettujen salaisuuksien peitto", () => {
  it("knownSecrets ohittaa lyhyet ja järjestää pisimmän ensin", () => {
    expect(knownSecrets(["dev", undefined, "12345678", "1234567890", "12345678"])).toEqual(["1234567890", "12345678"]);
  });

  it("maskSecrets peittää jokaisen esiintymän eikä koske muuhun", () => {
    expect(maskSecrets(`a ${AVAIN} b ${AVAIN}`, [AVAIN])).toBe("a *** b ***");
    expect(maskSecrets("ei mitään", [AVAIN])).toBe("ei mitään");
  });

  it("maskSecretsTail peittää myös alusta katkenneen arvon", () => {
    expect(maskSecretsTail(`${AVAIN.slice(10)} loppu`, [AVAIN])).toBe("*** loppu");
    expect(maskSecretsTail("tavallinen teksti", [AVAIN])).toBe("tavallinen teksti");
  });

  it("kaatuvan palvelimen stderr ei vuoda --env-arvoa raporttiin", async () => {
    const io = makeIo({ API_AVAIN: AVAIN, TILA: "kaatuu" });
    expect(await main(["--env", "API_AVAIN", "--env", "TILA", ...kaiku], io)).toBe(1);
    expect(io.out).toContain("CONNECT_FAILED");
    expect(io.out).toContain("palvelimen stderr");
    expect(io.out).not.toContain(AVAIN);
    expect(io.out).toContain("***");
  });

  it.each([970, 980, 990, 996])("stderr-puskurin katkaisukohtaan osuva arvo ei vuoda osittain (täyte %i)", async (tayte) => {
    const io = makeIo({ API_AVAIN: AVAIN, TILA: "kaatuu", TAYTE: String(tayte) });
    await main(["--env", "API_AVAIN", "--env", "TILA", "--env", "TAYTE", "--json", ...kaiku], io);
    for (let k = 0; k <= AVAIN.length - 6; k++) expect(io.out).not.toContain(AVAIN.slice(k, k + 6));
  });

  it("palvelimen nimi, työkalun virheteksti ja JSON-raportti eivät sisällä arvoa, eikä lyhennys jätä siitä alkua", async () => {
    for (const json of [[], ["--json"]]) {
      const io = makeIo({ API_AVAIN: AVAIN }, { "s.json": JSON.stringify([{ tool: "hae" }]) });
      expect(await main(["--env", "API_AVAIN", "--smoke", "s.json", ...json, ...kaiku], io)).toBe(1);
      expect(io.out).toContain("SMOKE_TOOL_ERROR");
      expect(io.out).toContain("kaiku ***");
      // Virheteksti on 295 täytemerkkiä + arvo: 300 merkin lyhennys katkaisisi arvon keskeltä, jos peitto tehtäisiin vasta sen jälkeen.
      expect(io.out).not.toContain(AVAIN.slice(0, 5));
    }
  });

  it("ilman --env-arvoa raportti on ennallaan", async () => {
    const io = makeIo();
    expect(await main(["--", NODE, fixture("good-server.mjs")], io)).toBe(0);
    expect(io.out).not.toContain("***");
  });
});
