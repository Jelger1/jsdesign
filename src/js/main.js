// Startpunt van alle JavaScript. Elke pagina laadt dit bestand;
// paginaspecifieke onderdelen starten op basis van <body data-page="...">.
import { initConsent } from './consent.js';
import { initUi } from './ui.js';
import { initCartUi } from './cart-ui.js';
import { initLightbox } from './lightbox.js';
import { initRails } from './rail.js';
import { initKaartLicht } from './kaart-licht.js';
import { initForms } from './forms.js';
import { initProduct } from './product.js';
import { initOpbouw } from './opbouw.js';
import { initFamilie } from './familie.js';
import { initRequest } from './request.js';
import { initReview } from './review.js';
import { initShop } from './shop.js';
import { initCheckout, initThanks } from './checkout.js';
import { initKeychain } from './keychain.js';
import { initMail } from './mail.js';
import { initBevestig } from './bevestig.js';
import { initNieuwsbrief } from './nieuwsbrief.js';
import { initMelding } from './melding.js';
import { initTransition } from './transition.js';
import { initHeld } from './held.js';
import { initKlanten } from './klanten.js';
import { initLicht } from './licht.js';
import { initRand } from './rand.js';
import { initTrap } from './trap.js';
import { initTegel } from './tegel.js';
import { initWijzer } from './wijzer.js';
import { initKijk } from './kijk.js';
import { initOnthul } from './onthul.js';
import { initVoorbeeld } from './voorbeeld.js';
import { initHerroep } from './herroep.js';
import { initAnker } from './anker.js';
import { initChat } from './chat.js';
import { initMeten } from './meten.js';
import { initSamensteller } from './samensteller.js';
import { initFoutAdres } from './fout-adres.js';

const page = document.body.dataset.page;

initConsent(); // als eerste: de toestemmingsstatus moet vaststaan voordat er iets gemeten wordt
initUi();
initMail(); // e-mailadressen leesbaar maken (staan gecodeerd in de HTML, tegen spamrobots)
initCartUi();
initLightbox();
initRand(); // de tekenrand op werktegels (home, pijlerpagina's, cases, portfolio); doet elders niets
initTrap(); // de werkwijze die zich opbouwt (pijlerpagina's en Over); doet elders niets
initNieuwsbrief(); // aanmelden onderaan elke pagina, op de bedanktpagina en in de melding
initMelding(); // de nieuwsbriefmelding linksonder, na een tijdje rondkijken (site.json > nieuwsbriefMelding)

initRails(); // productrails: op de home en de pijlerpagina Tastbaar; doet elders niets
initFamilie(); // de lampfamilie op een rij (lampen.html en de lampen zelf): gaan aan als je er bent; doet elders niets
initKaartLicht(); // lampkaarten: licht aan/uit op een aanraakscherm; doet niets zonder lampkaart
initForms(); // contactformulier: op de contactpagina; doet elders niets
initHerroep(); // bestelling herroepen: op herroepen.html; doet elders niets
initShop(); // de productlijst: sorteren, en op de webshop filteren; doet niets op pagina's zonder lijst
if (page === 'product') { initProduct(); initOpbouw(); }
initRequest(); // aanvraagformulier: op productpagina's met maatwerk, de printservicepagina en zakelijk.html
initReview(); // review.html; doet elders niets
initSamensteller(); // kerstornamenten kiezen met live setprijs (kerstornamenten.html, "3 naar keuze"); doet elders niets
initKeychain(); // doet alleen iets op pagina's met de ontwerptool (productpagina) of de teaser (Tastbaar, oude homepage)
if (page === 'checkout') initCheckout();
if (page === 'thanks') initThanks();
if (page === 'confirm') initBevestig(); // links uit mails: nieuwsbrief bevestigen, "Ik heb gereageerd"
if (page === 'home') { initAnker(); initHeld(); } // oude #ankers doorsturen, dan de hero // de hero bovenaan de home: aangewezen pijler en het teken in 3D
if (page === 'home') initKlanten(); // de logoband onder de hero: beweging, slepen en kopieën voor brede schermen
if (page === 'home') initLicht(); // de lamp die aangaat als je er bent, met een schakelaar
if (page === 'pillar') initTegel(); // "Je bent hier" op een smal scherm: de aankomst als de tegel in beeld komt
if (page === 'pillar' || page === 'case') initWijzer(); // de voortgangslijn
initOnthul(); // sectiekoppen en beelden onder de vouw: woord voor woord scherp en laag voor laag geprint; na de winkel en de rails
initVoorbeeld(); // het beeld naast de muis bij de bewijsregels (Wat ik kan, en waar je het ziet); alleen met een muis
initKijk(); // het kijklabel bij de muis boven projectbeelden en productfoto's; na de winkel en de rails, die de kaarten neerzetten
initChat(); // Jelly-bot rechtsonder, op elke pagina behalve afrekenen
initMeten(); // klikken naar het contactformulier (de rest meten de onderdelen zelf, zie docs/meten.md)
initFoutAdres(); // 404.html: een adres met een streep of hoofdletter te veel; doet elders niets
initTransition(); // als laatste: andere klik-afhandelingen gaan voor
document.documentElement.classList.add('js-klaar'); // alles draait: de hulpregel onder een verzendknop is niet nodig (pages.css > .knop-hulp)
