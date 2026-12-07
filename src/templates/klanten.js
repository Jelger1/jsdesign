// De logoband op de home, direct onder de hero: de logo's van klanten (data/klanten.json) schuiven rustig en zonder
// einde langs. De rij staat er twee keer, zodat de lus naadloos is; de tweede is voor schermlezers verborgen. Een
// pauzeknop (WCAG 2.2.2: beweging van meer dan 5 seconden moet je kunnen stoppen) zet src/js/klanten.js aan; met de muis
// erboven staat de band ook stil. Met "minder beweging" staan de logo's stil naast elkaar (src/css/klanten.css).
const h = require('./helpers');

// Elk logo krijgt ongeveer dezelfde oppervlakte, zodat een breed woordmerk niet groter oogt dan een compact beeldmerk:
// hoogte = wortel(OPP / verhouding), binnen MIN en MAX. Op een telefoon schaalt de CSS alles kleiner.
const OPP = 5200;
const MIN = 22;
const MAX = 58; // een bijna vierkant logo (Deurenberg, het festival) mag hoger, anders wordt het te klein

function maat(logo) {
	const hoogte = Math.min(MAX, Math.max(MIN, Math.sqrt(OPP / logo.verhouding) * (logo.schaal || 1)));
	return { h: Math.round(hoogte), w: Math.round(hoogte * logo.verhouding) };
}

function rij(logos, verborgen) {
	return '<ul class="klanten-rij"' + (verborgen ? ' aria-hidden="true"' : '') + '>'
		+ logos.map(function (l) {
			const m = maat(l);
			return '<li><img src="assets/' + h.esc(l.logo) + '" width="' + m.w + '" height="' + m.h + '" style="--h:' + m.h + 'px"'
				+ ' alt="' + (verborgen ? '' : h.esc(l.naam)) + '" loading="lazy" decoding="async"></li>';
		}).join('')
		+ '</ul>';
}

function klantenBand(klanten) {
	if (!klanten || !klanten.logos || !klanten.logos.length) return '';
	return '<section class="klanten" aria-labelledby="klanten-kop" data-klanten>'
		+ '<div class="container klanten-boven">'
		// Geen "-titel" in het id: dit kleine label hoort niet bij de sectiekoppen die woord voor woord scherp worden
		+ '<h2 id="klanten-kop" class="klanten-kop">' + h.esc(klanten.kop) + '</h2>'
		+ '<button type="button" class="klanten-pauze" data-klanten-pauze hidden>'
		+ '<svg class="klanten-pauze-stop" viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><path d="M2 1h3v10H2zM7 1h3v10H7z"/></svg>'
		+ '<svg class="klanten-pauze-speel" viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><path d="M2 1l9 5-9 5z"/></svg>'
		+ '<span data-klanten-pauze-tekst>Pauzeer</span></button>'
		+ '</div>'
		+ '<div class="klanten-band"><div class="klanten-spoor" data-klanten-spoor>'
		+ rij(klanten.logos, false) + rij(klanten.logos, true)
		+ '</div></div>'
		+ '</section>';
}

module.exports = { klantenBand: klantenBand };
