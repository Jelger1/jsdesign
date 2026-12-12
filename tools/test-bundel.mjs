// Tests voor de setprijzen (src/js/bundel.js): de winkelwagen voegt losse kerstornamenten vanzelf samen tot
// "3 naar keuze" (en "alle 7" zolang een groep zo'n set heeft), en de functie rekent die regels na als prijs × aantal. Draai met: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bundel, groepen } from '../src/js/bundel.js';

const NAMEN = { joep: "D'r Joep", raadhuis: 'Raadhuis', mijnlamp: 'Mijnlamp', poefel: 'Poefel', eend: 'Koempel-eend', nulland: 'Nulland', vlaai: 'Vlaai' };
const IDS = Object.keys(NAMEN);
const catalog = {};
IDS.forEach(function (id) {
	catalog[id] = { sale: 'cart', variants: [{ id: 'standaard', label: '', price: 7.95 }], bundel: { groep: 'kerst', kort: NAMEN[id] } };
});
catalog.drie = { sale: 'cart', variants: [{ id: 'standaard', label: '', price: 21.95 }], bundel: { groep: 'kerst', keuze: 3 }, wish: true };
catalog.alle = { sale: 'cart', variants: [{ id: 'standaard', label: '', price: 49.95 }], bundel: { groep: 'kerst', alle: true }, set: IDS.slice() };
catalog.vaas = { sale: 'cart', variants: [{ id: '15cm', label: '15 cm', price: 24.95 }] };

function los(id, qty) { return { id: id, variant: id === 'vaas' ? '15cm' : 'standaard', qty: qty || 1, text: '' }; }
// Wat de functie ervan maakt: elke regel prijs × aantal
function functieTotaal(regels) {
	return Math.round(regels.reduce(function (som, r) {
		const v = catalog[r.id].variants.find(function (x) { return x.id === r.variant; });
		return som + v.price * 100 * r.qty;
	}, 0)) / 100;
}
function losTotaal(regels) { return functieTotaal(regels); }

test('groepen: volgorde van de set, keuze en alle gevonden', function () {
	const g = groepen(catalog).kerst;
	assert.deepEqual(g.leden, IDS);
	assert.equal(g.keuze.id, 'drie');
	assert.equal(g.alle.id, 'alle');
});

test('één of twee los: geen voordeel, regels ongewijzigd', function () {
	const a = bundel([los('joep')], catalog);
	assert.equal(a.voordeel, 0);
	assert.deepEqual(a.regels, [los('joep')]);
	const b = bundel([los('joep'), los('vlaai')], catalog);
	assert.equal(b.voordeel, 0);
	assert.equal(functieTotaal(b.regels), 15.9);
});

test('drie verschillende: 3 naar keuze voor €21,95 met de namen als tekst', function () {
	const r = bundel([los('vlaai'), los('joep'), los('poefel')], catalog);
	assert.deepEqual(r.regels, [{ id: 'drie', variant: 'standaard', qty: 1, text: "D'r Joep, Poefel, Vlaai" }]);
	assert.equal(r.voordeel, 1.9);
	assert.equal(functieTotaal(r.regels), 21.95);
	assert.deepEqual(r.groepen, [{ naam: 'kerst', voordeel: 1.9, uitleg: '3 naar keuze' }]);
});

test('drie dezelfde mag ook', function () {
	const r = bundel([los('eend', 3)], catalog);
	assert.deepEqual(r.regels, [{ id: 'drie', variant: 'standaard', qty: 1, text: 'Koempel-eend, Koempel-eend, Koempel-eend' }]);
	assert.equal(functieTotaal(r.regels), 21.95);
});

test('vier: 3 naar keuze + 1 los = €29,90', function () {
	const r = bundel([los('joep'), los('raadhuis'), los('mijnlamp'), los('poefel')], catalog);
	assert.equal(functieTotaal(r.regels), 29.9);
	assert.equal(r.regels.length, 2);
	assert.equal(r.regels[1].id, 'poefel');
});

test('zes verschillende: twee keer 3 naar keuze', function () {
	const r = bundel(IDS.slice(0, 6).map(function (id) { return los(id); }), catalog);
	assert.equal(functieTotaal(r.regels), 43.9);
	assert.deepEqual(r.groepen[0].uitleg, '2× 3 naar keuze');
});

test('alle zeven los: de hele set voor €49,95', function () {
	const r = bundel(IDS.map(function (id) { return los(id); }), catalog);
	assert.deepEqual(r.regels, [{ id: 'alle', variant: 'standaard', qty: 1, text: '' }]);
	assert.equal(r.voordeel, 5.7);
	assert.equal(r.groepen[0].uitleg, 'alle 7');
});

test('zeven, maar niet alle verschillend: geen hele set', function () {
	const r = bundel([los('joep', 2), los('raadhuis'), los('mijnlamp'), los('poefel'), los('eend'), los('nulland')], catalog);
	assert.equal(r.regels.some(function (x) { return x.id === 'alle'; }), false);
	assert.equal(functieTotaal(r.regels), 51.85); // 2 × 3 naar keuze + 1 los
});

test('negen (alle 7 + 2): set + 2 los, even duur als 3 × 3 en dan wint de set', function () {
	const r = bundel(IDS.map(function (id) { return los(id); }).concat([los('joep'), los('vlaai')]), catalog);
	assert.equal(functieTotaal(r.regels), 65.85);
	assert.equal(r.regels[0].id, 'alle');
});

test('tien: set + 3 naar keuze', function () {
	const r = bundel(IDS.map(function (id) { return los(id); }).concat([los('joep', 3)]), catalog);
	assert.equal(functieTotaal(r.regels), 71.9);
});

test('de set als regel plus drie los: set blijft, de drie worden 3 naar keuze', function () {
	const r = bundel([{ id: 'alle', variant: 'standaard', qty: 1, text: '' }, los('joep'), los('poefel'), los('vlaai')], catalog);
	assert.equal(functieTotaal(r.regels), 71.9);
	assert.equal(r.voordeel, 1.9);
	// De set had zijn prijs al; het voordeel komt alleen van de drie
	assert.equal(r.groepen[0].uitleg, '3 naar keuze');
});

test('de set als regel plus zeven los: alleen de nieuwe set staat in de uitleg', function () {
	const r = bundel([{ id: 'alle', variant: 'standaard', qty: 1, text: '' }].concat(IDS.map(function (id) { return los(id); })), catalog);
	assert.equal(r.voordeel, 5.7);
	assert.equal(r.groepen[0].uitleg, 'alle 7');
});

test('de set als regel alleen: geen voordeel, regel blijft', function () {
	const r = bundel([{ id: 'alle', variant: 'standaard', qty: 2, text: '' }], catalog);
	assert.equal(r.voordeel, 0);
	assert.deepEqual(r.regels, [{ id: 'alle', variant: 'standaard', qty: 2, text: '' }]);
});

test('andere producten blijven op hun plek en tellen niet mee', function () {
	const r = bundel([los('vaas'), los('joep'), los('poefel'), los('vlaai')], catalog);
	assert.deepEqual(r.regels[0], los('vaas'));
	assert.equal(r.regels[1].id, 'drie');
	assert.equal(functieTotaal(r.regels), 24.95 + 21.95);
});

test('elke mand van 0 tot 3 stuks per ornament: nooit duurder dan los, en wat de wagen toont is wat de functie rekent', function () {
	// 4^7 = 16.384 manden
	for (let code = 0; code < Math.pow(4, 7); code++) {
		let c = code;
		const regels = [];
		IDS.forEach(function (id) { const n = c % 4; c = Math.floor(c / 4); if (n) regels.push(los(id, n)); });
		const r = bundel(regels, catalog);
		const voor = losTotaal(regels);
		const na = functieTotaal(r.regels);
		assert.ok(na <= voor + 1e-9, 'duurder dan los: ' + JSON.stringify(regels));
		assert.equal(Math.round((voor - r.voordeel) * 100), Math.round(na * 100), 'voordeel klopt niet: ' + JSON.stringify(regels));
		// Elke keuzeregel heeft precies drie namen en past in het tekstveld (40 tekens in de wagen, 60 in de functie)
		r.regels.filter(function (x) { return x.id === 'drie'; }).forEach(function (x) {
			assert.equal(x.text.split(', ').length, 3);
			assert.ok(x.text.length <= 40, x.text);
		});
		// Evenveel ornamenten erin als eruit
		const telIn = regels.reduce(function (s, x) { return s + x.qty; }, 0);
		const telUit = r.regels.reduce(function (s, x) { return s + x.qty * (x.id === 'alle' ? 7 : x.id === 'drie' ? 3 : 1); }, 0);
		assert.equal(telUit, telIn);
	}
});

// De prijzen sinds 12-12-2026 (eigenaar): €3,95 per stuk en 3 voor €10, zonder set van alle 7
const nu = {};
IDS.forEach(function (id) {
	nu[id] = { sale: 'cart', variants: [{ id: 'standaard', label: '', price: 3.95 }], bundel: { groep: 'kerst', kort: NAMEN[id] } };
});
nu.drie = { sale: 'cart', variants: [{ id: 'standaard', label: '', price: 10 }], bundel: { groep: 'kerst', keuze: 3 }, wish: true };
function totaalIn(cat, regels) {
	return Math.round(regels.reduce(function (som, r) { return som + cat[r.id].variants[0].price * 100 * r.qty; }, 0)) / 100;
}

test('12-12-2026: €3,95 per stuk, 3 voor €10, geen set van 7', function () {
	assert.equal(groepen(nu).kerst.alle, null);
	const verwacht = { 1: 3.95, 2: 7.9, 3: 10, 4: 13.95, 5: 17.9, 6: 20, 7: 23.95 };
	Object.keys(verwacht).forEach(function (n) {
		const regels = IDS.slice(0, Number(n)).map(function (id) { return los(id); });
		const r = bundel(regels, nu);
		assert.equal(totaalIn(nu, r.regels), verwacht[n], n + ' ornamenten');
		assert.ok(r.regels.every(function (x) { return x.id !== 'alle'; }));
	});
	// Verzenden kan vanaf €19,95 (shop.json > shipping.minimum): met alleen ornamenten is dat vanaf zes stuks
	assert.ok(totaalIn(nu, bundel(IDS.slice(0, 5).map(function (id) { return los(id); }), nu).regels) < 19.95);
	assert.ok(totaalIn(nu, bundel(IDS.slice(0, 6).map(function (id) { return los(id); }), nu).regels) >= 19.95);
});
