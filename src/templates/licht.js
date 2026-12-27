// Het lichtmoment op de home (src/css/licht.css, src/js/licht.js): twee echte foto's van dezelfde lamp vanaf dezelfde plek,
// een keer uit en een keer aan. Zonder JavaScript en bij minder beweging staat de lamp gewoon aan. Welke lamp, welke foto's en
// welke tekst: data/shop.json > homeImages > licht. Bewust geen data-productfoto: op de productpagina staat dezelfde lamp uit en
// dichterbij, dus een foto die doorgroeit laat halverwege twee lampen over elkaar zien (transition.js).
// [data-licht-punt] is het midden van de kap: staat dat goed in beeld, dan gaat het licht aan.
const h = require('./helpers');

function lichtmoment(ctx) {
	const cfg = ctx.site.homeImages.licht;
	const p = ctx.products.find(function (x) { return x.id === cfg.product; });
	if (!p) return ''; // de lamp is niet te koop: dan geen lichtmoment
	const sizes = '(max-width: 799px) 100vw, 60vw';
	return '<section class="licht" aria-labelledby="licht-titel" data-licht data-alt-uit="' + h.esc(cfg.altUit) + '">\n'
		+ '\t<div class="licht-foto" data-licht-foto>\n'
		+ '\t\t<div class="licht-aan">' + h.img(ctx.images, cfg.aan, { alt: cfg.alt, sizes: sizes }) + '</div>\n'
		+ '\t\t<div class="licht-uit">' + h.img(ctx.images, cfg.uit, { alt: '', sizes: sizes }) + '</div>\n'
		+ '\t\t<i class="licht-punt" data-licht-punt></i>\n'
		+ '\t</div>\n'
		+ '\t<div class="licht-in">\n'
		+ '\t\t<div class="licht-tekst">\n'
		+ '\t\t\t<h2 id="licht-titel">' + h.esc(cfg.kop) + '</h2>\n'
		+ '\t\t\t<p class="licht-lead">' + h.esc(cfg.tekst).replace(/3D-geprint|LED-lamp/g, '<span class="held-heel">$&</span>').replace('{prijs}', '<strong>' + h.priceLabel(p) + '</strong>') + '</p>\n'
		+ '\t\t\t<button type="button" class="licht-knop" role="switch" aria-checked="true" data-licht-knop hidden><span class="licht-baan" aria-hidden="true"><i></i></span>Licht <span class="licht-stand" aria-hidden="true"></span></button>\n'
		+ '\t\t\t<p class="licht-acties"><a class="btn primary" href="producten/' + h.esc(p.id) + '.html">Bekijk de ' + h.esc(p.name) + '</a></p>\n'
		+ '\t\t</div>\n'
		+ '\t</div>\n'
		+ '</section>';
}

module.exports = { lichtmoment: lichtmoment };
