// De samensteller: de losse producten van een bundelgroep (products.json > bundel) als tegels om aan te vinken, met de
// prijstrap erboven en onderaan het aantal, de prijs en de knop. src/js/samensteller.js maakt hem levend en rekent met
// dezelfde regel als de winkelwagen (src/js/bundel.js). Eerste groep: de Limburgse kerstornamenten (9-12-2026).
const h = require('./helpers');

const TEGEL_SIZES = '(max-width: 560px) 46vw, (max-width: 900px) 30vw, 220px';

// De producten van een groep: de losse (in de volgorde van de set "alle"), het keuzeproduct en de complete set
function groepProducten(groep, products) {
	const inGroep = products.filter(function (p) { return p.bundel && p.bundel.groep === groep; });
	const leden = inGroep.filter(function (p) { return p.bundel.kort; });
	const keuze = inGroep.find(function (p) { return p.bundel.keuze; }) || null;
	const alle = inGroep.find(function (p) { return p.bundel.alle; }) || null;
	if (alle) {
		const plek = function (p) { return alle.set.findIndex(function (d) { return d.id === p.id; }); };
		leden.sort(function (a, b) { return plek(a) - plek(b); });
	}
	return { leden: leden, keuze: keuze, alle: alle };
}

// De prijstrap: per stuk, x naar keuze, alle. De setproducten linken naar hun eigen pagina, behalve op die pagina zelf.
function trap(g, root, huidig) {
	function trede(aantal, prijs, tekst, product) {
		const label = '<span class="samensteller-trap-prijs">' + h.euro(prijs) + '</span><span class="samensteller-trap-tekst">' + h.esc(tekst) + '</span>';
		const inhoud = product && product.id !== huidig ? '<a href="' + h.productUrl(product, root) + '">' + label + '</a>' : label;
		return '\t\t\t<li data-trede="' + aantal + '">' + inhoud + '</li>\n';
	}
	return '\t\t<ol class="samensteller-trap" aria-label="Prijzen">\n'
		+ trede(1, g.leden[0].variants[0].price, 'per stuk', null)
		+ (g.keuze ? trede(g.keuze.bundel.keuze, g.keuze.variants[0].price, g.keuze.bundel.keuze + ' naar keuze', g.keuze) : '')
		+ (g.alle ? trede(g.leden.length, g.alle.variants[0].price, 'alle ' + g.leden.length, g.alle) : '')
		+ '\t\t</ol>\n';
}

// cfg: { groep, kop, meervoud, noot } (shop.json > categoryPages > samenstellen, of bij een keuzeproduct uit products.json)
// opts: { root, huidig: id van de productpagina waar hij op staat, compact: zonder prijstrap (de pagina noemt de prijs al) }
function samensteller(cfg, ctx, opts) {
	opts = opts || {};
	const root = opts.root || '';
	const g = groepProducten(cfg.groep, ctx.products);
	if (!g.leden.length) throw new Error('Samensteller "' + cfg.groep + '": geen losse producten met bundel.groep "' + cfg.groep + '" in products.json');
	const kopId = 'samenstellen-kop';
	const tegels = g.leden.map(function (p) {
		const id = 'sk-' + p.id;
		return '\t\t\t<li class="samensteller-item">\n'
			+ '\t\t\t\t<input type="checkbox" class="samensteller-vak" id="' + id + '" value="' + h.esc(p.id) + '" data-lid>\n'
			+ '\t\t\t\t<label class="samensteller-tegel" for="' + id + '">'
			+ '<span class="samensteller-beeld">' + h.img(ctx.images, p.images[0].file, { alt: '', sizes: TEGEL_SIZES, root: root, crop: true }) + '<span class="samensteller-vink" aria-hidden="true"></span></span>'
			+ '<span class="samensteller-naam">' + h.esc(p.bundel.kort) + '</span></label>\n'
			+ '\t\t\t\t<a class="samensteller-meer" href="' + h.productUrl(p, root) + '">Bekijk<span class="sr-only"> ' + h.esc(p.name) + '</span></a>\n'
			+ '\t\t\t</li>\n';
	}).join('');

	return '<section class="samensteller' + (opts.compact ? ' samensteller--compact' : '') + '" id="samenstellen" aria-labelledby="' + kopId + '"'
		+ ' data-samensteller="' + h.esc(cfg.groep) + '" data-meervoud="' + h.esc(cfg.meervoud) + '"' + (opts.huidig ? ' data-product="' + h.esc(opts.huidig) + '"' : '') + '>\n'
		+ '\t<div class="samensteller-kop">\n'
		+ '\t\t<h2 id="' + kopId + '">' + h.esc(cfg.kop) + '</h2>\n'
		+ (opts.compact ? '' : trap(g, root, opts.huidig))
		+ '\t</div>\n'
		+ '\t<fieldset class="samensteller-keuzes">\n'
		+ '\t\t<legend class="sr-only">Kies je ' + h.esc(cfg.meervoud) + '</legend>\n'
		+ '\t\t<ul class="samensteller-lijst">\n' + tegels + '\t\t</ul>\n'
		+ '\t</fieldset>\n'
		+ '\t<div class="samensteller-balk">\n'
		+ '\t\t<p class="samensteller-stand" aria-live="polite"><span data-stand>Nog niets gekozen</span> <strong class="samensteller-totaal" data-totaal></strong> <span class="samensteller-bespaar" data-bespaar hidden></span></p>\n'
		+ '\t\t<div class="samensteller-knoppen">\n'
		+ '\t\t\t<button type="button" class="btn outline" data-alles>Kies alle ' + g.leden.length + '</button>\n'
		+ '\t\t\t<button type="button" class="btn btn-primary" data-in-wagen disabled>In winkelwagen</button>\n'
		+ '\t\t</div>\n'
		+ '\t</div>\n'
		+ (cfg.noot ? '\t<p class="samensteller-noot">' + h.esc(cfg.noot) + '</p>\n' : '')
		+ '</section>\n';
}

module.exports = { samensteller: samensteller, groepProducten: groepProducten };
