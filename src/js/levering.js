// Verzenden of ophalen: één keuze voor de winkelwagen en het afrekenen samen. Ze staat bij de velden van het
// afrekenformulier in sessionStorage (zie privacy.html) en is weg na het versturen of als je het tabblad sluit.
import { verzend } from './catalog.js';
import * as cart from './cart.js';
import { verzendKosten } from './regels.js';

const VELDEN_KEY = 'jd-afrekenen';
const luisteraars = new Set();

// Wat de klant bij het afrekenen al invulde (checkout.js)
export function leesVelden() {
	try { return JSON.parse(sessionStorage.getItem(VELDEN_KEY)) || {}; } catch (e) { return {}; }
}
export function bewaarVelden(velden) {
	try { sessionStorage.setItem(VELDEN_KEY, JSON.stringify(Object.assign(leesVelden(), velden))); } catch (e) { /* geblokkeerd: dan alleen op deze pagina */ }
}
export function wisVelden() {
	try { sessionStorage.removeItem(VELDEN_KEY); } catch (e) { /* er stond niets */ }
}

let keuze = leesVelden().delivery === 'Ophalen' ? 'Ophalen' : 'Verzenden';

export const minimum = verzend.minimum;

// Wat er nog bij moet om te kunnen verzenden; 0 als het kan
export function tekort() {
	return Math.max(0, Math.round((minimum - cart.total()) * 100) / 100);
}

// Onder het minimum kan alleen ophalen. De eigen keuze blijft bewaard: komt er genoeg bij, dan geldt die weer.
export function levering() {
	return tekort() ? 'Ophalen' : keuze;
}

export function kies(waarde) {
	keuze = waarde === 'Ophalen' ? 'Ophalen' : 'Verzenden';
	bewaarVelden({ delivery: keuze });
	luisteraars.forEach(function (fn) { fn(); });
}

// Terug met de terugknop: de keuze kan intussen op een andere pagina veranderd zijn (cart-ui.js > pageshow)
export function herlees() {
	const bewaard = leesVelden().delivery;
	if (bewaard) keuze = bewaard === 'Ophalen' ? 'Ophalen' : 'Verzenden';
}

// { label, bedrag } voor wat er nu in de wagen ligt, of null als die leeg is
export function kosten(hoe) {
	return verzendKosten(cart.getLines(), hoe || levering(), verzend);
}

// Wat je alles bij elkaar betaalt: de producten, min een korting, plus verzenden
export function samen(korting) {
	const k = kosten();
	return Math.round((cart.total() - (korting ? korting.bedrag : 0) + (k ? k.bedrag : 0)) * 100) / 100;
}

export function subscribe(fn) {
	luisteraars.add(fn);
}
