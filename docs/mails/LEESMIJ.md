# Mails: "JelgerS3D heet nu JelgersDesign" (november 2026)

| Bestand | Wat | Hoe verstuurd |
|---|---|---|
| `nieuwsbrief-nieuwe-naam.html` / `.txt` | de nieuwsbrief, met afmeldlink (`{{{RESEND_UNSUBSCRIBE_URL}}}`) | Resend-broadcast naar het segment "Nieuwsbrief", 4 november 2026 |
| `klanten-nieuwe-naam.html` / `.txt` | voor bestaande klanten die niet op de lijst staan, met een groot aanmeldblok | Jelger zelf, per klant, vanuit Gmail |

## De klantmail versturen

1. Open `klanten-nieuwe-naam.html` in Chrome of Edge (dubbelklikken).
2. Ctrl+A, Ctrl+C. Plak in een nieuw Gmail-bericht (Ctrl+V).
3. Vervang **[naam]** door de voornaam. Onderwerp: *JelgerS3D heet nu JelgersDesign*.
4. Eén mail per klant: nooit iedereen samen in Aan of CC (dan ziet iedereen elkaars adres).

Antwoordt iemand met "ja", dan heeft die zich aangemeld: zet het adres in het Resend-segment "Nieuwsbrief" en
bewaar de mail als bewijs van toestemming. Antwoordt iemand "nee bedankt", stuur dan niets meer.

## Aanpassen

```
node tools/nieuwsbrief-beelden.mjs   # fotos (na een build, voor de productuitsneden)
node tools/mail-nieuwe-naam.mjs      # koppen als plaatje (via Edge) en beide mails
```

Daarna bouwen en uitrollen: de plaatjes staan op `jelgersdesign.nl/assets/nieuwsbrief/2026-11/`. De koppen zijn
plaatjes omdat Gmail geen eigen lettertypen laadt; met de site-lettertypen als tekst zou je daar Arial zien.

## E-mailhandtekening (Gmail)

`handtekening.html`: open hem in Chrome of Edge, klik op **Kopieer handtekening** en plak in Gmail
(Instellingen → Alle instellingen bekijken → Algemeen → Handtekening). De stappen staan op de pagina zelf, met een
tekstversie voor de Gmail-app op de telefoon.

De pagina en de plaatjes maakt `node tools/handtekening.mjs` (Edge, lettertypen uit assets/fonts, gegevens uit
`data/site.json` en `data/pillars.json`). Het merkdeel is een donkere kaart: het logo plus de drie pijlers als label in
de vorm van het blokje, elk een link naar de pijlerpagina, en de knop "Bekijk mijn werk" (aqua met de raspberry extrude).
De kaart is in stukken gesneden zodat elk label apart klikbaar is. De plaatjes staan op
`jelgersdesign.nl/assets/handtekening/v2/`. Gmail bewaart plaatjes per adres: verander je iets, verhoog dan `VERSIE` in
het script, draai het, rol uit en plak de handtekening opnieuw. Oude versies blijven staan voor verstuurde mails.

## Nieuwsbrief december 2026: "Kom je langs op de kerstmarkt op Rolduc?"

`nieuwsbrief-kerstmarkt.html` / `.txt` (onderwerp en preheader in `.json`): de kraam op Kerstwereld Kerkrade
(11-13 en 18-20 december), de kersthangers met ophalen op de kraam, en de Koempel-eend Kerst-editie uitgelicht.
Geen label "3D-weergave" in deze mail (Jelger, 12-12-2026).

```
node tools/nieuwsbrief-kerstmarkt-beelden.mjs     # plaatjes in assets/nieuwsbrief/2026-12/
node tools/mail-kerstmarkt.mjs 2026-12-12         # koppen + mail; de datum = verzenddag (voorbije marktdagen gedimd)
```

Voor de echte verzending: eerst bouwen en uitrollen (de plaatjes moeten op jelgersdesign.nl staan), dan de mail
opnieuw maken met de verzenddag en als Resend-broadcast naar het segment "Nieuwsbrief" sturen.
