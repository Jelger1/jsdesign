// Algemene interface: mobiel menu, seizoensmelding en subtiele scroll-animaties.
import { prefersReducedMotion } from './util.js';

// Het menu onder 900px is een modale <dialog> (src/partials/header.html). showModal() maakt de rest van de pagina inert
// en Escape sluit hem; daarna staat de focus weer op de menuknop. De sluitknop staat op dezelfde plek als de menuknop en
// krijgt bij openen de focus, zodat nog een keer Enter het menu weer dichtdoet. Kies je een link, dan blijft het menu staan en
// licht die regel op tot de nieuwe pagina er is: anders zag je eerst de oude pagina terug, en leek je tik alleen het menu te
// sluiten. De foto bij Webshop laadt zodra de pagina klaar is, en anders bij de eerste aanraking van de menuknop: dan staat
// hij er als het menu opengaat. Tik je sneller dan dit script laadt, dan opent een nieuwe browser het menu zelf al
// (command="show-modal" in header.html); initNav neemt het dan over.
function initNav() {
	const toggle = document.querySelector('.nav-toggle');
	const menu = document.getElementById('site-menu');
	if (!toggle || !menu) return;
	// Een browser zonder <dialog> (iOS 15.3 en ouder): dan brengt de knop je naar dezelfde links onderaan de pagina
	if (typeof menu.showModal !== 'function') {
		toggle.addEventListener('click', function () { document.querySelector('.footer-grid').scrollIntoView(); });
		return;
	}
	const sluitKnop = menu.querySelector('.menu-sluit');
	const DUBBELTIK = 400; // ms
	// Zonder paginaovergang van de browser schuift transition.js een doek over de pagina. Dat zou achter het menu vallen, dus
	// dan gaat het menu wel meteen dicht
	const blijftStaan = 'CSSViewTransitionRule' in window || prefersReducedMotion;
	let gewisseld = -DUBBELTIK; // wanneer Menu of Sluit voor het laatst iets deed
	let gekozen = null; // de link waarop is getikt
	const mobiel = window.matchMedia('(max-width: 56.25em)') // gelijk aan header.css (900px bij de gewone letter);

	const foto = menu.querySelector('.menu-foto');
	function laadFoto() { if (foto && mobiel.matches) foto.loading = 'eager'; }
	toggle.addEventListener('pointerdown', laadFoto);
	window.addEventListener('load', function () { (window.requestIdleCallback || setTimeout)(laadFoto); });

	// De menuknop bijwerken zodra het menu dicht is. Niet alleen op 'close': vlak na het laden kan Chrome die gebeurtenis een
	// seconde uitstellen, en dan bleef de knop een kruis.
	function isDicht() {
		if (menu.open || toggle.getAttribute('aria-expanded') !== 'true') return;
		kies(null);
		toggle.setAttribute('aria-expanded', 'false');
		if (mobiel.matches) toggle.focus({ preventScroll: true });
	}
	function kies(link) {
		if (gekozen) gekozen.classList.remove('is-gekozen');
		gekozen = link;
		if (link) link.classList.add('is-gekozen');
	}
	function isOpen() {
		gewisseld = performance.now();
		toggle.setAttribute('aria-expanded', 'true');
		if (sluitKnop) sluitKnop.focus();
	}
	function sluit(direct) {
		if (!menu.open) return;
		menu.classList.toggle('is-direct', direct);
		menu.close();
		isDicht();
	}

	// Menu en Sluit liggen op precies dezelfde plek onder je vinger. De tweede tik van een dubbeltik zou het menu dus meteen
	// weer sluiten, of juist weer openen. Een klik met het toetsenbord heeft detail 0 en telt hier niet.
	function teSnel(event) { return event.detail > 0 && performance.now() - gewisseld < DUBBELTIK; }

	// preventDefault: vanaf hier doet dit script het, niet command="..." uit de HTML
	toggle.addEventListener('click', function (event) {
		event.preventDefault();
		if (menu.open || teSnel(event)) return;
		menu.classList.remove('is-direct');
		menu.showModal();
		isOpen();
	});
	if (menu.open) isOpen();
	if (sluitKnop) sluitKnop.addEventListener('click', function (event) {
		event.preventDefault();
		if (teSnel(event)) return;
		sluit(false);
		gewisseld = performance.now();
	});
	// Enter die je vasthoudt, klikt anders steeds opnieuw
	[toggle, sluitKnop].forEach(function (knop) {
		if (knop) knop.addEventListener('keydown', function (event) { if (event.repeat && event.key === 'Enter') event.preventDefault(); });
	});
	// De winkelwagen: eerst gaat het menu dicht (capture), dan pas doet die knop zijn werk. Een link: het menu blijft staan,
	// behalve als hij naar een plek op deze pagina gaat. Een nieuw tabblad (Ctrl of Shift) verandert hier niets.
	menu.addEventListener('click', function (event) {
		if (event.target.closest('[data-open-cart]')) { sluit(true); return; }
		const link = event.target.closest('a[href]');
		if (!link || event.ctrlKey || event.metaKey || event.shiftKey) return;
		const opDezePagina = link.hash && link.href.split('#')[0] === location.href.split('#')[0];
		if (blijftStaan && !opDezePagina) kies(link);
		else sluit(true);
	}, true);
	// De oude pagina verdwijnt: menu dicht, zodat je met de terugknop niet weer in het menu uitkomt
	window.addEventListener('pagehide', function () { sluit(true); });
	menu.addEventListener('close', isDicht);
	menu.addEventListener('cancel', function () { setTimeout(isDicht, 0); }); // Escape, en de terugknop van Android
	// Breder dan 900px is er geen menuknop meer: dan gaat het menu dicht
	mobiel.addEventListener('change', function () { if (!mobiel.matches) sluit(true); });
}

// Uitklapmenu's (header.html, layout.js > uitklapmenus). Desktop: een paneel onder Branding, Digitaal, Tastbaar en
// Webshop. Met de muis opent het na 80 ms op de naam (meteen als er al een paneel open is, zodat je van het ene naar het
// andere kunt schuiven) en sluit het 250 ms nadat de muis weg is. Het pijltje achter de naam is een knop: klikken,
// tikken of Enter opent het paneel en het blijft dan open tot je nog eens op het pijltje drukt, ernaast klikt, Escape
// drukt (de focus gaat terug naar het pijltje) of met Tab het onderdeel verlaat. Een tik op de naam zelf gaat gewoon naar
// de pagina. Het telefoonmenu heeft geen uitklapmenu's.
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

// Ging het laatste gebaar met een vinger of met het toetsenbord? Safari op de iPhone tekent de focusrand ook om "Sluit" als je
// het menu met je vinger opent (WebKit-fout 247416). Met .met-vinger laat styles.css die rand weg; met de eerste toets is hij terug.
function initInvoer() {
	const html = document.documentElement;
	document.addEventListener('pointerdown', function (event) { html.classList.toggle('met-vinger', event.pointerType === 'touch'); }, true);
	document.addEventListener('keydown', function () { html.classList.remove('met-vinger'); }, true);
}

export function initUi() {
	initInvoer();
	initNav();
	initSubmenus();
	initReveal();
	initDeadlines();
	initTot();
}
