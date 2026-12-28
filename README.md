# JelgersDesign · jelgersdesign.nl

Site en webshop van JelgersDesign (voorheen JelgerS3D en JS Design), de ontwerpstudio van Jelger Sieler in Kerkrade: branding, websites & interactieve verhalen, en 3D-printen. Live op https://jelgersdesign.nl.

Statische site, gegenereerd door `build.js` uit `data/*.json` en `src/`: pure HTML, CSS en JavaScript-modules, met three.js lazy voor 3D. Formulieren, bestellingen en de nieuwsbrief lopen via de Supabase-functie `formulier` (`supabase/`).

```bash
npm ci                   # afhankelijkheden
npm run build            # bouwt dist/
npm run dev              # lokale server met automatisch herbouwen
npm run check            # links, SEO, structured data en indexering controleren
npm test                 # tests van de formulierfunctie
npm run contract         # levert dist/ nog alles wat de oude webshop leverde?
npm run catalogus-diff   # catalogus van jelgers3d.nl tegen die van dist/ (poort van cutover-stap 4)
```

Beheer en werkwijze: zie `docs/`. De Supabase-functie deploy je alleen volgens `docs/deploy-functie.md`.

## Controles en het contract met de oude webshop

- **`npm run check`** volgt `SITE_MODE` en `BASE_PATH` van de build. In de preview is elke pagina noindex. In productie mag noindex alleen op afrekenen, bedankt, gereageerd en 404 (en tot fase 3 op de tussenpagina's, de contactpagina en het portfolio), staan de 28 pagina's die de oude webshop liet indexeren in de sitemap en linkt niets in `dist/` nog naar jelgers3d.nl of jelgersieler.nl.
- **`npm run contract`** toetst `dist/` aan `tests/contract/referentie.json`, eenmalig gemaakt uit de build van de live webshop: de 32 pagina's, de mail- en lettertypebestanden, de beeldnamen, `winkel.json` (sleutels, producten, varianten en verkoopwijze), de basis- en introductieprijzen in `data/products.json` en de `g:id`'s van de feed. Het draait in CI en vóór elke publicatie.
- **`npm run catalogus-diff`** vergelijkt de catalogus die de Supabase-functie nu leest (https://jelgers3d.nl/js/winkel.json, alleen lezen) met `dist/js/winkel.json`; vanaf cutover-stap 2 ook met de live nieuwe site: `npm run catalogus-diff -- https://jelgers3d.nl/js/winkel.json https://jelgersdesign.nl/js/winkel.json`. Draai het vlak vóór stap 4: alleen bij exitcode 0 mag `SITE_URL` naar jelgersdesign.nl. Niet in CI, want de live webshop kan tot de content-freeze nog wijzigen.

**Bewuste afwijking van de oude webshop** (een nieuw product, een andere prijs, een nieuwe sleutel in `winkel.json` zoals `winkel.logo`): `contract` houdt dan elke publicatie tegen, ook de nachtelijke build voor introductieprijzen en deadlines. Zet in dezelfde commit het onderwerp uit de foutmelding met de reden in `AFWIJKINGEN` bovenaan `tools/contract.mjs`; daar staan voorbeelden. Vóór de cutover geldt de content-freeze, dan hoort er niets bij te komen. De referentie zelf pas je niet aan: die maak je alleen opnieuw bij een her-sync met de oude webshop (`tools/contract-referentie.mjs`), en het verschil kijk je dan apart na.

## De webshop

- **Een product** staat in `data/products.json`. Op de kaart staan de naam, `kern.kaart` (één kort feit, liefst de maat) en de prijs; `kern.pagina` is de regel met feiten op de productpagina. Kleuren die je kunt aanklikken staan in `kleuren` (lampen, met eigen foto's) of in `wish.vast` (vlakjes); `opVerzoek` noemt wat via de opmerkingen kan. De build zegt het als er iets ontbreekt.
- **De volgorde, de filterknoppen en de twee blokken tussen de producten** staan in `data/shop.json` > `winkel`.
- **De rekenregels** (verzendkosten, wat op maat is, hoe je betaalt, het voorstel voor een set) staan in `src/js/regels.js`, met tests in `tools/test-regels.mjs`. De bestelfunctie rekent voor de mails hetzelfde uit in `supabase/functions/formulier/logica.js`, met de live `js/winkel.json`. Verandert er een regel, pas dan beide aan en deploy de functie apart (`docs/deploy-functie.md`).
- **Verzenden of ophalen** is één keuze voor de winkelwagen en het afrekenen samen: `src/js/levering.js`.

## Seizoensproducten

Een product met `"seizoen": "kerst-eend"` in `data/products.json` staat alleen op de site van en tot en met de dagen die in `data/shop.json` > `seizoenen` bij die naam staan (`van` mag weg). De nachtelijke build regelt het wisselen. Daarbuiten:

- staat het nergens meer: niet in de webshop, het menu, "Past erbij", de feed, de sitemap en de kennisbank van Jelly-bot. Een categoriepagina zonder producten gaat mee weg;
- geeft het oude adres een korte melding met een link naar de webshop (`seizoenPages` in `src/templates/pages.js`, noindex), zodat links uit posts en mails blijven werken;
- blijven de foto's staan, want verstuurde mails laden ze van de site.

Volgend jaar weer? Pas de datums aan in `seizoenen`. Bij de Kerst-eend staat de laatste dag ook in woorden: in `data/products.json` (beschrijving en label). Waar een product in de webshop staat, bepaalt `data/shop.json` > `winkel` > `volgorde`; wat er dan niet is, slaat de build over.

## Het label "3D-weergave"

Staat uit sinds 26 december 2026 (keuze van de eigenaar, voor nu): `"toon3dWeergave": false` in `data/shop.json`. De build haalt het woord dan weg van de beelden, uit de beschrijvingen van de beelden en uit de teksten, en `npm run check` kijkt na of er geen achterblijft. Zet hem op `true` en alles staat er weer.

Laat het in `data/products.json` gewoon staan: `"weergave": "3d"` en "3D-weergave van" in de `alt`. Zo weet je welke beelden nog een echte foto moeten krijgen.

## Sitemap

De build maakt de sitemap zelf. Een nieuwe pagina, case of product staat er bij de volgende build vanzelf in.

- **`sitemap.xml`** is een index met drie delen:
  - `sitemap-paginas.xml`: studio, diensten en praktische pagina's;
  - `sitemap-portfolio.xml`: het overzicht en de cases;
  - `sitemap-webshop.xml`: de webshop, de categorieën en de producten.

  Welk deel een pagina krijgt, volgt uit haar paginatype (`src/templates/sitemap.js`). Pagina's met noindex staan er niet in. Cases en producten noemen ook al hun foto's, voor Google Afbeeldingen.
- **`lastmod`** is de dag waarop de title, de description of de inhoud van een pagina echt veranderde. De build bewaart per pagina een vingerafdruk in `.sitemap-stand.json` (niet in git). Op GitHub bewaart de deploy-workflow dat bestand van publicatie tot publicatie met `actions/cache`. Ontbreekt het bestand, dan krijgt elke pagina eenmalig de datum van die build.
- **`sitemap.html`** is dezelfde lijst voor bezoekers, gelinkt in de footer.
- `robots.txt` noemt in productie `https://jelgersdesign.nl/sitemap.xml`. In Google Search Console dien je alleen die index in.

## Ontwerp

- **Het teken in één pijlerkleur** is een goedgekeurde variant op de huisstijlregel "het teken niet herkleuren": in de header van een pagina die bij een pijler hoort (`body data-pillar`) staan alle drie de delen in die pijlerkleur; elders, zoals in de footer, houdt het teken zijn drie kleuren.
- **Het lichtmoment** op de home (`src/templates/licht.js`, `src/css/licht.css`, `src/js/licht.js`): een lamp over de volle breedte die een keer vanzelf aangaat als hij in beeld komt, met een schakelaar. Welke lamp, welke foto's en welke tekst: `data/shop.json` > `homeImages` > `licht`. Het zijn twee echte foto's vanaf dezelfde plek die precies op elkaar moeten passen; de muur ernaast is CSS in de gemeten kleuren van de fotorand (`--muur-aan`, `--muur-uit`). Is die lamp niet te koop, dan staat het blok er niet.
- **De trede loopt mee**: de schuine rand boven het lichtmoment en boven de contactband onderaan de pagina's schuift tijdens het scrollen naar zijn plek (`trede-loopt` in `licht.css`). Een browser die dat niet kan, toont de rand meteen op zijn plek. Op het portfolio en de casepagina's is dit bewust de enige beweging die aan het scrollen vastzit (`portfolio.css` en `case.css` hebben verder geen in- of opschuivende animaties).
- **Het projectbeeld schuift mee** van het portfolio naar de casepagina, en met de terugknop weer terug (`transition.js`, `data-project` en `data-projectbeeld` in de templates). Alleen op plekken waar het beeld precies hetzelfde is als bovenaan de case, met browserbalk en al: het portfolio en de kaarten bij "Meer werk" onderaan een case. De tegels op de home en de dienstpagina's hebben een andere uitsnede, en een staand beeld (Sanctus Fusion, JelgerS3D) staat op de kaart in een ander kader: die krijgen de gewone overgang.
- **De lamp gaat uit elkaar** op de productpagina van een lamp, bij "Zo zit hij in elkaar". Eerst zie je de hele lamp (staat de cookiemelding nog open, dan is het beeld kleiner en past hij erboven); het beeld blijft in het midden van het scherm staan, en scrol je door, dan komen de kap, het licht en de voet los. Bij de Helio, die uit één stuk is, zijn dat de fitting en het dopje (`src/js/opbouw.js`, `src/css/product.css`, `data/opbouw.json`, `assets/opbouw/`). De browser beweegt de delen zelf mee met het scrollen; kan hij dat niet, of zijn de losse delen nog niet binnen als je er bijna bent, dan staat er de foto met de losse delen (`<lamp>-opbouw-….jpg`) en scrol je gewoon door. Op een telefoon staan de cijfers van de lijst ook in het beeld, want daar staat de lijst eronder. Nieuwe lamp of andere kleur: render de losse delen opnieuw, vanaf dezelfde plek als die foto. De scripts daarvoor staan bij de lampbestanden, niet in deze map.
- **De lampen gaan één voor één aan** als de rij "Naast elkaar, in de juiste verhouding" boven de koopbalk en de cookiemelding uitkomt, en wijs je een naam aan, dan dimmen de andere (`src/js/familie.js`). Het is één foto met een donkere laag erover (`--l1` tot en met `--l4` in `product.css`). Een lamp erbij of eraf (`data/shop.json` > `lampfamilie`): dan ook een nieuwe foto en een stuk erbij of eraf in die laag.
- **Licht aan en uit bij een productfoto** vloeit in 0,3 seconde over (`overvloeien` in `product.js`; op een kaart in de webshop `kaart-licht.js`).
- **De brandende Helio Lamp** is op de foto's oranje of roze gemaakt, zoals hij echt is (`Helio-Lamp-Oranje-2.jpg`, `Helio-Lamp-Knop.jpg`, `Helio-Lamp-Roze-2.jpg` en `helio-lamp-scene-aan.jpg`): de camera belichtte de kap geel. Zet er geen onbewerkte foto voor in de plaats.
- **Tikken op een aanraakscherm**: een knop zakt in en wordt donkerder (`styles.css`, op een kleurvlak `brand.css`), en om een kaart die je opent loopt de tekenrand rond (`rand.js`). Nieuwe aanwijs-stijlen (`:hover`) horen binnen `@media (hover:hover)`, anders blijven ze na het tikken staan.
- **Het JS-teken op de telefoon** schuift dicht terwijl het in beeld komt, en is dicht zodra het er helemaal staat (`held.css`); op een computer draait het met de muis mee.
- Bij "minder beweging" (een instelling van de telefoon of computer) staat dit allemaal stil. De productfoto's in de webshop staan er altijd meteen.
