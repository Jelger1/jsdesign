// De logoband op de home (src/templates/klanten.js, src/css/klanten.css). De beweging zelf is CSS; dit script:
// - zet de pauzeknop aan (WCAG 2.2.2) en onthoudt de keuze tijdens het bezoek;
// - houdt het tempo gelijk op elk scherm (ongeveer 40 px per seconde) en schuift precies één rij op;
// - legt op een scherm breder dan één rij extra kopieën aan, zodat er nooit een gat valt;
// - zet de band stil zolang hij buiten beeld is.
// Met "minder beweging" staat de band stil (CSS) en doet dit script niets.
import { prefersReducedMotion } from './util.js';

const TEMPO = 40; // px per seconde
const SLEUTEL = 'klanten-pauze';

export function initKlanten() {
	const band = document.querySelector('[data-klanten]');
	if (!band || prefersReducedMotion) return;
	const spoor = band.querySelector('[data-klanten-spoor]');
	const knop = band.querySelector('[data-klanten-pauze]');
	const tekst = band.querySelector('[data-klanten-pauze-tekst]');
	const rij = spoor.firstElementChild;

	function zetPauze(stil) {
		band.toggleAttribute('data-gepauzeerd', stil);
		tekst.textContent = stil ? 'Afspelen' : 'Pauzeer';
		try { sessionStorage.setItem(SLEUTEL, stil ? '1' : '0'); } catch (e) { /* privévenster: dan alleen deze pagina */ }
	}
	let bewaard = null;
	try { bewaard = sessionStorage.getItem(SLEUTEL); } catch (e) { /* idem */ }
	zetPauze(bewaard === '1');
	knop.hidden = false;
	knop.addEventListener('click', function () { zetPauze(!band.hasAttribute('data-gepauzeerd')); });

	function meet() {
		const breedte = rij.getBoundingClientRect().width;
		if (!breedte) return;
		// Genoeg kopieën om de band plus één rij te vullen; alle kopieën zijn voor schermlezers verborgen
		const nodig = Math.ceil(band.clientWidth / breedte) + 1;
		while (spoor.children.length < nodig) {
			const kopie = rij.cloneNode(true);
			kopie.setAttribute('aria-hidden', 'true');
			kopie.querySelectorAll('img').forEach(function (img) { img.alt = ''; });
			spoor.appendChild(kopie);
		}
		spoor.style.setProperty('--verschuif', -breedte + 'px');
		spoor.style.setProperty('--duur', (breedte / TEMPO).toFixed(1) + 's');
	}
	meet();
	// De logo's laden lui: meet opnieuw zodra ze er zijn, en bij een andere schermbreedte
	rij.querySelectorAll('img').forEach(function (img) { if (!img.complete) img.addEventListener('load', meet, { once: true }); });
	if ('ResizeObserver' in window) new ResizeObserver(meet).observe(band);

	if ('IntersectionObserver' in window) {
		new IntersectionObserver(function (items) {
			band.toggleAttribute('data-buiten-beeld', !items[0].isIntersecting);
		}).observe(band);
	}
}
