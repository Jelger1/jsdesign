// De productlijst: hetzelfde overzicht op de webshop en op elke categoriepagina. Van boven naar beneden: een smalle kop,
// een rij knoppen met de categorieën (blijft onder de header staan terwijl je scrolt), en dan meteen de producten.
// De volgorde, de knoppen en de blokken tussen de producten staan in data/shop.json > winkel; sorteren, en filteren met
// een link als webshop.html?type=vaas, gebeurt in de browser (src/js/shop.js).
const h = require('./helpers');
const c = require('./components');

const KAART_SIZES = '(max-width: 599px) calc(50vw - 22px), (max-width: 899px) calc(33.3vw - 22px), (max-width: 1199px) calc(25vw - 26px), 228px';
const SORTEER_VANAF = 9; // met minder producten zie je de prijzen zo
const DIRECT = 5; // zoveel foto's laden meteen (de eerste rij op een groot scherm)
const RUIM = 4; // tot zoveel producten: grotere foto's (vier naast elkaar in plaats van vijf)
const ZES = 6; // precies zoveel: alle zes op één rij, anders staat er een alleen op de tweede (shop.js doet dat ook na een filter)

// "3D-geprinte *designvazen*": het deel tussen sterretjes is in de webshopkop gewone tekst
function platteKop(tekst) { return String(tekst).replace(/\*/g, ''); }

// De volgorde uit shop.json > winkel > volgorde; wat daar niet in staat komt erachter, in de volgorde van products.json
function opVolgorde(products, site) {
	const lijst = (site.winkel && site.winkel.volgorde) || [];
	const plek = function (p) { const i = lijst.indexOf(p.id); return i === -1 ? lijst.length + products.indexOf(p) : i; };
	return products.slice().sort(function (a, b) { return plek(a) - plek(b); });
}

function inGrens(prijs, grens) {
	return prijs != null && (grens.min == null || prijs >= grens.min) && (grens.max == null || prijs < grens.max);
}

function inPagina(page, products) {
	return products.filter(function (p) {
		return (!page.filter.type || p.type === page.filter.type) && (!page.filter.collection || p.collection === page.filter.collection);
	});
}

// De smalle kop in het vlak van Tastbaar. opts: titel, tekst, feiten (lijst, alleen op een groot scherm), deadlines
function kop(opts) {
	return '<div class="pijler winkel" data-pillar="tastbaar">\n'
		+ '<div class="pijler-hero winkel-kop" data-surface="tastbaar">\n'
		+ '\t<div class="container winkel-kop-in">\n'
		+ '\t\t<div class="winkel-kop-tekst">\n'
		+ '\t\t\t<h1 class="winkel-titel" data-shop-heading>' + h.esc(platteKop(opts.titel)) + '</h1>\n'
		+ '\t\t\t<p class="winkel-lead">' + h.esc(opts.tekst) + '</p>\n'
		+ (opts.deadlines ? '\t\t\t<p class="deadline-note winkel-deadline" data-deadlines="' + h.esc(JSON.stringify(opts.deadlines)) + '" hidden></p>\n' : '')
		+ '\t\t</div>\n'
		+ (opts.feiten && opts.feiten.length ? '\t\t<ul class="winkel-feiten">' + opts.feiten.map(function (f) { return '<li>' + h.esc(f) + '</li>'; }).join('') + '</ul>\n' : '')
		+ '\t</div>\n'
		+ '</div>\n'
		+ '<div class="pijler-band" aria-hidden="true"><i></i><i></i><i></i></div>\n'
		+ '</div>\n';
}

// Drie dingen die je wilt weten voordat je kiest, alle drie uit de gegevens (shop.json)
function koopFeiten(site) {
	const levertijd = site.delivery.leadTime;
	return ['Je betaalt pas na ons contact', 'Na je akkoord ' + levertijd.charAt(0).toLowerCase() + levertijd.slice(1), 'Verzenden kan vanaf ' + h.euro(site.shipping.minimum) + ', ophalen gratis'];
}

// De ingangen van de webshop (shop.json > winkel > rij) waar nu iets in zit: een categoriepagina of een prijsgrens. Voor de
// rij knoppen hieronder en voor de lege winkelwagen (layout.js).
function winkelLinks(ctx) {
	const site = ctx.site;
	return ((site.winkel && site.winkel.rij) || []).map(function (r) {
		if (r.pagina) {
			const page = (site.categoryPages || []).find(function (cat) { return cat.slug === r.pagina; });
			if (!page) return null; // buiten het seizoen is er geen kerstpagina
			return { href: page.slug + '.html', label: r.label || page.label, aantal: inPagina(page, ctx.products).length, pagina: page.slug,
				filter: page.filter.type ? 'type:' + page.filter.type : 'collectie:' + page.filter.collection };
		}
		const grens = site.priceBuckets.find(function (b) { return b.id === r.prijs; });
		return { href: 'webshop.html?prijs=' + grens.id, label: r.label || grens.label, filter: 'prijs:' + grens.id,
			aantal: ctx.products.filter(function (p) { return inGrens(h.minPrice(p), grens); }).length };
	}).filter(function (l) { return l && l.aantal; });
}

// De rij knoppen. Een categorie is een gewone link naar haar eigen pagina; een prijsgrens is een filter op de webshop.
// data-knop zegt welk filter erbij hoort, zodat webshop.html?type=vaas de knop "Vazen" aanwijst.
function knoppen(ctx, hier) {
	const site = ctx.site;
	const knop = function (href, label, aantal, filter, isHier) {
		return '<li><a class="winkel-knop" href="' + href + '" data-knop="' + h.esc(filter) + '"' + (isHier ? ' aria-current="page"' : '') + '>'
			+ h.esc(label) + ' <small>' + aantal + '</small></a></li>';
	};
	const lijst = [knop('webshop.html', 'Alles', ctx.products.length, '', hier === '')].concat(winkelLinks(ctx).map(function (l) {
		return knop(l.href, l.label, l.aantal, l.filter, Boolean(l.pagina) && hier === l.pagina);
	}));
	return '<nav class="winkel-rij" aria-label="Categorieën"><ul data-rij>' + lijst.join('') + '</ul></nav>';
}

function sorteer() {
	return '<div class="winkel-sorteer"><label for="sorteer">Sorteren</label>'
		+ '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M8 5v14M4.500 15.500 8 19l3.500-3.500M16 19V5M12.500 8.500 16 5l3.500 3.500"/></svg>'
		+ '<select id="sorteer" data-sort autocomplete="off">'
		+ '<option value="">Aanbevolen</option>'
		+ '<option value="prijs-oplopend">Prijs laag-hoog</option>'
		+ '<option value="prijs-aflopend">Prijs hoog-laag</option>'
		+ '</select></div>';
}

// Alleen de knoppen, voor een pagina die haar producten zelf laat zien (de samensteller van de kerstornamenten)
function balk(ctx, hier) { return '\t<div class="winkel-balk winkel-balk--los">' + knoppen(ctx, hier) + '</div>\n'; }

// Een blok van twee vakken breed tussen de producten (shop.json > winkel > uitgelicht). Zolang het er staat, is de gewone
// kaart van dat product verborgen (data-dubbel); bij sorteren of filteren wisselt src/js/shop.js ze om.
function vak(u, ctx) {
	const p = ctx.byId[u.id];
	if (!p) return '';
	const url = h.productUrl(p);
	const id = 'vak-' + p.id;
	if (u.soort === 'ontwerp') {
		return '<article class="winkel-vak winkel-vak--ontwerp" data-spot="' + h.esc(p.id) + '" data-keychain aria-labelledby="' + id + '">\n'
			+ '\t<div class="keychain-stage"><canvas data-keychain-canvas role="img" aria-label="Voorbeeld van de sleutelhanger" width="1200" height="600"></canvas></div>\n'
			+ '\t<div class="winkel-vak-tekst">\n'
			+ '\t\t<h2 id="' + id + '" class="winkel-vak-kop"><a href="' + url + '">' + h.esc(u.kop || p.name) + '</a></h2>\n'
			+ '\t\t<p class="product-feit">Typ je straat en zie hem meteen. <strong class="product-price">' + h.priceLabel(p) + '</strong></p>\n'
			+ '\t\t<div class="winkel-vak-ontwerp"><label class="sr-only" for="vak-tekst">' + h.esc(p.personalize.label) + '</label>'
			+ '<input type="text" id="vak-tekst" class="keychain-input" data-keychain-input placeholder="' + h.esc(p.personalize.placeholder) + '" autocomplete="off" autocapitalize="words" spellcheck="false" enterkeyhint="done">'
			+ '<a class="btn btn-primary" href="' + url + '" data-keychain-link="' + url + '">Verder<span class="sr-only"> met de ' + h.esc(p.name) + '</span></a></div>\n'
			+ '\t</div>\n'
			+ '</article>';
	}
	return '<article class="winkel-vak winkel-vak--set" data-spot="' + h.esc(p.id) + '" data-productfoto="' + h.esc(p.id) + '" aria-labelledby="' + id + '">\n'
		+ '\t<a class="winkel-vak-beeld" href="' + url + '" tabindex="-1" aria-hidden="true">' + h.img(ctx.images, p.images[0].file, { alt: '', sizes: '(max-width: 599px) 46vw, 240px', crop: true }) + '</a>\n'
		+ '\t<div class="winkel-vak-tekst">\n'
		+ '\t\t<h2 id="' + id + '" class="winkel-vak-kop"><a href="' + url + '">' + h.esc(p.name) + '</a></h2>\n'
		+ '\t\t<p class="winkel-vak-wat">' + h.esc(u.kop || p.tagline) + '</p>\n'
		+ '\t\t<p class="winkel-vak-prijs"><strong class="product-price">' + h.priceLabel(p) + '</strong>' + (p.kern.los ? ' <span>los ' + h.euro(p.kern.los) + '</span>' : '') + '</p>\n'
		+ '\t\t<button class="btn btn-primary" type="button" data-add="' + h.esc(p.id) + '" data-variant="' + h.esc(p.variants[0].id) + '" data-source="setblok">In winkelwagen<span class="sr-only">: ' + h.esc(p.name) + '</span></button>\n'
		+ '\t</div>\n'
		+ '</article>';
}

// De laatste tegel: gestippeld is in de huisstijl "nog niet", hier jouw eigen idee
function slottegel() {
	return '<a class="winkel-eigen" href="3d-printservice.html" data-slot><span>Heb je zelf een 3D-bestand?</span><strong>Ik print het voor je</strong></a>';
}

// Wat src/js/shop.js nodig heeft om een link met een filter te begrijpen: per groep de waarden die er zijn
function filterGegevens(ctx) {
	const site = ctx.site;
	const uit = { type: {}, collectie: {}, materiaal: {}, prijs: {} };
	ctx.products.forEach(function (p) {
		const t = site.types[p.type];
		uit.type[p.type] = { label: t.label, kop: platteKop(t.heading || t.label) };
		uit.collectie[p.collection] = { label: site.collections[p.collection].label };
		if (p.material) uit.materiaal[p.material] = { label: p.material };
	});
	site.priceBuckets.forEach(function (b) { uit.prijs[b.id] = { label: b.label, min: b.min, max: b.max }; });
	return uit;
}

// De lijst. opts: hier (slug van de categorie, '' op de webshop), naam (voor een schermlezer), uitgelicht (blokken ertussen)
function lijst(products, ctx, opts) {
	const winkel = ctx.site.winkel || {};
	const opRij = opVolgorde(products, ctx.site);
	const blokken = (opts.uitgelicht ? winkel.uitgelicht || [] : []).filter(function (u) { return opRij.some(function (p) { return p.id === u.id; }); });
	const stukken = [];
	const direct = opRij.length === ZES ? ZES : DIRECT;
	let kaarten = 0; // zichtbare kaarten tot nu toe: na zoveel komt een blok
	const zetBlokken = function () {
		blokken.filter(function (u) { return u.na === kaarten; }).forEach(function (u) { stukken.push(vak(u, ctx)); });
	};
	opRij.forEach(function (p, i) {
		const dubbel = blokken.some(function (u) { return u.id === p.id; });
		stukken.push(c.productCard(p, ctx, { index: i, heading: 'h2', dubbel: dubbel, sizes: KAART_SIZES, eager: kaarten < 2 ? true : (kaarten < direct ? 'direct' : false) }));
		if (dubbel) return;
		kaarten++;
		zetBlokken();
	});
	if (opts.uitgelicht) stukken.push(slottegel());

	return '<section class="winkel-lijst container" id="producten" aria-label="' + h.esc(opts.naam) + '" tabindex="-1" data-lijst'
		+ (opts.uitgelicht ? ' data-filters="' + h.esc(JSON.stringify(filterGegevens(ctx))) + '"' : '') + '>\n'
		+ '\t<div class="winkel-balk">' + knoppen(ctx, opts.hier) + (products.length >= SORTEER_VANAF ? sorteer() : '') + '</div>\n'
		+ '\t<p class="sr-only" role="status" data-status></p>\n'
		+ (opts.uitgelicht ? '\t<p class="winkel-actief" data-active hidden><span data-active-tekst></span> <a href="webshop.html" data-knop="">Toon alles</a></p>\n' : '')
		+ '\t<div class="grid grid-products winkel-raster' + (products.length <= RUIM ? ' winkel-raster--ruim' : '') + (stukken.length === ZES ? ' winkel-raster--zes' : '') + '" id="product-grid">\n' + stukken.join('\n') + '\n\t</div>\n'
		// Op een telefoon staat de chat hier, in plaats van als knop over de producten heen (chat.css)
		+ '\t<p class="winkel-vraag" data-chat-regel hidden>Twijfel je over een kleur of maat? <button type="button" class="btn-text" data-chat-open>Vraag het Jelly-bot</button></p>\n'
		+ (opts.uitgelicht ? '\t<div class="shop-empty" data-empty hidden><p><strong>Geen producten gevonden</strong></p><p><a class="btn outline" href="webshop.html" data-knop="">Toon alles</a></p></div>\n' : '')
		+ '</section>\n';
}

// "Ook in de winkel": de winkels uit shop.json > verkooppunten en het echte aantal van dit jaar (shop.json > geprint).
// Niet elke winkel heeft alles: wat er overal ligt, staat er met naam bij, en ook wat er nergens ligt.
function winkels(ctx) {
	const site = ctx.site;
	const punten = site.verkooppunten || [];
	if (!punten.length) return '';
	const aantal = site.geprint && site.geprint.totaal ? h.aantalTekst(site.geprint.totaal) : '';
	const ligtBij = function (p) { return punten.filter(function (v) { return v.producten.indexOf(p.id) !== -1; }).length; };
	const overal = ctx.products.filter(function (p) { return ligtBij(p) === punten.length; }).map(function (p) { return (/^D'r /.test(p.name) ? '' : 'de ') + p.name; });
	const nergens = ['lamp', 'vaas'].filter(function (type) { return !ctx.products.some(function (p) { return p.type === type && ligtBij(p); }); })
		.map(function (type) { return site.types[type].label.toLowerCase(); });
	const zin = function (tekst) { return ' ' + h.esc(tekst.charAt(0).toUpperCase() + tekst.slice(1)); };
	const liggen = ((overal.length ? zin(overal.join(' en ') + (overal.length > 1 ? ' liggen' : ' ligt') + ' in al deze winkels.') : '')
		+ ' Waar de andere ontwerpen liggen, lees je op hun productpagina.'
		+ (nergens.length ? zin(nergens.join(' en ') + ' liggen niet in een winkel.') : '')).trim();
	return '<section class="container winkel-winkels" aria-labelledby="ook-in-de-winkel">\n'
		+ '\t<div class="winkel-winkels-tekst"><h2 id="ook-in-de-winkel">Liever eerst in het echt zien?</h2>\n'
		+ '\t<p>' + liggen + (aantal ? ' In ' + site.geprint.jaar + ' gingen er ' + aantal + ' ontwerpen de deur uit.' : '') + '</p>\n'
		+ '\t<p><a href="zakelijk.html">Zelf een winkel of bedrijf? Lees hoe je ze inkoopt</a></p></div>\n'
		+ '\t<ul class="winkel-winkels-lijst">' + punten.map(function (v) { return '<li><strong>' + h.esc(v.naam) + '</strong> <span>' + h.esc(v.plaats) + '</span></li>'; }).join('') + '</ul>\n'
		+ '</section>\n';
}

// Het grootste beeld bovenaan (de eerste kaart) alvast ophalen
function preload(products, ctx) {
	const p = opVolgorde(products, ctx.site)[0];
	const beeld = (p.kaart || p.images)[0];
	return { srcset: p.kaart && !beeld.uitsnede ? h.srcset(ctx.images, beeld.file, '') : h.cropSrcset(ctx.images, beeld.file, ''), sizes: KAART_SIZES };
}

module.exports = { opVolgorde: opVolgorde, inPagina: inPagina, winkelLinks: winkelLinks, kop: kop, koopFeiten: koopFeiten, balk: balk, lijst: lijst, winkels: winkels, preload: preload };
