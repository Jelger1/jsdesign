// De bon: het ene lichte vak in de webshop, met altijd hetzelfde antwoord: wat kost het samen? Op de productpagina staat
// hij boven de koopknop (hier, per uitvoering kant-en-klaar in de HTML). In de winkelwagen, bij het afrekenen en op de
// bedanktpagina maakt src/js/bon.js hem, met dezelfde opmaak (src/css/bon.css) en dezelfde tarieven (shop.json > shipping).
const h = require('./helpers');

const LIJN = ' width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"';
const DOOS = '<svg class="bon-icoon"' + LIJN + '><path d="M12 3 4 7.2v9.6l8 4.2 8-4.2V7.2L12 3Z"/><path d="m4 7.2 8 4.3 8-4.3M12 11.5V21"/></svg>';
const PLEK = '<svg class="bon-icoon"' + LIJN + '><path d="M12 21s7-6.2 7-11.5a7 7 0 1 0-14 0C5 14.8 12 21 12 21Z"/><circle cx="12" cy="9.5" r="2.5"/></svg>';

function rij(o) {
	return '\t\t\t\t<li class="bon-rij' + (o.uit ? ' bon-rij--uit' : '') + '">' + o.icoon
		+ '<p class="bon-wat"><strong>' + o.wat + '</strong><small>' + o.bij + '</small></p>'
		+ (o.bedrag ? '<p class="bon-bedrag"><strong>' + o.bedrag + '</strong><small>samen</small></p>' : '')
		+ '</li>\n';
}

// Onder het minimum voor verzenden: hoe kom je er wel? De set waar het product in zit als die het haalt, anders een paar
// stuks, anders iets erbij.
function hulp(product, variant, ctx, root) {
	const minimum = ctx.site.shipping.minimum;
	const set = ctx.products.find(function (p) {
		return p.sale === 'cart' && p.set && p.variants[0].price >= minimum && p.set.some(function (deel) {
			return deel.id === product.id && (!deel.variant || deel.variant === variant.id);
		});
	});
	const stuks = Math.ceil(minimum / variant.price);
	const los = stuks <= 3 && !product.personalize ? 'Neem er ' + stuks + ' (' + h.euro(Math.round(variant.price * stuks * 100) / 100) + ')' : '<a href="' + root + 'limburgse-cadeaus.html">Combineer hem met iets anders</a>';
	return los + (set ? ', of kies de <a href="' + h.productUrl(set, root) + '">' + h.esc(set.name) + '</a> (' + h.euro(set.variants[0].price) + ')' : '');
}

// Eén blok per uitvoering; src/js/product.js toont het blok van de gekozen uitvoering
function productBon(product, ctx, root) {
	const site = ctx.site;
	const soort = h.verzendTarief(site, product);
	const tarief = site.shipping.tarieven[soort];
	return product.variants.map(function (v, i) {
		const ophalen = rij({ icoon: PLEK, wat: 'Ophalen in ' + h.esc(site.pickupLocation) + ', gratis', bij: 'Op afspraak', bedrag: h.euro(v.price) });
		const kan = v.price >= site.shipping.minimum;
		const verzenden = kan
			? rij({ icoon: DOOS, wat: 'Verzenden, ' + h.euro(tarief.prijs), bij: 'Als ' + h.esc(tarief.label.toLowerCase()) + ', binnen Nederland', bedrag: h.euro(Math.round((v.price + tarief.prijs) * 100) / 100) })
			: rij({ icoon: DOOS, uit: true, wat: 'Verzenden kan vanaf ' + h.euro(site.shipping.minimum), bij: hulp(product, v, ctx, root) });
		return '\t\t\t<ul class="bon" data-bon-variant="' + h.esc(v.id) + '" aria-label="Wat het samen kost"' + (i ? ' hidden' : '') + '>\n'
			+ (kan ? verzenden + ophalen : ophalen + verzenden) + '\t\t\t</ul>\n';
	}).join('');
}

module.exports = { productBon: productBon };
