import { metaGebeurtenis } from './meta.js';

export function esc(value) {
	return String(value == null ? '' : value)
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;');
}

export function euro(amount) {
	return '€' + Number(amount).toFixed(2).replace('.', ',');
}

export const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Een melding onder de verzendknop valt al snel buiten het scherm: wie de knop onderaan zijn scherm aantikt, ziet dan niet
// dat het gelukt is. Staat hij niet helemaal vrij in beeld, dan schuift de pagina net ver genoeg. De ruimte voor de vaste
// kop, de cookiemelding, de koopbalk en de chatknop telt mee (scroll-padding in styles.css en pages.css). Past hij niet in
// wat er overblijft (een klein scherm met de cookiemelding open), dan komt het begin in beeld.
export function toonInBeeld(element) {
	const html = getComputedStyle(document.documentElement);
	const ruimte = window.innerHeight - (parseFloat(html.scrollPaddingTop) || 0) - (parseFloat(html.scrollPaddingBottom) || 0);
	element.scrollIntoView({ block: element.offsetHeight > ruimte ? 'start' : 'nearest', behavior: prefersReducedMotion ? 'auto' : 'smooth' });
}

// Hoeveel er onderin over de pagina ligt (px): de koopbalk (product.js) en een open cookiemelding (consent.js). Op een telefoon is
// iets pas echt in beeld als het daarbovenuit komt. Lees dit op het moment zelf: bij het laden is de koopbalk er nog niet.
export function onderBedekt() {
	const stijl = document.documentElement.style;
	return ['--koopbalk-hoogte', '--cookie-hoogte'].reduce(function (som, naam) { return som + (parseFloat(stijl.getPropertyValue(naam)) || 0); }, 0);
}

// Verstuurt een formulier naar de Supabase-functie "formulier" (supabase/functions/formulier/index.ts).
// Die slaat het op en mailt een bevestiging naar de bezoeker en een overzicht naar mij.
// Geeft het antwoord terug ({ ok, id, ... }) of gooit een fout met een melding die je zo kunt tonen.
// De invultijd gaat mee (milliseconden sinds het laden van de pagina): robots versturen binnen een seconde, mensen niet.
const BACKEND = document.documentElement.dataset.backend || '';

// Na zoveel tijd zonder antwoord stopt het versturen, met een melding. Misschien is het wel aangekomen (dan is de
// bevestiging onderweg), dus eerst in de mail kijken voordat je het opnieuw probeert: anders kan er een dubbele
// bestelling ontstaan.
const TIJDSLIMIET = 25000;
const KIJK_EERST = 'Kijk eerst in je mail of de bevestiging binnen is; is die er niet, probeer het dan opnieuw.';
const TE_LANG = 'Het versturen duurt te lang. ' + KIJK_EERST;
const WEGGEVALLEN = 'De verbinding viel weg. ' + KIJK_EERST;
const GEEN_VERBINDING = 'Geen verbinding. Controleer je internet en probeer het opnieuw.';

export function verstuur(gegevens) {
	if (!BACKEND) return Promise.reject(new Error('Versturen lukt nu niet. Mail me gerust direct.'));
	const offline = navigator.onLine === false; // was er al geen internet, dan is er zeker niets verstuurd
	const stop = 'AbortController' in window ? new AbortController() : null;
	const wekker = stop ? setTimeout(function () { stop.abort(); }, TIJDSLIMIET) : 0;
	const afgebroken = function () { return Boolean(stop && stop.signal.aborted); };
	return fetch(BACKEND, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify(Object.assign({ pagina: location.href, duur: Math.round(performance.now()) }, gegevens)),
		signal: stop ? stop.signal : undefined
	}).catch(function () {
		// Viel het internet pas tijdens het versturen weg, dan kan een formulier (soort) net wel zijn aangekomen
		throw new Error(afgebroken() ? TE_LANG : (gegevens.soort && !offline ? WEGGEVALLEN : GEEN_VERBINDING));
	}).then(function (response) {
		return response.json().catch(function () {
			if (afgebroken()) throw new Error(TE_LANG);
			return {};
		}).then(function (antwoord) {
			if (!response.ok || !antwoord.ok) throw new Error(antwoord.fout || 'Er ging iets mis bij het versturen. Probeer het opnieuw.');
			return antwoord;
		});
	}).finally(function () { clearTimeout(wekker); });
}

// Zet een meetmoment klaar in de dataLayer, in de vorm die Google Tag Manager en GA4 verwachten (ecommerce-object).
// De site verstuurt zelf niets: tags in Tag Manager bepalen wat ermee gebeurt, binnen de toestemming (zie consent.js).
// Dezelfde meetmomenten gaan, omgezet, ook naar de Meta-pixel, maar alleen na toestemming voor marketing (meta.js).
export function track(event, params) {
	window.dataLayer = window.dataLayer || [];
	if (params && params.ecommerce) window.dataLayer.push({ ecommerce: null });
	window.dataLayer.push(Object.assign({ event: event }, params || {}));
	metaGebeurtenis(event, params);
}

// Winkelwagenregels -> GA4 "items". item_variant is alleen de vaste variant: de tekst die een klant zelf typt
// (naam op een sleutelhanger, kleurwens) gaat nooit naar Google. feed_id is het nummer uit de productfeed, voor Meta.
export function trackItems(lines) {
	return lines.map(function (line) {
		return { item_id: line.id, item_name: line.name, item_variant: line.variantLabel || undefined, price: line.price, quantity: line.qty, feed_id: line.feedId };
	});
}
