// De winkelwagen in beeld: het paneel met de regels, hooguit één voorstel en de bon (verzenden of ophalen, en wat het
// samen kost), en het balkje onderin als je op een telefoon iets vanuit een lijst toevoegt.
import catalog from './catalog.js';
import * as cart from './cart.js';
import * as bezorg from './levering.js';
import { stuks } from './bon.js';
import { openDialog, closeDialog, isOpen } from './dialog.js';
import { esc, euro, track, trackItems } from './util.js';

const root = document.body.dataset.root || '';
const el = function (id) { return document.getElementById(id); };
const sidebar = el('cart-sidebar');
const overlay = el('cart-overlay');
const toggle = el('cart-toggle');
const sluitKnop = el('cart-close');
const itemsEl = el('cart-items');
const wagenKnoppen = document.querySelectorAll('#cart-toggle, [data-cart-kopie]'); // in de balk, en nog eens in het open menu
const addedEl = el('cart-added');
const tipEl = el('cart-tip');
const suggestEl = el('cart-suggest');
const aantalEl = el('cart-aantal'); // verborgen regel in de wagen: het nieuwe aantal, voor een schermlezer
const MAX_EXTRAS = 2;
const EXTRA_MAX = 15; // een "kleine extra" kost hooguit zoveel
const telefoon = window.matchMedia('(max-width: 600px)');

let highlightKeys = new Set(); // regels met de rand van "net toegevoegd" (de samensteller voegt er meerdere tegelijk toe)
let terugdraaien = null; // wat "Ongedaan maken" doet, tot de volgende wijziging of tot de wagen dichtgaat
let mistGetoond = false; // stond de wagen op deze pagina al open met de melding dat er iets niet meer te koop is?

// Na een tik staat er soms iets anders onder je vinger: de wagen schuift open, een regel verdwijnt, er komt een nieuw
// voorstel. Een dubbeltik mag dat niet meteen indrukken: die knoppen doen dan een kleine halve seconde niets. Met het
// toetsenbord (detail 0) speelt dit niet.
let wachtTot = 0;
let wachtOp = '';
function wachtEven(selector) {
	wachtTot = performance.now() + 450;
	wachtOp = selector;
}
document.addEventListener('click', function (event) {
	if (!event.detail || performance.now() >= wachtTot || !event.target.closest(wachtOp)) return;
	event.preventDefault();
	event.stopPropagation();
}, true);

// De melding bovenin de wagen: "✓ Helio Lamp toegevoegd", of wat er weg of omgeruild is, met één knop om het terug te draaien
function toonMelding(tekst, terug) {
	terugdraaien = terug || null;
	addedEl.classList.toggle('is-neutraal', Boolean(terug));
	addedEl.innerHTML = '<span>' + (terug ? '' : '✓ ') + esc(tekst) + '</span>' + (terug ? ' <button type="button" class="cart-ongedaan" data-ongedaan>Ongedaan maken</button>' : '');
	addedEl.hidden = false;
}
function wisMelding() {
	terugdraaien = null;
	addedEl.hidden = true;
}

function regelEl(key) {
	return Array.from(itemsEl.querySelectorAll('.cart-item')).find(function (li) { return li.dataset.key === key; });
}
function lijn(key) {
	return cart.getLines().find(function (line) { return line.key === key; });
}

function render() {
	const lines = cart.getLines();
	const count = cart.count();
	wagenKnoppen.forEach(function (knop) {
		const teller = knop.querySelector('.cart-count');
		teller.textContent = count;
		teller.hidden = count === 0;
		knop.setAttribute('aria-label', 'Winkelwagen openen, ' + stuks(count));
	});
	el('cart-title').textContent = 'Winkelwagen' + (count ? ' (' + count + ')' : '');
	el('cart-leeg').hidden = lines.length > 0;
	el('cart-footer').hidden = lines.length === 0;
	itemsEl.innerHTML = (cart.mist() ? '<p class="cart-mist">Wat er niet meer te koop is, is uit je winkelwagen gehaald.</p>' : '')
		+ (cart.nietBewaard() ? '<p class="cart-mist">Je browser bewaart je winkelwagen niet, dus op de volgende pagina is hij leeg. Sta cookies en sitegegevens toe voor deze site, of <a href="' + root + 'contact.html">stuur me een bericht</a>.</p>' : '')
		+ (lines.length ? '<ul class="cart-list">' + lines.map(regelHtml).join('') + '</ul>' + voordeelHtml(cart.voordeel()) : '');
	renderBon(lines);
	renderVoorstel(lines);
	if (wijzig && !lijn(wijzig.key)) stopWijzigen(); // de regel die je aan het wijzigen was, is er niet meer
}

function regelHtml(line) {
	const href = root + esc(line.url);
	return '<li class="cart-item' + (highlightKeys.has(line.key) ? ' is-new' : '') + '" data-key="' + esc(line.key) + '">'
		+ '<a class="cart-item-beeld" href="' + href + '" tabindex="-1" aria-hidden="true"><img src="' + root + esc(line.image) + '" alt="" width="72" height="90" loading="lazy"></a>'
		+ '<div class="cart-item-info">'
		+ '<h3><a href="' + href + '">' + esc(line.name) + '</a></h3>'
		+ (line.label || line.wijzigUrl ? '<p class="cart-item-variant">' + (line.label ? '<span>' + esc(line.label) + '</span> ' : '')
			+ (line.wijzigUrl ? '<a class="cart-item-wijzig" href="' + root + esc(line.wijzigUrl) + '" aria-label="Wijzig ' + esc(line.fullName) + '">Wijzig</a>' : '') + '</p>' : '')
		+ (line.opMaat ? '<p class="cart-item-voorbeeld">De foto is een voorbeeld</p>' : '')
		+ '<div class="cart-item-row">'
		+ '<div class="qty" role="group" aria-label="Aantal ' + esc(line.fullName) + '">'
		+ '<button type="button" class="qty-btn" data-qty="-1" aria-label="Eén minder">−</button>'
		+ '<span class="qty-value">' + line.qty + '</span>'
		+ '<button type="button" class="qty-btn" data-qty="1" aria-label="Eén meer">+</button>'
		+ '</div>'
		+ '<p class="cart-item-price">' + euro(line.lineTotal) + '</p>'
		+ '</div></div>'
		+ '<button type="button" class="cart-item-remove" data-remove aria-label="Verwijder ' + esc(line.fullName) + '">✕</button>'
		+ '</li>';
}

// Setprijs (bundel.js): losse kerstornamenten worden samen "3 naar keuze" (of "alle", als een groep die set heeft). De regels blijven los staan, zodat
// je ze los kunt tellen en weghalen; het verschil staat eronder en zit al in het totaal.
function voordeelHtml(v) {
	if (!v.bedrag) return '';
	return '<p class="cart-voordeel"><span>' + esc(v.uitleg) + '</span><span>−' + euro(v.bedrag) + '</span></p>';
}

// De bon onderin: kies verzenden of ophalen en zie wat het samen kost. Onder het minimum kan verzenden niet, met erbij wat
// er nog bij moet. De keuze gaat mee naar het afrekenen (levering.js).
const keuzes = Array.from(document.querySelectorAll('input[name="wagen-levering"]'));
// Lag er te weinig in om te verzenden en nu niet meer, dan staat Verzenden vanzelf aan en gaat het bedrag omhoog. Dat staat
// er dan bij, tot de klant zelf kiest.
let konNiet = false;
function renderBon(lines) {
	if (!lines.length) return;
	const tekort = bezorg.tekort();
	const hoe = bezorg.levering();
	const kosten = bezorg.kosten('Verzenden');
	if (tekort) konNiet = true;
	const vanzelf = konNiet && !tekort && hoe === 'Verzenden' && !bezorg.leesVelden().delivery;
	keuzes.forEach(function (keuze) {
		const dicht = keuze.value === 'Verzenden' && tekort > 0;
		keuze.checked = keuze.value === hoe;
		keuze.disabled = dicht;
		keuze.closest('.bon-rij').classList.toggle('bon-rij--uit', dicht);
	});
	el('cart-verzend').textContent = tekort ? 'Kan vanaf ' + euro(bezorg.minimum) + ', nog ' + euro(tekort)
		: vanzelf ? 'Dat kan nu ook. Liever ophalen? Kies dat hieronder.' : 'Als ' + kosten.soort + ', binnen Nederland';
	el('cart-verzend-prijs').textContent = tekort ? '' : euro(kosten.bedrag);
	el('cart-total-price').textContent = euro(bezorg.samen());
	el('cart-knop-samen').textContent = ', ' + euro(bezorg.samen()); // alleen te zien op een laag scherm (components.css)
}

/* ---------- Hooguit één voorstel tegelijk ---------- */

// "3 naar keuze" kun je niet met één klik toevoegen: daar kies je eerst welke drie. En een eigen tekst ontwerp je eerst.
function losTeKoop(p) {
	return p.sale === 'cart' && !p.personalize && !(p.bundel && p.bundel.keuze);
}

function naamMet(id, variant) {
	const p = catalog[id];
	return p.name + (p.variants.length > 1 && variant.label ? ' ' + variant.label : '');
}

// Het product dat het verschil tot het verzendminimum dicht: de goedkoopste uitvoering die genoeg is, bij gelijke prijs
// eerst wat bij de wagen past. Ook producten met maten tellen mee (dan met die maat), maar geen set met iets erin dat
// al in de wagen ligt (die komt als ruil, zie voorstel). Geeft { id, variant } of null.
function gapCloser(lines, tekort) {
	const inCart = new Set(lines.map(function (line) { return line.id; }));
	const related = new Set(lines.flatMap(function (line) { return catalog[line.id].related; }));
	const kandidaten = [];
	Object.keys(catalog).forEach(function (id) {
		const p = catalog[id];
		if (!losTeKoop(p) || inCart.has(id)) return;
		if ((p.set || []).some(function (deel) { return inCart.has(deel); })) return;
		const v = p.variants.filter(function (x) { return x.price >= tekort; }).sort(function (a, b) { return a.price - b.price; })[0];
		if (v) kandidaten.push({ id: id, variant: v, related: related.has(id) });
	});
	kandidaten.sort(function (a, b) { return a.variant.price - b.variant.price || Number(b.related) - Number(a.related); });
	return kandidaten[0] || null;
}

// Wat de klant het meest helpt, eerst: 1. kan het nog niet verzonden worden, dan de voordeligste manier om dat wel te
// kunnen (de set waar iets van in de wagen ligt, of een los product); 2. losse onderdelen omruilen voor hun set;
// 3. de wifi-lamp in plaats van de LED-lamp. Anders een paar kleine extra's (renderVoorstel).
function voorstel(lines) {
	const tekort = bezorg.tekort();
	const set = cart.voorstel(tekort);
	if (tekort) {
		const los = gapCloser(lines, tekort);
		// Kost de set hooguit een euro meer dan dat ene product, dan krijg je er met de set meer voor
		if (set && (!los || set.verschil <= los.variant.price + 1)) return { set: set, tekort: true };
		return los ? { los: los } : null;
	}
	if (set) return { set: set };
	const lamp = lines.find(function (line) { return line.variant === 'led' && wifiVan(line.id); });
	return lamp ? { lamp: lamp, meer: Math.round((wifiVan(lamp.id).price - lamp.price) * lamp.qty * 100) / 100 } : null;
}
function wifiVan(id) {
	return catalog[id].variants.find(function (v) { return v.id === 'wifi'; });
}

function tipHtml(beeld, kop, tekst, knop) {
	return '<div class="cart-tip"><img src="' + root + esc(beeld) + '" alt="" width="48" height="60" loading="lazy">'
		+ '<p><strong>' + kop + '</strong><span>' + esc(tekst) + '</span></p>' + knop + '</div>';
}
function meerKnop(bedrag, attrs, label) {
	return '<button type="button" class="cart-tip-knop" ' + attrs + ' aria-label="' + esc(label + (bedrag > 0 ? ', plus ' + euro(bedrag) : '')) + '">' + (bedrag > 0 ? '+ ' + euro(bedrag) : 'Ruil om') + '</button>';
}

let nuVoorstel = null;
function renderVoorstel(lines) {
	const v = nuVoorstel = lines.length ? voorstel(lines) : null;
	tipEl.hidden = !v;
	if (!v) tipEl.innerHTML = '';
	else if (v.set) {
		const set = catalog[v.set.id];
		const erbij = set.setDelen.filter(function (deel) { return v.set.erbij.indexOf(deel.id) > -1; }).map(function (deel) {
			return naamMet(deel.id, catalog[deel.id].variants.find(function (x) { return x.id === deel.variant; }));
		}).join(' en ');
		const tekst = !erbij ? 'Als set betaal je ' + euro(-v.set.verschil) + ' minder.'
			: v.set.verschil > 0 ? erbij + ' erbij voor ' + euro(v.set.verschil) + (v.set.waarde - v.set.verschil >= 1 ? ' in plaats van ' + euro(v.set.waarde) : '') + '.'
			: 'Je krijgt er ' + erbij + ' bij' + (v.set.verschil < 0 ? ' en betaalt ' + euro(-v.set.verschil) + ' minder.' : ' voor hetzelfde geld.');
		tipEl.innerHTML = tipHtml(set.image, 'Maak er de ' + esc(set.name) + ' van', tekst + (v.tekort ? ' Dan kan ik het verzenden.' : ''),
			meerKnop(v.set.verschil, 'data-tip="set"', 'Omruilen voor de ' + set.name));
	} else if (v.los) {
		const naam = naamMet(v.los.id, v.los.variant);
		tipEl.innerHTML = tipHtml(catalog[v.los.id].image, '<a href="' + root + esc(catalog[v.los.id].url) + '">' + esc(naam) + '</a>', 'Neem je deze erbij, dan kan ik het verzenden.',
			'<button type="button" class="cart-tip-knop" data-add="' + esc(v.los.id) + '" data-variant="' + esc(v.los.variant.id) + '" data-source="suggestie-verzenden" aria-label="' + esc(naam) + ' toevoegen, ' + euro(v.los.variant.price) + '">+ ' + euro(v.los.variant.price) + '</button>');
	} else {
		tipEl.innerHTML = tipHtml(v.lamp.image, 'Liever een wifi-lamp erin?', 'Dan dim je je ' + v.lamp.name + ' met je telefoon en kies je elke kleur licht.',
			meerKnop(v.meer, 'data-tip="wifi"', 'Wifi-lamp in je ' + v.lamp.name));
	}

	if (v && bezorg.tekort()) tipEl.insertAdjacentHTML('beforeend', '<p class="cart-tip-zelf"><a href="' + root + 'limburgse-cadeaus.html">Of kies zelf iets erbij</a></p>');

	// Kleine extra's die je er makkelijk bij neemt (tot EXTRA_MAX euro), niet nóg een vaas van €35. Eerst wat bij de wagen
	// past ("related" in products.json), daarna de voordeligste. Alleen wat je met één klik kunt toevoegen.
	const inCart = new Set(lines.map(function (line) { return line.id; }));
	const prijs = function (id) { return catalog[id].variants[0].price; };
	const isExtra = function (id) {
		const p = catalog[id];
		return p && losTeKoop(p) && p.variants.length === 1 && !inCart.has(id) && prijs(id) <= EXTRA_MAX
			&& !(p.set || []).some(function (deel) { return inCart.has(deel); });
	};
	const related = lines.flatMap(function (line) { return catalog[line.id].related; });
	const goedkoop = Object.keys(catalog).filter(isExtra).sort(function (a, b) { return prijs(a) - prijs(b); });
	const extras = v || !lines.length ? [] : Array.from(new Set(related.concat(goedkoop))).filter(isExtra).slice(0, MAX_EXTRAS);
	suggestEl.hidden = !extras.length;
	el('cart-suggest-list').innerHTML = extras.map(function (id) {
		const p = catalog[id];
		return '<li class="cart-tip"><img src="' + root + esc(p.image) + '" alt="" width="48" height="60" loading="lazy">'
			+ '<p><strong><a href="' + root + esc(p.url) + '">' + esc(p.name) + '</a></strong></p>'
			+ '<button type="button" class="cart-tip-knop" data-add="' + esc(id) + '" data-variant="' + esc(p.variants[0].id) + '" data-source="suggestie" aria-label="' + esc(p.name) + ' toevoegen, ' + euro(prijs(id)) + '">+ ' + euro(prijs(id)) + '</button></li>';
	}).join('');
}

/* ---------- Het balkje onderin ---------- */

// Op een telefoon vult de winkelwagen het hele scherm. Voeg je iets toe vanuit een lijst, dan blijf je daarom in de lijst en
// meldt dit balkje het, met een knop naar de wagen. Hetzelfde balkje zegt op elk scherm dat je wagen nog klaarstaat als je
// terugkomt. Een schermlezer leest de melding voor; het balkje wacht zolang je het aanwijst of de focus erin staat.
const balk = document.createElement('div');
balk.className = 'wagen-balk';
balk.hidden = true;
const gelezen = document.createElement('p');
gelezen.className = 'sr-only';
gelezen.setAttribute('role', 'status');
let balkWekker = 0;
function sluitBalk() {
	clearTimeout(balkWekker);
	balk.hidden = true;
	gelezen.textContent = '';
}
function wachtBalk(ms) {
	clearTimeout(balkWekker);
	balkWekker = setTimeout(sluitBalk, ms);
}
function toonBalk(o) {
	balk.innerHTML = '<img src="' + root + esc(o.beeld) + '" alt="" width="44" height="55">'
		+ '<p><strong>' + esc(o.kop) + '</strong><span>' + esc(o.tekst) + '</span></p>'
		+ '<button type="button" class="wagen-balk-knop" data-balk-open>Bekijk wagen</button>'
		+ (o.sluitbaar ? '<button type="button" class="wagen-balk-sluit" data-balk-sluit aria-label="Melding sluiten">✕</button>' : '');
	balk.hidden = false;
	wachtEven('.wagen-balk');
	gelezen.textContent = '';
	setTimeout(function () { gelezen.textContent = o.kop + '. ' + o.tekst + '.'; }, 50); // ook als de tekst dezelfde is als net
	wachtBalk(o.duur);
}
function initBalk() {
	document.body.append(gelezen, balk);
	['pointerenter', 'focusin'].forEach(function (soort) { balk.addEventListener(soort, function () { clearTimeout(balkWekker); }); });
	['pointerleave', 'focusout'].forEach(function (soort) { balk.addEventListener(soort, function () { if (!balk.hidden) wachtBalk(3000); }); });
	balk.addEventListener('click', function (event) {
		// Na het sluiten van de wagen moet de focus ergens heen, en dit balkje is dan weg: neem de winkelwagenknop
		if (event.target.closest('[data-balk-open]')) { sluitBalk(); toggle.focus({ preventScroll: true }); openCart(); }
		else if (event.target.closest('[data-balk-sluit]')) sluitBalk();
	});
}

// Komt iemand terug met iets in de winkelwagen (de browser bewaart hem), dan één keer per bezoek een rustige melding.
// Alleen bij de eerste pagina van een bezoek: wie tijdens het bezoek zelf iets toevoegt, krijgt hem niet.
const TERUG_KEY = 'jd-wagen-bezoek';
function initTerugkeer() {
	let nieuwBezoek = false;
	try {
		nieuwBezoek = !sessionStorage.getItem(TERUG_KEY);
		sessionStorage.setItem(TERUG_KEY, '1');
	} catch (e) { return; }
	const pagina = document.body.dataset.page;
	if (!nieuwBezoek || !cart.count() || pagina === 'checkout' || pagina === 'thanks') return;
	toonBalk({ beeld: cart.getLines()[0].image, kop: 'Je wagen staat nog klaar', tekst: stuks(cart.count()), sluitbaar: true, duur: 12000 });
}

/* ---------- Openen, sluiten en toevoegen ---------- */

// Op een telefoon vult de wagen het hele scherm en voelt hij als een eigen pagina, dus daar sluit de terugknop hem. Bij het
// openen komt er daarom een stap in de geschiedenis bij, net als bij de grote foto (lightbox.js); bij sluiten gaat die weg.
let keertTerug = false; // history.back() is onderweg
function inGeschiedenis() { return Boolean(history.state && history.state.wagen); }
function stapErbij() {
	if (telefoon.matches && !inGeschiedenis()) history.pushState(Object.assign({}, history.state, { wagen: true }), '');
}
function stapEraf() {
	if (keertTerug || !inGeschiedenis()) return;
	keertTerug = true;
	history.back();
}
function initTerugknop() {
	window.addEventListener('popstate', function () {
		if (keertTerug) {
			keertTerug = false;
			if (isOpen(sidebar)) stapErbij(); // intussen alweer geopend
		} else if (!inGeschiedenis()) closeCart();
		if (!wijzig) wisRegelNr(); // het wijzigen kan voorbij zijn gegaan terwijl de wagen openstond
	});
	// Terug van een pagina die je vanuit de wagen opende (Afrekenen, een product): de wagen staat weer open
	const reis = performance.getEntriesByType('navigation')[0];
	if (inGeschiedenis() && telefoon.matches && cart.count() && reis && reis.type === 'back_forward') openCart();
}

export function openCart() {
	mistGetoond = true;
	cart.mistGezien();
	sluitBalk();
	wachtEven('#cart-sidebar, #cart-overlay');
	stapErbij();
	overlay.setAttribute('aria-hidden', 'false');
	toggle.setAttribute('aria-expanded', 'true');
	openDialog(sidebar, {
		onClose: function () {
			overlay.setAttribute('aria-hidden', 'true');
			toggle.setAttribute('aria-expanded', 'false');
			wisMelding();
			highlightKeys = new Set();
			stapEraf();
		}
	});
}

export function closeCart() {
	closeDialog(sidebar);
}

// "Wijzig" in de wagen opent de productpagina met ?regel=2: dan past de koopknop die regel aan in plaats van er een bij te
// leggen. In het adres staat alleen het nummer, nooit wat je typte. Geeft de regel terug ({ variant, text }) of null; zet
// er een functie "klaar" in om te horen dat het wijzigen voorbij is (product.js, keychain.js).
let wijzig = null;
export function teWijzigen(id) {
	const nr = Number(new URLSearchParams(location.search).get('regel'));
	wijzig = nr ? cart.regelNr(nr, id) : null;
	if (!wijzig) wisRegelNr();
	return wijzig;
}
function wisRegelNr() {
	const vraag = new URLSearchParams(location.search);
	if (!vraag.has('regel')) return;
	vraag.delete('regel');
	const rest = vraag.toString();
	history.replaceState(history.state, '', location.pathname + (rest ? '?' + rest : '') + location.hash);
}
function stopWijzigen() {
	const klaar = wijzig.klaar;
	wijzig = null;
	wisRegelNr();
	if (klaar) klaar();
}
function bewaarWijziging(variantId, text) {
	const key = cart.wissel(wijzig.key, variantId, text);
	if (!key) return false;
	if (wijzig) stopWijzigen(); // veranderde de sleutel, dan deed render() dit al
	toonMelding(lijn(key).name + ' aangepast');
	licht(key, false);
	openCart();
	return true;
}

// Toevoegen met meteen feedback. De wagen gaat open met de nieuwe regel in beeld; op een telefoon komt vanuit een lijst
// het balkje onderin, zodat je verder kunt kiezen.
// text: de persoonlijke tekst bij producten die je zelf ontwerpt (bv. de straatnaam-sleutelhanger); knop: de knop op een kaart
export function addAndShow(id, variantId, source, text, knop) {
	if (wijzig && wijzig.id === id && bewaarWijziging(variantId, text)) return;
	const key = cart.add(id, variantId, 1, text);
	if (!key) return;
	const added = lijn(key);
	track('add_to_cart', { source: source || 'product', ecommerce: { currency: 'EUR', value: added.price, items: trackItems([Object.assign({}, added, { qty: 1 })]) } });

	toggle.classList.remove('is-bumped');
	void toggle.offsetWidth; // herstart de animatie
	toggle.classList.add('is-bumped');

	// Ging er iets uit je oude wagen dat niet meer te koop is, dan gaat de wagen toch open: daar staat dat erbij
	if (knop && telefoon.matches && !isOpen(sidebar) && !(cart.mist() && !mistGetoond)) {
		toonBalk({
			beeld: added.image,
			kop: added.name + ' toegevoegd' + (added.qty > 1 ? ' (' + added.qty + ' stuks)' : ''),
			tekst: bezorg.tekort() ? 'Verzenden kan vanaf ' + euro(bezorg.minimum) : stuks(cart.count()) + ' in je wagen',
			duur: 6000
		});
		// Het vinkje op de knop van de kaart: hier zit hij in
		knop.classList.add('is-klaar');
		setTimeout(function () { knop.classList.remove('is-klaar'); }, 2000);
		return;
	}
	const wasOpen = isOpen(sidebar);
	toonMelding(added.name + ' toegevoegd');
	licht(key, wasOpen);
	if (wasOpen) wachtEven(NA_VOORSTEL); else openCart();
}
// Na een toegevoegd of omgeruild voorstel staat er een ander voorstel op die plek
const NA_VOORSTEL = '[data-add], [data-tip], [data-ongedaan]';

// De rand van "net toegevoegd" om een regel, en die regel in beeld. focus: ook de focus erheen, want de knop waar je op
// drukte is na het hertekenen weg.
function licht(key, focus) {
	highlightKeys = new Set([key]);
	render();
	const regel = regelEl(key);
	if (!regel) return;
	regel.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
	if (focus) regel.querySelector('h3 a').focus({ preventScroll: true });
}

// Meerdere tegelijk in de wagen, met de meting erbij (zonder de zijbalk te openen): geeft de nieuwe regels terug.
// De samensteller gebruikt dit voor "Bestellen" en gaat daarna meteen naar afrekenen (10-12-2026).
export function addMany(lijst, source) {
	const keys = cart.addMany(lijst);
	if (!keys.length) return keys;
	const items = lijst.map(function (x) {
		const p = catalog[x.id];
		const v = p.variants.find(function (y) { return y.id === x.variant; }) || p.variants[0];
		return { item_id: x.id, item_name: p.name, price: v.price, quantity: 1 };
	});
	track('add_to_cart', { source: source || 'samensteller', ecommerce: { currency: 'EUR', value: Math.round(items.reduce(function (s, i) { return s + i.price * 100; }, 0)) / 100, items: items } });
	return keys;
}

export function initCartUi() {
	if (!sidebar) return;
	cart.subscribe(render);
	bezorg.subscribe(render);
	render();
	initBalk();
	initTerugkeer();
	initTerugknop();

	// Met de terugknop zet de browser de pagina terug zoals hij was: lees dan opnieuw wat er intussen in de wagen ligt. Soms
	// zet hij alleen de rondjes van verzenden en ophalen terug: teken de wagen daarom altijd opnieuw.
	window.addEventListener('pageshow', function (event) {
		if (event.persisted) {
			bezorg.herlees();
			cart.herlees();
		}
		render();
		if (!isOpen(sidebar)) stapEraf(); // na verversen: anders doet de terugknop één keer niets
	});

	toggle.addEventListener('click', openCart);
	overlay.addEventListener('click', closeCart);
	sluitKnop.addEventListener('click', closeCart);
	document.querySelectorAll('[data-open-cart]').forEach(function (button) { button.addEventListener('click', openCart); });
	// 'click' en niet 'change': zet de browser het rondje zelf al goed, dan komt er geen 'change'. De pijltjes geven ook een klik
	keuzes.forEach(function (keuze) { keuze.addEventListener('click', function () { bezorg.kies(keuze.value); }); });
	// Ben je al aan het afronden, dan sluit de knop de wagen: je bent er al
	if (document.body.dataset.page === 'checkout') el('cart-checkout').addEventListener('click', function (event) { event.preventDefault(); closeCart(); });

	// Een regel weg, met "Ongedaan maken" erbij: het kruisje, en de min bij één stuk
	function haalWeg(line) {
		highlightKeys = new Set(); // de rand van "net toegevoegd" hoort niet meer bij deze melding
		const weg = cart.take(line.key);
		toonMelding(line.name + ' is verwijderd.', { doe: function () { return cart.putBack(weg); } });
		wachtEven('.cart-item button, [data-ongedaan]'); // de volgende regel schuift onder je vinger
		sluitKnop.focus();
	}
	itemsEl.addEventListener('click', function (event) {
		const item = event.target.closest('.cart-item');
		const line = item && lijn(item.dataset.key);
		if (!line) return;
		const qtyBtn = event.target.closest('[data-qty]');
		if (event.target.closest('[data-remove]') || (qtyBtn && line.qty + Number(qtyBtn.dataset.qty) < 1)) { haalWeg(line); return; }
		if (!qtyBtn) return;
		if (terugdraaien && terugdraaien.heel) wisMelding();
		cart.setQty(line.key, line.qty + Number(qtyBtn.dataset.qty));
		// Na het hertekenen de focus op dezelfde knop houden
		const again = regelEl(line.key);
		((again && again.querySelector('[data-qty="' + qtyBtn.dataset.qty + '"]')) || sluitKnop).focus();
		const nu = lijn(line.key).qty;
		aantalEl.textContent = line.name + ': ' + nu + (nu === 1 ? ' stuk' : ' stuks');
	});

	// Het voorstel aannemen: de set in plaats van de losse onderdelen, of de wifi-lamp in plaats van de LED-lamp
	tipEl.addEventListener('click', function (event) {
		const knop = event.target.closest('[data-tip]');
		if (!knop || !nuVoorstel) return;
		const v = nuVoorstel;
		const eerder = cart.kopie();
		const terug = { heel: true, doe: function () { cart.herstel(eerder); return ''; } };
		const key = v.set ? cart.ruilVoorSet(v.set) : cart.wissel(v.lamp.key, 'wifi');
		if (!key) return;
		const line = lijn(key);
		track('wagen_voorstel', { soort: v.set ? 'set' : 'wifi' });
		toonMelding(v.set ? 'Omgeruild voor de ' + line.name + '.' : 'Je ' + line.name + ' krijgt de wifi-lamp.', terug);
		licht(key, true);
		wachtEven(NA_VOORSTEL);
	});

	// "Ongedaan maken" na het kruisje (audit 28-11-2026: het kruisje haalde een regel meteen en voorgoed weg) en na omruilen
	addedEl.addEventListener('click', function (event) {
		if (!event.target.closest('[data-ongedaan]') || !terugdraaien) return;
		const key = terugdraaien.doe();
		wisMelding();
		if (!key) { highlightKeys = new Set(); render(); sluitKnop.focus(); return; }
		licht(key, false);
		const regel = regelEl(key);
		((regel && regel.querySelector('[data-remove]')) || sluitKnop).focus();
	});

	// "In winkelwagen"-knoppen op productkaarten (overal op de site) en de voorstellen in de wagen zelf. Een dubbele tik op
	// dezelfde knop is één keer toevoegen.
	let laatste = null;
	let laatsteTijd = 0;
	document.addEventListener('click', function (event) {
		const button = event.target.closest('[data-add]');
		if (!button || (button === laatste && performance.now() - laatsteTijd < 500)) return;
		laatste = button;
		laatsteTijd = performance.now();
		addAndShow(button.dataset.add, button.dataset.variant, button.dataset.source || 'kaart', '', sidebar.contains(button) ? null : button);
	});
}
