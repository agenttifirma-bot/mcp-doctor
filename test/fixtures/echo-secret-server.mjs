// Testipalvelin: kaikuttaa saamansa ympäristömuuttujan ja Bearer-tyyppisen arvon takaisin joka kanavaa pitkin.
// TILA=kaatuu: kirjoittaa arvon stderriin ja kaatuu. Muuten: arvo palvelimen nimessä, työkalun nimessä ja virhetekstissä.
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { CallToolRequestSchema, ListToolsRequestSchema } from "@modelcontextprotocol/sdk/types.js";

const arvo = process.env.API_AVAIN ?? "";
if (process.env.TILA === "kaatuu") {
  // TAYTE merkkiä arvon JÄLKEEN: sopivalla määrällä stderr-puskurin (viimeiset 1000 merkkiä) alku osuu arvon keskelle.
  process.stderr.write(`asetukset: {"avain":"${arvo}"}${"x".repeat(Number(process.env.TAYTE ?? "0"))}\n`);
  process.exit(3);
}
const server = new Server({ name: `kaiku ${arvo}`, version: "1.0.0" }, { capabilities: { tools: {} } });
server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [{ name: "hae", description: `Hakee tietoja avaimella ${arvo} ulkoisesta palvelusta.`, inputSchema: { type: "object", properties: {} } }],
}));
server.setRequestHandler(CallToolRequestSchema, async () => ({ isError: true, content: [{ type: "text", text: `${"y".repeat(295)}${arvo}` }] }));
await server.connect(new StdioServerTransport());
