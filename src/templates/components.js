// Herbruikbare bouwstenen: productkaart, reviews, broodkruimels.
const h = require('./helpers');

const STAR_PATH = 'M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z';

// Kaartbreedtes: in de webshop twee op een telefoon en vijf op een groot scherm (shop.css > .winkel-raster); elders
// (rails, "Past erbij") geeft de aanroeper zelf de maat mee
const CARD_SIZES = '(max-width: 599px) calc(50vw - 22px), (max-width: 899px) calc(33.3vw - 22px), (max-width: 1199px) calc(25vw - 26px), 280px';

// Browserbalk boven een website (portfolio en casepagina's), met de drie kleuren van het teken als knopjes
const BROWSERBALK = '<span class="project-browser" aria-hidden="true"><i></i><i></i><i></i></span>';

function kicker(product, ctx) {
	return h.esc(ctx.site.types[product.type].singular) + ' · ' + h.esc(ctx.site.collections[product.collection].label);
}

// Wat je op de productpagina nog kiest, in een paar woorden ("Kies je kleur"). Leeg als er niets te kiezen valt: alleen
// zo'n product krijgt een knop op de kaart waarmee het meteen in de winkelwagen gaat. products.json > kern > knop gaat voor.
function kiesTekst(product) {
	if (product.kern && product.kern.knop) return product.kern.knop;
	if (product.bundel && product.bundel.keuze) return 'Kies je ' + product.bundel.keuze;
	if (product.sale !== 'cart') return 'Bekijk het product';
	if (product.personalize) return 'Ontwerp de jouwe';
	const maten = product.variants.length > 1 && product.variants.every(function (v) { return /\d\s*(cm|mm)\b/i.test(v.label || ''); });
	if (maten) return 'Kies je maat';
	if (product.kleuren || product.wish) return 'Kies je kleur';
	return product.variants.length > 1 ? 'Kies je uitvoering' : '';
}

// De winkelwagen met een plus: meteen toevoegen, zonder de pagina te verlaten
const ICOON_WAGEN = '<svg class="kaart-wagen-icoon" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M3 5h2.2l2 10.2a1.5 1.5 0 0 0 1.5 1.2h8.4a1.5 1.5 0 0 0 1.5-1.1L20.3 9"/><path d="M14.5 3v6M11.5 6h6"/><circle cx="9.6" cy="20" r="1.1" fill="currentColor"/><circle cx="16.6" cy="20" r="1.1" fill="currentColor"/></svg>'
	+ '<svg class="kaart-wagen-klaar" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m5 12.5 4.6 4.6L19 7.5"/></svg>';

function wagenKnop(product) {
	if (product.sale !== 'cart' || kiesTekst(product)) return '';
	return '\t<button class="kaart-wagen" type="button" data-add="' + h.esc(product.id) + '" data-variant="' + h.esc(product.variants[0].id) + '" title="In winkelwagen">'
		+ ICOON_WAGEN + '<span class="sr-only">In winkelwagen: ' + h.esc(product.name) + '</span></button>\n';
}

// Kleurstalen op de kaart (keuze eigenaar, 27-11-2026): wie in het overzicht kijkt, ziet meteen dat een lamp in
// meerdere kleuren bestaat. Alleen producten met een vaste kleurenlijst (products.json > kleuren: kap en voet); de
// stalen zijn dezelfde als op de productpagina. Geen knoppen: de kaart blijft één link.
const KAART_STALEN = 5;
function kaartKleuren(product) {
	const kleuren = product.kleuren || [];
	if (kleuren.length < 2) return '';
	return '<p class="kaart-kleuren"><span class="sr-only">In ' + kleuren.length + ' kleuren</span><span class="kaart-stalen" aria-hidden="true">'
		+ kleuren.slice(0, KAART_STALEN).map(function (k) { return '<span class="kleur-staal" style="--kap:' + h.esc(k.kap) + ';--voet:' + h.esc(k.voet) + '"></span>'; }).join('')
		+ '</span></p>';
}

// De productkaart: foto, naam, één feit (maat en wat erbij zit, products.json > kern) en de prijs. De hele kaart is één
// link. opts: root, heading (h2 direct onder de h1 van een pagina, anders h3), sizes, eager (true: als eerste laden,
// "direct": niet uitstellen), className, index (de volgorde in de webshop), dubbel (staat ook als uitgelicht blok).
function productCard(product, ctx, opts) {
	opts = opts || {};
	const root = opts.root || '';
	const url = h.productUrl(product, root);
	// Een eigen kaartpaar (products.json > kaart, bij de lampen: de lamp uit op het dressoir, bij hover dezelfde scène
	// met de lamp aan) gaat voor de eerste twee foto's van de galerij
	const beelden = product.kaart || product.images;
	const first = beelden[0];
	const second = beelden[1];
	// Een kaartbeeld is meestal al als 4:5-scène gemaakt: heel tonen, niet inzoomen op het product. Een gewone foto
	// ("uitsnede": true) krijgt wel de productuitsnede.
	const crop = !product.kaart || Boolean(first.uitsnede);
	const heading = opts.heading || 'h3';
	const kies = kiesTekst(product);
	const label = product.sale === 'soon' ? 'Binnenkort' : product.badge;

	// Kaarten tonen de productuitsnede: vast 4:5-kader met het product in het midden
	let media = h.img(ctx.images, first.file, { alt: first.alt, sizes: opts.sizes || CARD_SIZES, root: root, eager: opts.eager, crop: crop });
	// Tweede foto vloeit in bij hover (alleen op apparaten met een muis)
	if (second) {
		media += h.img(ctx.images, second.file, { alt: '', sizes: opts.sizes || CARD_SIZES, root: root, className: 'product-thumb-alt', crop: crop });
	}

	return '<article class="product-card' + (opts.className ? ' ' + opts.className : '') + '"'
		+ ' data-id="' + h.esc(product.id) + '" data-type="' + h.esc(product.type) + '" data-collection="' + h.esc(product.collection) + '"'
		+ ' data-name="' + h.esc(product.name) + '"'
		+ (product.material ? ' data-material="' + h.esc(product.material) + '"' : '')
		+ (h.minPrice(product) != null ? ' data-price="' + h.minPrice(product) + '"' : '')
		+ (opts.index != null ? ' data-index="' + opts.index + '"' : '')
		+ (kies ? ' data-kies="' + h.esc(kies) + '"' : '')
		+ (opts.dubbel ? ' data-dubbel hidden' : '') + '>\n'
		+ '\t<a class="product-thumb" href="' + url + '" tabindex="-1" aria-hidden="true" data-rand>' + media
		+ (label ? '<span class="kaart-label">' + h.esc(label) + '</span>' : '')
		// Een render zegt dat zelf, ook op de kaart
		+ (first.weergave === '3d' ? '<span class="product-weergave">3D-weergave</span>' : '')
		+ '</a>\n'
		+ '\t<div class="product-info">\n'
		+ '\t\t<' + heading + ' class="product-title"><a href="' + url + '">' + h.esc(product.name) + '</a></' + heading + '>\n'
		+ '\t\t<p class="product-feit">' + h.esc(product.kern.kaart) + '</p>\n'
		+ '\t\t<div class="product-card-foot"><p class="product-price">' + (h.priceHtml(product) || 'Binnenkort') + '</p>' + kaartKleuren(product) + '</div>\n'
		+ '\t</div>\n'
		// Lampen met een kaartpaar (uit/aan): zonder muis is er geen hover, dus een knopje om het licht aan te doen
		// (keuze eigenaar, 27-11-2026; src/js/kaart-licht.js). Alleen zichtbaar op aanraakschermen (components.css).
		+ (product.kaart && second ? '\t<button type="button" class="kaart-licht" data-kaart-licht aria-pressed="false" aria-label="' + h.esc(product.name) + ': licht aan"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M9 18h6M10 21h4M8.5 14.5A6 6 0 1 1 15.500 14.500c-.6.5-.9 1.200-1 2h-5c-.1-.8-.4-1.500-1-2Z"/></svg></button>\n' : '')
		+ wagenKnop(product)
		+ '</article>';
}

function stars(rating) {
	let out = '<div class="review-stars" role="img" aria-label="' + rating + ' van 5 sterren">';
	for (let i = 1; i <= 5; i++) {
		out += '<svg class="' + (i <= rating ? 'star' : 'star-empty') + '" viewBox="0 0 24 24" aria-hidden="true"><path d="' + STAR_PATH + '"/></svg>';
	}
	return out + '</div>';
}

function reviewCard(review) {
	return '<li class="review-card">\n'
		+ '\t' + stars(review.rating) + '\n'
		+ '\t<blockquote class="review-text">“' + h.esc(review.text) + '”</blockquote>\n'
		+ '\t<p class="review-meta"><span class="review-author">' + h.esc(review.author) + '</span> <span class="review-product">' + h.esc(review.productLabel) + '</span></p>\n'
		+ '</li>';
}

// opts.root: pad naar de hoofdmap; opts.product: op een productpagina gaat de link naar het reviewformulier met dat
// product al ingevuld, en staat zonder reviews alleen de vraag of je er een wilt schrijven.
function reviewsSection(reviews, heading, opts) {
	opts = opts || {};
	const root = opts.root || '';
	const href = root + 'review.html' + (opts.product ? '?product=' + encodeURIComponent(opts.product.id) : '');
	if (!reviews.length) {
		if (!opts.product || opts.product.sale !== 'cart') return '';
		return '<p class="container review-vraag">Heb je dit ontwerp al in huis? <a href="' + href + '">Vertel hoe het bevalt</a></p>\n';
	}
	return '<section class="reviews-banner" aria-labelledby="reviews-heading">\n'
		+ '\t<h2 id="reviews-heading" class="reviews-heading">' + h.esc(heading) + '</h2>\n'
		+ '\t<ul class="reviews-track" tabindex="0" aria-label="Klantreviews, horizontaal te scrollen">\n'
		+ reviews.map(reviewCard).join('\n') + '\n'
		+ '\t</ul>\n'
		// Omnibus-regels (sinds 28 mei 2022): zeg erbij of en hoe je controleert dat reviews van echte kopers komen
		+ '\t<p class="reviews-check">Alleen reviews van mensen die echt bij mij kochten; ik controleer elke review voordat hij hier staat. <a href="' + href + '">Schrijf een review</a></p>\n'
		+ '</section>\n';
}

// "Maak je eigen sleutelhanger": de ontwerptool in het klein (src/js/keychain.js), op Tastbaar en tussen de producten
// in de webshop. opts.heading: h2 als eigen sectie, h3 binnen een sectie; opts.className: extra klasse op het blok.
function keychainTeaser(custom, opts) {
	opts = opts || {};
	const kop = opts.heading || 'h2';
	const url = h.productUrl(custom, opts.root);
	return '<div class="keychain-teaser' + (opts.className ? ' ' + opts.className : '') + '" data-keychain' + (opts.attrs ? ' ' + opts.attrs : '') + '>\n'
		+ '\t\t<div class="keychain-teaser-text">\n'
		+ '\t\t\t<p class="kicker">Nieuw: ontwerp zelf</p>\n'
		+ '\t\t\t<' + kop + ' id="keychain-heading">Maak je eigen sleutelhanger en laat hem <span class="highlight">printen</span></' + kop + '>\n'
		+ '\t\t\t<p>Jouw straat als echt straatnaambord aan je sleutelbos. Typ hieronder een naam en zie direct hoe hij wordt.</p>\n'
		+ '\t\t\t<div class="keychain-field">\n'
		+ '\t\t\t\t<label for="kc-teaser">' + h.esc(custom.personalize.label) + '</label>\n'
		+ '\t\t\t\t<input type="text" id="kc-teaser" class="keychain-input" data-keychain-input placeholder="' + h.esc(custom.personalize.placeholder) + '" autocomplete="off" autocapitalize="words" spellcheck="false">\n'
		+ '\t\t\t</div>\n'
		+ '\t\t\t<p class="cta-row"><a class="btn primary" href="' + url + '" data-keychain-link="' + url + '">Ontwerp de jouwe</a>'
		+ ' <span class="keychain-teaser-price">Speciaal voor jou geprint · <strong>' + h.priceLabel(custom) + '</strong></span></p>\n'
		+ '\t\t</div>\n'
		+ '\t\t<div class="keychain-stage">\n'
		+ '\t\t\t<span class="keychain-stage-label">Live voorbeeld</span>\n'
		+ '\t\t\t<canvas data-keychain-canvas role="img" aria-label="Voorbeeld van de sleutelhanger" width="1200" height="600"></canvas>\n'
		+ '\t\t</div>\n'
		+ '\t</div>';
}

// De lampfamilie (shop.json > lampfamilie): één beeld met alle leden naast elkaar op ware grootte, met naam, hoogte en
// laagste prijs eronder. hierId: op de productpagina van een van de lampen is die naam geen link.
function familie(ctx, root, hierId) {
	const f = ctx.shop.lampfamilie;
	return '<section class="pdp-familie" aria-labelledby="familie-heading" data-familie>\n'
		+ '\t<h2 id="familie-heading">' + h.esc(f.kop) + '</h2>\n'
		+ '\t<figure class="pdp-familie-beeld">' + h.img(ctx.images, f.beeld.file, { alt: f.beeld.alt, sizes: '(max-width: 1280px) 100vw, 1200px', root: root })
		+ (f.beeld.weergave === '3d' ? '<span class="pdp-weergave">3D-weergave</span>' : '') + '</figure>\n'
		+ '\t<p class="pdp-familie-cijfers" aria-hidden="true">' + f.leden.map(function (id, i) { return '<span style="--i:' + i + '">' + (i + 1) + '</span>'; }).join('') + '</p>\n'
		+ '\t<ul class="pdp-familie-namen">\n'
		+ f.leden.map(function (id, i) {
			const p = ctx.byId[id];
			const hoogte = (p.specs.find(function (s) { return s.label === 'Hoogte'; }) || {}).value || '';
			const naam = '<span class="pdp-familie-naam"><span class="pdp-familie-nr" aria-hidden="true">' + (i + 1) + '</span>' + h.esc(p.name) + '</span><span class="pdp-familie-maat">' + h.esc(hoogte) + ' · ' + h.priceLabel(p).replace('Vanaf', 'vanaf') + '</span>';
			return '\t\t<li>' + (id === hierId ? '<span aria-current="page">' + naam + '</span>' : '<a href="' + h.productUrl(p, root) + '">' + naam + '</a>') + '</li>';
		}).join('\n') + '\n'
		+ '\t</ul>\n'
		+ '</section>\n';
}

// Horizontale rail met scroll-snap en vorige/volgende-knoppen
function productRail(products, ctx, opts) {
	opts = opts || {};
	return '<div class="rail" data-rail>\n'
		+ '\t<button class="rail-btn rail-btn-prev" type="button" aria-label="Vorige producten" data-rail-prev>‹</button>\n'
		+ '\t<div class="rail-track" data-rail-track>\n'
		+ products.map(function (p) { return productCard(p, ctx, { root: opts.root, className: 'rail-card', sizes: '(max-width: 600px) 60vw, 260px' }); }).join('\n') + '\n'
		+ '\t</div>\n'
		+ '\t<button class="rail-btn rail-btn-next" type="button" aria-label="Volgende producten" data-rail-next>›</button>\n'
		+ '</div>';
}

// items: [{ label, url }] - het laatste item is de huidige pagina
// Home, dan een pijler, dan de pagina zelf (rest). Tik je in het telefoonmenu op "3D-printen", dan staat dat woord op een
// smal scherm ook in de kruimels; op een breed scherm staat er "Tastbaar", zoals in het menu daar (test 25-12-2026: drie van
// de vier bezoekers vonden twee woorden voor één ding verwarrend). In de JSON-LD staat altijd de naam van de pijler.
function pijlerKruimels(ctx, id, rest) {
	const p = ctx.pillars.find(function (x) { return x.id === id; });
	return [{ label: 'Home', path: '', url: './' }, { label: p.label, smal: ctx.site.menu.telefoon.naam[id], path: p.path, url: p.path }].concat(rest || []);
}

function breadcrumbs(items) {
	return '<nav class="breadcrumbs" aria-label="Kruimelpad"><ol>'
		+ items.map(function (item, i) {
			const last = i === items.length - 1;
			const naam = h.tweeNamen(item.label, item.smal);
			return '<li>' + (last
				? '<span aria-current="page">' + naam + '</span>'
				: '<a href="' + item.url + '">' + naam + '</a>') + '</li>';
		}).join('')
		+ '</ol></nav>';
}

function breadcrumbsLd(items, site) {
	return {
		'@context': 'https://schema.org',
		'@type': 'BreadcrumbList',
		itemListElement: items.map(function (item, i) {
			return { '@type': 'ListItem', position: i + 1, name: item.label, item: site.url + '/' + item.path };
		})
	};
}

// Het blokje uit het teken als knop voor iets dat uitklapt (home.css > .uitklap): dicht de omtrek met een plus, open
// massief met een min. De laag eronder is de extrude bij aanwijzen. Alleen beeld: details/summary zegt zelf of het
// open of dicht is.
const BLOK_KNOP = '<span class="uitklap-blok" aria-hidden="true"><svg viewBox="0 0 34 21" focusable="false">'
	+ '<polygon class="uitklap-laag" points="33 9.3 17.1 20 1 11.7 16.9 1" transform="translate(0.75 0.75)"/>'
	+ '<polygon class="uitklap-vlak" points="33 9.3 17.1 20 1 11.7 16.9 1"/>'
	+ '<path class="uitklap-teken" d="M12.6 10.5h8.8"/><path class="uitklap-teken uitklap-v" d="M17 6.1v8.8"/></svg></span>';

// Kleine foto's met een bijschrift (pages.css > .foto-tegels): wat er in de winkels ligt (zakelijk.html) en voorbeelden van
// prints (3d-printservice.html). tegels: [{ file, d3, kop, tekst }]; kop en tekst zijn al HTML. De foto is de productuitsnede
// en heeft geen eigen beschrijving: de naam staat eronder. drie: drie naast elkaar, ook op een telefoon.
function fotoTegels(ctx, tegels, drie) {
	return '\t<ul class="foto-tegels' + (drie ? ' foto-tegels--drie' : '') + '">\n' + tegels.map(function (t) {
		return '\t\t<li><span class="foto-tegel-beeld">'
			+ h.img(ctx.images, t.file, { alt: '', sizes: drie ? '(max-width: 599px) 29vw, 222px' : '(max-width: 599px) 44vw, 164px', crop: true })
			+ (t.d3 ? '<span class="product-weergave">3D-weergave</span>' : '') + '</span>'
			+ '<strong>' + t.kop + '</strong> ' + t.tekst + '</li>';
	}).join('\n') + '\n\t</ul>\n';
}

// Een vraag met antwoord in een veelgestelde-vragenlijst. antwoord is al HTML (ge-escaped door de aanroeper).
function vraag(q, antwoord) {
	return '<details class="faq-item uitklap"><summary>' + BLOK_KNOP + '<span>' + h.esc(q) + '</span></summary><p>' + antwoord + '</p></details>';
}

// De voortgangslijn (wijzer.css, src/js/wijzer.js): een korte verticale lijn links naast de inhoud, met voor elk
// hoofdstuk of onderdeel een blokje uit het teken. Terwijl je leest loopt de lijn van boven naar beneden vol en zakt het
// blokje "hier" mee; gelezen blokjes zijn massief, wat nog komt is een stippelcontour. Met de muis toont een blokje zijn
// naam en spring je erheen. Eén aanwijzer voor waar je bent: geen nummers als "01 / 07", geen "Hierna" en geen balk.
// delen: [{ href, naam }]. nav: true als dit de inhoudsopgave van de pagina is (pijlerpagina's); op een casepagina
// staat "In dit verhaal" al bovenaan, dan is de lijn beeld met een snelkoppeling voor de muis.
const SPOOR_VORM = 'points="26,6.96 13.08,16 0,9.04 12.92,0" vector-effect="non-scaling-stroke"';
function spoor(delen, opts) {
	const nav = !!(opts && opts.nav);
	const punten = delen.map(function (d, i) {
		return '<li style="--i:' + i + '"><a class="spoor-punt" href="' + d.href + '"' + (nav ? '' : ' tabindex="-1"') + '>'
			+ '<svg viewBox="-3 -3 32 22" aria-hidden="true" focusable="false"><polygon ' + SPOOR_VORM + '/></svg>'
			+ '<span class="spoor-naam">' + h.esc(d.naam) + '</span></a></li>';
	}).join('');
	return (nav ? '<nav class="spoor" aria-label="Op deze pagina">' : '<div class="spoor" aria-hidden="true">')
		+ '<div class="spoor-baan" style="--n:' + delen.length + '">'
		+ '<span class="spoor-lijn" aria-hidden="true"><i class="spoor-vul"></i></span>'
		+ '<ol class="spoor-lijst">' + punten + '</ol>'
		+ '<span class="spoor-hier" aria-hidden="true"><svg viewBox="-5 -5 36 26" focusable="false">'
		+ '<polygon class="spoor-ring" ' + SPOOR_VORM + '/><polygon class="spoor-kern" ' + SPOOR_VORM + '/></svg></span>'
		+ '</div>'
		+ (nav ? '</nav>' : '</div>');
}

module.exports = {
	productCard: productCard, productRail: productRail, reviewsSection: reviewsSection,
	breadcrumbs: breadcrumbs, breadcrumbsLd: breadcrumbsLd, pijlerKruimels: pijlerKruimels, kicker: kicker, kiesTekst: kiesTekst, stars: stars, reviewCard: reviewCard,
	browserBalk: BROWSERBALK, blokKnop: BLOK_KNOP, vraag: vraag, keychainTeaser: keychainTeaser, spoor: spoor, familie: familie, fotoTegels: fotoTegels
};
