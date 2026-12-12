// De logoband op de home, direct onder de hero: de logo's van klanten (data/klanten.json) schuiven rustig en zonder
// einde langs. De rij staat er twee keer (src/js/klanten.js maakt er op een breed scherm meer), zodat de lus naadloos
// is; de kopieën zijn voor schermlezers verborgen. src/js/klanten.js laat de band lopen en maakt hem versleepbaar; met
// de muis erboven staat hij stil. Met "minder beweging" staan de logo's stil naast elkaar (src/css/klanten.css).
// Geen pauzeknop meer: Jelger wilde de band strakker, zonder knop (12-12-2026).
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
			// draggable="false": anders sleept de browser het plaatje mee in plaats van de band
			return '<li><img src="assets/' + h.esc(l.logo) + '" width="' + m.w + '" height="' + m.h + '" style="--h:' + m.h + 'px"'
				+ ' alt="' + (verborgen ? '' : h.esc(l.naam)) + '" loading="lazy" decoding="async" draggable="false"></li>';
		}).join('')
		+ '</ul>';
}

function klantenBand(klanten) {
	if (!klanten || !klanten.logos || !klanten.logos.length) return '';
	return '<section class="klanten" aria-labelledby="klanten-kop" data-klanten>'
		// Zelfde opbouw als de andere sectiekoppen (.section-head in de container), maar kleiner en zonder accent.
		// Geen "-titel" in het id: deze kop hoort niet bij de koppen die woord voor woord scherp worden (onthul.js).
		+ '<div class="container klanten-boven"><header class="section-head"><h2 id="klanten-kop" class="klanten-kop">' + h.esc(klanten.kop) + '</h2></header></div>'
		+ '<div class="klanten-band" data-klanten-band><div class="klanten-spoor" data-klanten-spoor>'
		+ rij(klanten.logos, false) + rij(klanten.logos, true)
		+ '</div></div>'
		+ '</section>';
}

module.exports = { klantenBand: klantenBand };
