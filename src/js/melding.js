// De nieuwsbriefmelding linksonder (opmaak: layout.js > nieuwsbriefMelding, instellingen: site.json > nieuwsbriefMelding).
// Hij verschijnt als iemand een tijdje actief rondkijkt: de seconden tellen alleen terwijl het tabblad in beeld is, en
// lopen door over pagina's heen (sessionStorage). Eén keer per bezoek, en nooit:
// - als je je al hebt aangemeld (nieuwsbrief.js onthoudt dat, ook via het formulier in de footer);
// - binnen pauzeDagen na "Nu niet" of het kruisje;
// - zolang er iets anders openstaat (cookiebanner, winkelwagen, menu, chat) of je aan het typen bent: dan wacht hij even;
// - op een pagina waar je iets in een formulier hebt gezet, ook als je net even niet typt (en op de pagina's met een
//   aanvraag- of contactformulier helemaal niet: site.json > nietOp);
// - op een productpagina, met iets in de winkelwagen of op een laag scherm: daar ligt hij over de prijs en de keuzes heen.
// Geen modal: de pagina blijft gewoon werken en de focus springt er niet heen. Escape sluit hem.
import { count } from './cart.js';
import { prefersReducedMotion, track } from './util.js';

const TIJD = 'jd-nb-tijd'; // sessionStorage: seconden actief op de site in dit bezoek
const GETOOND = 'jd-nb-getoond'; // sessionStorage: dit bezoek al getoond
const WEG = 'jd-nb-weg'; // localStorage: wanneer iemand "Nu niet" zei
export const AANGEMELD = 'jd-nb-aangemeld'; // localStorage: aangemeld via een van de formulieren
const DAG = 864e5;

// De opslag gaat als naam mee ('localStorage'): wie alle cookies en opslag blokkeert, krijgt al een fout bij het
// opvragen van window.localStorage. Dat moet dus ook binnen de try, anders stopt het hele script en doen de
// winkelwagen en de formulieren niets meer (25-12-2026).
function lees(opslag, sleutel) {
	try { return window[opslag].getItem(sleutel); } catch (e) { return null; }
}
function schrijf(opslag, sleutel, waarde) {
	try { window[opslag].setItem(sleutel, waarde); } catch (e) { /* privévenster of geblokkeerd: dan alleen dit bezoek */ }
}

// Staat er iets anders open, of is de bezoeker bezig? Dan nog niet.
function bezet() {
	if (window.innerHeight < 600 || document.body.dataset.page === 'product' || count() > 0) return true;
	if (document.body.classList.contains('is-locked')) return true; // winkelwagen, menu, filters, lightbox (dialog.js)
	if (document.querySelector('dialog[open], .cookie-banner:not([hidden]), .chat-knop[aria-expanded="true"]')) return true;
	const actief = document.activeElement;
	return Boolean(actief && actief.matches('input, textarea, select, [contenteditable="true"]'));
}

export function initMelding() {
	const melding = document.getElementById('nb-melding');
	if (!melding) return;
	if (lees('localStorage', AANGEMELD) || lees('sessionStorage', GETOOND)) return;
	const pauze = Number(melding.dataset.pauze || 30) * DAG;
	const weg = Number(lees('localStorage', WEG) || 0);
	if (weg && Date.now() - weg < pauze) return;

	const na = Number(melding.dataset.na || 45);
	let seconden = Number(lees('sessionStorage', TIJD) || 0);
	let klok = 0;
	let formulierBegonnen = false;
	document.addEventListener('input', function (event) { if (event.target.form) formulierBegonnen = true; });

	function toon() {
		clearInterval(klok);
		schrijf('sessionStorage', GETOOND, '1');
		melding.hidden = false;
		// Zoveel ruimte houdt de browser onderin vrij als je met Tab door de pagina gaat (pages.css), net als bij de cookiemelding
		document.documentElement.style.setProperty('--melding-hoogte', (melding.offsetHeight + 24) + 'px');
		// Het portret wordt geprint, net als de beelden op de site (brand.css > print-loopt)
		const foto = melding.querySelector('.nb-melding-foto');
		if (foto && !prefersReducedMotion) {
			const kop = document.createElement('span');
			kop.className = 'printkop';
			foto.classList.add('print-loopt');
			foto.appendChild(kop);
			setTimeout(function () { foto.classList.remove('print-loopt'); kop.remove(); }, 900);
		}
		requestAnimationFrame(function () { melding.classList.add('is-open'); });
		document.addEventListener('keydown', escape);
		track('nieuwsbrief_melding', { stap: 'getoond', na_seconden: seconden });
	}

	function sluit(nietMeer) {
		document.removeEventListener('keydown', escape);
		if (nietMeer) schrijf('localStorage', WEG, String(Date.now()));
		document.documentElement.style.removeProperty('--melding-hoogte');
		melding.classList.remove('is-open');
		melding.classList.add('is-weg');
		setTimeout(function () { melding.hidden = true; melding.classList.remove('is-weg'); }, prefersReducedMotion ? 0 : 260);
	}

	function escape(event) {
		// Niet als Escape eigenlijk voor iets anders is (een open menu of dialoog sluit dan eerst)
		if (event.key === 'Escape' && !document.querySelector('body.is-locked, dialog[open]')) sluit(true);
	}

	melding.addEventListener('click', function (event) {
		if (!event.target.closest('[data-melding-weg]')) return;
		track('nieuwsbrief_melding', { stap: 'weggeklikt' });
		sluit(true);
	});
	// Aangemeld via de melding: even het bedankje laten staan, dan weg
	melding.addEventListener('nieuwsbrief:aangemeld', function () { setTimeout(function () { sluit(false); }, 6000); });

	klok = setInterval(function () {
		if (document.visibilityState !== 'visible') return;
		seconden++;
		schrijf('sessionStorage', TIJD, String(seconden));
		if (seconden < na || formulierBegonnen || bezet()) return;
		if (lees('localStorage', AANGEMELD)) clearInterval(klok); // intussen aangemeld, bijvoorbeeld in de footer
		else toon();
	}, 1000);
}
