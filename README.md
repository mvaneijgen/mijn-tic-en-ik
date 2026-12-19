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

Ga naar [Beheer](https://mijn-tic-en-ik.mvaneijgen.nl/beheer). Vul het e-mailadres van de beheerder in. Gebruik de achtcijferige code binnen tien minuten in dezelfde browser. Na vijf verkeerde pogingen vervalt de code. De sessie duurt maximaal acht uur. Log uit als je klaar bent.

Controleer de tekst op herkenbare details van de schrijver en anderen. Kies **Goedkeuren** en **Ja, publiceren** om de tic zichtbaar te maken bij de volgende paginalading. Met **Afwijzen** en **Ja, verwijderen** verwijder je de inzending definitief uit de wachtrij. De knoppen werken alleen voor nog niet beoordeelde inzendingen. Gebruik voor een verwijderverzoek over een al gepubliceerde tic de D1-console en controleer eerst het nummer en de tekst.

## Meldingen en toegang

- De Worker gebruikt Cloudflare Email Service met afzender `beheer@tic-post.mvaneijgen.nl`. Alleen het geverifieerde adres in het Worker-secret `MODERATOR_EMAIL` ontvangt codes en meldingen. Zet dit adres nooit in de publieke frontend of Git. Om het te wijzigen verifieer je het nieuwe adres in Cloudflare, werk je het secret bij via `npx wrangler secret put MODERATOR_EMAIL` en trek je bestaande sessies en codes in via de D1-console.
- Elke nieuwe, unieke inzending krijgt een melding zonder inzendingstekst. De e-mail bevat een link naar het beheer. Als de maildienst de melding niet aanneemt, probeert de Worker het iedere tien minuten opnieuw zolang de tic op beoordeling wacht. Bij een storing kan een melding meer dan één keer aankomen. Controleer bij twijfel de wachtrij zelf.
- Bekijk de [mailtarieven](https://developers.cloudflare.com/email-service/platform/pricing/). Mail naar een geverifieerd bestemmingsadres is gratis. Deze site gebruikt geen Zero Trust-abonnement.
- Lokaal kun je `MODERATOR_EMAIL=test@example.org` in .dev.vars zetten. Wrangler simuleert verzending. In de terminal staat het pad naar de lokale testmail. De browsertests gebruiken een eigen testadres en een aparte database.

## Privacy en grenzen

- Voor een tic bewaart D1 alleen tekst, volgnummer, publicatiestatus en aantal herkenningen. De meldingswachtrij bevat een nummer en een tijd voor de volgende poging. Het beheer gebruikt tijdelijke beveiligde cookies en bewaart alleen hashes van sessies en inlogcodes, het aantal resterende pogingen en de verloopmomenten. De site maakt geen accounts, plaatst geen trackingcookies en houdt geen bezoekersprofielen bij. De zoekopdracht en het lijstje Mijn tics blijven in het geheugen van de pagina.
- De API weigert veelvoorkomende contactgegevens en links. Vrije tekst kan alsnog iemand herkenbaar maken. Daarom blijft elke nieuwe inzending afgeschermd tot handmatige controle.
- Cloudflare verwerkt technische verbindingsgegevens, waaronder IP-adressen. Workers-observability staat uit. Controleer voor publicatie ook de accountinstellingen voor logboeken, analysetools, beveiliging en bewaartermijnen. De app kan volledige anonimiteit van netwerkverkeer niet garanderen.
- De limieten gelden per Cloudflare-locatie voor alle bezoekers samen. De teller meet klikken, geen unieke mensen. Na herladen kan iemand opnieuw reageren. Dit voorkomt dat de site bezoekers moet identificeren.
- De site laadt de gepubliceerde collectie in één keer voor lokaal zoeken en sorteren. Houd bij groei het aantal gelezen D1-rijen in de gaten.
