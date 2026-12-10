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

// De prijstrap: per stuk, x naar keuze, alle. Alleen informatie, geen links: een tik op de trap haalde je weg van je
// keuze naar de pagina van de set (10-12-2026). Elke trede is één blok (.samensteller-trede), anders viel "per stuk"
// op een telefoon los van zijn prijs.
function trap(g) {
	function trede(aantal, prijs, tekst) {
		return '\t\t\t<li data-trede="' + aantal + '"><span class="samensteller-trede"><span class="samensteller-trap-prijs">' + h.euro(prijs) + '</span>'
			+ '<span class="samensteller-trap-tekst">' + h.esc(tekst) + '</span></span></li>\n';
	}
	return '\t\t<ol class="samensteller-trap" aria-label="Prijzen">\n'
		+ trede(1, g.leden[0].variants[0].price, 'per stuk')
		+ (g.keuze ? trede(g.keuze.bundel.keuze, g.keuze.variants[0].price, g.keuze.bundel.keuze + ' naar keuze') : '')
		+ (g.alle ? trede(g.leden.length, g.alle.variants[0].price, 'alle ' + g.leden.length) : '')
		+ '\t\t</ol>\n';
}

const ICOON_BEKIJK = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const ICOON_SLUIT = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
const ICOON_PIJL = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

// Het bekijkvenster: één per samensteller. src/js/samensteller.js vult het met de foto, naam en tekst van de tegel
// waarop je tikt, zodat je groot kunt kijken zonder je keuze kwijt te raken.
function kijkVenster(id) {
	return '\t<div class="samensteller-kijk" id="' + id + '" role="dialog" aria-modal="true" aria-labelledby="' + id + '-naam" aria-hidden="true" inert data-kijk-venster>\n'
		+ '\t\t<div class="samensteller-kijk-achter" data-kijk-dicht></div>\n'
		+ '\t\t<div class="samensteller-kijk-paneel">\n'
		+ '\t\t\t<button type="button" class="samensteller-kijk-sluit" data-kijk-dicht aria-label="Sluiten">' + ICOON_SLUIT + '</button>\n'
		+ '\t\t\t<div class="samensteller-kijk-beeld" data-kijk-beeld><img alt="" decoding="async"></div>\n'
		+ '\t\t\t<div class="samensteller-kijk-tekst">\n'
		+ '\t\t\t\t<h3 id="' + id + '-naam" data-kijk-naam></h3>\n'
		+ '\t\t\t\t<p data-kijk-tekst></p>\n'
		+ '\t\t\t\t<a class="samensteller-kijk-meer" data-kijk-meer href="#">Meer over dit ornament</a>\n'
		+ '\t\t\t</div>\n'
		+ '\t\t\t<div class="samensteller-kijk-knoppen">\n'
		+ '\t\t\t\t<button type="button" class="samensteller-kijk-nav" data-kijk-stap="-1" aria-label="Vorige">' + ICOON_PIJL + '</button>\n'
		+ '\t\t\t\t<button type="button" class="btn btn-primary samensteller-kijk-kies" data-kijk-kies aria-pressed="false">Kies deze</button>\n'
		+ '\t\t\t\t<button type="button" class="samensteller-kijk-nav samensteller-kijk-nav--volgende" data-kijk-stap="1" aria-label="Volgende">' + ICOON_PIJL + '</button>\n'
		+ '\t\t\t</div>\n'
		+ '\t\t</div>\n'
		+ '\t</div>\n';
}

// cfg: { groep, kop, meervoud, noot } (shop.json > categoryPages > samenstellen, of bij een keuzeproduct uit products.json)
// opts: { root, huidig: id van de productpagina waar hij op staat, compact: zonder prijstrap (de pagina noemt de prijs al) }
function samensteller(cfg, ctx, opts) {
	opts = opts || {};
	const root = opts.root || '';
	const g = groepProducten(cfg.groep, ctx.products);
	if (!g.leden.length) throw new Error('Samensteller "' + cfg.groep + '": geen losse producten met bundel.groep "' + cfg.groep + '" in products.json');
	const kopId = 'samenstellen-kop';
	// Elke tegel heeft twee duidelijke delen (10-12-2026): de foto om groot te bekijken (zonder JavaScript gewoon de
	// productpagina) en onderaan de naam met een rond vakje om te kiezen (+ wordt ✓)
	const tegels = g.leden.map(function (p) {
		const id = 'sk-' + p.id;
		return '\t\t\t<li class="samensteller-item">\n'
			+ '\t\t\t\t<input type="checkbox" class="samensteller-vak" id="' + id + '" value="' + h.esc(p.id) + '" data-lid>\n'
			+ '\t\t\t\t<div class="samensteller-tegel">\n'
			+ '\t\t\t\t\t<a class="samensteller-beeld" href="' + h.productUrl(p, root) + '" data-kijk data-naam="' + h.esc(p.bundel.kort) + '" data-tekst="' + h.esc(p.tagline || '') + '">'
			+ h.img(ctx.images, p.images[0].file, { alt: '', sizes: TEGEL_SIZES, root: root, crop: true })
			+ '<span class="samensteller-bekijk">' + ICOON_BEKIJK + '<span class="samensteller-bekijk-tekst">Bekijk</span></span>'
			+ '<span class="sr-only">Bekijk ' + h.esc(p.name) + '</span></a>\n'
			+ '\t\t\t\t\t<label class="samensteller-kies" for="' + id + '"><span class="samensteller-naam">' + h.esc(p.bundel.kort) + '</span><span class="samensteller-vink" aria-hidden="true"></span></label>\n'
			+ '\t\t\t\t</div>\n'
			+ '\t\t\t</li>\n';
	}).join('');
	const n = g.leden.length;

	return '<section class="samensteller' + (opts.compact ? ' samensteller--compact' : '') + '" id="samenstellen" aria-labelledby="' + kopId + '"'
		+ ' data-samensteller="' + h.esc(cfg.groep) + '" data-meervoud="' + h.esc(cfg.meervoud) + '" data-afrekenen="' + root + 'afrekenen.html"' + (opts.huidig ? ' data-product="' + h.esc(opts.huidig) + '"' : '') + '>\n'
		+ '\t<div class="samensteller-kop">\n'
		+ '\t\t<h2 id="' + kopId + '">' + h.esc(cfg.kop) + '</h2>\n'
		+ (opts.compact ? '' : trap(g))
		+ '\t</div>\n'
		+ (opts.compact ? '' : '\t<p class="deadline-note samensteller-deadline" data-deadlines="' + h.esc(JSON.stringify(ctx.site.deadlines || [])) + '" hidden></p>\n')
		+ '\t<fieldset class="samensteller-keuzes">\n'
		+ '\t\t<legend class="sr-only">Kies je ' + h.esc(cfg.meervoud) + '</legend>\n'
		+ '\t\t<ul class="samensteller-lijst">\n' + tegels + '\t\t</ul>\n'
		+ '\t</fieldset>\n'
		+ '\t<p class="samensteller-alles-rij"><button type="button" class="btn outline samensteller-alles" data-alles>Kies alle ' + n + '</button></p>\n'
		// De bestelbalk. Op een telefoon staat hij vast onderin zodra je iets kiest, ook als je verder leest (shop.css)
		+ '\t<div class="samensteller-balk" data-balk>\n'
		+ '\t\t<p class="samensteller-stand" aria-live="polite"><strong class="samensteller-totaal" data-totaal></strong> <span data-stand>Nog niets gekozen</span> <span class="samensteller-hint" data-hint hidden></span></p>\n'
		+ '\t\t<button type="button" class="btn btn-primary samensteller-bestel" data-in-wagen disabled>Bestellen</button>\n'
		+ '\t</div>\n'
		+ (cfg.noot ? '\t<p class="samensteller-noot">' + h.esc(cfg.noot) + '</p>\n' : '')
		+ kijkVenster('sk-kijk')
		+ '</section>\n';
}

module.exports = { samensteller: samensteller, groepProducten: groepProducten };
