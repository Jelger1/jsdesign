// Tests voor de logica van de Supabase-functie "formulier" (supabase/functions/formulier/logica.js):
// welke websites de functie mogen aanroepen (CORS), invoer controleren, spam herkennen, prijzen narekenen en de
// mails. Draai met: npm test
// Bouw eerst de site (npm run build): de laatste test rekent alle producten uit dist/js/winkel.json na.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import {
	controleer, spamSignaal, telLinks, stilWeggooien, prijzen, ordernummer, mailEigenaar, mailKlant, ontcijferMail, MIN_DUUR_MS,
	controleerBestanden, bestandsnaam, grootteTekst, typesTekst, mailNieuwsbrief, mailHerinnering, telling,
	herkomstLijst, toegestaneHerkomst, maakKortingscode, normaliseerCode, codeGeldigTot, kortingFout, kortingOp, mailKortingscode,
	CODE_TEKENS, GEEN_KORTING_OVER, verzendKosten, betaalwijze
} from '../supabase/functions/formulier/logica.js';
import { verzendKosten as verzendKostenWagen, betaalUitleg, isOpMaat, schoneTekst, toonTekst } from '../src/js/regels.js';
import helpers from '../src/templates/helpers.js';

const CATALOGUS = {
	vaas: { name: 'Kami Vase', sale: 'cart', variants: [{ id: 'm', label: 'Medium', price: 24.95 }, { id: 'l', label: 'Large', price: 34.95 }], personalize: false, wish: true, mailImage: 'assets/mail/kami-vase-c-400.jpg' },
	hanger: { name: 'Straatnaam Sleutelhanger', sale: 'cart', variants: [{ id: 'standaard', label: '', price: 3.95 }], personalize: true, wish: false },
	lamp: { name: 'Helio Lamp', sale: 'cart', variants: [{ id: 'standaard', price: 0.1 }], personalize: false, wish: false },
	bol: { name: 'Bold Vase', sale: 'cart', variants: [{ id: 'standaard', label: '', price: 34.95 }], personalize: false, wish: true, vasteKleuren: ['Zwart'] },
	lightbox: { name: 'Custom Lightbox', sale: 'request', variants: [], personalize: false, wish: false },
	non: { name: 'Blonde Non', sale: 'external', variants: [], personalize: false, wish: false }
};
const WINKEL = {
	naam: 'JelgerS3D', eigenaar: 'Jelger Sieler', mail: helpers.mailCode('info@example.nl'), url: 'https://jelgers3d.nl',
	instagram: 'https://www.instagram.com/jelgers3d/', slogan: '3D-design met karakter',
	adres: 'Abtenlaan 42, Kerkrade', kvk: '12345678', btw: 'NL000000000B00', ophaalplaats: 'Kerkrade',
	levertijd: 'Ik streef ernaar dat het binnen een week klaar is.'
};

function bestelling(extra) {
	return Object.assign({
		soort: 'bestelling', naam: ' Anne-Marie  de Vries ', email: ' Anne@Example.NL ', telefoon: '06 12345678', akkoord: true, duur: 30000,
		bestelling: { levering: 'Verzenden', adres: 'Straat 1', postcode: '6461 AA', plaats: 'Kerkrade', land: 'Nederland', opmerkingen: 'Graag\nin het rood', regels: [{ id: 'vaas', variant: 'm', aantal: 2, tekst: 'Rood' }] }
	}, extra);
}
const ok = function (invoer) { const r = controleer(invoer, CATALOGUS); assert.equal(r.ok, true, r.fout); return r.data; };
const fout = function (invoer) { const r = controleer(invoer, CATALOGUS); assert.equal(r.ok, false); return r.fout; };

// De standaardlijst, hier bewust nog een keer uitgeschreven: verdwijnt er een domein uit logica.js, dan valt dat op
const HERKOMSTEN = ['https://jelgersdesign.nl', 'https://www.jelgersdesign.nl'];

test('herkomstLijst: standaardlijst, ALLOWED_ORIGINS en SITE_URL', function () {
	assert.deepEqual(herkomstLijst(undefined, 'https://jelgersdesign.nl'), HERKOMSTEN, 'zonder ALLOWED_ORIGINS de standaardlijst');
	assert.equal(herkomstLijst(undefined, 'https://jelgersdesign.nl')[0], 'https://jelgersdesign.nl', 'een vreemde herkomst krijgt de eerste terug');
	for (const oud of ['https://jelgers3d.nl', 'https://jelgersieler.nl', 'https://jelger1.github.io']) {
		assert.equal(herkomstLijst(undefined, 'https://jelgersdesign.nl').indexOf(oud), -1, 'de oude domeinen sturen door en staan er niet meer in: ' + oud);
	}
	for (const leeg of ['', '  ', ' , ,', '*', 'null', null]) {
		assert.deepEqual(herkomstLijst(leeg, 'https://jelgersdesign.nl'), HERKOMSTEN, 'niets bruikbaars telt als niet gezet: ' + JSON.stringify(leeg));
	}

	// ALLOWED_ORIGINS vervangt de standaardlijst: getrimd, zonder slash aan het eind, en SITE_URL met www komt erbij
	assert.deepEqual(herkomstLijst(' https://a.voorbeeld.nl/ ,https://b.voorbeeld.nl:8443', 'https://jelgers3d.nl'),
		['https://a.voorbeeld.nl', 'https://b.voorbeeld.nl:8443', 'https://jelgers3d.nl', 'https://www.jelgers3d.nl']);
	assert.deepEqual(herkomstLijst('https://jelgersdesign.nl,https://jelgersdesign.nl/', 'https://jelgersdesign.nl/'), ['https://jelgersdesign.nl', 'https://www.jelgersdesign.nl'], 'niets dubbel');
	assert.deepEqual(herkomstLijst(' HTTPS://JelgersDesign.NL/ , https://jelger1.github.io/jsdesign/, jelgersdesign.nl, *', undefined),
		['https://jelgersdesign.nl', 'https://jelger1.github.io'], 'alleen schema en domein; wat geen adres is, valt weg');

	// SITE_URL komt er altijd bij als hij ontbreekt, ook bij de standaardlijst
	assert.deepEqual(herkomstLijst(undefined, 'https://nieuw.voorbeeld.nl'), HERKOMSTEN.concat(['https://nieuw.voorbeeld.nl', 'https://www.nieuw.voorbeeld.nl']));
	assert.deepEqual(herkomstLijst(undefined, 'https://jelgersdesign.nl'), HERKOMSTEN, 'de standaardlijst zelf verandert daarbij niet');
	assert.deepEqual(herkomstLijst('https://a.voorbeeld.nl', 'https://www.jelgersdesign.nl'), ['https://a.voorbeeld.nl', 'https://www.jelgersdesign.nl'], 'geen www.www.');
	assert.deepEqual(herkomstLijst('https://a.voorbeeld.nl', ''), ['https://a.voorbeeld.nl'], 'zonder SITE_URL niets erbij');
});

test('toegestaneHerkomst: precies de lijst, plus lokaal ontwikkelen', function () {
	const lijst = herkomstLijst(undefined, 'https://jelgersdesign.nl');
	for (const herkomst of HERKOMSTEN) assert.equal(toegestaneHerkomst(herkomst, lijst), true, herkomst);
	for (const lokaal of ['http://localhost', 'http://localhost:3000', 'http://127.0.0.1', 'http://127.0.0.1:3000', 'http://127.0.0.1:5173']) {
		assert.equal(toegestaneHerkomst(lokaal, lijst), true, lokaal);
	}
	for (const vreemd of [
		'https://voorbeeld.nl', 'http://jelgersdesign.nl', 'https://jelgersdesign.nl/', 'https://jelgersdesign.nl.voorbeeld.nl', 'https://nepjsdesign.nl',
		'https://iemand-anders.github.io', 'https://jelger1.github.io', 'https://jelgers3d.nl', 'https://jelgersieler.nl', 'https://localhost:3000', 'http://localhost.voorbeeld.nl', 'http://127.0.0.1.voorbeeld.nl',
		'http://localhost:3000/pad', 'null', '', null, undefined
	]) {
		assert.equal(toegestaneHerkomst(vreemd, lijst), false, String(vreemd));
	}
	const eigen = herkomstLijst('https://a.voorbeeld.nl', 'https://jelgersdesign.nl');
	assert.equal(toegestaneHerkomst('https://a.voorbeeld.nl', eigen), true, 'uit ALLOWED_ORIGINS');
	assert.equal(toegestaneHerkomst('https://www.jelgersdesign.nl', eigen), true, 'SITE_URL met www');
	assert.equal(toegestaneHerkomst('https://jelgersieler.nl', eigen), false, 'ALLOWED_ORIGINS vervangt de standaardlijst');
	assert.equal(toegestaneHerkomst('http://localhost:3000', eigen), true, 'lokaal mag altijd');
});

test('controleer: onbekende of kapotte aanvragen', function () {
	assert.equal(fout(null), 'Ongeldige aanvraag.');
	assert.equal(fout([]), 'Ongeldige aanvraag.');
	assert.equal(fout({ soort: 'iets' }), 'Onbekend formulier.');
	assert.equal(fout({ soort: 'contact', naam: 'Jan', email: 'geen-adres', bericht: 'Hoi' }), 'Vul een geldig e-mailadres in.');
	assert.equal(fout({ soort: 'contact', naam: 'Jan', email: 'jan@voorbeeld', bericht: 'Hoi' }), 'Vul een geldig e-mailadres in.');
});

test('controleer: contact', function () {
	assert.equal(fout({ soort: 'contact', email: 'jan@voorbeeld.nl', bericht: 'Hoi' }), 'Vul je naam in.');
	assert.equal(fout({ soort: 'contact', naam: 'Jan', email: 'jan@voorbeeld.nl', bericht: '   ' }), 'Vul je bericht in.');
	const d = ok({ soort: 'contact', naam: '  Jan   Jansen ', email: 'JAN@Voorbeeld.nl', bericht: '  Regel 1\r\nRegel 2  ', akkoord: true });
	assert.equal(d.naam, 'Jan Jansen');
	assert.equal(d.email, 'jan@voorbeeld.nl');
	assert.equal(d.bericht, 'Regel 1\nRegel 2');
	assert.equal(d.akkoord, true);
	assert.equal(ok({ soort: 'contact', naam: 'Jan', email: 'jan@voorbeeld.nl', bericht: 'x', akkoord: 'ja' }).akkoord, false);
});

test('controleer: de productnaam komt uit de catalogus, niet van de bezoeker', function () {
	assert.equal(ok({ soort: 'offerte', naam: 'Jan', email: 'jan@voorbeeld.nl', product: 'lightbox', velden: { Wens: 'Logo' } }).product, 'Custom Lightbox');
	assert.equal(ok({ soort: 'offerte', naam: 'Jan', email: 'jan@voorbeeld.nl', product: 'GOEDKOPE PILLEN', velden: { Wens: 'Logo' } }).product, '');
	assert.equal(ok({ soort: 'offerte', naam: 'Jan', email: 'jan@voorbeeld.nl', product: '__proto__', velden: { Wens: 'Logo' } }).product, '');
	assert.equal(ok({ soort: 'printservice', naam: 'Jan', email: 'jan@voorbeeld.nl', product: 'iets anders', velden: { Model: 'Een vaas' } }).product, '3D-printservice');
	assert.equal(ok({ soort: 'beschikbaarheid', email: 'jan@voorbeeld.nl', product: 'non' }).product, 'Blonde Non');
	assert.match(fout({ soort: 'beschikbaarheid', email: 'jan@voorbeeld.nl', product: 'bestaat-niet' }), /bestaat niet meer/);
});

test('controleer: aanvragen met velden', function () {
	assert.equal(fout({ soort: 'offerte', naam: 'Jan', email: 'jan@voorbeeld.nl', product: 'lightbox', velden: { Wens: '  ' } }), 'Vertel kort wat je wilt laten maken.');
	assert.equal(fout({ soort: 'printservice', naam: 'Jan', email: 'jan@voorbeeld.nl', velden: [] }), 'Vertel kort wat je wilt laten maken.');
	const veel = {};
	for (let i = 0; i < 20; i++) veel['Veld ' + i] = 'waarde ' + i;
	const d = ok({ soort: 'offerte', naam: 'Jan', email: 'jan@voorbeeld.nl', product: 'lightbox', velden: Object.assign({ 'Leeg': '' }, veel) });
	assert.equal(Object.keys(d.velden).length, 11, 'hooguit 12 velden, lege vallen weg');
	assert.equal(ok({ soort: 'beschikbaarheid', email: 'jan@voorbeeld.nl', product: 'non' }).naam, '', 'naam is hier niet verplicht');
});

test('controleer: bestelling', function () {
	const d = ok(bestelling());
	assert.equal(d.naam, 'Anne-Marie de Vries');
	assert.equal(d.email, 'anne@example.nl');
	assert.equal(d.opmerkingen, 'Graag\nin het rood');
	assert.deepEqual(d.regels, [{ id: 'vaas', variant: 'm', aantal: 2, tekst: 'Rood' }]);

	assert.equal(fout(bestelling({ telefoon: ' ' })), 'Vul je telefoonnummer in.');
	assert.equal(fout(bestelling({ bestelling: { levering: 'Verzenden', adres: 'Straat 1', regels: [{ id: 'vaas', variant: 'm', aantal: 1 }] } })), 'Vul je adres volledig in.');
	const ophalen = ok(bestelling({ bestelling: { levering: 'Ophalen', regels: [{ id: 'vaas', variant: 'm', aantal: 1 }] } }));
	assert.equal(ophalen.levering, 'Ophalen');
	assert.equal(ophalen.adres, undefined);
	assert.equal(ok(bestelling({ bestelling: { levering: 'Raket', adres: 'a', postcode: 'b', plaats: 'c', regels: [{ id: 'vaas', variant: 'm', aantal: 1 }] } })).levering, 'Verzenden');

	assert.equal(fout(bestelling({ bestelling: { levering: 'Ophalen', regels: [] } })), 'Je winkelwagen is leeg.');
	assert.match(fout(bestelling({ bestelling: { levering: 'Ophalen', regels: new Array(51).fill({ id: 'vaas', variant: 'm', aantal: 1 }) } })), /te veel regels/);
	for (const aantal of [0, -1, 100, 'veel', 1.5e9]) {
		assert.match(fout(bestelling({ bestelling: { levering: 'Ophalen', regels: [{ id: 'vaas', variant: 'm', aantal: aantal }] } })), /klopt iets niet/, 'aantal ' + aantal);
	}
	assert.equal(ok(bestelling({ bestelling: { levering: 'Ophalen', regels: [{ id: 'vaas', variant: 'm', aantal: 2.7 }] } })).regels[0].aantal, 2);
});

test('spamSignaal: robots en linkspam', function () {
	const contact = { soort: 'contact', naam: 'Jan', email: 'jan@voorbeeld.nl', bericht: 'Hoi', duur: 5000 };
	assert.equal(spamSignaal(contact, null), null);
	assert.equal(spamSignaal(Object.assign({}, contact, { botcheck: true }), null), 'honeypot');
	for (const duur of [undefined, null, '5000', NaN, -10, 0, MIN_DUUR_MS - 1]) {
		assert.equal(spamSignaal(Object.assign({}, contact, { duur: duur }), null), 'te snel', 'duur ' + duur);
	}
	assert.equal(spamSignaal(Object.assign({}, contact, { duur: MIN_DUUR_MS }), null), null);
	assert.equal(spamSignaal(null, null), 'te snel');

	const links = function (bericht) { return spamSignaal(contact, ok(Object.assign({}, contact, { bericht: bericht }))); };
	assert.equal(links('Zie https://a.nl en www.b.nl'), null, 'twee links mag');
	assert.equal(links('https://a.nl http://b.nl www.c.nl'), 'links');
	assert.equal(links('[url=x]a[/url] [URL=y]b[/URL] [url=z]c[/url]'), 'links');
	const velden = { soort: 'offerte', naam: 'Jan', email: 'jan@voorbeeld.nl', product: 'lightbox', duur: 5000, velden: { A: 'https://a.nl', B: 'https://b.nl', C: 'www.c.nl' } };
	assert.equal(spamSignaal(velden, ok(velden)), 'links', 'ook links in velden tellen');
	const order = bestelling({ bestelling: { levering: 'Ophalen', opmerkingen: 'https://a.nl https://b.nl https://c.nl', regels: [{ id: 'vaas', variant: 'm', aantal: 1 }] } });
	assert.equal(spamSignaal(order, ok(order)), null, 'een bestelling wordt nooit als linkspam weggezet');

	// Unieke websites tellen, de eigen sites niet (audit 28-11-2026)
	assert.equal(telLinks('www.a.nl, https://a.nl/over en https://www.a.nl/contact.'), 1, 'dezelfde site telt één keer');
	assert.equal(telLinks('Zie https://jelgersdesign.nl/contact.html en www.jelgersdesign.nl'), 0, 'de eigen site telt niet');
	assert.equal(telLinks('https://A.nl:8080/x http://a.nl'), 1, 'hoofdletters en poort maken geen andere site');
	assert.equal(links('Mijn site is www.bakkerij.nl, kijk ook naar https://www.bakkerij.nl/over en https://jelgersdesign.nl/websitecheck.html'), null, 'een websitecheck met eigen site en contactpagina is geen spam');
	assert.equal(links('Zoals https://a.nl/1 https://a.nl/2 https://a.nl/3 https://b.nl'), null, 'vier links naar twee sites mag');
	assert.equal(links('Zoals www.a.nl, www.b.nl en www.c.nl'), 'links', 'drie andere sites blijft mogelijk spam');

	assert.equal(stilWeggooien('honeypot'), true);
	assert.equal(stilWeggooien('te snel'), true);
	assert.equal(stilWeggooien('links'), false);
	assert.equal(stilWeggooien(null), false);
});

test('prijzen: narekenen met de catalogus', function () {
	const r = prijzen([{ id: 'vaas', variant: 'l', aantal: 3, tekst: 'Rood' }, { id: 'hanger', variant: 'standaard', aantal: 1, tekst: 'Abtenlaan' }, { id: 'lamp', variant: 'standaard', aantal: 3, tekst: 'genegeerd' }], CATALOGUS);
	assert.equal(r.ok, true);
	assert.equal(r.regels[0].regelTotaal, 104.85);
	assert.equal(r.regels[0].tekstLabel, 'Wens');
	assert.equal(r.regels[1].tekstLabel, 'Tekst op het product');
	assert.equal(r.regels[2].regelTotaal, 0.3, 'geen 0.30000000000000004');
	assert.equal(r.regels[2].tekst, '', 'tekst alleen bij producten met een wens of personalisatie');
	assert.equal(r.totaal, 109.1);
	assert.deepEqual(Object.keys(r.regels[0]).sort(), ['aantal', 'afbeelding', 'id', 'naam', 'prijs', 'regelTotaal', 'soort', 'tekst', 'tekstLabel', 'variant']);
	assert.deepEqual(r.regels.map(function (x) { return x.soort; }), ['onzeker', 'maatwerk', 'standaard'], 'bepaalt of je vooraf betaalt');
	assert.equal(r.regels[0].afbeelding, 'assets/mail/kami-vase-c-400.jpg');
	assert.equal(r.regels[1].afbeelding, '', 'zonder foto in de catalogus: leeg');
	const gloed = { gloed: { name: 'Gloed', sale: 'cart', variants: [{ id: 's', price: 1 }], wish: true, vasteKleuren: ['Kap wit, voet blauw'], mailImage: 'assets/mail/gloed.jpg', mailKleuren: { 'Kap wit, voet blauw': 'assets/mail/gloed-blauw.jpg' } } };
	const fotoBij = function (tekst) { return prijzen([{ id: 'gloed', variant: 's', aantal: 1, tekst: tekst }], gloed).regels[0].afbeelding; };
	assert.equal(fotoBij('Kap wit, voet blauw'), 'assets/mail/gloed-blauw.jpg', 'een vaste kleur: de foto in die kleur');
	['Eigen: paars', 'constructor', ''].forEach(function (t) { assert.equal(fotoBij(t), 'assets/mail/gloed.jpg', 'een eigen kleur of geen keuze: de eerste foto (' + t + ')'); });

	assert.match(prijzen([{ id: 'bestaat-niet', variant: 'm', aantal: 1 }], CATALOGUS).fout, /niet meer te bestellen/);
	assert.match(prijzen([{ id: 'lightbox', variant: 'm', aantal: 1 }], CATALOGUS).fout, /niet meer te bestellen/);
	assert.match(prijzen([{ id: '__proto__', variant: 'm', aantal: 1 }], CATALOGUS).fout, /niet meer te bestellen/);
	assert.match(prijzen([{ id: 'vaas', variant: 'xl', aantal: 1 }], CATALOGUS).fout, /uitvoering van de Kami Vase bestaat niet meer/);
	assert.match(prijzen([{ id: 'hanger', variant: 'standaard', aantal: 1, tekst: '' }], CATALOGUS).fout, /Vul de tekst voor de Straatnaam Sleutelhanger in/);
});

test('ordernummer', function () {
	assert.match(ordernummer(), /^JS3D-[0-9A-Z]{10}$/);
	assert.equal(ordernummer(1760968800000, 0), 'JS3D-MGZ7CU8000');
	assert.equal(ordernummer(1760968800000, 0.999), 'JS3D-MGZ7CU80ZY');
	assert.notEqual(ordernummer(1760968800000, 0.1), ordernummer(1760968800000, 0.2), 'zelfde moment, ander willekeurig deel');
});

const MOMENT = '2026-10-20T12:30:00.000Z';

test('mails bij een bestelling', function () {
	const data = ok(bestelling({ naam: 'Anne-Marie <b>de Vries</b>' }));
	const berekend = prijzen(data.regels, CATALOGUS);
	const extra = { id: 'JS3D-TEST01', regels: berekend.regels, totaal: berekend.totaal, moment: MOMENT, dashboard: 'https://supabase.com/dashboard/project/abc/editor', gereageerdLink: 'https://jelgers3d.nl/gereageerd.html#b=JS3D-TEST01&k=abc' };

	const jelger = mailEigenaar(data, extra, WINKEL);
	assert.equal(jelger.onderwerp, 'Nieuwe bestelling JS3D-TEST01: 2 items, €49,90 (verzenden)');
	assert.ok(jelger.html.includes('Anne-Marie &lt;b&gt;de Vries&lt;/b&gt;'), 'naam geëscaped');
	assert.ok(!jelger.html.includes('<b>de Vries'));
	assert.ok(jelger.html.includes('20 oktober 2026 om 14:30'), 'tijd in Nederlandse tijd');
	assert.ok(jelger.html.includes('Graag<br>in het rood'));
	assert.ok(jelger.html.includes('href="tel:0612345678"'));
	assert.ok(jelger.html.includes('Straat 1, 6461 AA Kerkrade, Nederland'));
	assert.ok(jelger.html.includes('Alles terugzien in Supabase'));
	assert.ok(jelger.tekst.includes('2× Kami Vase (Medium) — €49,90'));
	assert.ok(jelger.html.includes('href="mailto:anne@example.nl?subject=Je%20aanvraag%20JS3D-TEST01%20bij%20JelgerS3D"'), 'knop om de klant te mailen');
	assert.ok(jelger.html.includes('>Bel 06 12345678</a>'), 'knop om te bellen');
	assert.ok(jelger.html.includes('href="https://jelgers3d.nl/gereageerd.html#b=JS3D-TEST01&amp;k=abc"') && jelger.html.includes('>Ik heb gereageerd</a>'), 'knop "Ik heb gereageerd"');
	assert.ok(jelger.tekst.includes('Ik heb gereageerd: https://jelgers3d.nl/gereageerd.html#b=JS3D-TEST01&k=abc'));
	assert.ok(jelger.html.includes('Anne-Marie &lt;b&gt;de Vries&lt;/b&gt; · €49,90 · verzenden naar Kerkrade'), 'voorbeeldregel in de inbox');

	// Huisstijl: JS-teken als PNG van de site met de naam erbij (logoletter), Saira en DM Sans, raspberry-aqua balk, productfoto
	assert.ok(jelger.html.includes('src="https://jelgers3d.nl/assets/mail/logo.png" width="44" height="41"'));
	assert.ok(jelger.html.includes('text-transform:uppercase;color:#f3fffd">JelgerS3D</td>'), 'naam naast het teken');
	assert.ok(jelger.html.includes("font-family:\"Saira\"") && jelger.html.includes("'DM Sans'") && jelger.html.includes("font-family:\"Stevie Sans\""));
	assert.ok(jelger.html.includes('height:4px') && !jelger.html.includes('linear-gradient'), 'effen balk boven de kaart, geen verloop');
	assert.ok(jelger.html.includes('<img src="https://jelgers3d.nl/assets/mail/kami-vase-c-400.jpg" width="48" height="60" alt=""'));

	const klant = mailKlant(data, extra, WINKEL);
	assert.equal(klant.onderwerp, 'Je aanvraag bij JelgerS3D is binnen (JS3D-TEST01)');
	assert.ok(klant.html.includes('Hoi Anne-Marie,'));
	assert.ok(klant.html.includes('ontvangstbevestiging'));
	assert.ok(klant.html.includes('exclusief verzendkosten'), 'noemt winkel.json geen tarieven, dan staat er dat de verzendkosten nog volgen');
	assert.ok(klant.html.includes('€24,95 per stuk'));
	assert.ok(klant.html.includes('Wens: “Rood”'));
	assert.ok(!klant.html.includes('in het rood') && !klant.tekst.includes('in het rood'), 'opmerkingen alleen voor Jelger');
	assert.ok(klant.html.includes('Je opmerking is ook goed aangekomen.') && klant.tekst.includes('Je opmerking is ook goed aangekomen.'), 'wel dát hij er is');
	assert.ok(klant.html.includes('KvK 12345678'));
	assert.ok(klant.html.includes('Aanvraagnummer JS3D-TEST01. Je betaalt nog niets'), 'voorbeeldregel in de inbox');
	assert.ok(!klant.html.includes('>Instagram</a>') && klant.html.includes('3D-design met karakter · Ontworpen en geprint in Limburg'), 'een bevestiging zonder Instagram-link (minder links, minder reclame)');
	assert.ok(mailNieuwsbrief('https://x/nieuwsbrief.html#t=1', WINKEL).html.includes('>Instagram</a>'), 'de nieuwsbriefmail houdt de Instagram-link');
	assert.ok(klant.tekst.startsWith('Hoi Anne-Marie,'));
	assert.ok(!klant.html.includes('gereageerd'), 'de knop voor Jelger staat niet in de mail aan de klant');
	assert.ok(!klant.html.includes('Als eerste horen'), 'zonder vinkje geen nieuwsbriefblok');
	const metNieuwsbrief = mailKlant(data, Object.assign({}, extra, { nieuwsbriefLink: 'https://jelgers3d.nl/nieuwsbrief.html#t=abc' }), WINKEL);
	assert.ok(metNieuwsbrief.html.includes('href="https://jelgers3d.nl/nieuwsbrief.html#t=abc"') && metNieuwsbrief.html.includes('Ja, stuur me de nieuwsbrief'));
	assert.ok(metNieuwsbrief.tekst.includes('https://jelgers3d.nl/nieuwsbrief.html#t=abc'));

	const ophalen = ok(bestelling({ bestelling: { levering: 'Ophalen', regels: [{ id: 'vaas', variant: 'm', aantal: 1 }] } }));
	const extra1 = Object.assign({}, extra, prijzen(ophalen.regels, CATALOGUS));
	assert.equal(mailEigenaar(ophalen, extra1, WINKEL).onderwerp, 'Nieuwe bestelling JS3D-TEST01: 1 item, €24,95 (ophalen)');
	const klant1 = mailKlant(ophalen, extra1, WINKEL);
	assert.ok(klant1.html.includes('een moment om op te halen in Kerkrade'));
	assert.ok(!klant1.html.includes('Bezorgadres'));
	assert.ok(!klant1.html.includes('opmerking'), 'zonder opmerking geen zin erover');
});

// De tarieven zoals winkel.json ze noemt (build.js > buildWinkel)
const MET_VERZENDING = Object.assign({}, WINKEL, { garantie: 'garantie.html', herroepen: 'herroepen.html',
	verzending: { tarieven: { brievenbus: { prijs: 6.95, label: 'Brievenbuspakje' }, pakket: { prijs: 7.95, label: 'Pakket' } }, brievenbus: ['hanger'] } });
const mailsVan = function (inhoud) {
	const data = ok(bestelling({ bestelling: Object.assign({ levering: 'Ophalen' }, inhoud) }));
	const r = prijzen(data.regels, CATALOGUS);
	const extra = { id: 'JS3D-TEST', regels: r.regels, totaal: r.totaal, moment: MOMENT, dashboard: 'https://x' };
	return { klant: mailKlant(data, extra, MET_VERZENDING), jelger: mailEigenaar(data, extra, MET_VERZENDING), regels: r.regels, data: data };
};

test('mails bij een bestelling: hetzelfde totaal als in de winkelwagen, met verzenden erbij', function () {
	const adres = { levering: 'Verzenden', adres: 'Straat 1', postcode: '6461 AA', plaats: 'Kerkrade', land: 'Nederland' };
	const pakket = mailsVan(Object.assign({}, adres, { regels: [{ id: 'vaas', variant: 'm', aantal: 2 }, { id: 'hanger', variant: 'standaard', aantal: 1, tekst: 'Niersprinkstraat' }] }));
	[pakket.klant, pakket.jelger].forEach(function (mail) {
		assert.ok(mail.html.includes('Verzenden als pakket') && mail.html.includes('€7,95') && mail.html.includes('€61,80'), '53,85 + 7,95');
		assert.ok(mail.tekst.includes('Verzenden als pakket: €7,95') && mail.tekst.includes('Totaal: €61,80'), mail.tekst);
		assert.ok(!/clusief verzendkosten/i.test(mail.html + mail.tekst));
	});
	assert.equal(pakket.jelger.onderwerp, 'Nieuwe bestelling JS3D-TEST: 3 items, €61,80 (verzenden)', 'het onderwerp noemt hetzelfde totaal als de mail');
	assert.ok(pakket.klant.html.includes('binnen een week onderweg is.') && !pakket.klant.html.includes('definitieve bedrag'), 'de verzendkosten staan er al in, dus geen voorbehoud');

	const brievenbus = mailsVan(Object.assign({}, adres, { regels: [{ id: 'hanger', variant: 'standaard', aantal: 6, tekst: 'Niersprinkstraat' }] }));
	assert.ok(brievenbus.klant.tekst.includes('Verzenden als brievenbuspakje: €6,95') && brievenbus.klant.tekst.includes('Totaal: €30,65'), brievenbus.klant.tekst);

	const ophalen = mailsVan({ regels: [{ id: 'vaas', variant: 'm', aantal: 1 }] });
	assert.ok(ophalen.klant.tekst.includes('binnen een week klaarligt in Kerkrade.'), ophalen.klant.tekst);
	assert.ok(ophalen.klant.tekst.includes('Ophalen in Kerkrade: gratis') && ophalen.klant.tekst.includes('Totaal: €24,95'), ophalen.klant.tekst);
	assert.ok(ophalen.klant.html.includes('href="https://jelgers3d.nl/garantie.html"') && ophalen.klant.html.includes('href="https://jelgers3d.nl/herroepen.html"'), 'garantie en herroepen in de voet');
	assert.ok(!mailKlant(ok({ soort: 'contact', naam: 'Jan', email: 'jan@voorbeeld.nl', bericht: 'x' }), { id: 'x', moment: MOMENT }, MET_VERZENDING).html.includes('garantie.html'), 'niet bij een gewoon bericht');
});

test('mails bij een bestelling: maatwerk en verzenden vooraf betalen, een standaardkleur mag bij het ophalen', function () {
	const standaard = mailsVan({ regels: [{ id: 'vaas', variant: 'm', aantal: 1 }] });
	assert.ok(standaard.klant.html.includes('Je betaalt contant als je het komt ophalen.') && !standaard.klant.html.includes('betaalverzoek'), 'zonder eigen keuze alleen contant');
	assert.ok(standaard.jelger.html.includes('Contant bij het ophalen</td>'));

	const kleur = mailsVan({ regels: [{ id: 'vaas', variant: 'm', aantal: 1, tekst: 'Zwart' }] });
	assert.ok(kleur.klant.html.includes('contant als je het komt ophalen') && kleur.klant.html.includes('Dan betaal je dat vooraf'), 'een gekozen kleur kan standaard of eigen zijn, als winkel.json dat niet zegt');

	// Noemt winkel.json de vaste kleuren, dan is een kleur daaruit een gewoon product
	const vast = mailsVan({ regels: [{ id: 'bol', variant: 'standaard', aantal: 1, tekst: 'Zwart' }] });
	assert.ok(vast.klant.html.includes('Kleur: Zwart') && !/Wens|vooraf|speciaal/.test(vast.klant.html), vast.klant.tekst);
	assert.ok(vast.jelger.html.includes('Contant bij het ophalen</td>') && vast.jelger.tekst.includes('Kleur: Zwart'));
	const gemengd = mailsVan({ regels: [{ id: 'bol', variant: 'standaard', aantal: 1, tekst: 'Zwart' }, { id: 'hanger', variant: 'standaard', aantal: 1, tekst: 'Jelger' }] });
	assert.ok(gemengd.klant.html.includes('Wat ik speciaal voor jou maak, betaal je vooraf met een betaalverzoek. De rest betaal je contant als je het komt ophalen.'), gemengd.klant.tekst);
	assert.ok(gemengd.jelger.html.includes('Maatwerk vooraf, de rest contant bij het ophalen'));
	const oudeWens = mailsVan({ regels: [{ id: 'bol', variant: 'standaard', aantal: 1, tekst: 'zeegroen' }] });
	assert.ok(oudeWens.klant.html.includes('dus je betaalt vooraf'), 'een kleur die niet in de lijst staat, is maatwerk (een winkelwagen van voor de kleurkeuze)');

	const eigen = mailsVan({ regels: [{ id: 'vaas', variant: 'm', aantal: 1, tekst: 'Eigen: zeegroen' }, { id: 'hanger', variant: 'standaard', aantal: 1, tekst: 'Jelger' }] });
	assert.ok(eigen.klant.html.includes('speciaal voor jou, dus je betaalt vooraf') && !eigen.klant.html.includes('contant'), eigen.klant.tekst);
	assert.ok(eigen.klant.html.includes('Eigen kleur: zeegroen') && !eigen.klant.html.includes('Eigen: '), 'zoals in de winkelwagen');
	assert.ok(eigen.jelger.tekst.includes('Betalen: Vooraf, met een betaalverzoek (speciaal gemaakt)'));
	assert.ok(mailsVan({ regels: [{ id: 'vaas', variant: 'm', aantal: 1, tekst: 'Eigen: kleur nog afstemmen' }] }).klant.tekst.includes('Eigen kleur, in overleg'));

	const opmerking = mailsVan({ opmerkingen: 'Graag in het paars', regels: [{ id: 'vaas', variant: 'm', aantal: 1 }] });
	assert.ok(opmerking.klant.html.includes('Heb je bij de opmerkingen een eigen kleur, naam of tekst gezet? Dan betaal je vooraf') && opmerking.klant.html.includes('Het definitieve bedrag hoor je van mij'), 'bij de opmerkingen kan een eigen kleur staan');
	assert.ok(mailKlant(ok(bestelling()), Object.assign({ id: 'x', moment: MOMENT }, prijzen(ok(bestelling()).regels, CATALOGUS)), MET_VERZENDING).html.includes('Is je betaling binnen, dan ga ik printen.'), 'verzenden: vooraf');
});

test('mails bij een bestelling: verzendkosten en betaalwijze gelijk aan de winkelwagen, voor elk product', { skip: !existsSync(new URL('../dist/js/winkel.json', import.meta.url)) && 'bouw eerst de site' }, async function () {
	const { winkel, catalogus } = JSON.parse(readFileSync(new URL('../dist/js/winkel.json', import.meta.url), 'utf8'));
	const { default: catalog, verzend } = await import('../dist/js/catalog.js');
	Object.keys(catalogus).filter(function (id) { return catalogus[id].sale === 'cart'; }).forEach(function (id) {
		const p = catalog[id];
		// Bij een set naar keuze is de tekst de gekozen inhoud; een eigen kleur vul je daar niet in
		const teksten = p.personalize ? ['Jelger'] : [''].concat(p.bundel && p.bundel.keuze ? [] : ['Eigen: zeegroen'], Object.keys(p.kleurFotos || {}));
		p.variants.forEach(function (v) {
			teksten.forEach(function (ruw) {
				const tekst = schoneTekst(p, v.id, ruw); // zo gaat hij de winkelwagen in
				const r = prijzen([{ id: id, variant: v.id, aantal: 1, tekst: tekst }], catalogus);
				assert.equal(r.ok, true, r.fout);
				const opMaat = isOpMaat(p, v.id, r.regels[0].tekst);
				const regel = [{ id: id, opMaat: opMaat }];
				['Verzenden', 'Ophalen'].forEach(function (levering) {
					const site = verzendKostenWagen(regel, levering, verzend);
					const mail = verzendKosten(r.regels, levering, winkel);
					assert.deepEqual([mail.label, mail.bedrag], [site.label, site.bedrag], id + ' ' + levering);
					const zin = betaalwijze(r.regels, { levering: levering }).klant;
					if (levering === 'Verzenden') assert.equal(zin, betaalUitleg(regel, levering), 'dezelfde zin als bij het afrekenen');
					else assert.ok(zin.startsWith(betaalUitleg(regel, levering)), id + ' "' + tekst + '": ' + zin);
				});
				if (r.regels[0].tekst.indexOf('Eigen: ') === 0 && p.kleurFotos) assert.equal(toonTekst(p, r.regels[0].tekst), 'Eigen kleur: zeegroen');
			});
		});
	});
});

test('mails: geen spam via de bevestiging aan de klant', function () {
	const data = ok({ soort: 'contact', naam: 'www.goedkoop.biz Jansen', email: 'slachtoffer@voorbeeld.nl', bericht: 'Koop nu op https://spam.example/pillen of www.spam.example' });
	const klant = mailKlant(data, { id: 'x', moment: MOMENT }, WINKEL);
	assert.ok(klant.html.includes('Hoi,'), 'geen webadres als aanhef');
	assert.ok(!/spam\.example|goedkoop/.test(klant.html + klant.tekst + klant.onderwerp), 'links staan niet in de mail aan de klant');
	assert.ok(klant.html.includes('Koop nu op [link] of [link]'));
	assert.ok(mailEigenaar(data, { id: 'x', moment: MOMENT }, WINKEL).html.includes('https://spam.example/pillen'), 'Jelger ziet wel alles');
	const gemarkeerd = mailEigenaar(data, { id: 'x', moment: MOMENT, mogelijkSpam: true }, WINKEL);
	assert.ok(gemarkeerd.onderwerp.startsWith('Mogelijk spam: '), 'mogelijk spam staat in het onderwerp');
	assert.ok(gemarkeerd.html.includes('kreeg de afzender geen bevestiging') && gemarkeerd.tekst.startsWith('MOGELIJK SPAM'), 'en in de mail zelf');
	assert.ok(!gemarkeerd.html.includes(encodeURIComponent('Mogelijk spam')), 'de knop Beantwoorden houdt het gewone onderwerp');
	assert.ok(!mailEigenaar(data, { id: 'x', moment: MOMENT }, WINKEL).onderwerp.includes('spam'), 'een gewoon bericht krijgt geen label');

	const order = ok(bestelling({ naam: 'Jan', bestelling: { levering: 'Verzenden', adres: 'Kijk op www.spam.example', postcode: '1', plaats: 'x', regels: [{ id: 'hanger', variant: 'standaard', aantal: 1, tekst: 'https://spam.example' }] } }));
	const extra = Object.assign({ id: 'JS3D-X', moment: MOMENT }, prijzen(order.regels, CATALOGUS));
	const klant2 = mailKlant(order, extra, WINKEL);
	assert.ok(!/spam\.example/.test(klant2.html + klant2.tekst), 'ook niet via adres of tekst op het product');

	const velden = ok({ soort: 'offerte', naam: 'Jan', email: 'jan@voorbeeld.nl', product: 'lightbox', velden: { 'Kijk op https://spam.example': 'en www.spam.example' } });
	assert.ok(!/spam\.example/.test(mailKlant(velden, { id: 'x', moment: MOMENT }, WINKEL).html));
	assert.ok(/(Hoi Jan,)/.test(mailKlant(velden, { id: 'x', moment: MOMENT }, WINKEL).html));
});

test('mails bij aanvragen en berichten', function () {
	const extra = { id: 'abc', moment: MOMENT };
	const offerte = ok({ soort: 'offerte', naam: 'Jan Jansen', email: 'jan@voorbeeld.nl', product: 'lightbox', velden: { 'Wat wil je laten maken?': 'Een lightbox\nmet ons logo' } });
	assert.equal(mailEigenaar(offerte, extra, WINKEL).onderwerp, 'Nieuwe aanvraag Custom Lightbox van Jan Jansen');
	assert.equal(mailKlant(offerte, extra, WINKEL).onderwerp, 'Je aanvraag bij JelgerS3D is binnen');
	assert.ok(mailKlant(offerte, extra, WINKEL).html.includes('voor de <strong>Custom Lightbox</strong>'));
	assert.ok(mailKlant(offerte, extra, WINKEL).html.includes('Een lightbox<br>met ons logo'));
	const zonderProduct = ok({ soort: 'offerte', naam: 'Jan', email: 'jan@voorbeeld.nl', product: 'weg', velden: { Wens: 'x' } });
	assert.equal(mailEigenaar(zonderProduct, extra, WINKEL).onderwerp, 'Nieuwe aanvraag van Jan');

	const print = ok({ soort: 'printservice', naam: 'Jan', email: 'jan@voorbeeld.nl', velden: { Model: 'Vaas' } });
	assert.equal(mailEigenaar(print, extra, WINKEL).onderwerp, 'Nieuwe printaanvraag van Jan');
	assert.ok(mailKlant(print, extra, WINKEL).html.includes('Stuur je bestand (STL of 3MF) als antwoord op deze mail'));

	const seintje = ok({ soort: 'beschikbaarheid', email: 'jan@voorbeeld.nl', product: 'non' });
	assert.equal(mailEigenaar(seintje, extra, WINKEL).onderwerp, 'jan@voorbeeld.nl wil een seintje over de Blonde Non');
	assert.equal(mailKlant(seintje, extra, WINKEL).onderwerp, 'Je hoort het zodra de Blonde Non er weer is');

	const contact = ok({ soort: 'contact', naam: 'Jan', email: 'jan@voorbeeld.nl', bericht: 'Vraagje' });
	assert.equal(mailEigenaar(contact, extra, WINKEL).onderwerp, 'Nieuw bericht van Jan');
	assert.equal(mailKlant(contact, extra, WINKEL).onderwerp, 'Je bericht aan JelgerS3D is binnen');
});

test('berichten via het portfolio (jelgersieler.nl)', function () {
	const PORTFOLIO = Object.assign({}, WINKEL, { site: 'jelgersieler.nl', naam: 'JSdesign', url: 'https://jelgersieler.nl', slogan: 'Designer · Developer · Maker', portfolio: true });
	const d = ok({ site: 'portfolio', soort: 'contact', naam: 'Jan', email: 'jan@voorbeeld.nl', bericht: 'Leuk portfolio', nieuwsbrief: true, akkoord: true });
	assert.equal(d.site, 'portfolio');
	assert.equal(d.nieuwsbrief, false, 'de nieuwsbrief hoort bij de winkel');
	assert.equal(ok({ soort: 'contact', naam: 'Jan', email: 'jan@voorbeeld.nl', bericht: 'x' }).site, undefined, 'de winkel blijft de standaard');
	assert.equal(ok({ site: 'portfolio', soort: 'offerte', naam: 'Jan', email: 'jan@voorbeeld.nl', product: 'lightbox', velden: { Wens: 'x' } }).site, undefined, 'alleen het contactformulier');

	const extra = { id: 'abc', moment: MOMENT, gereageerdLink: 'https://jelgers3d.nl/gereageerd.html#m=abc&k=x' };
	const jelger = mailEigenaar(d, extra, PORTFOLIO);
	assert.equal(jelger.onderwerp, 'Nieuw bericht van Jan via jelgersieler.nl');
	assert.ok(jelger.html.includes('Nieuw bericht via je portfolio') && jelger.html.includes('https://jelgersieler.nl/assets/mail/logo.png'));
	const klant = mailKlant(d, extra, PORTFOLIO);
	assert.equal(klant.onderwerp, 'Je bericht aan JSdesign is binnen');
	assert.ok(klant.html.includes('Designer · Developer · Maker') && klant.html.includes('https://jelgersieler.nl/privacy.html'));
	assert.ok(!/voorwaarden|geprint in Limburg|KvK|Als eerste horen/.test(klant.html), 'geen winkelvoet en geen nieuwsbrief');
	assert.ok(klant.tekst.endsWith('JSdesign · https://jelgersieler.nl'));

	const herinnering = mailHerinnering([{ soort: 'contact', id: 'u3', naam: 'Jan', email: 'jan@voorbeeld.nl', tekst: 'Leuk portfolio', aangemaakt: '2026-10-21T06:00:00Z', keer: 1, gereageerdLink: 'https://jelgers3d.nl/gereageerd.html#m=u3&k=d', merk: 'JSdesign' }], WINKEL, new Date('2026-10-23T07:00:00Z').getTime());
	assert.ok(herinnering.html.includes('Bericht via je portfolio') && herinnering.html.includes(encodeURIComponent('Je bericht bij JSdesign')));
});

test('berichten via jelgersdesign.nl: site en onderwerp', function () {
	const d = ok({ site: 'jsdesign', soort: 'contact', naam: 'Jan', email: 'jan@voorbeeld.nl', bericht: 'Een logo graag', onderwerp: 'branding' });
	assert.equal(d.site, 'jsdesign');
	assert.deepEqual(d.velden, { Onderwerp: 'Branding' });
	assert.equal(ok({ soort: 'contact', naam: 'Jan', email: 'jan@voorbeeld.nl', bericht: 'x', onderwerp: '__proto__' }).velden, undefined, 'alleen bekende onderwerpen');
	assert.equal(ok({ site: 'jsdesign', soort: 'offerte', naam: 'Jan', email: 'jan@voorbeeld.nl', product: 'lightbox', velden: { Wens: 'x' } }).site, 'jsdesign');
	assert.equal(ok(bestelling({ site: 'jsdesign' })).site, undefined, 'bestellingen hebben geen site');

	const extra = { id: 'abc', moment: MOMENT };
	assert.ok(mailEigenaar(d, extra, WINKEL).html.includes('Onderwerp'), 'Jelger ziet het onderwerp');
	assert.ok(!mailKlant(d, extra, WINKEL).html.includes('geprint in Limburg'), 'een bericht krijgt geen winkelslogan');
	assert.ok(mailKlant(ok(bestelling()), Object.assign({ regels: [], totaal: 0 }, extra), WINKEL).html.includes('geprint in Limburg'), 'een bestelling wel');

	// Met een logo als plaatje in winkel.json (jelgersdesign.nl) staat dat bovenaan, zonder de naam als tekst ernaast
	const JSD = Object.assign({}, WINKEL, { naam: 'JS Design', url: 'https://jelgersdesign.nl', logo: { beeld: 'assets/mail/logo-js-design.png', breedte: 138, hoogte: 41 } });
	const html = mailKlant(d, extra, JSD).html;
	assert.ok(html.includes('<img src="https://jelgersdesign.nl/assets/mail/logo-js-design.png" width="138" height="41" alt="JS Design"'));
	assert.ok(!html.includes('/assets/mail/logo.png'));
	assert.ok(mailKlant(d, extra, WINKEL).html.includes('https://jelgers3d.nl/assets/mail/logo.png'), 'zonder logo in winkel.json het teken met de naam');

	// De herroepingsknop onder de bevestiging van een bestelling, als de site hem heeft
	const metKnop = Object.assign({}, JSD, { herroepen: 'herroepen.html' });
	const bestelExtra = Object.assign({ regels: [], totaal: 0 }, extra);
	assert.ok(mailKlant(ok(bestelling()), bestelExtra, metKnop).html.includes('https://jelgersdesign.nl/herroepen.html'));
	assert.ok(!mailKlant(ok(bestelling()), bestelExtra, WINKEL).html.includes('herroepen.html'), 'de oude webshop heeft hem niet');
	assert.ok(!mailKlant(d, extra, metKnop).html.includes('herroepen.html'), 'alleen bij een bestelling');

	// Het portfolio krijgt zoals in index.ts geen logo-plaatje en geen herroepknop van de winkel (logo: null)
	const portfolioMerk = Object.assign({}, metKnop, { site: 'jelgersieler.nl', naam: 'JSdesign', url: 'https://jelgersieler.nl', portfolio: true, logo: null, herroepen: null });
	const viaPortfolio = ok({ site: 'portfolio', soort: 'contact', naam: 'Jan', email: 'jan@voorbeeld.nl', bericht: 'Hoi' });
	assert.ok(mailKlant(viaPortfolio, extra, portfolioMerk).html.includes('https://jelgersieler.nl/assets/mail/logo.png'));
	assert.ok(!mailKlant(viaPortfolio, extra, portfolioMerk).html.includes('logo-js-design.png'));
});

test('een review krijgt een bedankje, geen termijn voor een antwoord', function () {
	const stuur = function (mag, slot) {
		const d = ok({ site: 'jsdesign', soort: 'contact', naam: 'Anne de Vries', email: 'anne@voorbeeld.nl', onderwerp: 'anders', akkoord: true, bericht: 'Review\nProduct: Kami Vase\nSterren: 5 van 5\nOp de site: ' + mag + '\n\nHeel <b>mooi</b>! ' + (slot || '') });
		return { klant: mailKlant(d, { id: 'x', moment: MOMENT }, WINKEL), jelger: mailEigenaar(d, { id: 'x', moment: MOMENT }, WINKEL) };
	};
	const wel = stuur('ja, met voornaam', 'Zie https://spam.voorbeeld').klant;
	assert.equal(wel.onderwerp, 'Bedankt voor je review');
	assert.ok(wel.html.includes('Hoi Anne,') && wel.html.includes('binnenkort met je voornaam op de site'));
	assert.ok(wel.html.includes('Heel &lt;b&gt;mooi&lt;/b&gt;!') && wel.html.includes('Sterren: 5 van 5') && !wel.html.includes('spam.voorbeeld'), 'wat je stuurde, geëscaped en zonder links');
	assert.ok(!/werkdagen|nergens aan vast/.test(wel.html + wel.tekst), 'geen tekst die bij een aanvraag hoort');
	const niet = stuur('nee').klant;
	assert.ok(niet.html.includes('geen toestemming') && !niet.tekst.includes('binnenkort'));
	assert.equal(stuur('nee').jelger.onderwerp, 'Nieuw bericht van Anne de Vries', 'voor Jelger verandert er niets');
	const gewoon = mailKlant(ok({ soort: 'contact', naam: 'Jan', email: 'jan@voorbeeld.nl', bericht: 'Review van mijn website graag' }), { id: 'x', moment: MOMENT }, WINKEL);
	assert.equal(gewoon.onderwerp, 'Je bericht aan JelgerS3D is binnen', 'een gewoon bericht houdt zijn eigen mail');
	const zelfGetypt = mailKlant(ok({ soort: 'contact', naam: 'Jan', email: 'jan@voorbeeld.nl', bericht: 'Review\nHoi Jelger, mooie lamp!' }), { id: 'x', moment: MOMENT }, WINKEL);
	assert.equal(zelfGetypt.onderwerp, 'Je bericht aan JelgerS3D is binnen', 'ook als iemand zelf Review boven zijn bericht zet');
	assert.ok(stuur('nee', '\nOp de site: ja').klant.html.includes('geen toestemming'), 'alleen het vinkje geeft toestemming, niet de tekst van de review');
});

test('herroepen: controle en ontvangstbevestiging', function () {
	assert.equal(fout({ soort: 'herroeping', email: 'jan@voorbeeld.nl', bestelling: 'JS3D-ABC' }), 'Vul je naam in.');
	assert.match(fout({ soort: 'herroeping', naam: 'Jan', email: 'jan@voorbeeld.nl', bestelling: '  ' }), /bestelnummer/);
	const d = ok({ site: 'jsdesign', soort: 'herroeping', naam: 'Jan Jansen', email: 'jan@voorbeeld.nl', bestelling: ' JS3D-ABC12 ', producten: '', nieuwsbrief: true });
	assert.deepEqual(d.velden, { Bestelling: 'JS3D-ABC12', Producten: 'De hele bestelling' });
	assert.equal(d.nieuwsbrief, false);
	assert.equal(ok({ soort: 'herroeping', naam: 'Jan', email: 'jan@voorbeeld.nl', bestelling: '12 oktober', producten: '1× Kami Vase' }).velden.Producten, '1× Kami Vase');

	const extra = { id: 'abc', moment: MOMENT, gereageerdLink: 'https://jelgers3d.nl/gereageerd.html#m=abc&k=x' };
	const klant = mailKlant(d, extra, WINKEL);
	assert.equal(klant.onderwerp, 'Je herroeping is ontvangen (JS3D-ABC12)');
	// De wet vraagt de inhoud van de verklaring en de datum en het tijdstip van indiening
	const tijdstip = new Date(MOMENT).toLocaleString('nl-NL', { timeZone: 'Europe/Amsterdam', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });
	for (const stuk of ['Jan Jansen', 'jan@voorbeeld.nl', 'JS3D-ABC12', 'De hele bestelling', tijdstip]) {
		assert.ok(klant.html.includes(stuk) && klant.tekst.includes(stuk), 'in de bevestiging: ' + stuk);
	}
	assert.ok(klant.html.includes('Abtenlaan 42, Kerkrade'), 'het retouradres');
	const jelger = mailEigenaar(d, extra, WINKEL);
	assert.equal(jelger.onderwerp, 'Herroeping van Jan Jansen: JS3D-ABC12');
	assert.ok(jelger.html.includes('binnen 14 dagen terug') && jelger.html.includes('Ik heb gereageerd'));

	const herinnering = mailHerinnering([{ soort: 'herroeping', id: 'h1', naam: 'Jan', email: 'jan@voorbeeld.nl', tekst: 'JS3D-ABC12', aangemaakt: '2026-10-21T06:00:00Z', keer: 1, gereageerdLink: 'https://jelgers3d.nl/gereageerd.html#m=h1&k=d' }], WINKEL, new Date('2026-10-23T07:00:00Z').getTime());
	assert.equal(herinnering.onderwerp, 'Herinnering: 1 herroeping wacht op je reactie');
	assert.ok(herinnering.html.includes('>Herroeping<'));
	assert.equal(telling([{ soort: 'herroeping' }, { soort: 'herroeping' }, { soort: 'contact' }]), '2 herroepingen en 1 bericht');

	// Vrije tekst van de bezoeker komt niet in het onderwerp; een echt bestelnummer wel
	const vrij = ok({ soort: 'herroeping', naam: 'Jan', email: 'jan@voorbeeld.nl', bestelling: 'Gratis iPhone: bel 0900' });
	assert.equal(mailKlant(vrij, extra, WINKEL).onderwerp, 'Je herroeping is ontvangen');
	assert.ok(mailKlant(vrij, extra, WINKEL).html.includes('Gratis iPhone: bel 0900'), 'in de verklaring staat het wel');

	// Productadressen in een herroeping maken er geen spam van: de ontvangstbevestiging moet altijd uit
	const metLinks = { soort: 'herroeping', naam: 'Jan', email: 'jan@voorbeeld.nl', bestelling: 'JS3D-ABC12', producten: 'https://www.jelgersdesign.nl/producten/kami-vase.html https://www.jelgersdesign.nl/producten/wavase.html', duur: 5000 };
	assert.equal(spamSignaal(metLinks, ok(metLinks)), null);
	const contactLinks = { soort: 'contact', naam: 'Jan', email: 'jan@voorbeeld.nl', bericht: 'https://a.nl https://b.nl https://c.nl', duur: 5000 };
	assert.equal(spamSignaal(contactLinks, ok(contactLinks)), 'links', 'bij een bericht blijft de linkregel');
});

const UPLOADS = { maxMB: 50, keepMonths: 6, printservice: { types: ['stl', '3mf'], max: 2 }, offerte: { types: ['svg', 'png', 'jpg', 'jpeg', 'pdf'], max: 3 } };

test('bestanden: wat mag er geüpload worden', function () {
	const goed = controleerBestanden([{ naam: 'C:\\fakepath\\Mijn  vaas.STL', grootte: 1234 }], 'printservice', UPLOADS);
	assert.equal(goed.ok, true, goed.fout);
	assert.deepEqual(goed.bestanden, [{ naam: 'Mijn vaas.STL', ext: 'stl', grootte: 1234 }]);
	assert.match(controleerBestanden([{ naam: 'virus.exe', grootte: 10 }], 'printservice', UPLOADS).fout, /virus\.exe kan ik niet gebruiken\. Dit kan wel: STL of 3MF\./);
	assert.match(controleerBestanden([{ naam: 'logo.gif', grootte: 10 }], 'offerte', UPLOADS).fout, /SVG, PNG, JPG of PDF/);
	assert.match(controleerBestanden([{ naam: 'groot.stl', grootte: 51 * 1024 * 1024 }], 'printservice', UPLOADS).fout, /groter dan 50 MB/);
	assert.match(controleerBestanden([{ naam: 'leeg.stl', grootte: 0 }], 'printservice', UPLOADS).fout, /is leeg/);
	assert.match(controleerBestanden([{ naam: 'a.stl', grootte: 1 }, { naam: 'b.stl', grootte: 1 }, { naam: 'c.stl', grootte: 1 }], 'printservice', UPLOADS).fout, /hooguit 2 bestanden/);
	assert.equal(controleerBestanden([{ naam: 'a.stl', grootte: 1 }], 'contact', UPLOADS).ok, false, 'niet bij elk formulier');
	assert.equal(controleerBestanden([{ naam: 'a.stl', grootte: 1 }], 'printservice', null).ok, false, 'zonder instellingen geen uploads');
	assert.equal(controleerBestanden([{ naam: 'a.stl', grootte: 1 }], '__proto__', UPLOADS).ok, false);
	assert.equal(bestandsnaam('../../etc/<passwd>'), 'passwd');
	assert.equal(bestandsnaam('x'.repeat(200) + '.stl').length, 120);
	assert.ok(bestandsnaam('x'.repeat(200) + '.stl').endsWith('.stl'));
	assert.equal(grootteTekst(1500), '1 kB');
	assert.equal(grootteTekst(12.34 * 1024 * 1024), '12,3 MB');
	assert.equal(typesTekst(['stl']), 'STL');
});

test('bestanden: in de mails', function () {
	const id = '0b6f8a2e-1c3d-4e5f-8a9b-0c1d2e3f4a5b';
	const print = ok({ soort: 'printservice', naam: 'Jan', email: 'jan@voorbeeld.nl', velden: { Model: 'Vaas' }, bestanden: [id, 'geen-uuid', 42] });
	assert.deepEqual(print.bestanden, [id], 'alleen geldige id\'s');
	const extra = { id: 'abc', moment: MOMENT, bewaarMaanden: 6, bestanden: [{ naam: 'vaas www.spam.example.stl', grootte: 2 * 1024 * 1024, link: 'https://x.supabase.co/functions/v1/formulier?bestand=' + id + '&k=123' }] };
	const jelger = mailEigenaar(print, extra, WINKEL);
	assert.ok(jelger.html.includes('>Downloaden</a>') && jelger.html.includes('bestand=' + id + '&amp;k=123'), 'downloadlink voor Jelger');
	assert.ok(jelger.html.includes('6 maanden bewaard'));
	assert.ok(!jelger.html.includes('er is geen bestand geüpload'));
	assert.ok(jelger.tekst.includes('vaas www.spam.example.stl (2,0 MB): https://'));
	const klant = mailKlant(print, extra, WINKEL);
	assert.ok(klant.html.includes('Je bestand is goed aangekomen'));
	assert.ok(klant.html.includes('vaas [link]') && !/spam\.example|Downloaden|bestand=/.test(klant.html), 'klant ziet naam en grootte, geen links');
	assert.ok(!klant.html.includes('Stuur je bestand'), 'geen verzoek om het bestand te mailen');
	assert.ok(mailEigenaar(print, { id: 'abc', moment: MOMENT }, WINKEL).html.includes('er is geen bestand geüpload'));
	assert.equal(ok({ soort: 'contact', naam: 'Jan', email: 'jan@voorbeeld.nl', bericht: 'x', bestanden: [id] }).bestanden, undefined, 'contact heeft geen bestanden');
});

test('nieuwsbrief: aanmelden en bevestigen', function () {
	const d = ok({ soort: 'nieuwsbrief', email: ' Jan@Voorbeeld.NL ', bron: 'footer' });
	assert.equal(d.email, 'jan@voorbeeld.nl');
	assert.equal(d.bron, 'footer');
	assert.equal(ok({ soort: 'nieuwsbrief', email: 'jan@voorbeeld.nl', bron: 'iets-geks' }).bron, 'footer');
	assert.equal(ok({ soort: 'nieuwsbrief', email: 'jan@voorbeeld.nl', bron: 'pagina' }).bron, 'pagina', 'de aanmeldpagina voor social media');
	assert.equal(fout({ soort: 'nieuwsbrief', email: 'geen' }), 'Vul een geldig e-mailadres in.');
	assert.equal(ok({ soort: 'contact', naam: 'Jan', email: 'jan@voorbeeld.nl', bericht: 'x', nieuwsbrief: true }).nieuwsbrief, true);
	assert.equal(ok({ soort: 'contact', naam: 'Jan', email: 'jan@voorbeeld.nl', bericht: 'x', nieuwsbrief: 'ja' }).nieuwsbrief, false, 'alleen een echt vinkje telt');
	assert.equal(ok({ soort: 'beschikbaarheid', email: 'jan@voorbeeld.nl', product: 'non', nieuwsbrief: true }).nieuwsbrief, undefined);
	const mail = mailNieuwsbrief('https://jelgers3d.nl/nieuwsbrief.html#t=abc', WINKEL);
	assert.equal(mail.onderwerp, 'Bevestig je aanmelding voor de nieuwsbrief van JelgerS3D');
	assert.ok(mail.html.includes('href="https://jelgers3d.nl/nieuwsbrief.html#t=abc"') && mail.html.includes('Ja, ik meld me aan'));
	assert.ok(mail.html.includes('zonder bevestiging sta je niet op de lijst'));
	assert.ok(mail.tekst.includes('https://jelgers3d.nl/nieuwsbrief.html#t=abc'));
});

test('herinnering aan Jelger', function () {
	const nu = new Date('2026-10-23T07:00:00Z').getTime();
	const items = [
		{ soort: 'bestelling', id: 'JS3D-1', naam: 'Anne de Vries', email: 'anne@voorbeeld.nl', totaal: 49.9, levering: 'Verzenden', aangemaakt: '2026-10-20T10:00:00Z', keer: 1, gereageerdLink: 'https://jelgers3d.nl/gereageerd.html#b=JS3D-1&k=a' },
		{ soort: 'printservice', id: 'u1', naam: 'Jan', email: 'jan@voorbeeld.nl', tekst: 'Een vaas <b>van</b> 20 cm ' + 'x'.repeat(200), aangemaakt: '2026-10-18T10:00:00Z', keer: 2, gereageerdLink: 'https://jelgers3d.nl/gereageerd.html#m=u1&k=b' },
		{ soort: 'contact', id: 'u2', naam: '', email: 'piet@voorbeeld.nl', tekst: 'Vraagje', aangemaakt: '2026-10-21T06:00:00Z', keer: 1, gereageerdLink: 'https://jelgers3d.nl/gereageerd.html#m=u2&k=c' }
	];
	assert.equal(telling(items), '1 bestelling, 1 aanvraag en 1 bericht');
	assert.equal(telling([items[0], items[0]]), '2 bestellingen');
	const mail = mailHerinnering(items, WINKEL, nu, 'https://supabase.com/dashboard/project/abc/editor');
	assert.equal(mail.onderwerp, 'Herinnering: 1 bestelling, 1 aanvraag en 1 bericht wachten op je reactie');
	assert.equal(mailHerinnering([items[0]], WINKEL, nu).onderwerp, 'Herinnering: 1 bestelling wacht op je reactie');
	assert.ok(mail.html.includes('Bestelling JS3D-1') && mail.html.includes('€49,90 zonder verzendkosten · verzenden'));
	assert.ok(mail.html.includes('Anne de Vries · 2 dagen geleden'));
	assert.ok(mail.html.includes('Jan · 4 dagen geleden · tweede herinnering'));
	assert.ok(mail.html.includes('piet@voorbeeld.nl · 2 dagen geleden'));
	assert.ok(mail.html.includes('Een vaas &lt;b&gt;van&lt;/b&gt;') && mail.html.includes('…'), 'geëscaped en ingekort');
	assert.ok(mail.html.includes('href="https://jelgers3d.nl/gereageerd.html#m=u1&amp;k=b"'));
	assert.ok(mail.html.includes('>Mail Anne</a>') && mail.html.includes('>Mail klant</a>'));
	assert.ok(mail.tekst.includes('Ik heb gereageerd: https://jelgers3d.nl/gereageerd.html#b=JS3D-1&k=a'));
});

test('het e-mailadres van de winkel: gecodeerd en weer leesbaar', function () {
	for (const adres of ['info@example.nl', 'sieler.jelger+shop@gmail.com']) {
		const code = helpers.mailCode(adres);
		assert.ok(!code.includes('@') && !code.includes(adres.split('@')[0]), 'niet herkenbaar in de code');
		assert.equal(ontcijferMail(code), adres);
	}
	assert.equal(ontcijferMail('geen base64!'), '');
	assert.equal(ontcijferMail(undefined), '');
});

test('alle bestelbare producten van de site zijn na te rekenen', { skip: !existsSync(new URL('../dist/js/winkel.json', import.meta.url)) && 'bouw eerst de site' }, function () {
	const { winkel, catalogus } = JSON.parse(readFileSync(new URL('../dist/js/winkel.json', import.meta.url), 'utf8'));
	for (const sleutel of ['naam', 'eigenaar', 'mail', 'url', 'adres', 'kvk', 'btw', 'ophaalplaats', 'levertijd']) assert.ok(winkel[sleutel], 'winkel.' + sleutel);
	const site = JSON.parse(readFileSync(new URL('../data/site.json', import.meta.url), 'utf8'));
	assert.equal(ontcijferMail(winkel.mail), site.email, 'het adres komt goed terug');
	assert.ok(!JSON.stringify(winkel).includes(site.email), 'en staat er niet leesbaar in');
	assert.ok(existsSync(new URL('../dist/assets/mail/logo.png', import.meta.url)), 'logo voor de mails');
	for (const id of Object.keys(catalogus)) assert.ok(existsSync(new URL('../dist/' + catalogus[id].mailImage, import.meta.url)), 'mailfoto van ' + id);
	for (const id of Object.keys(catalogus)) {
		const perKleur = catalogus[id].mailKleuren;
		if (!perKleur) continue;
		assert.deepEqual(Object.keys(perKleur), catalogus[id].vasteKleuren, 'elke kleur van ' + id + ' heeft een mailfoto');
		for (const k of Object.keys(perKleur)) assert.ok(existsSync(new URL('../dist/' + perKleur[k], import.meta.url)), 'mailfoto van ' + id + ', ' + k);
	}
	const bestelbaar = Object.keys(catalogus).filter(function (id) { return catalogus[id].sale === 'cart'; });
	assert.ok(bestelbaar.length > 0);
	for (const id of bestelbaar) {
		for (const v of catalogus[id].variants) {
			const r = prijzen([{ id: id, variant: v.id, aantal: 2, tekst: 'Test' }], catalogus);
			assert.equal(r.ok, true, id + '/' + v.id + ': ' + r.fout);
			assert.equal(r.totaal, Math.round(v.price * 200) / 100, id + '/' + v.id);
		}
	}
});

test('kortingscodes: vorm, invoer en geldigheid', function () {
	const code = maakKortingscode([0, 1, 2, 3, 30, 31, 255, 128]);
	assert.match(code, /^JD-[A-Z0-9]{4}-[A-Z0-9]{4}$/);
	assert.equal(code, 'JD-ABCD-' + CODE_TEKENS[30] + CODE_TEKENS[0] + CODE_TEKENS[255 % 31] + CODE_TEKENS[128 % 31]);
	for (const t of 'O0I1L') assert.equal(CODE_TEKENS.indexOf(t), -1, 'geen teken dat op een ander lijkt: ' + t);
	assert.equal(normaliseerCode(' jd 7kq4 xm2p '), 'JD-7KQ4-XM2P');
	assert.equal(normaliseerCode('JD7KQ4XM2P'), 'JD-7KQ4-XM2P');
	assert.equal(normaliseerCode('jd-7kq4-xm2p'), 'JD-7KQ4-XM2P');
	for (const mis of ['BEDANKT10', '', 'JD-7KQ4', 'XX-7KQ4-XM2P', null]) assert.equal(normaliseerCode(mis), '', String(mis));
	assert.equal(codeGeldigTot(Date.UTC(2026, 10, 6, 12), 3).toISOString().slice(0, 10), '2027-02-06');

	const nu = new Date('2026-11-06T12:00:00Z');
	const rij = { email_hash: 'abc', gebruikt_op: null, geldig_tot: '2027-02-06T12:00:00Z' };
	assert.equal(kortingFout(rij, 'abc', nu), null);
	assert.match(kortingFout(null, 'abc', nu), /bestaat niet/);
	assert.match(kortingFout(rij, 'xyz', nu), /ander e-mailadres/);
	assert.match(kortingFout({ ...rij, gebruikt_op: '2026-12-01T10:00:00Z' }, 'abc', nu), /al gebruikt/);
	assert.match(kortingFout(rij, 'abc', new Date('2027-02-07T00:00:00Z')), /verlopen op 6 februari 2027/);
});

test('kortingscodes: alleen over producten zonder geenKorting, op centen afgerond', function () {
	const catalogus = { ...CATALOGUS, set: { name: 'Mijnstreek-set', sale: 'cart', variants: [{ id: 'standaard', price: 19.95 }], geenKorting: true } };
	const r = prijzen([{ id: 'vaas', variant: 'm', aantal: 1, tekst: '' }, { id: 'set', variant: 'standaard', aantal: 2, tekst: '' }], catalogus);
	assert.equal(r.ok, true);
	const k = kortingOp(r.regels, catalogus, 10);
	assert.deepEqual(k, { over: 24.95, bedrag: 2.5, uitgesloten: ['Mijnstreek-set'] });
	const alleenSet = kortingOp(prijzen([{ id: 'set', variant: 'standaard', aantal: 1 }], catalogus).regels, catalogus, 10);
	assert.equal(alleenSet.bedrag, 0, 'alleen een set: geen korting');
	assert.match(GEEN_KORTING_OVER, /al voordeliger/);
});

test('kortingscodes: invoer bij een bestelling en de korting in de mails', function () {
	assert.equal(ok(bestelling({ bestelling: { ...bestelling().bestelling, kortingscode: 'jd7kq4xm2p' } })).kortingscode, 'JD-7KQ4-XM2P');
	assert.equal(ok(bestelling({ bestelling: { ...bestelling().bestelling, kortingscode: '  ' } })).kortingscode, undefined, 'leeg veld: geen code');
	assert.match(fout(bestelling({ bestelling: { ...bestelling().bestelling, kortingscode: 'BEDANKT10' } })), /kortingscode klopt niet/);

	const data = ok(bestelling());
	const r = prijzen(data.regels, CATALOGUS);
	const korting = { code: 'JD-7KQ4-XM2P', procent: 10, bedrag: 4.99, over: 49.9 };
	const extra = { id: 'JS3D-TEST', regels: r.regels, totaal: 44.91, korting, moment: '2026-11-06T12:00:00Z', dashboard: 'https://x' };
	for (const mail of [mailKlant(data, extra, WINKEL), mailEigenaar(data, extra, WINKEL)]) {
		assert.match(mail.html, /Subtotaal/);
		assert.match(mail.html, /Korting 10% \(JD-7KQ4-XM2P\)/);
		assert.match(mail.html, /€49,90/);
		assert.match(mail.html, /€44,91/);
		assert.match(mail.tekst, /Korting 10% \(JD-7KQ4-XM2P\): -€4,99/);
	}
	assert.doesNotMatch(mailKlant(data, { ...extra, korting: null, totaal: 49.9 }, WINKEL).html, /Subtotaal/, 'zonder code geen kortingsregel');

	const m = mailKortingscode('JD-7KQ4-XM2P', '2027-02-06T12:00:00Z', 10, WINKEL);
	assert.match(m.onderwerp, /10% op je volgende bestelling/);
	assert.match(m.html, /JD-7KQ4-XM2P/);
	assert.match(m.html, /6 februari 2027/);
	assert.match(m.tekst, /JD-7KQ4-XM2P/);
});

test('mailkoppen: kop als plaatje als de tekst in winkel.mailKoppen staat, anders tekst', function () {
	const koppen = { 'Bedankt voor je aanvraag!': { src: 'assets/mailkoppen/kop-bedankt-aanvraag.png', w: 387, h: 43 }, 'Nieuwe bestelling': { src: 'assets/mailkoppen/kop-nieuwe-bestelling.png', w: 247, h: 43 } };
	const data = ok(bestelling());
	const r = prijzen(data.regels, CATALOGUS);
	const extra = { id: 'JS3D-TEST', regels: r.regels, totaal: r.totaal, moment: '2026-11-06T12:00:00Z', dashboard: 'https://x' };
	const klant = mailKlant(data, extra, { ...WINKEL, mailKoppen: koppen }).html;
	assert.match(klant, /<img src="https:\/\/jelgers3d\.nl\/assets\/mailkoppen\/kop-bedankt-aanvraag\.png" width="387" height="43" alt="Bedankt voor je aanvraag!"/);
	assert.match(klant, /<h2[^>]*>Dit heb je aangevraagd<\/h2>/, 'een kop zonder plaatje blijft tekst');
	const eigenaar = mailEigenaar(data, extra, { ...WINKEL, mailKoppen: koppen }).html;
	assert.match(eigenaar, /alt="Nieuwe bestelling"/);
	assert.match(eigenaar, /Bestelnummer JS3D-TEST/, 'het bestelnummer staat er als tekst onder');
	assert.doesNotMatch(mailKlant(data, extra, WINKEL).html, /mailkoppen/, 'zonder lijst gewone tekst');
	assert.match(mailKlant(data, extra, WINKEL).html, /<h1[^>]*>Bedankt voor je aanvraag!<\/h1>/);
});

test('mailkoppen: elke kop uit de lijst bestaat als plaatje en staat in winkel.json', { skip: !existsSync(new URL('../dist/js/winkel.json', import.meta.url)) && 'bouw eerst de site' }, function () {
	const { winkel } = JSON.parse(readFileSync(new URL('../dist/js/winkel.json', import.meta.url), 'utf8'));
	const lijst = JSON.parse(readFileSync(new URL('../data/mail-koppen.json', import.meta.url), 'utf8'));
	assert.deepEqual(Object.keys(winkel.mailKoppen).sort(), Object.keys(lijst).sort());
	for (const tekst of Object.keys(winkel.mailKoppen)) assert.ok(existsSync(new URL('../dist/' + winkel.mailKoppen[tekst].src, import.meta.url)), tekst);
});
