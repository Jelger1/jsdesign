// Winkelwagen-opslag. Bewaart alleen product, variant, aantal en een eventuele persoonlijke tekst in localStorage;
// naam en prijs komen altijd vers uit de catalogus (catalog.js wordt door de build gegenereerd).
import catalog from './catalog.js';
import { bundel } from './bundel.js';
import { schoneTekst, fotoVan, isOpMaat, toonTekst, vasteKleur, variantBij, setVoorstel, feedId } from './regels.js';

const STORAGE_KEY = 'js3d-cart-v1';
const MAX_QTY = 99;
const listeners = new Set();

let nietMeerTeKoop = false; // lag er iets in de bewaarde wagen dat er niet meer is, zoals de kerstspullen na kerst?
let bewaard = true; // lukte het opslaan? Zo niet (geblokkeerd of vol), dan is de wagen op de volgende pagina weg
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
			const tekst = cleanText(item.id, item.variant, item.text);
			const regel = { id: item.id, variant: variantBij(catalog[item.id], item.variant, tekst), qty: Math.min(MAX_QTY, Math.floor(item.qty)), text: tekst };
			// Valt een tekst weg die er niet bij hoort, of hoort er bij de kleur een andere uitvoering, dan kunnen twee bewaarde regels gelijk zijn: tel ze op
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
	try {
		localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
		bewaard = true;
	} catch (e) { bewaard = false; } // alleen in het geheugen van deze pagina: cart-ui.js zegt dat erbij
}
export function nietBewaard() {
	return !bewaard && items.length > 0;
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
	const tekst = cleanText(id, variantId, text);
	const item = { id: id, variant: variantBij(catalog[id], variantId, tekst), qty: Math.min(MAX_QTY, qty || 1), text: tekst };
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

// Losse onderdelen omruilen voor de set (regels.js > setVoorstel): van elk onderdeel één eraf, de set erbij
export function voorstel(tekort) {
	return setVoorstel(items, catalog, tekort);
}
export function ruilVoorSet(v) {
	v.weg.forEach(function (deel) {
		const regel = findByKey(keyOf({ id: deel.id, variant: deel.variant, text: '' }));
		if (regel) regel.qty -= 1;
	});
	items = items.filter(function (item) { return item.qty > 0; });
	return add(v.id, catalog[v.id].variants[0].id, 1, '');
}

// Dezelfde regel in een andere uitvoering, op dezelfde plek (de wifi-lamp in plaats van de LED-lamp). Met tekst erbij ook
// een andere kleur of eigen tekst ("Wijzig" in de wagen). Geeft de sleutel van de gewijzigde regel, of null.
export function wissel(key, variantId, tekst) {
	const regel = findByKey(key);
	if (!regel) return null;
	const schoon = cleanText(regel.id, variantId, tekst === undefined ? regel.text : tekst);
	const nieuw = { id: regel.id, variant: variantBij(catalog[regel.id], variantId, schoon), qty: regel.qty, text: schoon };
	if (!isValid(nieuw)) return null;
	const dubbel = findByKey(keyOf(nieuw));
	if (dubbel && dubbel !== regel) {
		dubbel.qty = Math.min(MAX_QTY, dubbel.qty + regel.qty);
		items = items.filter(function (item) { return item !== regel; });
	} else {
		items[items.indexOf(regel)] = nieuw;
	}
	save();
	return keyOf(nieuw);
}

// De regel met dit nummer, als het nog om dit product gaat (het nummer komt uit het adres: productpagina.html?regel=2)
export function regelNr(nr, id) {
	const item = items[nr - 1];
	return item && item.id === id ? { key: keyOf(item), id: id, variant: item.variant, text: item.text } : null;
}

// Een kopie van de wagen, om omruilen of wisselen in één keer terug te draaien
export function kopie() {
	return items.map(function (item) { return Object.assign({}, item); });
}
export function herstel(eerder) {
	items = eerder.filter(isValid);
	save();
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

// De link in de wagen opent de productpagina met dezelfde keuze (product.js > kiesUitAdres). Wat de klant zelf typte
// gaat niet mee: een adres komt in de statistieken terecht.
function adresVan(product, item) {
	const vraag = new URLSearchParams();
	const vast = vasteKleur(product, item.text);
	const volgt = vast && product.kleurVariant; // dan zegt de kleur al welke uitvoering het is
	if (item.variant !== product.variants[0].id && !volgt) vraag.set('uitvoering', item.variant);
	if (vast && Object.keys(product.kleurFotos)[0] !== item.text) vraag.set('kleur', item.text);
	if (!vast && product.kleurFotos && item.text) vraag.set('kleur', 'eigen');
	const tekst = vraag.toString();
	return product.url + (tekst ? '?' + tekst : '');
}

// "Wijzig" in de wagen: hetzelfde adres met het nummer van de regel erbij. De productpagina haalt dan ook je eigen tekst uit
// de wagen en past deze regel aan (cart-ui.js > teWijzigen). Leeg als er niets te kiezen valt.
function wijzigAdres(product, item) {
	const nr = items.indexOf(item) + 1; // 0 bij een samengevoegde set (orderLines)
	if (!nr || !(product.personalize || product.wish || product.variants.length > 1)) return '';
	const adres = adresVan(product, item);
	return adres + (adres.indexOf('?') === -1 ? '?' : '&') + 'regel=' + nr;
}

// Een regel met alle weergavegegevens erbij
function lineOf(item) {
	const product = catalog[item.id];
	const variant = product.variants.find(function (v) { return v.id === item.variant; });
	const keuze = Boolean(product.bundel && product.bundel.keuze);
	// "Helemaal oranje" zegt al dat kap en voet één kleur hebben: dan staat de uitvoering er niet nog eens bij
	const uitvoering = product.kleurVariant && vasteKleur(product, item.text) ? '' : variant.label;
	const details = [uitvoering, toonTekst(product, item.text)].filter(Boolean).join(' · ');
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
		feedId: feedId(item.id, product, item.variant),
		fullName: product.name + (details ? ' – ' + details : ''),
		price: variant.price,
		lineTotal: Math.round(variant.price * item.qty * 100) / 100,
		image: fotoVan(product, item.text),
		opMaat: isOpMaat(product, item.variant, item.text),
		url: adresVan(product, item),
		wijzigUrl: wijzigAdres(product, item)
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

// Opnieuw lezen wat er bewaard is: als een ander tabblad iets wijzigt, en als je met de terugknop op een pagina komt die de
// browser zelf nog had. Kan de browser niets bewaren, dan is wat hier in het geheugen staat alles wat er is: laat dat staan.
export function herlees() {
	if (!bewaard) return;
	items = load();
	notify();
}
window.addEventListener('storage', function (event) {
	if (event.key === STORAGE_KEY) herlees();
});
