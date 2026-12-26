# Meten: wat de site doorgeeft aan Tag Manager en GA4

De site zet gebeurtenissen in de `dataLayer` (`track()` in `src/js/util.js`). Tag Manager (GTM-5RSJNWH6, sinds 28-11-2026; daarvoor GTM-MQLPSW9X) laadt pas
als een bezoeker toestemming geeft voor statistieken (`src/js/consent.js`) en stuurt ze dan door naar GA4
(G-0SLM0NK7CF, property 555289449, sinds 30-11-2026 "JelgersDesign" genoemd; daarvoor "JelgerS3D"). Zonder toestemming gaat er niets weg.
Nooit persoonsgegevens of wat iemand typt. Ook `item_variant` in de ecommerce-items is alleen de vaste variant
(`variantLabel` uit `cart.js`), nooit de tekst op een sleutelhanger of een kleurwens (tot 30-11-2026 ging die mee).

## De gebeurtenissen

| Gebeurtenis | Wanneer | Velden |
|---|---|---|
| `view_item` | een productpagina | ecommerce (product, prijs) |
| `add_to_cart` | in de winkelwagen | ecommerce, `source` (waar de knop stond, ook `setblok`: het blok met de set in de webshop) |
| `begin_checkout` | naar afrekenen | ecommerce |
| `wagen_voorstel` | een voorstel in de winkelwagen overgenomen: de hele set in plaats van losse delen, of een lamp met wifi | `soort` (`set` of `wifi`) |
| `generate_lead` | bestelling, contactformulier, maatwerk- of printaanvraag | `lead_type`, `item_id` (product), ecommerce bij een bestelling |
| `sign_up` | aanmelding nieuwsbrief | `method`, `bron` (waar het formulier stond) |
| `keychain_download`, `keychain_mail` | sleutelhangerontwerp gedownload of gemaild | `text_length` |
| `chat_open` | de bezoeker opent Jelly-bot | `via` (`pagina`) als dat met een link op de pagina gebeurt, zoals op een productpagina; anders geen |
| `chat_vraag` | een vraag aan Jelly-bot | `via` (`tip` of `typen`); nooit de vraag zelf |
| `chat_naar_jelger` | "Stuur je vraag naar Jelger" | geen |
| `contact_klik` | een klik naar het contactformulier | `link_tekst`, `onderdeel` (header, footer of sectie), `onderwerp` |
| `nieuwsbrief_melding` | de nieuwsbriefmelding (pop-up) verschijnt of wordt weggeklikt | `stap` (`getoond` of `weggeklikt`), `na_seconden` |
| `review_verstuurd` | een recensie verstuurd | `sterren` |

## Tag Manager: het importbestand

`docs/gtm/jelgersdesign-gebeurtenissen.json` bevat:
- de Google-tag (G-0SLM0NK7CF) op "All Pages": de basis van GA4, met de paginaweergaven;
- één GA4-gebeurtenistag ("GA4 - gebeurtenissen van de site") met gebeurtenisnaam `{{Event}}` en de velden hierboven
  als parameters (`item_id` heet in GA4 `product_id`);
- één trigger ("Gebeurtenissen van de site"): een aangepaste gebeurtenis met de lijst hierboven als regex;
- veertien gegevenslaagvariabelen ("DLV - …").

Importeren: Tag Manager > Beheer > Container importeren > kies het bestand > werkruimte "Bestaande" (Default
Workspace) > **Samenvoegen** > "Conflicterende tags, triggers en variabelen overschrijven" > Bevestigen. Daarna
**Voorbeeld** (testen) en **Verzenden** (publiceren). Overschrijven, omdat dit bestand al eens is geïmporteerd: met
"hernoemen" krijg je alles dubbel en telt elke gebeurtenis twee keer.

Stand 30-11-2026: dit bestand is geïmporteerd en gepubliceerd (versie 2 van GTM-5RSJNWH6; gecontroleerd in de publieke
gtm.js). Daarna kwam `wagen_voorstel` met het veld `soort` erbij (nieuwe webshop, 25-12-2026): dat komt pas in GA4 als
het bestand opnieuw is geïmporteerd. Testen in **Voorbeeld**: klik op de site eerst "Accepteren" in de cookiemelding,
anders laadt Tag Manager niet en vuurt er niets. **Tagdekking** blijft laag: hij telt alleen bezoeken mét toestemming.

Plak **nooit** de installatiecode van Tag Manager in de head, ook niet de variant voor de **Google-taggateway**
(`j.src='/4tmm'+dl`). De gewone code laadt Tag Manager vóór de toestemming (AVG) en wordt door de CSP geblokkeerd.
De gateway serveert de tags via een pad op je eigen domein en werkt alleen achter een CDN of proxy (zoals Cloudflare)
die dat pad doorstuurt naar Google; jelgersdesign.nl draait op GitHub Pages zonder proxy, dus `/4tmm` geeft een 404.
Pas als de site achter Cloudflare staat, kan de gateway via Cloudflare worden aangezet, en dan laadt consent.js het
script vanaf dat pad in plaats van googletagmanager.com.

De wizard "Google-taggateway" in Tag Manager stelt "Instellen met Fastly" voor. Dat komt doordat GitHub Pages zelf via
Fastly wordt geserveerd (`X-Fastly-Request-ID`). Die Fastly is van GitHub, niet van ons, dus "Log in bij Fastly" kan
niet werken: **Annuleren**. Besloten 30-11-2026: geen gateway zolang de site op GitHub Pages zonder eigen CDN staat.

**Diagnostische gegevens "Urgent: toestemmingspercentage van 0%"** is verwacht en mag blijven staan. Google kijkt
daarbij naar `ad_user_data` (advertentietoestemming). De site heeft geen Google Ads, dus de cookiemelding vraagt daar
niet om en het staat altijd op geweigerd. Statistieken (`analytics_storage`) gaan wel goed op "granted". Niet
"oplossen" door advertentietoestemming op granted te zetten of de standaard per regio te maken: dat is zonder
toestemming en zonder advertenties onjuist. Komt Google Ads er ooit bij (`analytics.googleAds` in data/site.json), dan verschijnt de
categorie Marketing in de cookiemelding en verdwijnt de melding vanzelf.

In GA4 (Beheer > Instellingen voor toestemming) staat daarnaast "Signalen voor cookietoestemming voor Analytics
inactief". Ook dat is verwacht: de site gebruikt de basisvorm van de toestemmingsmodus (Tag Manager laadt pas na "ja"),
dus Google krijgt nooit een "nee"-signaal te zien en kan geen gedragsmodellering doen (bezoekers schatten die
weigerden). Daarvoor is de site ook veel te klein. De gewone rapporten werken wel. De geavanceerde vorm (Google altijd
laden, ook na "Weigeren" cookieloze pings) is bewust niet gekozen (besluit 13, AVG).

Komt er een gebeurtenis bij, zet hem dan ook in de regex van de trigger. Komt er een tag met een **ander script** bij
(Hotjar, Clarity), dan moet die eerst in de CSP (`BRONNEN` in `src/templates/csp.js`), in de cookiemelding
en in de privacyverklaring; anders blokkeert de browser hem.

## Meta-pixel

Sinds 7-12-2026 staat de Meta-pixel (1843466303568558) op elke pagina: `data/site.json > analytics.metaPixel`. Hij zit
**niet** in Tag Manager. `src/js/consent.js` (`laadMetaPixel`) laadt de basiscode van Meta pas na toestemming voor
**Marketing** en stuurt dan één `PageView` per pagina. Zonder die toestemming gaat er niets naar Meta, en toestemming voor
alleen marketing laadt niets van Google (Tag Manager laadt alleen bij statistieken, of bij marketing als er Google Ads is).
Intrekken verwijdert `_fbp` en `_fbc` en herlaadt de pagina. De `<noscript>`-afbeelding uit de basiscode staat er bewust
niet in: zonder JavaScript kan niemand toestemming geven.

- CSP: `https://connect.facebook.net` bij `BRONNEN`, en `https://www.facebook.com/tr/` bij `FORMULIERDOELEN`
  (form-action). Lange metingen, zoals op de webshop, stuurt de pixel als formulier; zonder die regel vallen ze weg.
- Standaardgebeurtenissen (sinds 7-12-2026, `src/js/meta.js`): `track()` in `util.js` zet `view_item` om naar
  `ViewContent`, `add_to_cart` naar `AddToCart`, `begin_checkout` naar `InitiateCheckout` en `generate_lead` naar
  `Lead` (met `content_category` = `lead_type`, of `bestelling` bij een bestelling). Ze bevatten `content_ids`,
  `contents`, `value` en `currency`, net als GA4, en nooit getypte tekst. Het productnummer is dat uit de productfeed
  (`feed_id`, bij meer uitvoeringen met de uitvoering erachter: `helio-lamp-led`), zodat Meta het product herkent; GA4
  houdt `item_id`. Gebeurtenissen van vóór de toestemming wachten
  in het geheugen van de pagina en gaan weg zodra de bezoeker marketing accepteert. Een bestelling is een aanvraag
  (betalen gebeurt later), dus `Lead` en geen `Purchase`.
- De pixel stuurt uit zichzelf ook klikken op knoppen (`SubscribedButtonClick`) en paginagegevens (titel, JSON-LD).
- **Automatische geavanceerde matching staat aan** in Events Manager. Getest: na het invullen van het contactformulier
  stuurt de pixel bij de volgende gebeurtenis naam en e-mailadres als hash mee (`udff[em]`, `udff[fn]`). De
  privacyverklaring zegt dat. Gaat die instelling uit (Events Manager > de pixel > Instellingen), haal dan de zinnen
  over "naam en e-mailadres als hash" weg in `src/templates/pages.js`.
- Meta test je niet met een headless browser: fbevents.js houdt dan elke meting tegen (botblocking).

## GA4: eenmalig instellen

- **Beheer > Gegevensweergave > Belangrijke gebeurtenissen:** `generate_lead` en `sign_up` (verschijnen pas nadat ze
  een keer zijn binnengekomen; je kunt ze ook vooraf aanmaken met precies die naam).
- **Beheer > Aangepaste definities > Aangepaste dimensie maken** (bereik: gebeurtenis): `lead_type`, `via`,
  `onderdeel`, `link_tekst`, `onderwerp`, `bron`, `source`, `soort`, `product_id`.
- **Beheer > Gegevensverzameling en -aanpassing > Gegevensbewaring:** 14 maanden.
- **Beheer > Gegevensstreams > de stream > Gegevens verbergen:** naast E-mailadres ook **URL-queryparametersleutels**
  aan, met de sleutel `tekst`. De sleutelhangerteaser stuurt de getypte tekst als `?tekst=` naar de productpagina;
  keychain.js haalt hem direct uit het adres (sinds 30-11-2026), dit is de tweede zekerheid.
- **Beheer > Gegevensstreams > de stream > Verbeterde meting > tandwiel:** **Formulierinteracties uit**. De site meldt
  een echte aanvraag zelf als `generate_lead` (pas als het versturen gelukt is). De automatische `form_start` en
  `form_submit` zijn ruis: ze vuren ook bij het kiezen van een variant op een productpagina (dat is een formulier) en
  bij een poging die niet verstuurd werd. Paginaweergaven, scrollen, uitgaande klikken en downloads blijven aan.
- **Beheer > Gegevensstreams > de stream > Tagging-instellingen configureren > Intern verkeer definiëren:** je eigen
  IP-adres; daarna bij **Gegevensfilters** het filter "Internal Traffic" op **Actief**.
- **Beheer > Productkoppelingen > Search Console-koppelingen:** jelgersdesign.nl koppelen.
- **Privacy:** bij **Accountinstellingen** de verwerkersvoorwaarden (Data Processing Terms) accepteren en alle opties
  voor het delen van gegevens met Google uitzetten; bij **Gegevensverzameling** Google-signalen uit laten. De
  privacyverklaring noemt alleen statistieken na toestemming.
- **Namen:** property "JelgerS3D" hernoemen naar JelgersDesign en de gegevensstream naar jelgersdesign.nl (de
  meet-ID G-0SLM0NK7CF blijft gelijk, dus er verandert niets aan de site).
