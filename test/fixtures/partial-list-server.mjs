// Testipalvelin: ensimmäinen sivu antaa työkalun "eka" ja kursorin "s"; sivu "s" antaa työkalun "toka" ja saman kursorin uudelleen.
// Listaus katkeaa siis toistuvaan kursoriin, eikä kolmas työkalu "kolmas" koskaan tule haetuksi.
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { ListToolsRequestSchema } from "@modelcontextprotocol/sdk/types.js";

const tool = (name) => ({
  name,
  description: `Testityökalu ${name}, jolla on riittävän pitkä kuvaus.`,
  inputSchema: { type: "object", properties: {} },
});
const server = new Server({ name: "osittainen-lista", version: "1.0.0" }, { capabilities: { tools: {} } });
server.setRequestHandler(ListToolsRequestSchema, async (req) =>
  req.params?.cursor ? { tools: [tool("toka")], nextCursor: "s" } : { tools: [tool("eka")], nextCursor: "s" },
);
await server.connect(new StdioServerTransport());
