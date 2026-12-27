// Het lichtmoment op de home (src/templates/licht.js, src/css/licht.css). In de HTML staat de lamp aan. Staat het blok bij het
// laden nog onder de vouw, dan gaat het licht uit en, als de kap goed in beeld is, een keer vanzelf aan. Daarna is de schakelaar
// van de bezoeker; een klik op de foto doet hetzelfde. Wie de schakelaar eerder gebruikt, houdt zijn eigen stand.
// Bij minder beweging gebeurt er niets vanzelf: de lamp staat aan, en de schakelaar werkt zonder overgang.
// De schakelaar komt er pas als beide foto's er zijn: anders wissel je naar een lege plek.
import { onderBedekt, prefersReducedMotion } from './util.js';

const NET_AAN = 700; // ms: tik je op de schakelaar terwijl de lamp net vanzelf aangaat, dan wilde je hem aan en blijft hij aan

export function initLicht() {
	const vak = document.querySelector('[data-licht]');
	if (!vak) return;
	const knop = vak.querySelector('[data-licht-knop]');
	const foto = vak.querySelector('[data-licht-foto]');
	const punt = vak.querySelector('[data-licht-punt]'); // het midden van de kap
	const fotoAan = foto.querySelector('.licht-aan img');
	const fotoUit = foto.querySelector('.licht-uit img');
	const teksten = [fotoAan.alt, vak.dataset.altUit]; // de beschrijving hoort bij de foto die je ziet
	let zelf = false; // heeft de bezoeker de schakelaar gebruikt?
	let vanzelf = 0; // wanneer de lamp vanzelf aanging

	function zet(aan) {
		vak.classList.toggle('is-uit', !aan);
		knop.setAttribute('aria-checked', aan ? 'true' : 'false');
		fotoAan.alt = aan ? teksten[0] : '';
		fotoUit.alt = aan ? '' : teksten[1];
	}
	function schakel() {
		zelf = true;
		if (vanzelf && performance.now() - vanzelf < NET_AAN) return;
		zet(vak.classList.contains('is-uit'));
	}
	const fotos = Promise.all([fotoAan, fotoUit].map(geladen));
	fotos.then(function () {
		knop.hidden = false;
		knop.addEventListener('click', schakel);
		foto.classList.add('is-knop');
		foto.addEventListener('click', function (e) { if (e.target.tagName === 'IMG') schakel(); });
	}, function () { if (!fotoAan.naturalWidth) geladen(fotoUit).then(function () { zet(false); }, function () {}); }); // alleen de dagfoto kwam binnen

	if (prefersReducedMotion || !('IntersectionObserver' in window)) return;
	// Terug met de browser: de lamp brandde al
	const nav = performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
	if (nav && nav.type === 'back_forward') return;
	const onderDeVouw = function () { return punt.getBoundingClientRect().top > window.innerHeight; };
	if (!onderDeVouw()) return;

	// Pas uit als beide foto's er zijn, anders zie je een lichte muur zonder lamp
	fotos.then(function () {
		if (zelf || !onderDeVouw()) return;
		zet(false);
		// Breed op 60 procent van de schermhoogte, na een tel: dan staan lamp en schakelaar in beeld. Op een telefoon op 75 procent en
		// meteen: een veeg met je duim is zo een heel scherm verder, en dan was de lamp al voorbij voor hij brandde (de schemer is daar
		// ook korter, licht.css). Kom je van onderen, dan pas als de lamp een stuk onder de menubalk staat.
		const breed = window.matchMedia('(min-width: 800px)').matches;
		const onder = Math.round(Math.max(window.innerHeight * (breed ? 0.4 : 0.25), onderBedekt() + 40));
		const kijker = new IntersectionObserver(function (entries) {
			if (!entries[entries.length - 1].isIntersecting) return;
			kijker.disconnect();
			setTimeout(function () {
				if (zelf) return;
				vanzelf = performance.now();
				zet(true);
			}, breed ? 150 : 0);
		}, { rootMargin: '-20% 0px -' + onder + 'px 0px' });
		kijker.observe(punt);
	}, function () { /* een foto ontbreekt: de lamp blijft aan */ });
}

function geladen(img) {
	if (img.complete) return img.naturalWidth ? Promise.resolve() : Promise.reject();
	return new Promise(function (ja, nee) {
		img.addEventListener('load', ja, { once: true });
		img.addEventListener('error', nee, { once: true });
	});
}
