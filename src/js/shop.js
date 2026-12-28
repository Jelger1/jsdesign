// De productlijst (src/templates/lijst.js) op de webshop en de categoriepagina's: sorteren op prijs, en op de webshop ook
// filteren. De keuze staat in de URL (webshop.html?type=vaas&prijs=tot-15&sorteer=prijs-oplopend), zodat je een weergave
// kunt delen of als landingspagina voor een advertentie kunt gebruiken. Andere waarden in de URL (utm) blijven staan.
// Zonder keuze blijft de lijst precies zoals de build hem maakte: de volgorde uit shop.json, met de blokken ertussen.
import { prefersReducedMotion } from './util.js';

const GROEPEN = ['type', 'collectie', 'materiaal', 'prijs'];
const VELD = { type: 'type', collectie: 'collection', materiaal: 'material' };
const SORTEER = 'sorteer';

function init(sectie) {
	const raster = sectie.querySelector('.winkel-raster');
	if (!raster) return;
	const filters = JSON.parse(sectie.dataset.filters || '{}');
	const kaarten = Array.from(raster.querySelectorAll('.product-card'));
	const begin = Array.from(raster.children); // de volgorde van de build, met de blokken en de tegel achteraan
	const extra = begin.filter(function (el) { return kaarten.indexOf(el) === -1; });
	const keuze = sectie.querySelector('[data-sort]');
	const status = sectie.querySelector('[data-status]');
	const actief = sectie.querySelector('[data-active]');
	const leeg = sectie.querySelector('[data-empty]');
	const rij = sectie.querySelector('[data-rij]');
	const kop = document.querySelector('[data-shop-heading]');
	const eersteKop = kop ? kop.textContent : '';
	const eersteTitel = document.title;
	const zes = raster.classList.contains('winkel-raster--zes'); // zoals de build hem maakte
	let volgorde = begin;
	let stand = lees();

	// De keuze uit de URL. Een waarde die niet (meer) bestaat, telt niet mee
	function lees() {
		const params = new URLSearchParams(location.search);
		const uit = { sorteer: '' };
		GROEPEN.forEach(function (groep) {
			const bekend = filters[groep] || {};
			uit[groep] = (params.get(groep) || '').split(',').filter(function (w) { return Object.prototype.hasOwnProperty.call(bekend, w); });
		});
		const sorteer = params.get(SORTEER) || '';
		if (keuze && Array.from(keuze.options).some(function (o) { return o.value === sorteer; })) uit.sorteer = sorteer;
		return uit;
	}

	function gekozen() {
		return GROEPEN.flatMap(function (groep) { return stand[groep].map(function (waarde) { return { groep: groep, waarde: waarde }; }); });
	}

	function past(kaart) {
		return GROEPEN.every(function (groep) {
			if (!stand[groep].length) return true;
			if (groep !== 'prijs') return stand[groep].indexOf(kaart.dataset[VELD[groep]]) !== -1;
			if (kaart.dataset.price == null) return false;
			const prijs = Number(kaart.dataset.price);
			return stand.prijs.some(function (id) {
				const grens = filters.prijs[id];
				return (grens.min == null || prijs >= grens.min) && (grens.max == null || prijs < grens.max);
			});
		});
	}

	function gesorteerd() {
		const plek = function (a, b) { return Number(a.dataset.index) - Number(b.dataset.index); };
		// Zonder prijs (een lightbox op aanvraag) komt een product bij sorteren altijd achteraan
		const prijs = function (kaart, zonder) { return kaart.dataset.price == null ? zonder : Number(kaart.dataset.price); };
		return kaarten.slice().sort(function (a, b) {
			if (stand.sorteer === 'prijs-oplopend') return prijs(a, Infinity) - prijs(b, Infinity) || plek(a, b);
			if (stand.sorteer === 'prijs-aflopend') return prijs(b, -1) - prijs(a, -1) || plek(a, b);
			return plek(a, b);
		}).concat(extra);
	}

	function toon(beweeg) {
		const filter = gekozen();
		const standaard = !filter.length && !stand.sorteer;
		let zichtbaar = 0;
		kaarten.forEach(function (kaart) {
			// Een product met een eigen blok staat zonder filter alleen in dat blok; daarna is het een gewone kaart
			const erbij = standaard ? !('dubbel' in kaart.dataset) : past(kaart);
			kaart.hidden = !erbij;
			if (past(kaart)) zichtbaar++;
		});
		extra.forEach(function (el) { el.hidden = !standaard; });
		const nieuw = standaard ? begin : gesorteerd();
		if (nieuw.some(function (el, i) { return el !== volgorde[i]; })) raster.append.apply(raster, nieuw);
		volgorde = nieuw;
		raster.hidden = zichtbaar === 0;
		raster.classList.toggle('winkel-raster--zes', standaard ? zes : zichtbaar === 6); // zes op één rij (lijst.js)
		if (leeg) leeg.hidden = zichtbaar !== 0;
		if (beweeg && !prefersReducedMotion && raster.animate) raster.animate([{ opacity: 0.25 }, { opacity: 1 }], { duration: 200, easing: 'ease-out' });

		toonKeuze(filter, zichtbaar);
		if (keuze) keuze.value = stand.sorteer;
		if (status && (beweeg || status.textContent)) {
			const tekst = zichtbaar + (zichtbaar === 1 ? ' product' : ' producten') + (stand.sorteer ? ', gesorteerd op ' + keuze.selectedOptions[0].textContent.toLowerCase() : '');
			if (status.textContent !== tekst) status.textContent = tekst;
		}
	}

	// Welke knop hoort bij de keuze? Hoort er geen knop bij (een link uit een advertentie met twee filters), dan staat
	// de keuze in woorden boven de producten, met "Toon alles" erachter.
	function toonKeuze(filter, zichtbaar) {
		if (!sectie.dataset.filters) return;
		const code = filter.length === 1 ? filter[0].groep + ':' + filter[0].waarde : (filter.length ? null : '');
		let knop = null;
		rij.querySelectorAll('[data-knop]').forEach(function (a) {
			const hier = a.dataset.knop === code;
			if (hier) { a.setAttribute('aria-current', code ? 'true' : 'page'); knop = a; } else a.removeAttribute('aria-current');
		});
		inBeeld(knop);
		actief.hidden = Boolean(knop) || !zichtbaar;
		if (!knop) actief.querySelector('[data-active-tekst]').textContent = 'Je ziet: ' + filter.map(function (f) { return filters[f.groep][f.waarde].label; }).join(', ') + '.';
		// Eén soort gekozen: de kop en de paginatitel sluiten erop aan
		const soort = stand.type.length === 1 ? filters.type[stand.type[0]] : null;
		if (kop) kop.textContent = soort ? soort.kop : eersteKop;
		document.title = soort ? soort.label + ' | JelgersDesign webshop' : eersteTitel;
	}

	// Op een telefoon schuift de rij knoppen: zet de gekozen knop in beeld (alleen opzij, de pagina zelf blijft staan)
	function inBeeld(knop) {
		const spoor = rij && rij.parentElement;
		if (!knop || !spoor || spoor.scrollWidth <= spoor.clientWidth) return;
		const k = knop.getBoundingClientRect(), s = spoor.getBoundingClientRect();
		spoor.scrollLeft += k.left - s.left - (s.width - k.width) / 2;
	}

	function schrijf(nieuweStap) {
		const params = new URLSearchParams(location.search);
		GROEPEN.forEach(function (groep) {
			if (stand[groep].length) params.set(groep, stand[groep].join(','));
			else params.delete(groep);
		});
		if (stand.sorteer) params.set(SORTEER, stand.sorteer); else params.delete(SORTEER);
		const vraag = params.toString().replace(/%2C/g, ',');
		history[nieuweStap ? 'pushState' : 'replaceState'](null, '', location.pathname + (vraag ? '?' + vraag : ''));
	}

	// Naar het begin van de lijst, alleen als je daar al voorbij was
	function naarBegin() {
		const kaart = raster.getBoundingClientRect().top;
		if (kaart < rij.parentElement.getBoundingClientRect().bottom) sectie.scrollIntoView({ behavior: 'instant', block: 'start' });
	}

	toon(false);
	if (!sectie.dataset.filters) inBeeld(rij.querySelector('[aria-current]'));
	// Met de tab-toets langs de knoppen: een knop die half buiten de rij valt, schuift helemaal in beeld
	if (rij) {
		rij.addEventListener('focusin', function (event) {
			if (event.target.matches(':focus-visible')) inBeeld(event.target);
		});
	}

	if (keuze) {
		keuze.addEventListener('change', function () {
			stand.sorteer = keuze.value;
			schrijf(false);
			toon(true);
		});
	}
	if (!sectie.dataset.filters) return;

	// Een knop die op deze pagina iets filtert (Alles, Tot €15, Toon alles): zonder te herladen. De andere knoppen gaan
	// naar hun eigen pagina. De terugknop van de browser haalt een filter er weer af.
	sectie.addEventListener('click', function (event) {
		const link = event.target.closest('a[data-knop]');
		if (!link || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
		const url = new URL(link.href, location.href);
		if (url.pathname !== location.pathname) return;
		event.preventDefault();
		const params = url.searchParams;
		GROEPEN.forEach(function (groep) { stand[groep] = params.get(groep) ? params.get(groep).split(',') : []; });
		schrijf(true);
		toon(true);
		naarBegin();
		if (!rij.contains(link)) sectie.focus({ preventScroll: true }); // "Toon alles" verdwijnt na de klik
	});
	window.addEventListener('popstate', function () {
		stand = lees();
		toon(false);
	});
}

export function initShop() {
	document.querySelectorAll('[data-lijst]').forEach(init);
}
