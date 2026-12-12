// De logoband op de home (src/templates/klanten.js, src/css/klanten.css). Dit script:
// - laat het spoor zonder einde naar links schuiven met requestAnimationFrame (ongeveer 40 px per seconde);
// - maakt de band versleepbaar met de muis (grab/grabbing) en met een vinger, en laat hem met een horizontale
//   trackpadveeg meebewegen; na loslaten loopt hij vanaf de nieuwe plek verder, met een zachte overgang in tempo;
// - remt rustig af tot stilstand zolang de muis erboven hangt of er iets in de band de focus heeft;
// - houdt een klik na het slepen tegen, zodat een link in de band niet per ongeluk opengaat;
// - legt op een scherm breder dan één rij extra kopieën aan, zodat er nooit een gat valt;
// - stopt helemaal zolang de band buiten beeld is.
// Met "minder beweging" staat de band stil (CSS) en doet dit script niets.
import { prefersReducedMotion } from './util.js';

const TEMPO = 40; // px per seconde
const OVERGANG = 3; // hoe snel het tempo naar het doel gaat (per seconde): na ~1 s is een veeg uitgelopen
const DREMPEL = 6; // px: pas daarna is het slepen, daaronder blijft het een klik
const MAX_VEEG = 2400; // px per seconde: zo hard mag een losgelaten veeg hooguit doorschieten

export function initKlanten() {
	const sectie = document.querySelector('[data-klanten]');
	if (!sectie || prefersReducedMotion) return;
	const band = sectie.querySelector('[data-klanten-band]');
	const spoor = sectie.querySelector('[data-klanten-spoor]');
	const rij = spoor && spoor.firstElementChild;
	if (!band || !rij) return;

	let breedte = 0; // één rij, met de ruimte erachter: zo ver schuift de lus voordat hij naadloos opnieuw begint
	let plek = 0; // hoe ver het spoor naar links staat, altijd tussen 0 en breedte
	let tempo = TEMPO; // huidig tempo in px per seconde (positief = naar links)
	let hover = false, focus = false, inBeeld = true, wielTot = 0;
	let frame = 0, vorige = 0;

	function zet() {
		if (breedte) plek = ((plek % breedte) + breedte) % breedte;
		spoor.style.transform = 'translate3d(' + (-plek).toFixed(2) + 'px,0,0)';
	}

	function meet() {
		const b = rij.getBoundingClientRect().width;
		if (!b) return;
		// Genoeg kopieën om de band plus één rij te vullen; alle kopieën zijn voor schermlezers verborgen
		const nodig = Math.ceil(band.clientWidth / b) + 1;
		while (spoor.children.length < nodig) {
			const kopie = rij.cloneNode(true);
			kopie.setAttribute('aria-hidden', 'true');
			kopie.querySelectorAll('img').forEach(function (img) { img.alt = ''; });
			kopie.querySelectorAll('a, button').forEach(function (el) { el.tabIndex = -1; });
			spoor.appendChild(kopie);
		}
		breedte = b;
		zet();
	}

	// --- De lus ---------------------------------------------------------------------------------------------------
	function stap(nu) {
		frame = 0;
		const dt = vorige ? Math.min((nu - vorige) / 1000, 0.05) : 0; // na een verborgen tabblad geen grote sprong
		vorige = nu;
		if (!sleep.actief) {
			const doel = hover || focus || nu < wielTot ? 0 : TEMPO;
			tempo += (doel - tempo) * Math.min(1, dt * OVERGANG);
			plek += tempo * dt;
			zet();
		}
		start();
	}
	function start() { if (!frame && inBeeld) frame = requestAnimationFrame(stap); }
	function stop() { if (frame) cancelAnimationFrame(frame); frame = 0; vorige = 0; }

	// --- Slepen met muis, vinger of pen ------------------------------------------------------------------------------
	const sleep = { actief: false, id: null, startX: 0, startPlek: 0, punten: [], geklikt: false };

	band.addEventListener('pointerdown', function (e) {
		if (e.pointerType === 'mouse' && e.button !== 0) return;
		sleep.id = e.pointerId;
		sleep.startX = e.clientX;
		sleep.startPlek = plek;
		sleep.punten = [{ x: e.clientX, t: e.timeStamp }];
		sleep.geklikt = false;
	});
	band.addEventListener('pointermove', function (e) {
		if (e.pointerId !== sleep.id) return;
		const dx = e.clientX - sleep.startX;
		if (!sleep.actief) {
			if (Math.abs(dx) < DREMPEL) return;
			sleep.actief = true;
			sleep.geklikt = true; // de klik die bij dit loslaten hoort, gaat niet door
			band.classList.add('is-slepen');
			try { band.setPointerCapture(e.pointerId); } catch (fout) { /* pointer al weg */ }
		}
		plek = sleep.startPlek - dx;
		zet();
		sleep.punten.push({ x: e.clientX, t: e.timeStamp });
		if (sleep.punten.length > 6) sleep.punten.shift();
	});
	function laatLos(e, metVaart) {
		if (e.pointerId !== sleep.id) return;
		sleep.id = null;
		if (!sleep.actief) return;
		sleep.actief = false;
		band.classList.remove('is-slepen');
		// De snelheid van de laatste beweging: daarmee schiet de band door en loopt hij geleidelijk over in het tempo
		const p = sleep.punten, eerste = p[0], laatste = p[p.length - 1];
		const duur = (laatste.t - eerste.t) / 1000;
		const vaart = metVaart && duur > 0 && e.timeStamp - laatste.t < 100 ? -(laatste.x - eerste.x) / duur : 0;
		tempo = Math.max(-MAX_VEEG, Math.min(MAX_VEEG, vaart));
		vorige = 0;
	}
	band.addEventListener('pointerup', function (e) { laatLos(e, true); });
	band.addEventListener('pointercancel', function (e) { laatLos(e, false); }); // de browser neemt het over (verticaal scrollen)
	band.addEventListener('lostpointercapture', function (e) { laatLos(e, true); });
	// Een klik direct na het slepen tegenhouden (vangfase: vóór een link of ander script)
	band.addEventListener('click', function (e) {
		if (!sleep.geklikt) return;
		sleep.geklikt = false;
		e.preventDefault();
		e.stopPropagation();
	}, true);
	band.addEventListener('dragstart', function (e) { e.preventDefault(); });

	// --- Trackpad: een horizontale veeg schuift de band mee; verticaal scrollen blijft van de pagina ------------------
	band.addEventListener('wheel', function (e) {
		const x = e.shiftKey && !e.deltaX ? e.deltaY : e.deltaX;
		if (!x || Math.abs(x) <= Math.abs(e.shiftKey ? 0 : e.deltaY)) return;
		e.preventDefault();
		plek += e.deltaMode === 1 ? x * 16 : x;
		tempo = 0;
		wielTot = e.timeStamp + 350; // even stil, daarna loopt hij zacht weer aan
		zet();
	}, { passive: false });

	// --- Afremmen bij muis erboven of focus erin ----------------------------------------------------------------------
	band.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') hover = true; });
	band.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') hover = false; });
	sectie.addEventListener('focusin', function () { focus = true; });
	sectie.addEventListener('focusout', function (e) { if (!sectie.contains(e.relatedTarget)) focus = false; });

	// --- Meten en starten ---------------------------------------------------------------------------------------------
	meet();
	// De logo's laden lui: meet opnieuw zodra ze er zijn, en bij een andere schermbreedte
	rij.querySelectorAll('img').forEach(function (img) { if (!img.complete) img.addEventListener('load', meet, { once: true }); });
	if ('ResizeObserver' in window) new ResizeObserver(meet).observe(band);

	if ('IntersectionObserver' in window) {
		new IntersectionObserver(function (items) {
			inBeeld = items[0].isIntersecting;
			if (inBeeld) start(); else stop();
		}).observe(band);
	}
	start();
}
