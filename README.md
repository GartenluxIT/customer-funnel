# Gartenlüx marketingdashboard

Dit dashboard laat de klantreis zien: van advertentie naar lead, afspraak en offerte. Het haalt cijfers uit HubSpot, Meta Ads, Google Analytics 4, Google Ads en een Google Sheet met offline kosten.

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

| Tab | Route | Inhoud |
|---|---|---|
| Dag | `/` | Gisteren, vergeleken met eergisteren en dezelfde weekdag vorig jaar. Doelen over de maand tot nu toe |
| Week | `/week` | De laatste 7 dagen t/m gisteren, vergeleken met een maand en een jaar eerder |
| Maand | `/month` | Vorige maand, vergeleken met de maand ervoor en dezelfde maand vorig jaar |
| Flex | `/flex` | Vrije periode via de datumkiezer |
| Offline | `/offline` | Kosten uit de Sheet, per kanaal en per categorie |
| HubSpot | `/hubspot` | De funnel van lead tot offerte, per bron, afspraken, per land |
| Sales | `/sales` | Opvolgsnelheid, afspraak → offerte, afvalredenen, per land of per verkoper |
| Analytics | `/analytics` | Websitecijfers uit GA4, per site en per land |
| Google Ads | `/google-ads` | De funnel, per account, conversies, advertenties, campagnes |
| Meta | `/meta` | De funnel, per land, de best en slechtst presterende advertenties |
| Datakwaliteit | `/data-quality` | Platform tegenover HubSpot, ontbrekende velden, hoe actueel elke bron is |

Dag, Week, Maand en Flex gebruiken allemaal `components/overview/Overzicht.tsx`. Elke pagina heeft een PDF-knop: de PDF komt op wit papier, in het lichte thema uit `components/navigation/pdf-theme.css`.

## Mappen

```
app/                 pagina's, tabbalk (dashboard-tabs.tsx), api/ad-image (afbeeldingen-proxy)
components/ui/       bouwstenen: KpiCard, SectionHeading, Notice, PeriodCard …
components/overview/ overzichtspagina, kanaalkolommen, landenkeuze
components/…         per onderwerp: costs, targets, quality, hubspot, meta, google-ads, analytics, navigation, icons
lib/                 data ophalen en rekenen (één bestand per bron) + dates, format, styles
```

## Stijl aanpassen

- **Kleuren:** de variabelen in `app/globals.css` (`:root`).
- **Kaartjes, badges, tekstgroottes en ruimte:** `lib/styles.ts`.
- **Notatie van getallen en bedragen:** `lib/format.ts`. Centen alleen onder € 100; offline kosten altijd met centen.

Code is Engels, alle tekst op het scherm is Nederlands.

## Hoe er geteld wordt

- **Lead (HubSpot):** contact aangemaakt in de periode, met lifecycle stage Lead of verder, of met een lead status. De funnel volgt de lead status: In contact → Appointment → Quote sent → Quote accepted.
- **Land:**
  - Meta: het land waar de advertentie werd getoond
  - Google Ads: het land van het account
  - GA4: het land van de bezoeker
  - HubSpot: het land dat de lead invulde
- **Offline kosten:** alleen per hele maand.
- **Doelen:** tabblad `Doelen`, met de kolommen Maand, Kanaal, Budget, Leads, Afspraken en Max kosten per afspraak. Ze worden omgerekend naar het aantal dagen van de periode.

## Bekende valkuilen

- **Vreemde of oude fouten:** stop de server, verwijder `.next` en start opnieuw.
- **`next.config.ts` aangepast:** start de server opnieuw. Zet doorverwijzingen in `redirects()`, niet in een pagina.
- **404 op een tab:** de `href` in `app/dashboard-tabs.tsx` past niet bij een map in `app/`.
- **HubSpot 400:** een zoekopdracht geeft maximaal 10.000 resultaten. De code splitst lange perioden daarom zelf.
- **Meta "Too many rows":** de code haalt lange perioden in stukken van 90 dagen op. `?ids=` werkt niet meer vanaf v26.
- **Google Ads:** Explorer-toegang geeft maximaal 2.880 verzoeken per dag.

## Nog niet gebouwd

- Microsoft Advertising (wacht op goedkeuring van de beheerder)
- ChatGPT Ads
- Thinkwise: offertes, orders en omzet