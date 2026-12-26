// De bon in de browser: wat je bestelt en wat het samen kost, bij het afrekenen en op de bedanktpagina. De opmaak staat in
// src/css/bon.css; de bon op de productpagina staat al in de HTML (src/templates/bon.js), die in de winkelwagen in
// src/partials/cart.html.
import { esc, euro } from './util.js';

const root = document.body.dataset.root || '';

export function stuks(n) {
	return n + (n === 1 ? ' artikel' : ' artikelen');
}

function rij(wat, bedrag, klasse) {
	return '<div class="bon-som' + (klasse ? ' ' + klasse : '') + '"><dt>' + wat + '</dt><dd>' + bedrag + '</dd></div>';
}

// lines: de regels uit de winkelwagen (cart.getLines). bestelling: { total, voordeel, korting, verzending, betalen }
// - total: de producten samen, al ná het setvoordeel (cart.total)
// - voordeel: { bedrag, uitleg } van de setprijs (cart.voordeel, bundel.js)
// - korting: { code, procent, bedrag } zoals de functie hem uitrekent
// - verzending: { label, bedrag } (regels.js > verzendKosten)
// - betalen: hoe je deze bestelling betaalt (regels.js > betaalUitleg); alleen waar dat er niet al naast staat
export function bonHtml(lines, bestelling) {
	const b = bestelling;
	const totaal = Math.round((b.total - (b.korting ? b.korting.bedrag : 0) + (b.verzending ? b.verzending.bedrag : 0)) * 100) / 100;

	return '<ul class="bon-regels">' + lines.map(function (line) {
		return '<li class="bon-regel">'
			+ '<img src="' + root + esc(line.image) + '" alt="" width="48" height="60" loading="lazy">'
			+ '<p class="bon-wat"><strong>' + esc(line.name) + '</strong>'
			+ (line.label ? '<small>' + esc(line.label) + '</small>' : '')
			+ (line.opMaat ? '<small>De foto is een voorbeeld</small>' : '')
			+ (line.qty > 1 ? '<small>' + line.qty + ' stuks</small>' : '') + '</p>'
			+ '<p class="bon-bedrag"><strong>' + euro(line.lineTotal) + '</strong></p>'
			+ '</li>';
	}).join('') + '</ul>'
		+ '<dl class="bon-sommen">'
		+ (b.voordeel && b.voordeel.bedrag ? rij(esc(b.voordeel.uitleg), '−' + euro(b.voordeel.bedrag), 'bon-som--min') : '')
		+ (b.korting ? rij('Korting ' + b.korting.procent + '% (' + esc(b.korting.code) + ')', '−' + euro(b.korting.bedrag), 'bon-som--min') : '')
		+ (b.verzending ? rij(esc(b.verzending.label), b.verzending.bedrag ? euro(b.verzending.bedrag) : 'gratis') : '')
		+ rij('Samen <small>incl. btw</small>', euro(totaal), 'bon-som--samen')
		+ '</dl>'

		+ (b.betalen ? '<p class="bon-noot"><strong>Zo betaal je.</strong> ' + esc(b.betalen) + '</p>' : '');
}
