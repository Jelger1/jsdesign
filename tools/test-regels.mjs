// Tests voor de regels van de winkelwagen (src/js/regels.js): welke tekst en foto bij een regel horen, wat op maat is en
// hoe je het betaalt. Draai met: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { schoneTekst, fotoVan, toonTekst, isOpMaat, variantBij, andereVoet, betaalUitleg, setVoorstel, verzendKosten, feedId } from '../src/js/regels.js';

const lijst = { wish: true, tekstBij: 'eigen-tekst', image: 'lijst.jpg' };
const lamp = { wish: true, image: 'geel.jpg', kleurFotos: { 'Kap geel, voet oranje': 'geel.jpg', 'Helemaal felroze': 'roze.jpg' } };
const vaas = { wish: true, image: 'vaas.jpg' };
const hanger = { personalize: true, image: 'hanger.jpg' };
const eend = { image: 'eend.jpg' };
const drie = { wish: true, image: 'drie.jpg', bundel: { groep: 'kerst', keuze: 3 } };

test('eigen tekst: alleen bij de uitvoering waar hij bij hoort, met die prijs', function () {
	assert.equal(schoneTekst(lijst, 'eigen-tekst', '  FAMILIE   JANSSEN 1987 '), 'FAMILIE JANSSEN 1987');
	assert.equal(schoneTekst(lijst, 'standaard', 'FAMILIE JANSSEN 1987'), '', 'bij de standaarduitvoering gaat er geen tekst mee');
	assert.equal(schoneTekst(vaas, 'standaard', 'zwart'), 'zwart');
	assert.equal(schoneTekst(eend, 'standaard', 'zwart'), '');
	assert.equal(schoneTekst(undefined, 'standaard', 'x'), '');
	assert.equal(schoneTekst(vaas, 'standaard', 'x'.repeat(80)).length, 60);
});

// Meander en Paddenstoel (eigenaar, 28-12-2026): kap en voet in één kleur of een voet in een andere kleur, elk met een eigen prijs
test('uitvoering: bij een vaste kleur hoort altijd dezelfde, bij een eigen kleur kiest de klant', function () {
	const perKleur = { wish: true, kleurVariant: { 'Helemaal oranje': 'led', 'Kap matwit, voet felroze': 'led-tweekleurig' } };
	assert.equal(variantBij(perKleur, 'led', 'Kap matwit, voet felroze'), 'led-tweekleurig');
	assert.equal(variantBij(perKleur, 'led-tweekleurig', 'Helemaal oranje'), 'led');
	assert.equal(variantBij(perKleur, 'led-tweekleurig', 'Eigen: kap wit, voet groen'), 'led-tweekleurig');
	assert.equal(variantBij(perKleur, 'led', 'constructor'), 'led');
	assert.equal(variantBij(lamp, 'wifi', 'Helemaal felroze'), 'wifi', 'een lamp zonder prijs per kleur blijft zoals gekozen');
	assert.equal(variantBij(undefined, 'led', ''), 'led');
});

test('eigen kleur: een aparte voet in de tekst hoort bij twee kleuren, kap en voet samen bij één', function () {
	['kap crème, voet groen', 'Wit met groene voet', 'voet zwart, kap wit', 'kap groen en voet wit', 'mosgroen, voetje oranje', 'kap wit, sokkel zwart'].forEach(function (t) { assert.equal(andereVoet(t), true, t); });
	['mosgroen', 'kap en voet mosgroen', 'Voet en kap wit', 'kap/voet zwart', 'kap + de voet wit', 'kap en voetje oranje', 'groen, voet zelfde kleur', 'groen, ook de voet', 'zowel kap als voet zwart', 'kap en sokkel wit', '', undefined, 'voetbalgroen'].forEach(function (t) { assert.equal(andereVoet(t), false, String(t)); });
});

test('foto: een lamp in een vaste kleur krijgt de foto van die kleur', function () {
	assert.equal(fotoVan(lamp, 'Helemaal felroze'), 'roze.jpg');
	assert.equal(fotoVan(lamp, 'Eigen: groen'), 'geel.jpg');
	assert.equal(fotoVan(lamp, 'constructor'), 'geel.jpg');
	assert.equal(fotoVan(eend, ''), 'eend.jpg');
});

test('tekst in de winkelwagen: een kleur gewoon, een eigen tekst tussen aanhalingstekens', function () {
	assert.equal(toonTekst(lamp, 'Helemaal felroze'), 'Helemaal felroze');
	assert.equal(toonTekst(lamp, 'Eigen: zeegroen'), 'Eigen kleur: zeegroen');
	assert.equal(toonTekst(lamp, 'Eigen: kleur nog afstemmen'), 'Eigen kleur, in overleg');
	assert.equal(toonTekst(drie, "D'r Joep, Poefel, Vlaai"), "D'r Joep, Poefel, Vlaai");
	assert.equal(toonTekst(hanger, 'Eigen: weg 1'), '“Eigen: weg 1”', 'zonder kleurkeuze is het gewoon wat de klant typte');
	assert.equal(toonTekst(lijst, 'FAMILIE JANSSEN 1987'), '“FAMILIE JANSSEN 1987”');
	assert.equal(toonTekst(eend, ''), '');
});

test('op maat: eigen kleur, naam of tekst; een vaste kleur en de ornamentkeuze niet', function () {
	assert.equal(isOpMaat(lamp, 'led', 'Helemaal felroze'), false);
	assert.equal(isOpMaat(lamp, 'led', 'Eigen: groen'), true);
	assert.equal(isOpMaat(vaas, 'standaard', ''), false);
	assert.equal(isOpMaat(vaas, 'standaard', 'zwart'), true);
	assert.equal(isOpMaat(hanger, 'standaard', 'Abtenlaan'), true);
	assert.equal(isOpMaat(lijst, 'standaard', ''), false);
	assert.equal(isOpMaat(lijst, 'eigen-tekst', 'JANSSEN'), true);
	assert.equal(isOpMaat(drie, 'standaard', "D'r Joep, Poefel, Vlaai"), false);
	assert.equal(isOpMaat(eend, 'standaard', ''), false);
});

test('betalen: standaard bij het ophalen, op maat en verzenden vooraf', function () {
	const std = { opMaat: false }, maat = { opMaat: true };
	assert.match(betaalUitleg([std], 'Ophalen'), /contant als je het komt ophalen/);
	assert.match(betaalUitleg([maat], 'Ophalen'), /betaal je vooraf|je betaalt vooraf/);
	assert.match(betaalUitleg([std, maat], 'Ophalen'), /vooraf.*De rest betaal je contant/);
	assert.match(betaalUitleg([std], 'Verzenden'), /betaalverzoek/);
	assert.doesNotMatch(betaalUitleg([std], 'Verzenden'), /contant/);
	assert.equal(betaalUitleg([], 'Ophalen'), '');
	// Een eigen kleur of naam kan ook bij Opmerkingen staan; dan zegt de uitleg wat er in dat geval geldt
	assert.match(betaalUitleg([{ opMaat: false }], 'Ophalen', true), /^Na jouw akkoord .*Je betaalt contant .*opmerkingen.*vooraf/);
	assert.doesNotMatch(betaalUitleg([{ opMaat: false }], 'Ophalen', false), /vooraf/);
	assert.equal(betaalUitleg([{ opMaat: true }], 'Ophalen', true), betaalUitleg([{ opMaat: true }], 'Ophalen'));
	assert.equal(betaalUitleg([{ opMaat: false }], 'Verzenden', true), betaalUitleg([{ opMaat: false }], 'Verzenden'));
});

test('set: losse onderdelen omruilen als de set de betere koop is', function () {
	const los = function (prijs) { return { sale: 'cart', variants: [{ id: 'standaard', price: prijs }] }; };
	const cat = {
		eend: los(6.95), vlaai: los(3.95),
		joep: { sale: 'cart', variants: [{ id: '15cm', price: 12.95 }, { id: '25cm', price: 24.95 }] },
		set: { sale: 'cart', variants: [{ id: 'standaard', price: 19.95 }], setDelen: [{ id: 'eend', variant: 'standaard' }, { id: 'joep', variant: '15cm' }, { id: 'vlaai', variant: 'standaard' }] }
	};
	const eend = { id: 'eend', variant: 'standaard', text: '' }, joep = { id: 'joep', variant: '15cm', text: '' }, vlaai = { id: 'vlaai', variant: 'standaard', text: '' };
	assert.deepEqual(setVoorstel([eend, joep], cat), { id: 'set', weg: [{ id: 'eend', variant: 'standaard' }, { id: 'joep', variant: '15cm' }], erbij: ['vlaai'], waarde: 3.95, verschil: 0.05 });
	assert.equal(setVoorstel([eend, joep, vlaai], cat).verschil, -3.9, 'alle drie los: de set is goedkoper');
	assert.equal(setVoorstel([joep, vlaai], cat).verschil, 3.05);
	assert.equal(setVoorstel([eend, vlaai], cat), null, '€ 9,05 erbij is te veel gevraagd');
	assert.equal(setVoorstel([eend], cat), null);
	assert.equal(setVoorstel([eend, { id: 'joep', variant: '25cm', text: '' }], cat), null, 'de grote Joep zit niet in de set');
	assert.equal(setVoorstel([eend, joep, { id: 'set', variant: 'standaard', text: '' }], cat), null, 'de set ligt er al in');
	assert.equal(setVoorstel([], cat), null);
	// Er moet nog iets bij om te kunnen verzenden: dan telt één onderdeel al, maar alleen als de set het minimum haalt
	assert.equal(setVoorstel([eend], cat, 13).verschil, 13, 'eend € 6,95, set € 19,95: precies het minimum');
	assert.equal(setVoorstel([joep], cat, 7).verschil, 7);
	assert.equal(setVoorstel([eend, vlaai], cat, 9.05).verschil, 9.05, 'met tekort mag de stap groter zijn');
	assert.equal(setVoorstel([joep], cat, 7.5), null, 'de set komt er dan nog niet');
	assert.equal(setVoorstel([eend], cat, 0), null, 'geen tekort: één onderdeel is geen aanleiding');
});

test('verzenden: brievenbuspakje alleen als alles erin past, ophalen gratis', function () {
	const data = { minimum: 19.95, standaard: 'pakket', tarieven: { brievenbus: { prijs: 6.95, label: 'Brievenbuspakje' }, pakket: { prijs: 7.95, label: 'Pakket' } }, labels: { hanger: 'brievenbus' } };
	const hanger = { id: 'hanger' }, eend = { id: 'eend' };
	assert.deepEqual(verzendKosten([hanger], 'Verzenden', data), { label: 'Verzenden als brievenbuspakje', soort: 'brievenbuspakje', bedrag: 6.95 });
	assert.equal(verzendKosten([hanger, eend], 'Verzenden', data).bedrag, 7.95);
	assert.equal(verzendKosten([eend], 'Verzenden', data).soort, 'pakket');
	assert.equal(verzendKosten([eend], 'Ophalen', data).bedrag, 0);
	assert.equal(verzendKosten([], 'Verzenden', data), null);
	assert.equal(verzendKosten([eend], 'Verzenden', undefined), null);
});

// De echte catalogus: elke vaste lampkleur heeft een eigen foto, en die staat ook echt in dist/
const PAD = new URL('../dist/js/catalog.js', import.meta.url);
test('catalogus: elke lampkleur heeft zijn eigen foto', { skip: !existsSync(PAD) && 'geen dist/' }, async function () {
	const catalog = (await import(PAD.href)).default;
	const lampen = Object.keys(catalog).filter(function (id) { return catalog[id].kleurFotos && Object.keys(catalog[id].kleurFotos).length > 1; });
	assert.ok(lampen.length >= 2, lampen.join(', '));
	lampen.forEach(function (id) {
		const fotos = Object.values(catalog[id].kleurFotos);
		assert.equal(new Set(fotos).size, fotos.length, id + ': twee kleuren met dezelfde foto');
		// Met de lamp uit (build.js): brandt hij, dan is de voet bijna zwart en zie je de gekozen kleur niet
		fotos.forEach(function (f) { assert.ok(f.indexOf('/' + id + '-') > 0, id + ': een foto van een ander product: ' + f); });
		fotos.forEach(function (f) { assert.ok(existsSync(new URL('../dist/' + f, import.meta.url)), f); });
	});
	assert.equal(catalog['abdij-rolduc-3d-plattegrond'].tekstBij, 'eigen-tekst');
});

// De winkelwagen zelf (src/js/cart.js, met de catalogus uit dist/) en een bewaarde wagen van voor de nieuwe prijzen: de uitvoering
// volgt de kleur, wat er niet meer is valt eruit, en in de wagen staat niet twee keer hetzelfde
async function laadWagen() {
	const bron = readFileSync(new URL('../src/js/cart.js', import.meta.url), 'utf8').replace(/from '\.\/(\w+)\.js'/g, function (m, naam) {
		return "from '" + (naam === 'catalog' ? PAD : new URL('../src/js/' + naam + '.js', import.meta.url)).href + "'";
	});
	return import('data:text/javascript;base64,' + Buffer.from(bron).toString('base64'));
}
test('winkelwagen: de prijs volgt de kleur, ook bij wat er al in lag', { skip: !existsSync(PAD) && 'geen dist/' }, async function (t) {
	const catalog = (await import(PAD.href)).default;
	const id = Object.keys(catalog).find(function (x) { return catalog[x].kleurVariant; });
	if (!id) return t.skip('geen lamp met een prijs per kleur');
	const p = catalog[id], v = p.variants, kleur = function (variant) { return Object.keys(p.kleurVariant).find(function (k) { return p.kleurVariant[k] === variant; }); };
	assert.ok(v[0].price < v[1].price);
	const bewaard = [{ id: id, variant: v[0].id, qty: 1, text: kleur(v[1].id) }, { id: id, variant: v[1].id, qty: 2, text: kleur(v[1].id) },
		{ id: id, variant: 'wifi', qty: 1, text: kleur(v[0].id) }, { id: id, variant: v[1].id, qty: 1, text: 'Eigen: kap wit, voet groen' }];
	globalThis.window = globalThis.window || { addEventListener: function () {} };
	globalThis.localStorage = { getItem: function () { return JSON.stringify(bewaard); }, setItem: function () {} };
	const cart = await laadWagen();
	let regels = cart.getLines();
	assert.deepEqual(regels.map(function (r) { return [r.variant, r.qty, r.price]; }), [[v[1].id, 3, v[1].price], [v[1].id, 1, v[1].price]], 'twee gelijke regels samen, de wifi-lamp eruit');
	assert.equal(cart.mist(), true);
	assert.equal(regels[0].label, kleur(v[1].id));
	assert.equal(regels[1].label, v[1].label + ' · Eigen kleur: kap wit, voet groen');
	assert.ok(!/uitvoering=/.test(regels[0].url) && /uitvoering=.*kleur=eigen/.test(regels[1].url), regels[1].url);
	const key = cart.add(id, v[1].id, 1, kleur(v[0].id));
	regels = cart.getLines();
	assert.equal(regels.find(function (r) { return r.key === key; }).price, v[0].price, 'kap en voet in één kleur kost nooit de prijs van twee kleuren');
	const nieuw = cart.wissel(key, v[0].id, kleur(v[1].id));
	assert.equal(cart.getLines().find(function (r) { return r.key === nieuw; }).price, v[1].price);
});

// De vaste kleur naast "Eigen kleur" is een standaardproduct: die mag je bij het ophalen betalen en terugsturen
test('catalogus: de standaardkleur bij een kleurwens is niet op maat, een eigen kleur wel', { skip: !existsSync(PAD) && 'geen dist/' }, async function () {
	const catalog = (await import(PAD.href)).default;
	['kami-vase', 'bold-vase', 'mijnwerkerslamp', 'schachtgebouw-oranje-nassau-1', 'mijnschacht-nulland', 'raadhuis-kerkrade'].forEach(function (id) {
		const p = catalog[id], kleuren = Object.keys(p.kleurFotos || {});
		assert.ok(kleuren.length >= 1, id + ': geen standaardkleur');
		kleuren.forEach(function (tekst) {
			assert.equal(schoneTekst(p, p.variants[0].id, tekst), tekst, id + ': past niet in de regel');
			assert.equal(isOpMaat(p, p.variants[0].id, tekst), false, id + ': ' + tekst);
		});
		assert.equal(isOpMaat(p, p.variants[0].id, 'Eigen: groen'), true, id);
		assert.equal(fotoVan(p, kleuren[0]), p.image, id + ': de standaardkleur is die van de hoofdfoto');
	});
});

test('productfeed: de meting voor Meta gebruikt dezelfde nummers', { skip: !existsSync(PAD) && 'geen dist/' }, async function () {
	const { default: catalog } = await import(PAD);
	const feed = readFileSync(new URL('../dist/feed.xml', import.meta.url), 'utf8').match(/<g:id>[^<]+/g).map(function (x) { return x.slice(6); });
	const site = Object.keys(catalog).filter(function (id) { return catalog[id].sale === 'cart'; }).flatMap(function (id) {
		return catalog[id].variants.map(function (v) { return feedId(id, catalog[id], v.id); });
	});
	assert.deepEqual(site.sort(), feed.sort());
});

test('afrekenen: wat er al staat voor het script draait, is dezelfde zin', { skip: !existsSync(PAD) && 'geen dist/' }, function () {
	const pagina = readFileSync(new URL('../dist/afrekenen.html', import.meta.url), 'utf8');
	assert.ok(pagina.includes('data-betalen>' + betaalUitleg([{ opMaat: false }], 'Verzenden') + '</span>'));
});
