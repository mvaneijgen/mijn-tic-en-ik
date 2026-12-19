# Mijn tic & ik

Een Nederlandstalige site om anoniem tics, gewoontes en rituelen te delen. Nuxt 4, Vue 3, GSAP 3, Sass en lokaal gehoste Work Sans. Eén Cloudflare Worker serveert de statische app en de API op hetzelfde domein. D1 bewaart de tics en tellers.

## Lokaal draaien

Gebruik Node 24 en npm. Er is geen Cloudflare-account nodig voor de lokale database.

```sh
npm ci
npm run dev
```

Open de URL die Nuxt toont (meestal http://localhost:3000). Nuxt stuurt /api door naar Wrangler op poort 8799. De lokale D1-database staat in .wrangler en gaat niet mee naar productie. De eerste migratie bevat 46 geredigeerde voorbeelden uit de oude collectie, zonder auteurs of oude tellers. Dubbel nummer 28 verwijst naar 29.

```sh
npm run lint
npm test
npm run build
npx playwright install chromium
npm run test:e2e
npx wrangler deploy --dry-run
```

De browsertests gebruiken een aparte lokale database op poort 8896. Voor een voorbeeld van de productieversie stop je de ontwikkelserver en start je na de build `npm run preview`.

## Publiceren

[Mijn tic & ik](https://mijn-tic-en-ik.mvaneijgen.nl/) draait op de Cloudflare Worker `mijn-tic-en-ik`. De binding `DB` in wrangler.jsonc verwijst naar de bestaande D1-database in de EU. Maak geen nieuwe database aan voor een update. GitHub Actions voert de tests uit. Een push publiceert geen nieuwe Worker.

1. Controleer met `npx wrangler whoami` of je bent aangemeld bij het account van mvaneijgen.nl. Meld je zo nodig aan met `npx wrangler login --use-keyring --scopes account:read user:read zone:read workers:write workers_scripts:write workers_routes:write d1:write`.
2. Voer de lokale tests hierboven uit en controleer eventuele nieuwe SQL-migraties in migrations.
3. Draai `npm run deploy`. Dit bouwt de site, past openstaande migraties toe op de externe database en publiceert de Worker, het aangepaste domein en de twee routes voor oude links.
4. Controleer of de [site](https://mijn-tic-en-ik.mvaneijgen.nl/) en de [publieke API](https://mijn-tic-en-ik.mvaneijgen.nl/api/tics) werken. Controleer met `curl -I https://mvaneijgen.nl/mijn-tic-en-ik` of de oude URL een 301 teruggeeft.

Houd het verbruik bij in Cloudflare. Zie de tarieven voor [Workers](https://developers.cloudflare.com/workers/platform/pricing/) en [D1](https://developers.cloudflare.com/d1/platform/pricing/).

## Oude links

De Worker stuurt zowel /mijn-tic-en-ik als /mijn-tic-en-ik/* op mvaneijgen.nl door met een HTTP 301. De hoofddomeinnaam moet hiervoor via de Cloudflare-proxy blijven lopen. Bekende pagina’s en nummers van tics blijven behouden. Zoekopdrachten en URL-parameters gaan niet mee.

GitHub Pages blijft op master, map docs, staan als terugvaloptie. De map bevat alleen doorverwijzingen. Bij wijzigingen aan scripts/redirects.js draai je `npm run build:redirects` en kopieer je de bestanden met `cp -R .output/redirects/. docs/`. Controleer het resultaat met `diff -r .output/redirects docs` voor de commit.

## Inzendingen beoordelen

Open de D1-console in het Cloudflare-dashboard. Lees alleen daar de wachtrij. Controleer op herkenbare details van de schrijver en anderen, ook in verhalen zonder naam. Verwijder ongepaste of herleidbare tekst. Behandel de wachtrij regelmatig en bewaar afgewezen inzendingen niet.

```sql
SELECT id, title FROM tics WHERE published = 0 ORDER BY id;
```

Vervang 123 door het gecontroleerde nummer en voer alleen de gewenste opdracht uit.

```sql
-- Goedkeuren
UPDATE tics SET published = 1 WHERE id = 123 AND published = 0;

-- Verwijderen
DELETE FROM tics WHERE id = 123;
```

Na goedkeuring verschijnt de tic bij de volgende paginalading. De publieke API heeft geen beheerfunctie. Voor lokale controle kun je dezelfde SQL gebruiken via `npx wrangler d1 execute DB --local --command "SELECT id, title FROM tics WHERE published = 0"`.

## Privacy en grenzen

- Alleen tekst, volgnummer, publicatiestatus en aantal herkenningen staan in D1. De site maakt geen accounts, plaatst geen trackingcookies en houdt geen bezoekersprofielen bij. De zoekopdracht en het lijstje Mijn tics blijven in het geheugen van de pagina.
- De API weigert veelvoorkomende contactgegevens en links. Vrije tekst kan alsnog iemand herkenbaar maken. Daarom blijft elke nieuwe inzending afgeschermd tot handmatige controle.
- Cloudflare verwerkt technische verbindingsgegevens, waaronder IP-adressen. Workers-observability staat uit. Controleer voor publicatie ook de accountinstellingen voor logboeken, analysetools, beveiliging en bewaartermijnen. De app kan volledige anonimiteit van netwerkverkeer niet garanderen.
- De limieten gelden per Cloudflare-locatie voor alle bezoekers samen. De teller meet klikken, geen unieke mensen. Na herladen kan iemand opnieuw reageren. Dit voorkomt dat de site bezoekers moet identificeren.
- De site laadt de gepubliceerde collectie in één keer voor lokaal zoeken en sorteren. Houd bij groei het aantal gelezen D1-rijen in de gaten.
