// "Zo zit hij in elkaar" op de productpagina van een lamp (src/css/product.css, data/opbouw.json): je ziet eerst de hele lamp. Hij
// blijft midden in beeld staan, en scrol je door, dan gaat de kap eraf, komt de fitting los en gaat de voet open. Terugscrollen
// zet hem weer in elkaar.
// Bij de Helio Lamp zijn kap en voet één stuk (.is-een): daar komt de fitting er van boven uit en gaat het dopje eronder los.
// De browser doet het bewegen zelf (animation-timeline), hier worden alleen de losse delen klaargezet. Kan de browser dat niet, wil
// de bezoeker minder beweging of data besparen, of komt een deel niet binnen, dan blijft gewoon de foto met de losse delen staan.
import { prefersReducedMotion } from './util.js';

// Van achter naar voor. De voet staat er twee keer: de voorkant (.is-voor) loopt voor de fitting langs. Over de voet ligt de schaduw
// van de kap (.is-dicht), en die trekt weg als de kap omhoog gaat.
const LAGEN = [
	['grond-dicht', 'grond'], ['grond-open', 'grond', 'is-open'], ['bodem', 'bodem'],
	['voet', 'voet'], ['voet-dicht', 'voet', 'is-dicht'], ['fitting', 'fitting'],
	['voet', 'voet', 'is-voor'], ['voet-dicht', 'voet', 'is-voor is-dicht'], ['kap', 'kap']
];

export function initOpbouw() {
	const beeld = document.querySelector('[data-opbouw]');
	if (!beeld || prefersReducedMotion || !('IntersectionObserver' in window)) return;
	if (!(window.CSS && CSS.supports('animation-timeline', 'view()') && CSS.supports('timeline-scope', '--a'))) return;
	const blok = beeld.closest('.pdp-opbouw'); // de cijfers in de lijst doen mee
	if (navigator.connection && navigator.connection.saveData) return laatStaan(beeld, blok);
	pasBijCookie(blok);

	// Drie schermen van tevoren de delen ophalen (samen minder dan 100 kB), maar pas als de pagina zelf binnen is
	let klaar = false;
	let teLaat = false;
	const ophalen = new IntersectionObserver(function (entries) {
		if (!entries[entries.length - 1].isIntersecting) return;
		ophalen.disconnect();
		haalDelen(beeld, blok).then(function (vak) {
			klaar = true;
			if (teLaat) return;
			beeld.appendChild(vak);
			blok.classList.add('is-los');
		}, function () { teLaat = true; laatStaan(beeld, blok); });
	}, { rootMargin: '300% 0px' });
	if (document.readyState === 'complete') ophalen.observe(beeld);
	else window.addEventListener('load', function () { ophalen.observe(beeld); }, { once: true });

	// Is het beeld er bijna en zijn de delen er nog niet, dan blijft het bij de foto. Ben je er al (de pagina ververst midden in dit
	// blok), dan kan dat niet meer zonder dat de pagina verspringt: dan komen de delen er alsnog in, op de stand waar je bent.
	const nadert = new IntersectionObserver(function (entries) {
		if (!entries[entries.length - 1].isIntersecting) return;
		nadert.disconnect();
		if (!klaar && laatStaan(beeld, blok)) teLaat = true;
	}, { rootMargin: '0px 0px 5% 0px' });
	nadert.observe(beeld);
}

// Staat de cookiemelding nog open, dan is het beeld kleiner: zo past ook dan de hele lamp in beeld. Dat wisselt alleen zolang het blok
// nog lager op de pagina staat, dus nooit terwijl je kijkt.
function pasBijCookie(blok) {
	const pas = function () {
		if (blok.getBoundingClientRect().top < window.innerHeight) return;
		blok.style.setProperty('--cookie', document.documentElement.style.getPropertyValue('--cookie-hoogte') || '0px');
	};
	pas();
	window.addEventListener('cookiemelding', pas);
	new IntersectionObserver(pas).observe(blok); // de melding weggetikt terwijl je hier was: pas als je weer terug naar boven bent
}

// Gaat er niets uit elkaar, dan hoeft het beeld ook niet te blijven staan: het stuk pagina daarvoor (--weg) kan weg. Alleen zolang
// alles eronder nog buiten beeld is, anders verspringt de pagina.
function laatStaan(beeld, blok) {
	const kan = beeld.getBoundingClientRect().bottom >= window.innerHeight;
	if (kan) blok.style.setProperty('--weg', '0px');
	return kan;
}

function haalDelen(beeld, blok) {
	const m = JSON.parse(beeld.dataset.opbouw);
	const een = !m.plek.kap;
	blok.classList.toggle('is-een', een);
	const vak = document.createElement('div');
	vak.className = 'opbouw-lagen';
	vak.setAttribute('aria-hidden', 'true'); // de beschrijving staat bij de foto
	Object.keys(m.zak).forEach(function (deel) { beeld.style.setProperty('--zak-' + deel, m.zak[deel] + '%'); }); // ook voor de cijfers
	const klaar = LAGEN.filter(function (l) { return !een || !/^(kap|voet-dicht)$/.test(l[0]); }).map(function (l) {
		const laag = document.createElement('span');
		const img = new Image();
		laag.className = 'opbouw-' + l[1] + (l[2] ? ' ' + l[2] : '');
		img.alt = '';
		img.decoding = 'async';
		const p = m.plek[l[1]];
		if (p) img.style.cssText = 'left:' + p[0] + '%;top:' + p[1] + '%;width:' + p[2] + '%;height:' + p[3] + '%' + (/is-voor/.test(l[2]) ? ';clip-path:polygon(' + m.voor + ')' : '');
		img.src = m.map + l[0] + '.webp';
		laag.appendChild(img);
		vak.appendChild(laag);
		return img.decode();
	});
	return Promise.all(klaar).then(function () { return vak; });
}
