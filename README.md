# Gartenlüx marketingdashboard

Dit dashboard laat de klantreis zien: van advertentie naar lead, afspraak en offerte. Het haalt cijfers uit HubSpot, Meta Ads, Google Analytics 4, Google Ads, Microsoft Advertising, ChatGPT Ads en een Google Sheet met offline kosten en doelen.

Gebouwd met **Next.js 16** (App Router, Turbopack, `cacheComponents`), React 19, TypeScript en Tailwind CSS 4. Gehost op Vercel.

## Starten

```bash
npm install
npm run dev          # http://localhost:3000
npx tsc --noEmit     # typecontrole
```

Zet de variabelen hieronder in `.env.local`. Doe dat ook in Vercel, bij **Settings → Environment Variables**.

## Omgevingsvariabelen

| Variabele | Waarvoor |
|---|---|
| `HUBSPOT_TOKEN` | HubSpot service key: contacten, properties en owners lezen |
| `META_TOKEN` | Meta system-user-token met `ads_read` |
| `META_AD_ACCOUNTS` | Account-ID's, komma-gescheiden |
| `META_EXCLUDE_CAMPAIGNS` | Woorden in campagnenamen die niet meetellen, bijv. `Vacature,Recruiting` |
| `META_API_VERSION` | Bijv. `v26.0` |
| `GA_CLIENT_EMAIL` / `GA_PRIVATE_KEY` | Google service account voor GA4, Google Ads en Sheets. Zet de key **zonder** aanhalingstekens |
| `GOOGLE_ADS_ACCOUNTS` | `klant-id:LAND`, bijv. `1522708641:DE,2367653393:NL` |
| `GOOGLE_ADS_LOGIN_CUSTOMER_ID` | Optioneel, bij gebruik van een MCC |
| `MSADS_CLIENT_ID` / `MSADS_TENANT_ID` / `MSADS_CLIENT_SECRET` | Microsoft-app voor Microsoft Advertising (secret is optioneel) |
| `MSADS_REFRESH_TOKEN` | Microsoft refresh token. Verloopt na ca. 90 dagen zonder gebruik |
| `MSADS_DEVELOPER_TOKEN` / `MSADS_CUSTOMER_ID` | Developer token en klant-ID (`cid=` in de URL) |
| `MSADS_ACCOUNTS` | `account-ID:LAND`, met het getal achter `aid=` in de URL, bijv. `123456789:DE` |
| `OPENAI_ADS_API_KEY` | API-sleutel van ChatGPT Ads (Ads Manager → Settings). Eén sleutel hoort bij één advertentieaccount |
| `OPENAI_ADS_ACCOUNT_ID` | Alleen nodig bij een partnersleutel: het ID van het advertentieaccount |
| `KOSTEN_SHEET_ID` | Google Sheet met offline kosten en omzet |
| `KOSTEN_SHEET_TAB` / `DOELEN_SHEET_TAB` | Tabbladen, standaard `Blad1` en `Doelen` |

`.env.local` staat niet in Git. Deel sleutels nooit via chat of mail.

## Publiceren (Git → Vercel)

Het project is in Vercel gekoppeld aan de GitHub-repository. Je publiceert door te pushen:

```bash
git add .
git commit -m "Korte omschrijving van de wijziging"
git push                # naar main
```

- **Push naar `main`:** Vercel haalt de code automatisch op, bouwt hem (`next build`) en zet de nieuwe versie live op het productieadres. Dat duurt meestal 1 tot 3 minuten.
- **Push naar een andere branch:** Vercel maakt een **preview** op een eigen adres. Productie verandert niet. Zo kun je eerst testen.
- **Mislukte build:** de vorige versie blijft gewoon online. De foutmelding staat in Vercel onder **Deployments → (de deploy) → Build Logs**.
- **Terug naar een eerdere versie:** in Vercel onder **Deployments**, bij een oudere deploy, kies je **Promote to Production** (of **Instant Rollback**).
- **Env-variabelen gewijzigd in Vercel:** die gaan pas in bij de volgende deploy. Push iets, of kies **Redeploy** bij de laatste deploy.

Draai vóór elke push `npx tsc --noEmit`. Een typefout laat de build op Vercel mislukken.

## Pagina's

De tabbalk heeft twee regels en blijft bovenaan staan als je scrolt:
- **Regel 1, waar ben ik:** vijf onderdelen in de volgorde van de klantreis. Rechts de statusknop en de PDF-knop.
- **Regel 2, wat bekijk ik:** links de pagina's van het onderdeel (als het er meer dan één heeft), rechts de periode en de vergelijking.

| Onderdeel | Pagina | Route | Inhoud |
|---|---|---|---|
| Overzicht | – | `/` | De klantreis (klik op een stap voor de details), lead → showroomafspraak per kanaal, land en instroomweek, snelheid van opvolgen, alle kanalen en kosten. Zonder periode in de URL: gisteren |
| Kanalen | Meta | `/meta` | De funnel, per land, de best en slechtst presterende advertenties |
| | Google Ads | `/google-ads` | De funnel, per account, conversies, advertenties, campagnes |
| | Microsoft | `/microsoft` | De funnel, per account, advertenties, campagnes |
| | ChatGPT Ads | `/chatgpt` | De funnel, per land, campagnes |
| Website | – | `/analytics` | Websitecijfers uit GA4, per site en per land |
| Leads & sales | HubSpot | `/hubspot` | De funnel van lead tot offerte, per bron, afspraken, per land |
| | Sales | `/sales` | Opvolgsnelheid, afspraak → offerte, afvalredenen, per land of per verkoper |
| Kosten | – | `/offline` | Offline kosten uit de Sheet, per kanaal en per categorie |

- **Statusknop:** gaat naar Datakwaliteit (`/data-quality`: platform tegenover HubSpot, ontbrekende velden, hoe actueel elke bron is, en waar de HubSpot-leads vandaan komen). De stip en het aantal meldingen gaan over hoe actueel Meta, Google Ads, Microsoft, ChatGPT Ads, GA4, HubSpot en het kostenoverzicht zijn. Als je met de muis over de knop gaat, zie je welke bron achterloopt. Wanneer een bron "achter" loopt, staat op één plek: `lib/metrics/status.ts`. Zowel de knop als de kaartjes op Datakwaliteit gebruiken die grenzen. De status wordt opgehaald via `/api/status` en 10 minuten bewaard.
- **PDF-knop:** de PDF komt op wit papier, in het lichte thema uit `components/navigation/pdf-theme.css`.

De onderdelen en pagina's staan in `SECTIONS` in `app/dashboard-tabs.tsx`. Een pagina toevoegen: voeg een regel toe aan het juiste onderdeel en maak de map in `app/`.

### Periode en vergelijking

- **Datumknop:** kies een vaste periode (Gisteren, Laatste 7 dagen, Deze maand, Vorige maand …) of een eigen periode in de kalender. De periode staat in de URL, dus een gedeelde link toont hetzelfde. De periode blijft staan als je van pagina wisselt.
- **Pijltjes ‹ ›:** een periode terug of vooruit. Hele maanden en "deze maand" stappen per maand, andere periodes met hun eigen lengte.
- **Vergelijkingsknop:** vorige periode, zelfde periode vorig jaar, een eigen periode of geen. "Deze maand" wordt vergeleken met dezelfde dagen van vorige maand.
- **Standaardvergelijkingen op Overzicht:** drie periodes krijgen daar twee vergelijkingen:
  - Gisteren: eergisteren en dezelfde weekdag vorig jaar
  - Laatste 7 dagen: een maand en een jaar eerder
  - Vorige maand: de maand ervoor en dezelfde maand vorig jaar

  Dit staat in `standardComparisons` in `lib/dates.ts`.
- **Doelen bij één dag:** het dashboard beoordeelt dan de maand tot nu.
- **Oude adressen:** `/week`, `/month` en `/flex` sturen door naar Overzicht met dezelfde periode, via `redirects()` in `next.config.ts`.

## Mappen

```
app/                    pagina's, tabbalk (dashboard-tabs.tsx), api/ (status, ad-image)
components/ui/          bouwstenen: KpiCard, SectionHeading, Notice, PeriodCard …
components/navigation/  tabbalk-onderdelen: datumknop, statusknop, PDF-knop, links
components/overview/    Overzicht: klantreis, lead → afspraak, kanaalkolommen, landenkeuze
components/loading/     laadscherm: een lijn per bron in de kleur van die bron (SourceProgress)
components/…            per onderwerp: costs, targets, quality, hubspot, meta, google-ads, analytics, icons
lib/                    gedeeld: dates.ts, format.ts, styles.ts, source-progress.ts (welke bron is binnen)
lib/hubspot/            HubSpot: verbinding, leads en funnel, statusgeschiedenis
lib/google/             Google: aanmelding, Google Ads, advertenties, GA4
lib/meta/               Meta: cijfers per land, advertenties
lib/microsoft/          Microsoft Advertising
lib/chatgpt/            ChatGPT Ads (OpenAI Ads API)
lib/sheet/              Google Sheet: offline kosten (marketingkosten, kostenParser), doelen (targets)
lib/metrics/            berekeningen over de bronnen heen: kerncijfers, trend, afspraken, klantreis,
                        bronnen van leads, sales, Analytics-totalen, actualiteit en status
```

Vuistregel: haalt een bestand gegevens op bij één systeem, dan hoort het in de map van dat systeem. Combineert of berekent het, dan in `lib/metrics/`.

## Laadscherm per bron

Terwijl een pagina laadt, staat er per bron een lijn in de kleur van die bron. De lijn loopt vol zodra die bron
antwoord heeft gegeven, met de tijd erbij ("✓ 1,4 s"), of wordt rood bij een fout. Daarboven: "x van y bronnen binnen".

Een bron toevoegen aan een pagina gaat in twee stappen, die bij elkaar moeten passen:

1. In de pagina de aanroep omwikkelen: `track("meta", getMetaPerCountry(start, end))` (uit `lib/source-progress.ts`).
2. Dezelfde bron in de lijst van het laadscherm zetten: `<SourceProgress sources={["meta", …]} … />` in de `fallback` van de pagina.

Met de knop **Laadtijden** in de bovenbalk blijven de lijnen na het laden bovenaan de pagina staan, met per bron hoe
lang het duurde. De keuze wordt in de browser onthouden. Ze komen nooit in de PDF.

In `npm run dev` staat in de terminal per verzoek aan ChatGPT Ads hoe lang het duurde (`[chatgpt] … in … ms`).
Antwoorden van ChatGPT Ads worden 5 minuten hergebruikt, net als bij HubSpot.

Staat een bron wel in de lijst maar wordt hij niet opgehaald, dan wacht die lijn tot 45 seconden. Stopt een pagina
vroeg zonder iets op te halen, roep dan `releaseSources()` aan. Namen en kleuren van de bronnen: `components/loading/sources.ts`.

## Stijl aanpassen

- **Kleuren:** de variabelen in `app/globals.css` (`:root`).
- **Kaartjes, badges, tekstgroottes en ruimte:** `lib/styles.ts`.
- **Notatie van getallen en bedragen:** `lib/format.ts`. Centen alleen onder € 100; offline kosten altijd met centen.

Code is Engels, alle tekst op het scherm is Nederlands.

## Offline kosten en doelen bijhouden

Beide staan in de Google Sheet van `KOSTEN_SHEET_ID`, elk op een eigen tabblad. Het dashboard leest de Sheet bij elke keer laden. Na een wijziging ververs je de pagina; een deploy is niet nodig. Losse bestanden in de Drive-map (Excel of CSV) leest het dashboard niet.

### Offline kosten: tabblad `Blad1`

Werk dit **één keer per maand** bij, zodra de facturen binnen zijn.

1. Zoek het blok van het jaar, bijvoorbeeld de regel `Bron 2027`.
2. Vul per kanaal het bedrag in de kolom van de maand in. Typ alleen een getal, zonder €.
3. Vul de regel `Omzet 2027` in.

Regels:
- **Nieuw jaar:** kopieer het blok van het vorige jaar onder het laatste blok. Zet in de eerste regel `Bron 2027`, met daarnaast de 12 maandnamen. Maak de bedragen leeg.
- **Nieuw kanaal:** voeg een regel toe in het blok. Het dashboard herkent het kanaal aan een woord in de naam, zoals "Zeitungen", "Radio" of "Mastreclame". Een onbekende naam komt onder **Overig (nieuw kanaal)** en wordt gemeld op de pagina Offline. Wil je het in een vaste categorie, voeg het woord dan toe in `lib/sheet/kostenParser.ts`.
- **Meta, Google, Microsoft en ChatGPT** mag je laten staan. Het dashboard haalt die kosten per dag uit de API's en telt deze regels niet dubbel.
- **Regels die beginnen met** `Summe`, `Totale`, `Totaal` of `%` worden overgeslagen. Kolommen zoals "1e halfjaar" ook.
- **Gebruik geen kostenregels per week of per dag.** Offline kosten bestaan alleen per hele maand. Een periode die geen hele maand is, toont daarom alleen online kosten.

### Doelen: tabblad `Doelen`

Werk dit bij als het budget of het plan verandert, en vul **vóór elk nieuw kwartaal** de maanden in.

| Maand | Kanaal | Budget | Leads | Afspraken | Max kosten per afspraak |
|---|---|---|---|---|---|
| 2027-01 | Meta | 30500 | 209 | 15 | 2000 |
| 2027-01 | Google Ads | 30500 | 92 | 9 | 3100 |
| 2027-01 | Microsoft | 700 | 5 | | |

- **Per maand en per kanaal één regel.** Kanaal is `Meta`, `Google Ads`, `Microsoft` of `ChatGPT`.
- **Doel aanpassen:** overschrijf het getal in de cel.
- **Maand toevoegen:** voeg drie regels toe met de nieuwe maand.
- **Geen doel:** laat de cel leeg. Het kaartje toont dan "Geen doel ingevuld".
- **Getallen zonder € en zonder punt voor duizendtallen.** Maakt Sheets van `2027-01` een datum, dan is dat geen probleem.
- **Het dashboard rekent naar rato:** een periode van 10 dagen in een maand van 31 dagen gebruikt 10/31 van het maanddoel.
- **De naam van het tabblad moet precies `Doelen` zijn**, zonder spatie erachter. Anders toont het dashboard *Tabblad "Doelen" niet gevonden*.

## Hoe er geteld wordt

- **Lead (HubSpot):** contact aangemaakt in de periode, met lifecycle stage Lead of verder, of met een lead status. **Imports tellen nooit mee:** bij Gartenlüx zijn dat bestaande klanten uit Thinkwise, geen nieuwe aanvragen (`isImported` in `lib/hubspot/hubspot-funnel.ts`). Datakwaliteit toont ze als aparte regel. De funnel volgt de lead status: In contact → Appointment → Quote sent → Quote accepted.
- **Online kosten:** Meta + Google Ads + Microsoft + ChatGPT Ads, per dag uit de API's. Ze tellen mee in "Online marketingkosten", "Kosten per lead (online)", de totale marketingkosten en het budget bij de doelen.
- **Leads uit advertenties:** Meta-leads + Google Ads-leads (GA4) + Microsoft-conversies + ChatGPT-conversies.
- **Lead → showroomafspraak:** het aandeel van de leads uit de periode met lead status Appointment of verder. Per kanaal (de oorspronkelijke bron in HubSpot; Google Ads en Microsoft samen als "betaald zoeken") en per land. Code: `lib/metrics/appointments.ts`.
- **De klantreis:** websitebezoeken (GA4, de sites die in het totaal meetellen) → leads → in contact → afspraak → offerte verstuurd → offerte geaccepteerd (HubSpot, lead status van nu). Showroombezoek en order zijn grijs tot de koppeling met Thinkwise er is. Elke stap linkt naar de pagina die hem verklaart, met dezelfde periode. Code: `lib/metrics/journey.ts`, `components/overview/JourneyFunnel.tsx`.
- **Snelheid van opvolgen:** tijd van het binnenkomen van de lead tot de eerste opvolging: het eerste moment dat de lead status van New naar een gewone status ging (uit de statusgeschiedenis van HubSpot; WhatsApp-statussen tellen niet mee), of een eerder vastgelegd gesprek of e-mail (`hs_sa_first_engagement_date`). In vijf groepen, met per groep het afspraakpercentage. Altijd gemeten over 12 weken leads die tot 14 dagen voor het einde van de periode binnenkwamen. De geschiedenis wordt per lead één keer opgehaald en in het geheugen van de server bewaard (`lib/hubspot/lead-status-history.ts`).
- **Opvolging door sales en WhatsApp:** de WhatsApp-statussen (WhatsApp new, WhatsApp attempted to contact, WhatsApp in contact) horen bij het experiment waarin een AI leads via WhatsApp opvolgt. Ze tellen **niet** als opvolging door sales (Sales-pagina, snelheid van opvolgen, "zonder belpoging vooraf"). In de klantreis tellen ze wel mee bij in contact, met de regel "waarvan x via WhatsApp". De HubSpot-tab heeft een eigen blok "GOAT" (de naam van de AI op WhatsApp). Code: `lib/metrics/whatsapp.ts`.
- **Afspraak zonder belpoging vooraf:** een afspraak die werd gepland terwijl de lead status nog op New stond (geen Attempted to contact of In contact ervoor). Meestal zelf geboekt via de widget van OnlineAfspraken; wie er echt boekte geeft OnlineAfspraken niet door. Code: `lib/metrics/appointment-split.ts`.
- **Per instroomweek:** dezelfde berekening per week waarin de leads binnenkwamen (maandag t/m zondag, Nederlandse tijd), voor de laatste 12 weken tot het einde van de periode. Weken van minder dan 14 dagen geleden zijn gearceerd en tellen niet mee in het gemiddelde.
- **Land:**
  - Meta: het land waar de advertentie werd getoond
  - Google Ads: het land van het account
  - GA4: het land van de bezoeker
  - HubSpot: het land dat de lead invulde
- **Offline kosten en doelen:** zie [Offline kosten en doelen bijhouden](#offline-kosten-en-doelen-bijhouden).

## Bekende valkuilen

- **Vreemde of oude fouten:** stop de server, verwijder `.next` en start opnieuw.
- **`next.config.ts` aangepast:** start de server opnieuw. Zet doorverwijzingen in `redirects()`, niet in een pagina.
- **404 op een tab:** een `href` in `SECTIONS` in `app/dashboard-tabs.tsx` past niet bij een map in `app/`.
- **HubSpot 400:** een zoekopdracht geeft maximaal 10.000 resultaten. De code splitst lange perioden daarom zelf.
- **Meta "Too many rows":** de code haalt lange perioden in stukken van 90 dagen op. `?ids=` werkt niet meer vanaf v26.
- **Google Ads:** Explorer-toegang geeft maximaal 2.880 verzoeken per dag.

## Nog niet gebouwd

- ChatGPT-leads in HubSpot herkennen (bron), voor afspraken en kosten per afspraak
- Thinkwise: showroombezoeken, offertes, orders en omzet (vult de grijze stappen Showroombezoek en Order in de klantreis)