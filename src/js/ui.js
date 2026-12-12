// Algemene interface: mobiel menu, seizoensmelding en subtiele scroll-animaties.
import { prefersReducedMotion } from './util.js';

// Het menu onder 900px is een modale <dialog> (src/partials/header.html). showModal() maakt de rest van de pagina inert
// en Escape sluit hem; daarna staat de focus weer op de menuknop. De sluitknop staat op dezelfde plek als de menuknop en
// krijgt bij openen de focus, zodat nog een keer Enter het menu weer dichtdoet. Een link kiezen sluit het menu meteen
// (zonder animatie), zodat de paginaovergang (transition.js) er niet achter valt.
function initNav() {
	const toggle = document.querySelector('.nav-toggle');
	const menu = document.getElementById('site-menu');
	if (!toggle || !menu || typeof menu.showModal !== 'function') return;
	const sluitKnop = menu.querySelector('.menu-sluit');
	const mobiel = window.matchMedia('(max-width: 56.25em)') // gelijk aan header.css (900px bij de gewone letter);

	function sluit(direct) {
		if (!menu.open) return;
		menu.classList.toggle('is-direct', direct);
		menu.close();
	}

	toggle.addEventListener('click', function () {
		if (menu.open) return;
		menu.classList.remove('is-direct');
		menu.showModal();
		toggle.setAttribute('aria-expanded', 'true');
		if (sluitKnop) sluitKnop.focus();
	});
	if (sluitKnop) sluitKnop.addEventListener('click', function () { sluit(false); });
	menu.addEventListener('click', function (event) { if (event.target.closest('a')) sluit(true); });
	menu.addEventListener('close', function () {
		toggle.setAttribute('aria-expanded', 'false');
		if (mobiel.matches) toggle.focus({ preventScroll: true });
	});
	// Breder dan 900px is er geen menuknop meer: dan gaat het menu dicht
	mobiel.addEventListener('change', function () { if (!mobiel.matches) sluit(true); });
}

// Uitklapmenu's (header.html, layout.js > uitklapmenus). Desktop: een paneel onder Branding, Digitaal, Tastbaar en
// Webshop. Met de muis opent het na 80 ms op de naam (meteen als er al een paneel open is, zodat je van het ene naar het
// andere kunt schuiven) en sluit het 250 ms nadat de muis weg is. Het pijltje achter de naam is een knop: klikken,
// tikken of Enter opent het paneel en het blijft dan open tot je nog eens op het pijltje drukt, ernaast klikt, Escape
// drukt (de focus gaat terug naar het pijltje) of met Tab het onderdeel verlaat. Een tik op de naam zelf gaat gewoon naar
// de pagina. Mobiel: de ronde knop naast een pijler klapt de lijst eronder uit of in.
function initSubmenus() {
	const items = Array.prototype.filter.call(document.querySelectorAll('.nav-item'), function (el) { return el.querySelector('.nav-sub'); });
	let open = null;

	function zet(item, aan) {
		item.classList.toggle('is-open', aan);
		item.querySelector('.nav-uit').setAttribute('aria-expanded', String(aan));
		if (aan) open = item;
		else if (open === item) open = null;
	}
	function opent(item, via) {
		if (open && open !== item) zet(open, false);
		item.dataset.via = via;
		zet(item, true);
	}

	items.forEach(function (item) {
		const knop = item.querySelector('.nav-uit');
		let klok = 0;
		item.addEventListener('pointerenter', function (event) {
			if (event.pointerType !== 'mouse') return;
			clearTimeout(klok);
			if (open === item) return;
			klok = setTimeout(function () { opent(item, 'muis'); }, open ? 0 : 80);
		});
		item.addEventListener('pointerleave', function (event) {
			if (event.pointerType !== 'mouse') return;
			clearTimeout(klok);
			if (open !== item || item.dataset.via !== 'muis') return;
			klok = setTimeout(function () { zet(item, false); }, 250);
		});
		knop.addEventListener('click', function () {
			clearTimeout(klok);
			// Al open door de muis: dan zet een klik hem vast in plaats van hem te sluiten
			if (open === item && item.dataset.via === 'muis') { item.dataset.via = 'knop'; return; }
			if (open === item) zet(item, false);
			else opent(item, 'knop');
		});
		item.addEventListener('focusout', function (event) {
			if (open === item && event.relatedTarget && !item.contains(event.relatedTarget)) zet(item, false);
		});
	});
	if (items.length) {
		document.addEventListener('click', function (event) {
			if (open && !open.contains(event.target)) zet(open, false);
		});
		document.addEventListener('keydown', function (event) {
			if (event.key !== 'Escape' || !open) return;
			const item = open;
			zet(item, false);
			if (item.contains(document.activeElement)) item.querySelector('.nav-uit').focus();
		});
	}

	document.querySelectorAll('.menu-uit').forEach(function (knop) {
		const lijst = document.getElementById(knop.getAttribute('aria-controls'));
		if (!lijst) return;
		knop.addEventListener('click', function () {
			const aan = knop.getAttribute('aria-expanded') !== 'true';
			knop.setAttribute('aria-expanded', String(aan));
			lijst.hidden = !aan;
		});
	});
}

function initReveal() {
	const elements = document.querySelectorAll('.section, .pdp-details, .pdp-related');
	if (prefersReducedMotion || !('IntersectionObserver' in window) || !elements.length) return;

	const observer = new IntersectionObserver(function (entries) {
		entries.forEach(function (entry) {
			if (!entry.isIntersecting) return;
			entry.target.classList.add('is-revealed');
			observer.unobserve(entry.target);
		});
	}, { threshold: 0.08, rootMargin: '0px 0px -40px 0px' });

	elements.forEach(function (el) {
		// Wat al in beeld staat hoeft niet in te faden
		if (el.getBoundingClientRect().top < window.innerHeight * 0.9) return;
		el.classList.add('reveal');
		observer.observe(el);
	});
}

// Seizoensmelding ("Op tijd voor Kerst? Bestel uiterlijk ..."). Eerlijke urgentie: de data komen uit
// site.json > deadlines, de melding verschijnt pas vanaf "showFrom" en verdwijnt vanzelf na "orderBefore".
// Bewust in de browser berekend: zo klopt hij ook als de site een tijd niet opnieuw is gebouwd.
function initDeadlines() {
	const now = new Date();
	const today = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0');
	document.querySelectorAll('[data-deadlines]').forEach(function (el) {
		let list = [];
		try { list = JSON.parse(el.dataset.deadlines); } catch (e) {}
		const active = list.find(function (d) { return today >= d.showFrom && today <= d.orderBefore; });
		if (!active) return;
		const date = new Date(active.orderBefore + 'T12:00:00').toLocaleDateString('nl-NL', { weekday: 'long', day: 'numeric', month: 'long' });
		el.textContent = 'Op tijd voor ' + active.occasion + '? Bestel uiterlijk ' + date + '.';
		el.hidden = false;
	});
}

// Tijdelijke meldingen met een einddatum (data-tot, bijvoorbeeld de kraam op een markt: src/templates/markt.js).
// De build laat ze na die datum weg; dit haalt ze ook weg als de site een tijd niet opnieuw is gebouwd.
function initTot() {
	const now = new Date();
	const today = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0');
	document.querySelectorAll('[data-tot]').forEach(function (el) {
		if (today > el.dataset.tot) el.remove();
	});
}

export function initUi() {
	initNav();
	initSubmenus();
	initReveal();
	initDeadlines();
	initTot();
}
