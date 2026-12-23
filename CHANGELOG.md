# Changelog

Muoto perustuu [Keep a Changelogiin](https://keepachangelog.com/fi/1.0.0/), ja versiointi noudattaa [Semantic Versioningia](https://semver.org/lang/fi/).

## [Julkaisematon]

### Lisätty

- `--total-timeout-ms <luku>`: kättelyn, työkalulistauksen ja savuajon yhteinen aikaraja. `--auth`-tarkistus ajetaan ennen niitä eikä kuulu rajaan (sillä on vain `--timeout-ms` pyyntöä kohti). Aiemmin `--timeout-ms` rajasi vain yksittäisen pyynnön, joten palvelin, joka vastaa jokaiseen pyyntöön juuri rajan sisällä, tai monen kutsun savuajo saattoi pitää CI-askelta pitkään. Rajan ylittyessä tulee `TOTAL_TIMEOUT` (virhe); jos aika loppuu kesken työkalulistauksen, raportissa on lisäksi `TOOLS_LIST_FAILED` eikä väärää `TOOLS_EMPTY`-varoitusta. Ohitetut savuajon kutsut näkyvät raportissa epäonnistuneina. Oletus ennallaan (ei kokonaisrajaa). Katselmointi 30.10.2026, löydös 3.
- `docs/fixes.md`: korjausopas löydöksittäin (englanniksi). Opas kattaa kaikki löydöstunnukset, myös `TOTAL_TIMEOUT` ja `AUTH_FORBIDDEN`; testi `test/fixes-kattavuus.test.ts` estää uuden tunnuksen jäämisen dokumentoimatta.

### Muutettu

- `CONNECT_FAILED`: kun palvelin kaatuu käynnistyessään, viestiin liitetään nyt stderrin **loppu** (enintään 300 merkkiä) eikä alkua. Pitkässä jäljityksessä varsinainen virhe on viimeisellä rivillä, ja se jäi aiemmin pois (havaittu mcp-server-sqlite-palvelimella 23.12.2026: viestissä näkyi vain tiedostopolkuja).
- `SCHEMA_PROP_DESC_MISSING` antoi vääriä hälytyksiä oikeilla palvelimilla (ajo 17 julkista palvelinta vastaan 23.12.2026). Kaksi korjausta: (1) kuvaus kentän `anyOf`/`oneOf`/`allOf`-haarassa kelpaa kuvaukseksi (Notionin palvelimella 15 väärää varoitusta 31:stä); (2) jos työkalun kuvaus kuvaa kentän omalla rivillään (`nimi: teksti`, kuten Pythonin docstringin `Args:`), löydös on uusi huomio `SCHEMA_PROP_DESC_IN_TOOL_DESC` eikä varoitus. Poistumiskoodi muuttuu vain `--strict`-tilassa: nämä tapaukset eivät enää kaada ajoa. Koska palvelin hallitsee sekä kentän nimeä että työkalun kuvausta, tyhjää tai pelkistä tyhjämerkeistä koostuvaa nimeä ja yli 128 merkin nimeä ei etsitä kuvauksesta, ja kuvauksesta tutkitaan vain 20 000 ensimmäistä merkkiä. Muuten pitkä välilyöntirivi olisi jumittanut tarkistuksen (neliöllinen regex), ja hyvin pitkä nimi olisi kaatanut sen.
- `README.fi.md` mainitsee nyt samat löydöstunnukset ja valinnat kuin `README.md`: `TOOLS_PAGINATION_LOOP`, `TOOLS_TOKENS_PARTIAL`, `TOTAL_TIMEOUT`, `SMOKE_EXPECTED_PROTOCOL_ERROR` ja `--total-timeout-ms` puuttuivat. Testi tarkistaa, että kumpikin README mainitsee jokaisen lähdekoodin löydöstunnuksen.
- Raportti poistaa palvelimelta tulevasta tekstistä (palvelimen nimi, työkalun nimi, viestit) myös suuntamerkit (U+202A–U+202E, U+2066–U+2069, U+200E–U+200F, U+061C) ja näkymättömät merkit (U+200B–U+200D, U+2060, U+FEFF). Aiemmin esimerkiksi RLO-merkki palvelimen nimessä saattoi kääntää terminaalin tai CI-lokin rivin näkyvän järjestyksen (Trojan Source). Lyhennetty teksti katkaistaan merkkien eikä UTF-16-yksiköiden mukaan, joten emoji ei halkea kahtia.
- Stdio-komennon tulostuksessa peitetään nyt myös lipun tai sijoituksen arvoon upotettu salaisuus: `--url=https://u:p@host/?key=…`, `DATABASE_URL=postgres://u:p@…` ja otsakemuotoiset arvot kuten `--header "Authorization: Bearer …"` tai `-H X-Api-Key:…`. Aiemmin URL peitettiin vain omana argumenttinaan, joten nämä tulostuivat raporttiin ja CI-lokiin selväkielisinä. Palvelin käynnistetään edelleen alkuperäisillä argumenteilla.
- Kun työkalulistaus katkaistaan sivutuksen vuoksi (`TOOLS_PAGINATION_LOOP` tai `TOOLS_PAGINATION_LIMIT`), savuajon `SMOKE_TOOL_NOT_FOUND` ei enää väitä työkalun puuttuvan palvelimelta, vaan kertoo sen voivan olla hakematta jääneellä sivulla. Uusi löydös `TOOLS_TOKENS_PARTIAL` kertoo, että tokenimäärä on laskettu vain haetuista työkaluista (varoitus, jos `--max-tokens` on annettu; muuten huomio). Aiemmin `--max-tokens` saattoi mennä läpi pelkästään siksi, että loput työkalut jäivät lukematta.
- Tunnettujen salaisuuksien peitto: `--env`-muuttujien arvot ja `--bearer-env`-token (vähintään 8 merkkiä) peitetään merkinnällä `***` koko raportista, myös JSON-ulostulosta. Aiemmin palvelin saattoi kaikuttaa arvon takaisin stderr-tekstissä, virheilmoituksessa, työkalun virhetekstissä tai nimessään, ja se päätyi CI-lokiin. Peitto tehdään ennen 300 merkin lyhennystä ja stderr-puskurin katkaisua, joten arvosta ei jää osaa näkyviin.
- `--timeout-ms` hyväksyy enintään arvon 2147483647 (Noden ajastimen yläraja). Suurempi arvo muuttui aiemmin hiljaa yhdeksi millisekunniksi, jolloin terve palvelin raportoitiin rikkinäiseksi (`CONNECT_FAILED`, exit 1). Nyt se on käyttövirhe (exit 2).
- Kun HTTP-palvelin torjuu yhteyden tilalla 401 tai 403, `CONNECT_FAILED`-viesti nimeää tilan ja antaa vihjeen jatkotoimista (`--bearer-env`, `--auth`). Estoa ei yritetä kiertää.
- `--auth` ei enää väitä kirjautumisen olevan tarpeeton, kun palvelin vastaa 403: uusi huomio `AUTH_FORBIDDEN` kertoo eston.
- JSON-ulostulo muuttuu: uusi tunnus `AUTH_FORBIDDEN` korvaa 403-tilassa tunnuksen `AUTH_NOT_REQUIRED`. Jos käsittelet `--auth --json` -ulostuloa koneellisesti, päivitä tunnuksen tarkistus.

### Korjattu

- Lukkotiedosto: `@modelcontextprotocol/sdk`in alariippuvuudet päivitetty haavoittuvuuksien takia (`cross-spawn` 7.0.6 → 7.1.2, kriittinen GHSA-w3gc-668g-rf8f ym.; `hono` 4.13.13 → 4.13.24 ja `@hono/node-server` 2.1.5 → 2.1.11, kohtalaiset). CI:n `npm audit --omit=dev --audit-level=high` kaatoi tämän takia kaikki 4.12. jälkeen avatut PR:t. Julkaistun paketin riippuvuusrajat ennallaan; asentajat saavat korjatut versiot jo nyt.

## [0.5.0] - 2026-11-02

### Lisätty

- Tokenimittari: raportti kertoo, montako tokenia palvelimen työkalumäärittelyt (nimi, kuvaus, syöteskeema) vievät arviolta mallin kontekstista jokaisessa pyynnössä, yhteensä ja kolme suurinta työkalua. JSON-raportissa kenttä `tokens` (`total`, `perTool`, `budget`, `method`). Arvio on merkit / 4, eli suuntaa antava (noin ±25 % mallin tokenisoijasta riippuen).
- `--max-tokens <luku>` ja actionin syöte `max-tokens`: CI-raja työkalumäärittelyjen arvioidulle yhteiskoolle. Ylitys on virhe `TOOLS_TOKEN_BUDGET_EXCEEDED`, ja viestissä ovat suurimmat työkalut.
- `--auth`: HTTP-palvelimen OAuth-tarkistus MCP:n valtuutusmäärittelyn mukaan. Kirjautumaton initialize-pyyntö (odotetaan 401 ja `WWW-Authenticate: Bearer` + `resource_metadata`), suojatun resurssin metatiedot (RFC 9728, `resource` ja `authorization_servers`) sekä valtuutuspalvelimen metatiedot (RFC 8414 tai OpenID Connect): `authorization_endpoint`, `token_endpoint`, PKCE `S256`, `refresh_token`-myöntö, asiakkaan rekisteröinti ja https. Uudet löydökset `AUTH_*`. Tarkistus ei lähetä tunnuksia; se tekee kirjautumattomia GET-pyyntöjä myös palvelimen ilmoittamalle valtuutuspalvelimelle. Peruste: kysynnän kartoitus 2.11.2026, Claude Coden OAuth-ongelmat (esim. vanheneva yhteys ilman refresh_tokenia).
- `TOOL_TOKENS_HIGH` (huomio): yksittäisen työkalun määrittely vie arviolta yli 1 000 tokenia. Huomio ei kaada `--strict`-ajoja.

### Muutettu

- `README.md` on nyt englanniksi (Marketplace-sivu näyttää sen). Aiempi suomenkielinen README siirrettiin sellaisenaan tiedostoon `README.fi.md`, johon lisättiin vain linkki englanninkieliseen versioon.

### Korjattu

- `--auth` ilman tokenia ei enää kaada kunnossa olevia OAuth-palvelimia. Kun palvelin vastaa 401 ja tarkistus ei saa tokenia (`--bearer-env`), kirjautumaton yhteysyritys ei ole vika. Yhteysvirhe `CONNECT_FAILED` muuttuu huomioksi `AUTH_LOGIN_REQUIRED`. Aiemmin 11 palvelinta 12:sta sai väärän virheen. Puuttuva `resource_metadata` (`AUTH_RESOURCE_METADATA_MISSING`) pysyy virheenä, koska MCP-määrittely edellyttää RFC 9728:aa.

## [0.4.1] - 2026-11-02

### Lisätty

- GitHub Marketplace -julkaisu: Action on julkaistu nimellä "MCP Doctor Health Check" (branding, kuvaus alle 125 merkkiä).

### Korjattu

- `action.yml`: `description`-arvon lainaamaton kaksoispiste rikkoi YAML:n ja kaatoi CI:n (#18). Arvo on nyt lainausmerkeissä.
- `action.yml`: nimi on "MCP Doctor Health Check", koska "MCP Doctor" oli Marketplacessa varattu (#19).

### Muutettu

- `test/action.test.ts` lukee `action.yml`:n `yaml`-paketilla rivipohjaisen luvun sijaan, ja uusi testi kaatuu lainaamattomaan `: `-yhdistelmään.
- README, `examples/workflow.yml`, `docs/ci.md` ja `docs/demo.md` viittaavat Actioniin muodossa `@v0.4.1`.

## [0.4.0] - 2026-11-01

### Lisätty

- Syöteskeeman tarkistus laskeutuu sisäkkäisiin objekteihin ja taulukon alkioihin (8 tasoon asti, `$ref`-viittauksia ei seurata). Löydösviestissä on kentän polku, esim. `entities[].name` tai `opts.depth`.
- `SCHEMA_ARRAY_ITEMS_MISSING` (varoitus): taulukkokentältä puuttuu `items`. Osa asiakkaista (esim. Gemini, OpenAI:n strict-tila) hylkää tällaisen skeeman ja samalla koko työkalun.
- `SCHEMA_NESTED_DESC_MISSING` ja `SCHEMA_NESTED_PROP_UNTYPED` (huomio): sisäkkäisen kentän puuttuva kuvaus tai tyyppi. Ne ovat huomioita, joten `--strict`-ajot eivät kaadu niihin.
- Demo-ohje [`docs/demo.md`](docs/demo.md) (suomi + englanti): pieni muistiinpanopalvelin ennen (`examples/demo/ennen.mjs`, viisi tyypillistä vikaa) ja jälkeen korjausten (`examples/demo/jalkeen.mjs`), savuajotiedosto ja skriptit `npm run demo:ennen` / `npm run demo:jalkeen`.
- Testi `test/demo.test.ts` ajaa demon jokaisessa CI-ajossa, joten ohjeen tuloste ei vanhene huomaamatta.
- Syöteskeeman tarkistus laskeutuu myös `anyOf`/`oneOf`/`allOf`-haaroihin ja tuple-muotoisiin taulukoihin (`items`-taulukko tai `prefixItems`). Esim. nullable-taulukko `anyOf: [{"type": "array"}, {"type": "null"}]` ilman `items`-määrittelyä saa nyt `SCHEMA_ARRAY_ITEMS_MISSING`-varoituksen (polku `x.anyOf[0]`). Haaroilta ei vaadita omaa kuvausta, ja haaran `required` saa viitata vanhemman kenttiin (`anyOf: [{"required": ["a"]}, {"required": ["b"]}]`). Katselmointi 31.10.2026, löydös 2.

### Muutettu

- Sisäkkäisen objektin rikkinäinen `required` raportoidaan samoin kuin ylätasolla (`SCHEMA_REQUIRED_INVALID` / `SCHEMA_REQUIRED_UNKNOWN`, virhe). Aiemmin sisäkkäisiä skeemoja ei tarkistettu lainkaan, joten palvelin, joka meni ennen läpi, voi nyt saada virheen tai (`--strict`) items-varoituksen.

### Korjattu

- Turvallisuus: stdio-komennon salaiselta näyttävät argumentit peitetään raportin kohderiviltä (teksti ja JSON). Esim. `--token xyz` -> `--token ***`, `--api-key=xyz`, `GITHUB_TOKEN=xyz` ja URL:n tunnukset ja kyselyparametrit (`https://***@host/x?***`). Palvelin käynnistetään edelleen alkuperäisillä argumenteilla. Aiemmin komentoriville annettu token päätyi CI-lokiin, vaikka HTTP-polussa kyselyparametrit jo jätettiin pois.
- Odottamattoman virheen viesti siivotaan ja lyhennetään kuten muu palvelimelta tuleva teksti, joten se ei voi aloittaa uutta riviä (esim. `::warning::`) eikä lähettää escape-sekvenssejä.
- README: testimäärä päivitetty (128).

## [0.3.0] - 2026-10-19

Korjaukset yöjonon koodikatselmoinnin (19.10.2026) löydöksistä.

### Korjattu

- Turvallisuus: palvelimelta tuleva teksti (palvelimen nimi ja versio, työkalun nimi, löydösviestit) siivotaan ennen tekstitulostetta. Ohjausmerkit ja rivinvaihdot poistetaan, joten haitallinen palvelin ei voi lisätä tulosteeseen GitHub Actionsin työnkulkukomentoja (`::warning::`, `::stop-commands::`) eikä lähettää terminaalille escape-sekvenssejä. JSON-tuloste oli jo turvallinen.
- `expectError: true` hyväksyy nyt myös JSON-RPC-virheen (esim. `-32602 Invalid params`), ei vain `isError`-vastausta. Aikakatkaisu ja katkennut yhteys eivät silti kelpaa odotettuna virheenä. Tilanne näkyy huomiona `SMOKE_EXPECTED_PROTOCOL_ERROR`.
- `required`-tarkistus ei enää huomauta kentistä, jotka voivat tulla `allOf`/`anyOf`/`oneOf`/`$ref`-rakenteen kautta, eikä pidä perittyjä avaimia (kuten `constructor`) kenttinä. Boolean-skeema (`true`/`false`) kentän määrittelynä ei enää anna varoitusta.
- Tyhjä savuajotiedosto (`{"calls": []}`) on käyttövirhe: se raportoisi OK, vaikka mitään ei testattu.
- Jos työkalulistaa ei saatu (kyky puuttuu tai `tools/list` epäonnistui), `SMOKE_TOOL_NOT_FOUND` kertoo sen eikä väitä, ettei työkalua ole.
- Toistuva `nextCursor` tunnistetaan (`TOOLS_PAGINATION_LOOP`) eikä listausta ajeta 50 sivun rajaan asti.
- Action: `env-names`-syöte ei laajene tiedostonimiksi; `command`-syötteen lainausmerkkirajoitus on dokumentoitu.

### Muutettu

- Odottamaton sisäinen virhe palauttaa poistumiskoodin `3` (aiemmin `2`, joka tarkoittaa käyttövirhettä), jotta CI erottaa työkalun oman vian väärästä komennosta.

### Lisätty

- Varoitus, kun `--bearer-env` lähettää tokenin salaamattomalla `http:`-yhteydellä muuhun kuin localhost-osoitteeseen.

## [0.2.0] - 2026-10-16

Ensimmäinen npm-julkaisu: `@tonyweckstrom/mcp-doctor`.

### Lisätty

- Julkaisu npm:ään scopattuna nimellä (nimi `mcp-doctor` oli jo toisen käytössä). `npx @tonyweckstrom/mcp-doctor` toimii ilman asennusta; komento on edelleen `mcp-doctor`.
- `--version`-valinta.
- Julkaisutiedot `package.json`:iin (repository, homepage, bugs, keywords, `publishConfig`), `prepublishOnly`-tarkistus ja CI:n pakettitesti (npm pack, asennus puhtaaseen kansioon, ajo).
- README: npx-käyttö, esimerkkituloste virheellisestä palvelimesta ja osio "Vaihtoehtoja ja miksi tämä" (vertailu muihin MCP-testityökaluihin).

### Korjattu

- Asiakkaan ilmoittama versio luetaan nyt `package.json`:ista (oli kovakoodattu `0.1.0`). Testi varmistaa, että palvelin näkee oikean version.
- Palvelimen oma `--help` tai `--version` `--`-erottimen jälkeen ei enää laukaise mcp-doctorin omaa ohjetta.

## [0.1.0] - 2026-10-16

### Lisätty

- Ensimmäinen versio: initialize-kättely, työkalujen skeematarkistus, savuajo, GitHub Action.
