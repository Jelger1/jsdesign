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

// Verstuurt een formulier naar de Supabase-functie "formulier" (supabase/functions/formulier/index.ts).
// Die slaat het op en mailt een bevestiging naar de bezoeker en een overzicht naar mij.
// Geeft het antwoord terug ({ ok, id, ... }) of gooit een fout met een melding die je zo kunt tonen.
// De invultijd gaat mee (milliseconden sinds het laden van de pagina): robots versturen binnen een seconde, mensen niet.
const BACKEND = document.documentElement.dataset.backend || '';

// Na zoveel tijd zonder antwoord stopt het versturen, met een melding. Misschien is het wel aangekomen (dan is de
// bevestiging onderweg), dus eerst in de mail kijken voordat je het opnieuw probeert: anders kan er een dubbele
// bestelling ontstaan.
const TIJDSLIMIET = 25000;
const TE_LANG = 'Het versturen duurt te lang. Kijk eerst in je mail of de bevestiging binnen is; is die er niet, probeer het dan opnieuw.';

export function verstuur(gegevens) {
	if (!BACKEND) return Promise.reject(new Error('Versturen lukt nu niet. Mail me gerust direct.'));
	const stop = 'AbortController' in window ? new AbortController() : null;
	const wekker = stop ? setTimeout(function () { stop.abort(); }, TIJDSLIMIET) : 0;
	const afgebroken = function () { return Boolean(stop && stop.signal.aborted); };
	return fetch(BACKEND, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify(Object.assign({ pagina: location.href, duur: Math.round(performance.now()) }, gegevens)),
		signal: stop ? stop.signal : undefined
	}).catch(function () {
		throw new Error(afgebroken() ? TE_LANG : 'Geen verbinding. Controleer je internet en probeer het opnieuw.');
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
// (naam op een sleutelhanger, kleurwens) gaat nooit naar Google.
export function trackItems(lines) {
	return lines.map(function (line) {
		return { item_id: line.id, item_name: line.name, item_variant: line.variantLabel || undefined, price: line.price, quantity: line.qty };
	});
}
