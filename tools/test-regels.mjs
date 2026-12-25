// Tests voor de regels van de winkelwagen (src/js/regels.js): welke tekst en foto bij een regel horen, wat op maat is en
// hoe je het betaalt. Draai met: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { schoneTekst, fotoVan, isOpMaat, betaalUitleg } from '../src/js/regels.js';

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
	assert.equal(schoneTekst(vaas, 'standaard', 'x'.repeat(60)).length, 40);
});

test('foto: een lamp in een vaste kleur krijgt de foto van die kleur', function () {
	assert.equal(fotoVan(lamp, 'Helemaal felroze'), 'roze.jpg');
	assert.equal(fotoVan(lamp, 'Eigen: groen'), 'geel.jpg');
	assert.equal(fotoVan(lamp, 'constructor'), 'geel.jpg');
	assert.equal(fotoVan(eend, ''), 'eend.jpg');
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
	assert.match(betaalUitleg([{ opMaat: false }], 'Ophalen', true), /^Je betaalt contant .*opmerkingen.*vooraf/);
	assert.doesNotMatch(betaalUitleg([{ opMaat: false }], 'Ophalen', false), /vooraf/);
	assert.equal(betaalUitleg([{ opMaat: true }], 'Ophalen', true), betaalUitleg([{ opMaat: true }], 'Ophalen'));
	assert.equal(betaalUitleg([{ opMaat: false }], 'Verzenden', true), betaalUitleg([{ opMaat: false }], 'Verzenden'));
});

// De echte catalogus: elke vaste lampkleur heeft een eigen foto, en die staat ook echt in dist/
const PAD = new URL('../dist/js/catalog.js', import.meta.url);
test('catalogus: elke lampkleur heeft zijn eigen foto', { skip: !existsSync(PAD) && 'geen dist/' }, async function () {
	const catalog = (await import(PAD.href)).default;
	const lampen = Object.keys(catalog).filter(function (id) { return catalog[id].kleurFotos; });
	assert.ok(lampen.length >= 6, lampen.join(', '));
	lampen.forEach(function (id) {
		const fotos = Object.values(catalog[id].kleurFotos);
		assert.equal(new Set(fotos).size, fotos.length, id + ': twee kleuren met dezelfde foto');
		assert.equal(fotos[0], catalog[id].image, id + ': de eerste kleur is de hoofdfoto');
		fotos.forEach(function (f) { assert.ok(existsSync(new URL('../dist/' + f, import.meta.url)), f); });
	});
	assert.equal(catalog['abdij-rolduc-3d-plattegrond'].tekstBij, 'eigen-tekst');
});
