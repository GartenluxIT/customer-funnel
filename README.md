# Gartenlüx Marketingfunnel

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.


## refresh token:  

```bash
node --env-file=.env.local scripts/get-refresh-token.mjs
```


## upload markeingkosten excel naar google drive en "save as" Google Spreadsheet
Elke maand bijwerken

Open de Google Sheet.
Kies Bestand → Importeren → Uploaden en kies het nieuwe Excel-bestand.
Kies bij de importlocatie "Spreadsheet vervangen".
Wijzig de titel van de Sheet naar de nieuwe stand, bijvoorbeeld "Marketingkosten 2024-2026 Stand 22-12-2026". Het dashboard haalt de datum uit de titel en toont die als "stand 22 december 2026". Staat er geen datum in de titel, dan laat het dashboard de stand weg.

```bash
# folder marketing_dashboard_upload
https://drive.google.com/drive/folders/1BgE_AbOVUl-rauaB5tBW5be-5VgzvHUm?usp=drive_link
```