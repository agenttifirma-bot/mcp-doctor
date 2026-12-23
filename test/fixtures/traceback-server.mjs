// Testipalvelin: kaatuu käynnistyessä pitkään jäljitykseen, jonka varsinainen virhe on VIIMEISELLÄ rivillä
// (kuten Pythonin traceback). Malli: mcp-server-sqlite 2025.4.25 uudemman MCP-kirjaston kanssa (ajo 23.12.2026).
const frames = Array.from({ length: 12 }, (_, i) => `  File "/opt/palvelin/kerros_${i}.py", line ${10 + i}, in kutsu_${i}\n    tulos = seuraava_kerros(asetukset)`);
process.stderr.write(`Traceback (most recent call last):\n${frames.join("\n")}\nAttributeError: 'Server' object has no attribute 'list_resources'\n`);
process.exit(1);
