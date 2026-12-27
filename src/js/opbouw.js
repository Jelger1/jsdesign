// "Zo zit hij in elkaar" op de productpagina van een lamp (src/css/product.css, data/opbouw.json): je ziet eerst de hele lamp, en
// terwijl je scrolt gaat de kap eraf, komt de fitting los en gaat de voet open. Terugscrollen zet hem weer in elkaar.
// Bij de Helio Lamp zijn kap en voet één stuk (.is-een): daar komt de fitting er van boven uit en gaat het dopje eronder los.
// De browser doet het bewegen zelf (animation-timeline), hier worden alleen de losse delen klaargezet. Kan de browser dat niet, wil
// de bezoeker minder beweging of data besparen, of komt een deel niet binnen, dan blijft gewoon de foto met de losse delen staan.
import { prefersReducedMotion } from './util.js';

// Van achter naar voor. De voet staat er twee keer: de voorkant (.is-voor) loopt voor de fitting langs.
const LAGEN = [
	['grond-dicht', 'grond'], ['grond-open', 'grond', 'is-open'], ['bodem', 'bodem'],
	['voet-dicht', 'voet'], ['voet', 'voet', 'is-licht'], ['fitting', 'fitting'],
	['voet-dicht', 'voet', 'is-voor'], ['voet', 'voet', 'is-voor is-licht'], ['kap', 'kap']
];

export function initOpbouw() {
	const beeld = document.querySelector('[data-opbouw]');
	if (!beeld || prefersReducedMotion || !('IntersectionObserver' in window)) return;
	if (!(window.CSS && CSS.supports('animation-timeline', 'view()') && CSS.supports('timeline-scope', '--a'))) return;
	if (navigator.connection && navigator.connection.saveData) return;

	// Een scherm van tevoren de delen ophalen
	const kijker = new IntersectionObserver(function (entries) {
		if (!entries[entries.length - 1].isIntersecting) return;
		kijker.disconnect();
		zetKlaar(beeld);
	}, { rootMargin: '100% 0px' });
	kijker.observe(beeld);
}

function zetKlaar(beeld) {
	const m = JSON.parse(beeld.dataset.opbouw);
	const een = !m.plek.kap;
	beeld.classList.toggle('is-een', een);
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
	Promise.all(klaar).then(function () {
		// Pas wisselen als het beeld niet te zien is, zodat er niets verspringt onder je ogen
		const kijker = new IntersectionObserver(function (entries) {
			if (entries[entries.length - 1].isIntersecting) return;
			kijker.disconnect();
			beeld.appendChild(vak);
			beeld.classList.add('is-los');
		});
		kijker.observe(beeld);
	}, function () { /* een deel kwam niet binnen: de foto blijft staan */ });
}
