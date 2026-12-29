# Kryss & Ring

Ett mobilanpassat Takuzu-spel byggt med HTML, CSS och JavaScript utan externa beroenden.

## Spela lokalt

Starta en loopback-server från projektkatalogen:

```sh
python3 -m http.server 8080 --bind 127.0.0.1
```

Öppna sedan `http://127.0.0.1:8080`. Projektet kan också publiceras som statiska filer på valfri HTTPS-värd.

## Regler

- Varje rad och kolumn på 5 × 5-brädet har exakt 1 K, 1 H, 1 0 och 2 1.
- Max två likadana markeringar i följd vågrätt eller lodrätt. Diagonaler räknas inte.
- Alla rader är unika och alla kolumner är unika. En rad får vara lik en kolumn.
- Grå rutor är givna och låsta.

Tryck på en ruta för att växla mellan K, H, 0, 1 och tom. Spelaren kan ångra, radera, få en ledtråd och kontrollera reglerna. Spelet sparas lokalt i webbläsaren.

## Kontrollera

```sh
npm test
npm run check
```

Testsviten verifierar regelmotorn och att varje inkluderat pussel har exakt en lösning.

## Generera pussel

```sh
npm run generate
```

Generatorn skapar lösta bräden, tar bort markeringar och behåller endast borttagningar som lämnar en unik lösning. Den deterministiska seeden gör omgenerering reproducerbar. Den genererade filen `src/puzzles.js` checkas in eftersom appen är helt statisk och inte behöver köra generatorn på telefonen.
