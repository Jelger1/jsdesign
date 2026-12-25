// Winkelwagen-opslag. Bewaart alleen product, variant, aantal en een eventuele persoonlijke tekst in localStorage;
// naam en prijs komen altijd vers uit de catalogus (catalog.js wordt door de build gegenereerd).
import catalog from './catalog.js';
import { bundel } from './bundel.js';
import { schoneTekst, fotoVan, isOpMaat, vasteKleur } from './regels.js';

const STORAGE_KEY = 'js3d-cart-v1';
const MAX_QTY = 99;
const listeners = new Set();

let nietMeerTeKoop = false; // lag er iets in de bewaarde wagen dat er niet meer is, zoals de kerstspullen na kerst?
let items = load();

function findVariant(id, variantId) {
	const product = catalog[id];
	if (!product || product.sale !== 'cart') return null;
	return product.variants.find(function (v) { return v.id === variantId; }) || null;
}

function cleanText(id, variantId, text) {
	return schoneTekst(catalog[id], variantId, text);
}

function isValid(item) {
	if (!item || !findVariant(item.id, item.variant) || !(item.qty >= 1)) return false;
	// "3 naar keuze" (bundel.keuze) leg je niet zelf in de wagen: je kiest losse ornamenten en de wagen voegt ze samen
	if (catalog[item.id].bundel && catalog[item.id].bundel.keuze) return false;
	return !catalog[item.id].personalize || Boolean(cleanText(item.id, item.variant, item.text));
}

// Een regel is uniek per product + variant + tekst: "Abtenlaan" en "Dorpsstraat" zijn twee regels
export function keyOf(item) {
	return item.id + '|' + item.variant + '|' + (item.text || '');
}

function load() {
	try {
		const saved = JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
		// Producten die niet meer bestaan of niet meer te koop zijn vallen er vanzelf uit; de wagen zegt dat er dan bij (cart-ui.js)
		nietMeerTeKoop = saved.some(function (item) { return Boolean(item && item.id) && !findVariant(item.id, item.variant); });
		const regels = [];
		saved.filter(isValid).forEach(function (item) {
			const regel = { id: item.id, variant: item.variant, qty: Math.min(MAX_QTY, Math.floor(item.qty)), text: cleanText(item.id, item.variant, item.text) };
			// Valt een tekst weg die er niet bij hoort, dan kunnen twee bewaarde regels gelijk zijn: tel ze op
			const dubbel = regels.find(function (r) { return keyOf(r) === keyOf(regel); });
			if (dubbel) dubbel.qty = Math.min(MAX_QTY, dubbel.qty + regel.qty);
			else regels.push(regel);
		});
		return regels;
	} catch (e) {
		return [];
	}
}

function bewaar() {
	try { localStorage.setItem(STORAGE_KEY, JSON.stringify(items)); } catch (e) { /* privémodus: alleen in geheugen */ }
}

function save() {
	bewaar();
	notify();
}

function notify() {
	listeners.forEach(function (fn) { fn(); });
}

function findByKey(key) {
	return items.find(function (item) { return keyOf(item) === key; });
}

// Geeft de sleutel van de regel terug, of null als toevoegen niet kan
export function add(id, variantId, qty, text) {
	const item = { id: id, variant: variantId, qty: Math.min(MAX_QTY, qty || 1), text: cleanText(id, variantId, text) };
	if (!isValid(item)) return null;
	const existing = findByKey(keyOf(item));
	if (existing) existing.qty = Math.min(MAX_QTY, existing.qty + item.qty);
	else items.push(item);
	save();
	return keyOf(item);
}

// Meerdere producten tegelijk (de samensteller op de kerstornamentenpagina): één keer opslaan, één melding.
// lijst: [{ id, variant }]. Geeft de sleutels van de regels die erbij kwamen of groeiden.
export function addMany(lijst) {
	const keys = [];
	lijst.forEach(function (x) {
		const item = { id: x.id, variant: x.variant, qty: 1, text: '' };
		if (!isValid(item)) return;
		const existing = findByKey(keyOf(item));
		if (existing) existing.qty = Math.min(MAX_QTY, existing.qty + 1);
		else items.push(item);
		keys.push(keyOf(item));
	});
	if (keys.length) save();
	return keys;
}

export function setQty(key, qty) {
	const existing = findByKey(key);
	if (!existing) return;
	if (qty <= 0) items = items.filter(function (item) { return item !== existing; });
	else existing.qty = Math.min(MAX_QTY, Math.floor(qty));
	save();
}

export function remove(key) {
	setQty(key, 0);
}

// Een regel weghalen en onthouden waar hij stond, zodat "Ongedaan maken" (cart-ui.js) hem op dezelfde plek terugzet
export function take(key) {
	const index = items.findIndex(function (item) { return keyOf(item) === key; });
	if (index < 0) return null;
	const weg = items.splice(index, 1)[0];
	save();
	return { item: { id: weg.id, variant: weg.variant, qty: weg.qty, text: weg.text }, index: index };
}

// Geeft de sleutel van de teruggezette regel, of null. Ligt hetzelfde product er intussen weer in, dan telt hij op.
export function putBack(snapshot) {
	if (!snapshot || !isValid(snapshot.item)) return null;
	const existing = findByKey(keyOf(snapshot.item));
	if (existing) existing.qty = Math.min(MAX_QTY, existing.qty + snapshot.item.qty);
	else items.splice(Math.min(snapshot.index, items.length), 0, snapshot.item);
	save();
	return keyOf(snapshot.item);
}

export function clear() {
	items = [];
	save();
}

export function mist() {
	return nietMeerTeKoop;
}
// De klant heeft die melding gezien: bewaar de wagen zonder die producten, anders komt ze op elke pagina terug
export function mistGezien() {
	if (nietMeerTeKoop) bewaar();
}

// Een regel met alle weergavegegevens erbij
function lineOf(item) {
	const product = catalog[item.id];
	const variant = product.variants.find(function (v) { return v.id === item.variant; });
	const keuze = Boolean(product.bundel && product.bundel.keuze);
	// Tussen aanhalingstekens staat alleen wat de klant zelf typte
	const details = [variant.label, item.text ? (keuze || vasteKleur(product, item.text) ? item.text : '“' + item.text + '”') : ''].filter(Boolean).join(' · ');
	return {
		key: keyOf(item),
		id: item.id,
		variant: item.variant,
		qty: item.qty,
		text: item.text,
		textLabel: product.personalize ? 'Tekst op het product' : (keuze ? 'Jouw keuze' : 'Wens van de klant'),
		name: product.name,
		label: details,
		// Alleen de vaste variant, zonder wat de klant typte: dit gaat naar GA4 (item_variant). Laten staan.
		variantLabel: variant.label || '',
		fullName: product.name + (details ? ' – ' + details : ''),
		price: variant.price,
		lineTotal: Math.round(variant.price * item.qty * 100) / 100,
		image: fotoVan(product, item.text),
		opMaat: isOpMaat(product, item.variant, item.text),
		url: product.url
	};
}

// Regels zoals de klant ze koos (losse ornamenten blijven los te tellen en te verwijderen)
export function getLines() {
	return items.map(lineOf);
}

// Regels zoals ze besteld worden: losse ornamenten samengevoegd tot "3 naar keuze" (of "alle", als een groep die set heeft; bundel.js).
// Dit gaat naar de functie, die elke regel narekent als prijs × aantal.
export function orderLines() {
	return bundel(items, catalog).regels.map(lineOf);
}

// Het setvoordeel: { bedrag, uitleg } ("Setprijs kerstornamenten: 3 naar keuze"), of bedrag 0
export function voordeel() {
	const b = bundel(items, catalog);
	return {
		bedrag: b.voordeel,
		uitleg: b.groepen.map(function (g) { return 'Setprijs ' + g.naam + ': ' + g.uitleg; }).join(' · ')
	};
}

export function count() {
	return items.reduce(function (sum, item) { return sum + item.qty; }, 0);
}

// Wat je betaalt voor de producten: de regels min het setvoordeel (en dat is precies de som van orderLines)
export function total() {
	return Math.round(orderLines().reduce(function (sum, line) { return sum + line.lineTotal * 100; }, 0)) / 100;
}

export function subscribe(fn) {
	listeners.add(fn);
	return function () { listeners.delete(fn); };
}

// Houd meerdere tabbladen gelijk
window.addEventListener('storage', function (event) {
	if (event.key !== STORAGE_KEY) return;
	items = load();
	notify();
});
