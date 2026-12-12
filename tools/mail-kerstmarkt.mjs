// Nieuwsbrief december 2026: "Kom je langs op Rolduc?". Jelger staat met een kraam op Kerstwereld Kerkrade (Abdij
// Rolduc), vr 11 t/m zo 13 en vr 18 t/m zo 20 december, 14:00 tot 21:00. Met de Limburgse kersthangers (en ophalen op
// de kraam) en de Koempel-eend Kerst-editie uitgelicht.
//
//   node tools/nieuwsbrief-kerstmarkt-beelden.mjs     plaatjes in assets/nieuwsbrief/2026-12/
//   node tools/mail-kerstmarkt.mjs [JJJJ-MM-DD]       koppen + docs/mails/nieuwsbrief-kerstmarkt.html en .txt
//
// De datum is de verzenddag (standaard vandaag): marktdagen die dan al voorbij zijn, staan gedimd in de kalender.
// Prijzen komen uit data/products.json, de kraamgegevens uit data/shop.json (markt). Opmaak zoals de vorige nieuwsbrief
// (tools/mail-nieuwe-naam.mjs), met wat daarna is geleerd: koppen als doorzichtig plaatje (Gmail in donkere modus maakt
// van een ingebakken lichte achtergrond een witte balk), op lichte panelen in petrol met het accent van roze naar
// petrol, en een effen balk in plaats van een verloop.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { maakKoppen } from './mail-koppen.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const lees = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));
const site = lees('data/site.json');
const producten = lees('data/products.json');

const URL = site.url;
const MAP = 'assets/nieuwsbrief/2026-12/';
const BEELD = URL + '/' + MAP;
const OUD = URL + '/assets/nieuwsbrief/2026-11/'; // blokjes en portret van de vorige nieuwsbrief, staan al live
const CAMPAGNE = 'kerstmarkt-rolduc';
const VANDAAG = process.argv[2] || new Date().toISOString().slice(0, 10);

const K = {
	donker: '#080a0d', paneel: '#151920', rand: '#252b33', licht: '#f3fffd', zacht: '#e1efed', lijn: '#d9e6e4',
	aqua: '#03bcca', roze: '#f10067', rozeOpDonker: '#ff5c9d', grijs: '#98a4a3', gedempt: '#56606b', link: '#027a84'
};
const KOP = "'Saira','Arial Black','Helvetica Neue',Arial,sans-serif";
const LETTER = "'DM Sans','Segoe UI',Arial,Helvetica,sans-serif";

function esc(t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function euro(b) { return '€' + (Number.isInteger(b) ? String(b) : b.toFixed(2).replace('.', ',')); }
function product(id) { const p = producten.find((x) => x.id === id); if (!p) throw new Error('Geen product ' + id); return p; }
const prijs = (id) => product(id).variants[0].price;
function u(pad, inhoud) {
	return URL + '/' + pad + (pad.includes('?') ? '&' : '?') + 'utm_source=nieuwsbrief&utm_medium=email&utm_campaign=' + CAMPAGNE + '&utm_content=' + inhoud;
}

// De marktdagen. Uit de aankondiging van Kerstwereld Kerkrade; elke dag 14:00 tot 21:00.
const WEEKENDEN = [['2026-12-11', '2026-12-12', '2026-12-13'], ['2026-12-18', '2026-12-19', '2026-12-20']];
const TIJD = 'Elke dag van 14:00 tot 21:00';
const ROUTE = 'https://www.google.com/maps/search/?api=1&query=Abdij+Rolduc+Kerkrade';

// --- Koppen als plaatje (doorzichtig) -----------------------------------------------------------------------------
const HL = (t) => '<span class="hl">' + t + '</span>';
const HLL = (t) => '<span class="hl hl-mail">' + t + '</span>'; // op licht: van roze naar petrol, ook leesbaar op donker
const KOPPEN = [
	{ naam: 'held', niveau: 'h1', grootte: 44, kleur: K.licht, max: 528, alt: 'Kom je langs op Rolduc?', html: 'Kom je langs<br>op ' + HL('Rolduc?') },
	{ naam: 'hangers', niveau: 'h2', grootte: 29, kleur: K.link, max: 528, alt: 'Limburg in je kerstboom.', html: 'Limburg in je ' + HLL('kerstboom.') },
	{ naam: 'eend', niveau: 'h2', grootte: 29, kleur: K.licht, max: 528, alt: 'De Koempel-eend met kerstmuts.', html: 'De Koempel-eend<br>met ' + HL('kerstmuts.') },
	{ naam: 'kraam', niveau: 'h2', grootte: 29, kleur: K.link, max: 528, alt: 'Ook op mijn kraam', html: 'Ook op mijn ' + HLL('kraam') },
	{ naam: 'hoi', niveau: 'h2', grootte: 29, kleur: K.licht, max: 352, alt: 'Zeg gerust even hoi!', html: 'Zeg gerust<br>even ' + HL('hoi!') },
	{ naam: 'jelger', niveau: 'h2', grootte: 30, kleur: K.licht, max: 300, alt: 'Jelger', html: '<span class="hl hl-effen">Jelger</span>' }
].map((k) => ({ ...k, achter: 'transparent' }));
let MATEN = {};
function kop(naam, marge) {
	const k = KOPPEN.find((x) => x.naam === naam);
	const m = MATEN[naam];
	if (!k || !m) throw new Error('Geen kop ' + naam);
	return '<div style="margin:' + (marge || '0 0 14px 0') + '"><img src="' + BEELD + 'kop-' + naam + '.png" width="' + m.breedte + '" height="' + m.hoogte + '" alt="' + esc(k.alt) + '"'
		+ ' style="display:block;border:0;outline:none;width:' + m.breedte + 'px;max-width:100%;height:auto;font:800 ' + Math.round(k.grootte * 0.8) + 'px/1.2 ' + KOP + ';color:' + k.kleur + '"></div>';
}

// --- Bouwstenen ---------------------------------------------------------------------------------------------------
const ruimte = (h) => '<tr><td height="' + h + '" style="height:' + h + 'px;line-height:' + h + 'px;font-size:0">&nbsp;</td></tr>';
const balk = (kleur) => '<tr><td height="4" bgcolor="' + kleur + '" style="height:4px;line-height:4px;font-size:0;background:' + kleur + '">&nbsp;</td></tr>';
function bovenkop(t, kleur, blok) {
	return '<p style="margin:0 0 12px 0;font:700 12px/1.4 ' + LETTER + ';letter-spacing:0.12em;text-transform:uppercase;color:' + kleur + '">'
		+ (blok ? '<img src="' + OUD + 'blok-' + blok + '.png" width="14" height="14" alt="" style="display:inline-block;vertical-align:-2px;margin-right:8px;border:0">' : '')
		+ esc(t) + '</p>';
}
function knop(href, t, achter, tekst) {
	return '<table role="presentation" cellpadding="0" cellspacing="0" style="margin:6px 0 0 0"><tr><td bgcolor="' + achter + '" style="border-radius:999px;background:' + achter + '">'
		+ '<a href="' + esc(href) + '" style="display:inline-block;padding:15px 26px;font:700 16px/1.2 ' + LETTER + ';color:' + tekst + ';text-decoration:none;border-radius:999px">' + esc(t) + '</a>'
		+ '</td></tr></table>';
}
// soort: donker (zoals de site) of licht. boven: iets dat over de hele breedte zonder binnenruimte staat (een foto).
function paneel(inhoud, soort, opties = {}) {
	const achter = soort === 'donker' ? K.paneel : K.licht;
	const tekst = soort === 'donker' ? K.licht : K.donker;
	return '<tr><td bgcolor="' + achter + '" style="background:' + achter + ';border-radius:20px;overflow:hidden' + (soort === 'donker' ? ';border:1px solid ' + K.rand : '') + '">'
		+ '<table role="presentation" width="100%" cellpadding="0" cellspacing="0">' + (opties.balk ? balk(opties.balk) : '')
		+ (opties.boven ? '<tr><td style="padding:0;font-size:0;line-height:0">' + opties.boven + '</td></tr>' : '')
		+ '<tr><td class="paneel" style="padding:' + (opties.boven ? '30px' : '36px') + ' 36px 34px 36px;font:16px/1.6 ' + LETTER + ';color:' + tekst + '">' + inhoud + '</td></tr>'
		+ '</table></td></tr>';
}

// --- De onderdelen ------------------------------------------------------------------------------------------------
// 1. De kerstmarkt: kop, Rolduc in 3D, de zes dagen
function kalender() {
	const dag = (iso) => {
		const d = new Date(iso + 'T12:00:00');
		const naam = d.toLocaleDateString('nl-NL', { weekday: 'short' }).replace('.', '');
		const voorbij = iso < VANDAAG;
		const vandaag = iso === VANDAAG;
		const achter = voorbij ? K.paneel : K.roze;
		return '<td class="dag" width="31%" align="center" valign="middle" bgcolor="' + achter + '" style="width:31%;background:' + achter + ';border-radius:12px;padding:10px 0 11px 0;'
			+ (voorbij ? 'border:1px solid ' + K.rand + ';' : '') + 'text-align:center">'
			+ '<p style="margin:0;font:700 12px/1.3 ' + LETTER + ';letter-spacing:0.08em;text-transform:uppercase;color:' + (voorbij ? K.gedempt : '#ffffff') + '">' + (vandaag ? 'vandaag' : naam) + '</p>'
			+ '<p style="margin:0;font:800 26px/1.15 ' + KOP + ';color:' + (voorbij ? K.gedempt : '#ffffff') + (voorbij ? ';text-decoration:line-through' : '') + '">' + d.getDate() + '</p></td>';
	};
	const weekend = (w) => '<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>'
		+ w.map((iso, i) => (i ? '<td width="3.5%" style="width:3.5%;font-size:0">&nbsp;</td>' : '') + dag(iso)).join('') + '</tr></table>';
	return '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 14px 0"><tr>'
		+ '<td class="kolom kolom-ruimte-smal" width="48%" valign="top" style="width:48%;vertical-align:top">' + weekend(WEEKENDEN[0]) + '</td>'
		+ '<td class="verberg-mobiel" width="4%" style="width:4%;font-size:0">&nbsp;</td>'
		+ '<td class="kolom" width="48%" valign="top" style="width:48%;vertical-align:top">' + weekend(WEEKENDEN[1]) + '</td>'
		+ '</tr></table>';
}
function held() {
	return bovenkop('Kerstwereld Kerkrade · Abdij Rolduc', K.rozeOpDonker, 'branding')
		+ kop('held', '0 0 20px 0')
		+ '<p style="margin:0 0 22px 0;font:17px/1.6 ' + LETTER + ';color:' + K.licht + '">Na jaren is Kerstwereld Kerkrade terug op Abdij Rolduc, en ik sta er met mijn eigen kraam. Vol 3D-prints uit Kerkrade, en met mijn nieuwe Limburgse kersthangers.</p>'
		+ '<img class="breed" src="' + BEELD + 'rolduc.png" width="528" height="324" alt="Abdij Rolduc als 3D-model, in roze en aqua avondlicht" style="display:block;border:0;width:528px;max-width:100%;height:auto;margin:0 0 6px 0">'
		+ '<p style="margin:0 0 22px 0;font:13px/1.5 ' + LETTER + ';color:' + K.grijs + ';text-align:center">Mijn 3D-model van Abdij Rolduc</p>'
		+ '<p style="margin:0 0 12px 0;font:700 15px/1.4 ' + LETTER + ';color:' + K.licht + '">December</p>'
		+ kalender()
		+ '<p style="margin:0 0 22px 0;font:15px/1.6 ' + LETTER + ';color:' + K.grijs + '">' + esc(TIJD) + ' · Abdij Rolduc, Kerkrade</p>'
		+ knop(ROUTE, 'Plan je route', K.aqua, K.donker);
}

// 2. De kersthangers, met ophalen op de kraam
function hangers() {
	const los = prijs('kerstornament-dr-joep');
	const set = prijs('kerstornamenten-3-naar-keuze');
	for (const p of producten.filter((x) => x.id.startsWith('kerstornament-'))) if (prijs(p.id) !== los) throw new Error('Kersthangers hebben niet allemaal dezelfde prijs: ' + p.id);
	const href = u('kerstornamenten.html', 'kersthangers');
	return bovenkop('Nieuw voor kerst', K.link)
		+ kop('hangers', '0 0 12px 0')
		+ '<p style="margin:0 0 24px 0">Zeven platte kersthangers, aan beide kanten mooi: D’r Joep, het raadhuis, de mijnlamp, de poefel, de Koempel-eend, schacht Nulland en een punt vlaai.</p>'
		+ '<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>'
		+ '<td class="kolom kolom-ruimte" width="248" valign="top" style="width:248px;padding:0 28px 0 0;vertical-align:top">'
		+ '<a href="' + esc(href) + '"><img class="uitgelicht" src="' + BEELD + 'kersthangers.jpg" width="248" height="310" alt="De zeven Limburgse kersthangers aan dennentakken" style="display:block;border:0;border-radius:14px;width:248px;height:auto;background:#06070c"></a></td>'
		+ '<td class="kolom" valign="top" style="vertical-align:top">'
		+ '<p style="margin:0 0 2px 0"><span style="font:800 32px/1.1 ' + KOP + ';color:' + K.donker + '">' + euro(los) + '</span><span style="font:15px/1.1 ' + LETTER + ';color:' + K.gedempt + ';margin-left:8px">per stuk</span></p>'
		+ '<p style="margin:0 0 18px 0;font:700 17px/1.4 ' + LETTER + ';color:' + K.link + '">3 naar keuze voor ' + euro(set) + '</p>'
		+ '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 20px 0"><tr><td bgcolor="' + K.zacht + '" style="background:' + K.zacht + ';border-radius:12px;padding:14px 16px;font:14px/1.55 ' + LETTER + ';color:' + K.donker + '">'
		+ '<strong>Ophalen op de kerstmarkt?</strong> Bestel online, kies <strong>Zelf ophalen</strong> en zet <strong>Kerstwereld</strong> bij Opmerkingen. Dan leg ik ze voor je klaar op mijn kraam.'
		+ '</td></tr></table>'
		+ knop(href, 'Kies jouw 3', K.donker, K.licht)
		+ '</td></tr></table>';
}

// 3. De Koempel-eend Kerst-editie, uitgelicht: foto over de hele breedte
const EEND_ALT = 'De Koempel-eend Kerst-editie in de sneeuw: een gele badeend met een rode kerstmuts met witte rand en een zwart lampje in zijn vleugel';
function eend() {
	const p = product('koempel-eend-kerst');
	const href = u('producten/koempel-eend-kerst.html', 'kerst-eend');
	return '<p style="margin:0 0 14px 0"><span style="display:inline-block;background:' + K.roze + ';color:#ffffff;border-radius:999px;padding:7px 14px;font:700 12px/1 ' + LETTER + ';letter-spacing:0.06em;text-transform:uppercase">Alleen ' + esc(p.badge.replace(/^Tot/, 'tot')) + '</span></p>'
		+ kop('eend', '0 0 14px 0')
		+ '<p style="margin:0 0 14px 0;color:' + K.licht + '">De Koempel-eend viert kerst. Zijn mijnwerkershelm ruilt hij in voor een rode kerstmuts met een pluizige witte rand, maar zijn lampje houdt hij gewoon bij zich.</p>'
		+ '<p style="margin:0 0 20px 0;color:' + K.grijs + '">Ongeveer 6 cm hoog: klein genoeg voor een kerstpakket, een schoen of het bureau van een collega.</p>'
		+ '<p style="margin:0 0 18px 0;font:800 32px/1.1 ' + KOP + ';color:' + K.licht + '">' + euro(prijs(p.id)) + '</p>'
		+ knop(href, 'Bekijk de Kerst-eend', K.aqua, K.donker);
}
const eendFoto = () => '<a href="' + esc(u('producten/koempel-eend-kerst.html', 'kerst-eend-foto')) + '"><img class="vol" src="' + BEELD + 'kerst-eend.jpg" width="600" height="450" alt="' + esc(EEND_ALT) + '" style="display:block;border:0;width:100%;max-width:600px;height:auto;border-radius:19px 19px 0 0"></a>';

// 4. Ook op de kraam: vier vlakken, ook op een telefoon twee naast elkaar. Echte foto's, geen prijzen (op de kraam
// kunnen die anders zijn). Vlak 4 is wat nog niet in de webshop staat; dat heeft geen link.
const KRAAM = [
	['kraam-joep.png', 'D’r Joep', 'Mijn eigen ontwerp, geïnspireerd op de mijnwerker van de Markt.', 'producten/dr-joep.html', 'D’r Joep, zwart 3D-geprint beeldje van een mijnwerker op een sokkel'],
	['kraam-lamp.png', 'Mijnwerkerslamp', 'De mijnlamp van vroeger als tafellamp van nu.', 'producten/mijnwerkerslamp.html', 'De Mijnwerkerslamp, een zwarte 3D-geprinte mijnlamp die warm geel brandt'],
	['kraam-sleutelhangers.png', 'Sleutelhangers', 'Kirchroa, een punt vlaai en een poefel, voor aan je sleutelbos.', 'webshop.html', 'Drie 3D-geprinte sleutelhangers: een blauw plaatsnaambord Kirchroa, een punt vlaai en een poefel'],
	['kraam-meer.png', 'En nog meer', 'Nieuwe ontwerpen, zoals lampen, die nog niet in de webshop staan.', null, 'Drie gestapelde blokjes in roze, aqua en een stippellijn']
];
function kraamVlak(k, i) {
	const href = k[3] && u(k[3], 'kraam-' + (i + 1));
	const beeld = '<img src="' + BEELD + k[0] + '" width="256" height="256" alt="' + esc(k[4]) + '" style="display:block;border:0;width:100%;max-width:256px;height:auto">';
	return '<td width="48%" valign="top" style="width:48%;vertical-align:top">'
		+ (href ? '<a href="' + esc(href) + '">' + beeld + '</a>' : beeld)
		+ '<p style="margin:12px 0 4px 0;font:700 15px/1.3 ' + LETTER + '">' + (href ? '<a href="' + esc(href) + '" style="color:' + K.donker + ';text-decoration:none">' + esc(k[1]) + '</a>' : '<span style="color:' + K.donker + '">' + esc(k[1]) + '</span>') + '</p>'
		+ '<p style="margin:0;font:13px/1.5 ' + LETTER + ';color:' + K.gedempt + '">' + esc(k[2]) + '</p>'
		+ '</td>';
}
function kraam() {
	const rij = (a, b) => '<tr>' + kraamVlak(KRAAM[a], a) + '<td width="4%" style="width:4%;font-size:0;line-height:0">&nbsp;</td>' + kraamVlak(KRAAM[b], b) + '</tr>';
	return kop('kraam', '0 0 20px 0')
		+ '<table role="presentation" width="100%" cellpadding="0" cellspacing="0">'
		+ rij(0, 1)
		+ '<tr><td colspan="3" height="22" style="height:22px;line-height:22px;font-size:0">&nbsp;</td></tr>'
		+ rij(2, 3)
		+ '</table>';
}
for (const k of KRAAM) if (k[3] && !k[3].includes('webshop') && !producten.some((p) => 'producten/' + p.id + '.html' === k[3])) throw new Error('Geen product voor ' + k[3]);

// 5. Afsluiting, met de lichtroute als P.S.
function afsluiting() {
	return '<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>'
		+ '<td width="92" valign="top" style="width:92px;vertical-align:top;padding:4px 0 0 0"><img src="' + OUD + 'jelger.jpg" width="72" height="90" alt="Jelger Sieler" style="display:block;border:0;border-radius:12px;width:72px;height:auto;background:#55595c"></td>'
		+ '<td valign="top" style="vertical-align:top">'
		+ kop('hoi', '0 0 12px 0')
		+ '<p style="margin:0 0 14px 0;color:' + K.licht + '">Je mag alles op de kraam vastpakken, en ik vertel je graag hoe zo’n print laag voor laag ontstaat. Vragen of iets speciaals in gedachten? Antwoord gewoon op deze mail.</p>'
		+ '<p style="margin:0 0 4px 0;color:' + K.licht + '">Tot op Rolduc,</p>'
		+ kop('jelger', '0 0 2px 0')
		+ '<p style="margin:0;font:14px/1.5 ' + LETTER + ';color:' + K.grijs + '">Jelger Sieler · ' + esc(site.name) + ', Kerkrade</p>'
		+ '</td></tr></table>'
		+ '<p style="margin:26px 0 0 0;padding:18px 0 0 0;border-top:1px solid ' + K.rand + ';font:15px/1.6 ' + LETTER + ';color:' + K.grijs + '"><strong style="color:' + K.licht + '">P.S.</strong> Blijf tot het donker wordt. Dan loopt de lichtkunstroute Lumina Rolduc over het abdijterrein, nog tot en met 3 januari.</p>';
}

function voet() {
	const a = site.address;
	const link = (href, t) => '<a href="' + esc(href) + '" style="color:' + K.aqua + ';text-decoration:none">' + esc(t) + '</a>';
	return '<strong style="color:' + K.licht + '">' + esc(site.name) + '</strong> · ' + esc(site.slogan) + '<br>'
		+ esc(a.street + ', ' + a.postcode + ' ' + a.city) + ' · KvK ' + esc(site.kvk) + '<br>'
		+ [link(u('', 'voet'), 'jelgersdesign.nl'), link(site.instagram, 'Instagram'), link(URL + '/privacy.html', 'Privacyverklaring')].join(' · ')
		+ '<br><br>Je krijgt deze mail omdat je op de nieuwsbrieflijst van ' + esc(site.name) + ' staat. Geen zin meer in? ' + link('{{{RESEND_UNSUBSCRIBE_URL}}}', 'Afmelden');
}

const ONDERWERP = 'Kom je langs op de kerstmarkt op Rolduc?';
const PREHEADER = 'Twee weekenden Kerstwereld Kerkrade. Met Limburgse kersthangers, 3 voor €10, en de Koempel-eend met kerstmuts.';

function mail() {
	return '<!doctype html><html lang="nl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'
		+ '<meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark"><title>' + esc(ONDERWERP) + '</title>'
		+ '<style>@font-face{font-family:"Saira";font-weight:600 900;font-stretch:100% 125%;src:url(' + URL + '/assets/fonts/saira-latin.woff2) format("woff2")}'
		+ '@font-face{font-family:"DM Sans";font-weight:300 700;src:url(' + URL + '/assets/fonts/dm-sans-latin.woff2) format("woff2")}'
		+ '@media (max-width:620px){'
		+ '.kolom{display:block!important;width:100%!important}'
		+ '.kolom-ruimte{padding:0 0 22px 0!important}'
		+ '.kolom-ruimte-smal{padding:0 0 10px 0!important}'
		+ '.paneel{padding:26px 22px 26px 22px!important}'
		+ '.uitgelicht{width:100%!important;max-width:320px!important}'
				+ '.verberg-mobiel{display:none!important}}'
		+ '</style></head>'
		+ '<body style="margin:0;padding:0;background:' + K.donker + '">'
		+ '<div style="display:none;max-height:0;overflow:hidden;mso-hide:all;font-size:1px;line-height:1px;color:' + K.donker + '">' + esc(PREHEADER) + '&#847;&zwnj;&nbsp;'.repeat(40) + '</div>'
		+ '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="' + K.donker + '" style="background:' + K.donker + '"><tr><td align="center" style="padding:24px 12px 40px 12px">'
		+ '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px">'
		+ '<tr><td style="padding:0 4px 20px 4px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>'
		+ '<td><a href="' + esc(u('', 'logo')) + '" style="text-decoration:none"><img src="' + URL + '/assets/mail/logo-js-design.png" width="140" height="41" alt="' + esc(site.name) + '" style="display:block;border:0"></a></td>'
		+ '<td class="verberg-mobiel" align="right" style="font:12px/1.4 ' + LETTER + ';color:' + K.grijs + '">Nieuwsbrief · december 2026</td>'
		+ '</tr></table></td></tr>'
		+ paneel(held(), 'donker', { balk: K.roze })
		+ ruimte(16)
		+ paneel(hangers(), 'licht')
		+ ruimte(16)
		+ paneel(eend(), 'donker', { boven: eendFoto() })
		+ ruimte(16)
		+ paneel(kraam(), 'licht')
		+ ruimte(16)
		+ paneel(afsluiting(), 'donker')
		+ '<tr><td style="padding:26px 4px 0 4px;font:12px/1.7 ' + LETTER + ';color:' + K.grijs + '">' + voet() + '</td></tr>'
		+ '</table></td></tr></table></body></html>';
}

function tekstversie() {
	const dagen = (w) => w.map((iso) => new Date(iso + 'T12:00:00').getDate()).join('–').replace(/–\d+–/, '–');
	return [
		'KOM JE LANGS OP ROLDUC?',
		'',
		'Na jaren is Kerstwereld Kerkrade terug op Abdij Rolduc, en ik sta er met mijn eigen kraam. Vol 3D-prints uit Kerkrade, en met mijn nieuwe Limburgse kersthangers.',
		'',
		'Vrijdag t/m zondag ' + dagen(WEEKENDEN[0]) + ' en ' + dagen(WEEKENDEN[1]) + ' december',
		TIJD + ' · Abdij Rolduc, Kerkrade',
		'Route: ' + ROUTE,
		'',
		'LIMBURG IN JE KERSTBOOM',
		'Zeven platte kersthangers, aan beide kanten mooi: D’r Joep, het raadhuis, de mijnlamp, de poefel, de Koempel-eend, schacht Nulland en een punt vlaai.',
		euro(prijs('kerstornament-dr-joep')) + ' per stuk, 3 naar keuze voor ' + euro(prijs('kerstornamenten-3-naar-keuze')) + '.',
		'Ophalen op de kerstmarkt? Bestel online, kies Zelf ophalen en zet Kerstwereld bij Opmerkingen. Dan leg ik ze voor je klaar op mijn kraam.',
		u('kerstornamenten.html', 'kersthangers'),
		'',
		'DE KOEMPEL-EEND MET KERSTMUTS (alleen tot 26 december)',
		'De Koempel-eend viert kerst. Zijn mijnwerkershelm ruilt hij in voor een rode kerstmuts met een pluizige witte rand, maar zijn lampje houdt hij gewoon bij zich. Ongeveer 6 cm hoog: klein genoeg voor een kerstpakket, een schoen of het bureau van een collega.',
		euro(prijs('koempel-eend-kerst')) + ' · ' + u('producten/koempel-eend-kerst.html', 'kerst-eend'),
		'',
		'OOK OP MIJN KRAAM',
		...KRAAM.map((k) => '- ' + k[1] + ': ' + k[2]),
		'',
		'Je mag alles op de kraam vastpakken, en ik vertel je graag hoe zo’n print laag voor laag ontstaat. Vragen of iets speciaals in gedachten? Antwoord gewoon op deze mail.',
		'',
		'Tot op Rolduc,',
		'Jelger',
		'',
		'P.S. Blijf tot het donker wordt. Dan loopt de lichtkunstroute Lumina Rolduc over het abdijterrein, nog tot en met 3 januari.',
		'',
		'--',
		site.name + ' · ' + site.address.street + ', ' + site.address.postcode + ' ' + site.address.city + ' · KvK ' + site.kvk,
		'Je krijgt deze mail omdat je op de nieuwsbrieflijst van ' + site.name + ' staat. Afmelden: {{{RESEND_UNSUBSCRIBE_URL}}}'
	].join('\n');
}

const beeldMap = path.join(ROOT, MAP);
fs.mkdirSync(beeldMap, { recursive: true });
MATEN = await maakKoppen(KOPPEN, beeldMap, path.join(ROOT, 'assets/fonts'));
for (const k of KOPPEN) if (MATEN[k.naam].breedte > k.max) console.log('Let op: kop "' + k.naam + '" is ' + MATEN[k.naam].breedte + ' breed, meer dan ' + k.max);

const uit = path.join(ROOT, 'docs/mails');
const html = mail();
fs.writeFileSync(path.join(uit, 'nieuwsbrief-kerstmarkt.html'), html);
fs.writeFileSync(path.join(uit, 'nieuwsbrief-kerstmarkt.txt'), tekstversie());
fs.writeFileSync(path.join(uit, 'nieuwsbrief-kerstmarkt.json'), JSON.stringify({ onderwerp: ONDERWERP, preheader: PREHEADER, verzenddag: VANDAAG }, null, 1));
console.log('nieuwsbrief-kerstmarkt.html', Math.round(Buffer.byteLength(html) / 1024) + ' kB (Gmail kort af boven 102 kB), verzenddag ' + VANDAAG);
