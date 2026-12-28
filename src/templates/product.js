// De productpagina (producten/<id>.html). Eén template voor alle producten.
const h = require('./helpers');
const c = require('./components');
const { handleidingLink } = require('./handleiding');
const { samensteller, groepProducten } = require('./samensteller');
const { marktRegel } = require('./markt');
const { productBon } = require('./bon');
const eigenKeuze = h.eigenKeuze;

// Hoe breed de grote foto staat (product.css > .pdp-kader); src/js/transition.js haalt met dezelfde maten alvast de foto op
const GALLERY_SIZES = '(max-width: 699px) 88vw, (max-width: 899px) 46vw, 560px';

// Een render zegt dat zelf, op het beeld: "weergave": "3d" in products.json (voor nu uit, zie zonder3dWeergave in helpers.js)
function is3d(image) {
	return Boolean(image) && image.weergave === '3d';
}

// "bij" is wat er verder op het beeld te zien is, zoals "eigen kleur"; dat blijft staan als het beeld geen render (meer) heet.
// Wisselt het beeld met de gekozen kleur en is er een render bij, dan staat het label altijd in de HTML; product.js toont of
// verbergt het.
function weergaveLabel(image, wisselt) {
	const tekst = wisselt || is3d(image) ? '3D-weergave' + (image.bij ? ', ' + image.bij : '') : h.metHoofdletter(image.bij || '');
	if (!tekst) return '';
	return '<span class="pdp-weergave"' + (wisselt ? ' data-weergave' : '') + (wisselt && !is3d(image) ? ' hidden' : '') + '>' + h.esc(tekst) + '</span>';
}

// Een lamp begint met de foto waarop hij brandt, tenzij je de kleur beter ziet als hij uit is ("lichtBegin": "uit" in
// products.json, bij de Helio Lamp: zijn foto met de lamp aan is bijna helemaal zwart en oranje)
function beginUit(product) { return product.lichtBegin === 'uit'; }
function eersteFoto(product) { return beginUit(product) ? product.kleuren[0].uit : product.images[0]; }

// Aan/uit-knop op de eerste foto van een lamp met kleurkeuze: wisselt tussen de foto met de lamp aan en uit. product.js
// leest hier ook af hoe hij begint.
function lichtKnop(product) {
	return '<div class="pdp-licht" role="group" aria-label="Lamp op de foto">'
		+ '<button type="button" data-licht="aan" aria-pressed="' + !beginUit(product) + '">Aan</button>'
		+ '<button type="button" data-licht="uit" aria-pressed="' + beginUit(product) + '">Uit</button></div>';
}

function gallery(product, ctx, root) {
	const kleuren = Boolean(product.kleuren && product.kleuren.length);
	const kleur3d = kleuren && product.kleuren.some(function (k) { return is3d(k.aan) || is3d(k.uit); });
	const fotos = [eersteFoto(product)].concat(product.images.slice(1));
	const aantal = fotos.length;
	const slides = fotos.map(function (image, i) {
		// In het kader staat de uitsnede met het product in het midden; vergroten toont de volledige foto
		const full = h.imgPath(ctx.images, image.file, 1600, root);
		const kleurDia = kleuren && i === 0;
		return '<li class="pdp-slide" id="foto-' + (i + 1) + '"' + (kleurDia ? ' data-kleur-dia' : '') + '>'
			+ '<button type="button" class="pdp-zoom" data-zoom="' + i + '" data-full="' + full + '" data-alt="' + h.esc(image.alt) + '"><span class="sr-only">Foto ' + (i + 1) + ' vergroten: </span>'
			+ h.img(ctx.images, image.file, { alt: image.alt, sizes: GALLERY_SIZES, root: root, eager: i === 0, crop: true })
			+ '</button>' + weergaveLabel(image, kleurDia && kleur3d) + (kleurDia ? lichtKnop(product) : '') + '</li>';
	}).join('\n\t\t\t');

	let thumbs = '';
	if (aantal > 1) {
		thumbs = '\t\t<ul class="pdp-thumbs" aria-label="Kies een foto">\n'
			+ fotos.map(function (image, i) {
				return '\t\t\t<li><button type="button" class="pdp-thumb' + (i === 0 ? ' is-active' : '') + '" data-slide="' + i + '" tabindex="-1" aria-label="Toon foto ' + (i + 1) + '"' + (i === 0 ? ' aria-current="true"' : '') + '>'
					+ h.img(ctx.images, image.file, { alt: '', sizes: '60px', root: root, crop: true }) + '</button></li>';
			}).join('\n') + '\n\t\t</ul>\n';
	}

	// id: de productpagina rendert pas als de galerij er is (layout.js, rel="expect"), voor de overgang vanaf de kaart
	return '<div class="pdp-gallery" id="pdp-foto" data-gallery>\n'
		+ '\t\t<div class="pdp-kader' + (aantal > 1 ? '' : ' pdp-kader--een') + '">\n'
		+ '\t\t<ul class="pdp-slides" data-slides tabindex="0" aria-label="Productfoto\'s van ' + h.esc(product.name) + '">\n\t\t\t' + slides + '\n\t\t</ul>\n'
		+ (product.badge ? '\t\t<span class="kaart-label">' + h.esc(product.badge) + '</span>\n' : '')
		// Op een telefoon staan er geen kleine foto's onder: dan zegt dit hoeveel er zijn
		+ (aantal > 1 ? '\t\t<span class="pdp-teller" aria-hidden="true"><span data-teller>1</span> van ' + aantal + '</span>\n' : '')
		+ '\t\t</div>\n'
		+ thumbs
		+ '\t</div>';
}

// Ontwerptool (producten met "personalize"): het podium met de live preview...
function keychainStage() {
	return '<div class="pdp-gallery" id="pdp-foto">\n'
		+ '\t\t<div class="keychain-stage">\n'
		+ '\t\t\t<span class="keychain-stage-label">Live voorbeeld</span>\n'
		+ '\t\t\t<canvas data-keychain-canvas role="img" aria-label="Voorbeeld van de sleutelhanger" width="1200" height="600"></canvas>\n'
		+ '\t\t</div>\n'
		+ '\t</div>';
}

const ZONDER_JS = '<noscript><p class="pdp-note">Zet JavaScript aan om te bestellen.</p></noscript>';

// ...en het invoerveld met de knoppen
function keychainBuyBox(product, ctx, root) {
	const variant = product.variants[0];
	return '<form class="keychain-form" data-keychain-form data-product="' + h.esc(product.id) + '" data-variant="' + h.esc(variant.id) + '" novalidate>\n'
		+ '\t\t\t<div class="keychain-field">\n'
		+ '\t\t\t\t<label for="kc-text">' + h.esc(product.personalize.label) + ' <small data-keychain-count aria-hidden="true"></small></label>\n'
		+ '\t\t\t\t<input type="text" id="kc-text" class="keychain-input" data-keychain-input placeholder="' + h.esc(product.personalize.placeholder) + '" autocapitalize="words" spellcheck="false" enterkeyhint="done" aria-describedby="kc-hint">\n'
		+ '\t\t\t\t<p class="keychain-hint" id="kc-hint" data-keychain-hint data-leeg="Vul eerst je straatnaam in.">Typ je straatnaam om je ontwerp te zien.</p>\n'
		+ '\t\t\t</div>\n'
		+ productBon(product, ctx, root)
		+ '\t\t\t<div class="keychain-actions">\n'
		+ '\t\t\t\t<button type="submit" class="btn btn-primary pdp-add">In winkelwagen</button>\n'
		+ '\t\t\t\t<button type="button" class="btn outline" data-keychain-download data-keychain-needs-text>Download voorbeeld (.png)</button>\n'
		// Het adres staat gecodeerd in de HTML (tegen spamrobots); keychain.js maakt de mailto-link
		+ '\t\t\t\t<a class="btn outline" href="' + root + 'contact.html" data-keychain-mail="' + h.mailCode(ctx.site.email) + '" data-keychain-needs-text>Bestel per mail</a>\n'
		+ '\t\t\t</div>\n'
		+ '\t\t\t' + ZONDER_JS + '\n'
		+ '\t\t</form>\n'
		+ '\t\t<p class="keychain-note">Het voorbeeld laat zien hoe je tekst op het bord komt. De echte sleutelhanger wordt laag voor laag geprint; kleur en letters kunnen daardoor licht afwijken.</p>\n'
		+ '\t\t<p class="deadline-note" data-deadlines="' + h.esc(JSON.stringify(ctx.site.deadlines || [])) + '" hidden></p>';
}

function buyBox(product, ctx, root) {
	if (product.personalize) return keychainBuyBox(product, ctx, root);
	// "3 naar keuze" (bundel.keuze): hier kies je welke; de winkelwagen maakt er de setprijs van (src/js/bundel.js)
	if (isKeuze(product)) {
		// Dezelfde samensteller als op de categoriepagina (shop.json > categoryPages > samenstellen), zonder prijstrap:
		// de prijs staat hier al boven
		const pagina = (ctx.site.categoryPages || []).find(function (cat) { return cat.samenstellen && cat.samenstellen.groep === product.bundel.groep; });
		if (!pagina) throw new Error(product.id + ': geen categoriepagina met samenstellen.groep "' + product.bundel.groep + '" in shop.json');
		const cfg = Object.assign({}, pagina.samenstellen, { kop: 'Kies je ' + pagina.samenstellen.meervoud });
		return samensteller(cfg, ctx, { root: root, huidig: product.id, compact: true }).replace(/\n(?=.)/g, '\n\t\t')
			+ '\t\t<p class="deadline-note" data-deadlines="' + h.esc(JSON.stringify(ctx.site.deadlines || [])) + '" hidden></p>';
	}
	if (product.sale === 'cart') {
		return '<form class="pdp-form" data-product="' + h.esc(product.id) + '">\n'
			+ keuzes(product, ctx, root)
			+ productBon(product, ctx, root)
			+ '\t\t\t<button type="submit" class="btn btn-primary btn-block pdp-add">In winkelwagen</button>\n'
			+ '\t\t\t' + ZONDER_JS + '\n'
			+ '\t\t</form>\n'
			// Eerlijke urgentie: verschijnt alleen in de weken voor een echte feestdag en verdwijnt daarna vanzelf (zie site.json > deadlines)
			+ '\t\t<p class="deadline-note" data-deadlines="' + h.esc(JSON.stringify(ctx.site.deadlines || [])) + '" hidden></p>';
	}
	if (product.sale === 'external') {
		return '<a class="btn btn-primary btn-block pdp-add" href="' + h.esc(product.externalUrl) + '" target="_blank" rel="noopener">' + h.esc(product.externalLabel) + '</a>\n'
			+ '\t\t<p class="pdp-note">Dit ontwerp is exclusief verkrijgbaar via de webshop van de opdrachtgever.</p>';
	}
	const name = h.esc(product.name);

	if (product.sale === 'request') {
		// Maatwerk: aanvraag direct op de productpagina, zonder omweg via het contactformulier
		return '<form class="request-form" data-request="offerte" data-product="' + h.esc(product.id) + '" novalidate>\n'
			+ '\t\t\t<h2 class="request-title">Vraag jouw prijs en ontwerp aan</h2>\n'
			+ '\t\t\t<div class="form-row">\n'
			+ '\t\t\t\t<div class="form-group"><label for="rq-name">Naam <span aria-hidden="true">*</span></label><input type="text" id="rq-name" name="name" required autocomplete="name"></div>\n'
			+ '\t\t\t\t<div class="form-group"><label for="rq-email">E-mailadres <span aria-hidden="true">*</span></label><input type="email" id="rq-email" name="email" required autocomplete="email"></div>\n'
			+ '\t\t\t</div>\n'
			+ '\t\t\t<div class="form-row">\n'
			+ '\t\t\t\t<div class="form-group"><label for="rq-size">Gewenste afmeting</label><input type="text" id="rq-size" name="size" placeholder="Bijv. 20 cm breed"></div>\n'
			+ '\t\t\t\t<div class="form-group form-group-narrow"><label for="rq-qty">Aantal</label><input type="number" id="rq-qty" name="quantity" min="1" value="1" inputmode="numeric"></div>\n'
			+ '\t\t\t</div>\n'
			+ '\t\t\t<div class="form-group"><label for="rq-text">Wat wil je laten maken? <span aria-hidden="true">*</span></label><textarea id="rq-text" name="text" rows="3" required maxlength="3000" placeholder="Je logo, naam of idee, en waar hij komt te staan"></textarea></div>\n'
			+ '\t\t\t' + h.uploadField(ctx.site, 'offerte', { label: 'Je logo of afbeelding', hint: 'Het liefst als SVG, PDF of een scherpe PNG. Nog niet bij de hand? Dan mail je het later.' }) + '\n'
			+ '\t\t\t<input type="checkbox" name="botcheck" class="botcheck" tabindex="-1" autocomplete="off" aria-hidden="true">\n'
			+ '\t\t\t' + h.nieuwsbriefCheckbox('rq-nieuwsbrief') + '\n'
			+ '\t\t\t' + h.privacyCheckbox(ctx.site, root, 'rq-privacy', false) + '\n'
			+ '\t\t\t<p class="checkout-msg" data-request-msg role="alert"></p>\n'
			+ '\t\t\t' + h.verzendKnop('Verstuur aanvraag') + '\n'
			+ '\t\t\t<p class="pdp-note">Vrijblijvend. Je krijgt eerst een voorstel met prijs en levertijd, meestal binnen 3 tot 4 werkdagen. Ga je akkoord, dan betaal je vooraf met een betaalverzoek. Wat ik met jouw ontwerp maak, is alleen voor jou en kan niet retour.</p>\n'
			+ '\t\t</form>\n'
			+ '\t\t<div class="request-success" data-request-success hidden tabindex="-1"><strong>Bedankt, je aanvraag is verstuurd!</strong><p>Je hoort meestal binnen 3 tot 4 werkdagen van me, met een voorstel.</p></div>';
	}
	return '<form class="request-form" data-request="beschikbaarheid" data-product="' + h.esc(product.id) + '" novalidate>\n'
		+ '\t\t\t<h2 class="request-title">Houd mij op de hoogte</h2>\n'
		+ '\t\t\t<div class="form-group"><label for="rq-email">E-mailadres <span aria-hidden="true">*</span></label><input type="email" id="rq-email" name="email" required autocomplete="email" placeholder="je@email.nl"></div>\n'
		+ '\t\t\t<input type="checkbox" name="botcheck" class="botcheck" tabindex="-1" autocomplete="off" aria-hidden="true">\n'
		+ '\t\t\t' + h.privacyCheckbox(ctx.site, root, 'rq-privacy', false) + '\n'
		+ '\t\t\t<p class="checkout-msg" data-request-msg role="alert"></p>\n'
		+ '\t\t\t' + h.verzendKnop('Laat het me weten') + '\n'
		+ '\t\t\t<p class="pdp-note">Dit product is op dit moment niet te bestellen. Je krijgt één bericht zodra hij er weer is, verder niets.</p>\n'
		+ '\t\t</form>\n'
		+ '\t\t<div class="request-success" data-request-success hidden tabindex="-1"><strong>Genoteerd!</strong><p>Je hoort van mij zodra de ' + name + ' weer beschikbaar is.</p></div>';
}

// Bij sommige lampen hangt de prijs af van de kleur: een voet in een andere kleur dan de kap kost meer (products.json > kleuren >
// variant). Klik je een kleur aan, dan volgt de uitvoering vanzelf (src/js/product.js). Alleen bij "Eigen" kies je haar zelf.
function prijsPerKleur(product) {
	return Boolean(product.kleuren && product.kleuren.length && product.kleuren[0].variant);
}

// De keuzes op volgorde. Bij een lamp eerst de kleur (daar verandert de foto van), bij een model eerst de maat. Het veld
// voor een eigen kleur staat meteen onder de kleuren, een eigen tekst onder de uitvoering waar hij bij hoort.
function keuzes(product, ctx, root) {
	const kleur = kleurKeuze(product, ctx, root);
	if (!kleur) return variantKeuze(product) + wensVeld(product);
	if (prijsPerKleur(product)) return kleur + variantKeuze(product) + wensVeld(product);
	return product.kleuren ? kleur + wensVeld(product) + variantKeuze(product) : variantKeuze(product) + kleur + wensVeld(product);
}

// Wat je als eerste kiest, voor de koopbalk: die brengt je daar eerst naartoe en verkoopt niet ongevraagd de eerste
// uitvoering. Leeg: er valt niets te kiezen.
function balkKeuze(product) {
	if (product.kleuren) return 'Kies je kleur';
	if (product.variants.length > 1) return isMaat(product) ? 'Kies je maat' : 'Kies je uitvoering';
	return product.wish && product.wish.vast ? 'Kies je kleur' : '';
}

function isMaat(product) {
	return product.variants.every(function (v) { return /\d\s*(cm|mm)\b/i.test(v.label || ''); });
}

// De uitvoeringen als tegels naast elkaar: wat het is, wat dat betekent (het deel na de komma in het label) en de prijs
function variantKeuze(product) {
	if (product.variants.length < 2) return '\t\t\t<input type="hidden" name="variant" value="' + h.esc(product.variants[0].id) + '">\n';
	const perKleur = prijsPerKleur(product); // dan staan de tegels er alleen bij een eigen kleur
	return '\t\t\t<fieldset class="keuze" ' + (perKleur ? 'data-bij-eigen hidden' : 'data-keuze') + '>\n\t\t\t\t<legend>'
		+ (perKleur ? 'Eén of twee kleuren?' : (isMaat(product) ? 'Kies je maat' : (product.type === 'lamp' ? 'Kies je lamp' : 'Kies je uitvoering'))) + '</legend>\n'
		+ '\t\t\t\t<div class="tegels">\n'
		+ product.variants.map(function (variant, i) {
			const knip = variant.label.indexOf(', ');
			const naam = knip === -1 ? variant.label : variant.label.slice(0, knip);
			const bij = knip === -1 ? '' : variant.label.slice(knip + 2);
			return '\t\t\t\t\t<label class="tegel"><input type="radio" name="variant" value="' + h.esc(variant.id) + '" data-price="' + variant.price + '"' + (i === 0 ? ' checked' : '')
				+ (perKleur ? (i === 0 ? ' data-vraag="Welke kleur wil je?" data-voorbeeld="Bijv. mosgroen"' : ' data-vraag="Welke kleuren wil je?" data-voorbeeld="Bijv. kap crème, voet groen"') : '') + '>'
				+ '<span class="tegel-naam">' + h.esc(naam) + '</span>' + (bij ? ' <span class="tegel-bij">' + h.esc(bij) + '</span>' : '')
				+ ' <span class="tegel-prijs">' + h.euro(variant.price) + '</span></label>';
		}).join('\n') + '\n\t\t\t\t</div>\n\t\t\t</fieldset>\n';
}

// Wensveld: gaat mee als tekst bij de winkelwagenregel en staat zo ook in de bestelmail. Bij een kleurkeuze verschijnt het
// pas bij "Eigen kleur"; anders gaat de tekst van de gekozen kleur mee. Dan max. 50 tekens: product.js zet er "Eigen: "
// voor en de regel mag 60 tekens zijn (regels.js). Hoort de tekst bij één uitvoering (wish.variant, zoals "Met eigen
// tekst"), dan verschijnt het veld pas als die gekozen is en moet er iets in staan; bij een andere uitvoering gaat er
// geen tekst mee (regels.js).
function wensVeld(product) {
	const kleur = Boolean(product.kleuren && product.kleuren.length) || Boolean(product.wish && product.wish.vast);
	const wens = product.wish || (kleur ? Object.assign(prijsPerKleur(product) ? { label: 'Welke kleur wil je?', placeholder: 'Bijv. mosgroen' } : { label: 'Welke kleuren wil je?', placeholder: 'Bijv. kap crème, voet groen' },
		{ hint: 'Ik stem je kleuren met je af voordat ik ga printen.' }) : null);
	if (!wens) return '';
	const tekstBij = wens.variant || '';
	return '\t\t\t<div class="pdp-wish"' + (kleur ? ' data-kleur-wens hidden' : (tekstBij ? ' data-tekst-bij="' + h.esc(tekstBij) + '"' + (product.variants[0].id === tekstBij ? '' : ' hidden') : '')) + '>\n'
		+ '\t\t\t\t<label for="pdp-wish">' + h.esc(wens.label) + '</label>\n'
		+ '\t\t\t\t<input type="text" id="pdp-wish" name="wish" maxlength="' + (kleur ? 50 : (wens.max || 60)) + '" placeholder="' + h.esc(wens.placeholder) + '" aria-describedby="pdp-wish-hint">\n'
		+ '\t\t\t\t<p class="pdp-wish-hint" id="pdp-wish-hint">' + h.esc(wens.hint) + ' Met ' + eigenKeuze(product) + ' kan het product niet retour, want dat maak ik dan alleen voor jou.</p>\n'
		+ (tekstBij ? '\t\t\t\t<p class="field-error" id="pdp-wish-fout" data-tekst-fout data-leeg="' + h.esc(wens.leeg || 'Vul je tekst in.') + '" role="alert" hidden></p>\n' : '')
		+ '\t\t\t</div>\n';
}

// Kleurkeuze. Een lamp met vaste kleuren (products.json > kleuren): per combinatie een staal, kap boven en voet onder, met
// de foto's aan en uit. Een product met een kleurwens en een standaardkleur (wish > vast): die kleur naast "Eigen kleur",
// als twee tegels met tekst; zijn er meer standaardkleuren, dan ook stalen. De gekozen tekst ("Kap crème, voet
// terracotta") gaat als wens mee met de winkelwagenregel; de bestelfunctie kent dat veld al.
function kleurKeuze(product, ctx, root) {
	const lamp = Boolean(product.kleuren && product.kleuren.length);
	const vast = lamp ? product.kleuren : (product.wish && product.wish.vast) || [];
	if (!vast.length) return '';
	function beeld(b) {
		return h.esc(JSON.stringify({
			src: h.imgPath(ctx.images, b.file, 800, root, true),
			srcset: h.cropSrcset(ctx.images, b.file, root),
			full: h.imgPath(ctx.images, b.file, 1600, root),
			alt: b.alt,
			d3: is3d(b)
		}));
	}
	const eigen = eigenKeuze(product).replace(/^een /, '');
	const eigenNaam = eigen.charAt(0).toUpperCase() + eigen.slice(1);
	function invoer(k, i) {
		return '<input type="radio" name="kleur" value="' + h.esc(k.id) + '" data-tekst="' + h.esc(k.tekst) + '" data-naam="' + h.esc(k.naam) + '"' + (k.variant ? ' data-variant="' + h.esc(k.variant) + '"' : '')
			+ (k.aan ? ' data-aan="' + beeld(k.aan) + '" data-uit="' + beeld(k.uit) + '"' : '') + (i === 0 ? ' checked' : '') + '>';
	}
	const invoerEigen = '<input type="radio" name="kleur" value="eigen" data-naam="' + h.esc(eigenNaam) + '">';
	if (!lamp && vast.length === 1) {
		return '\t\t\t<fieldset class="keuze keuze--kleur" data-keuze>\n\t\t\t\t<legend>Kies je kleur</legend>\n\t\t\t\t<div class="tegels tegels--staal' + (/\S{12}/.test(vast[0].naam) ? ' tegels--lang' : '') + '">\n'
			+ '\t\t\t\t\t<label class="tegel tegel--staal">' + invoer(vast[0], 0) + staal(vast[0].vlakken) + '<span class="tegel-naam">' + h.esc(vast[0].naam) + '</span> <span class="tegel-bij">' + h.esc(vast[0].bij || 'Zoals op de foto') + '</span></label>\n'
			+ '\t\t\t\t\t<label class="tegel tegel--staal">' + invoerEigen + STAAL_EIGEN + '<span class="tegel-naam">' + h.esc(eigenNaam) + '</span> <span class="tegel-bij">Typ welke je wilt</span></label>\n'
			+ '\t\t\t\t</div>\n\t\t\t</fieldset>\n';
	}
	return '\t\t\t<fieldset class="keuze keuze--kleur" data-keuze>\n\t\t\t\t<legend>Kleur: <span data-kleur-naam>' + h.esc(vast[0].naam) + '</span></legend>\n'
		+ '\t\t\t\t<div class="stalen">\n'
		+ vast.map(function (k, i) {
			return '\t\t\t\t\t<label class="staal" title="' + h.esc(k.naam) + '">' + invoer(k, i) + staal(lamp ? null : k.vlakken, k) + '<span class="sr-only">' + h.esc(k.naam) + '</span></label>';
		}).join('\n') + '\n'
		+ '\t\t\t\t\t<label class="staal staal--eigen">' + invoerEigen + '<span class="staal-tekst">Eigen</span><span class="sr-only"> kleuren</span></label>\n'
		+ '\t\t\t\t</div>\n'
		+ (beginUit(product) ? '\t\t\t\t<p class="pdp-wish-hint">Met de lamp aan wordt de kleur lichter en warmer.</p>\n' : '')
		// Waarom de prijs verandert als je een andere kleur aanklikt. Bij "Eigen" staat hetzelfde op de tegels.
		+ (prijsPerKleur(product) ? '\t\t\t\t<p class="pdp-wish-hint" data-bij-vast>Eén kleur ' + h.euro(product.variants[0].price) + ', voet in een andere kleur ' + h.euro(product.variants[1].price) + '.</p>\n' : '')
		+ '\t\t\t</fieldset>\n';
}

const STAAL_EIGEN = '<span class="kleur-staal kleur-staal-eigen" aria-hidden="true"></span>';

// Een rond kleurstaal: van een lamp de kap boven en de voet onder, van een ander product een tot drie banen (vlakken)
function staal(vlakken, lamp) {
	if (!vlakken) return '<span class="kleur-staal" style="--kap:' + lamp.kap + ';--voet:' + lamp.voet + '" aria-hidden="true"></span>';
	const stap = 100 / vlakken.length;
	return '<span class="kleur-staal" style="background:linear-gradient(' + vlakken.map(function (k, i) {
		return k + ' ' + Math.round(i * stap) + '% ' + Math.round((i + 1) * stap) + '%';
	}).join(',') + ')" aria-hidden="true"></span>';
}

// Zo zit hij in elkaar (optioneel, "opbouw" in products.json): explosietekening met de onderdelen op volgorde. Staan de losse
// delen van de lamp klaar (data/opbouw.json), dan blijft het beeld staan en gaat de lamp uit elkaar terwijl je doorscrolt
// (src/js/opbouw.js). De baan is het stuk pagina waarover het beeld blijft staan.
function opbouwSection(product, ctx, root) {
	const o = product.opbouw;
	if (!o) return '';
	const los = ctx.opbouw && ctx.opbouw[product.id];
	// De cijfers van de lijst in het beeld, rechts naast hun deel: op een telefoon staat de lijst eronder en niet ernaast
	const cijfers = los ? '<span class="opbouw-nrs" aria-hidden="true">' + ['kap', 'fitting', 'voet', 'bodem'].filter(function (deel) { return los.plek[deel]; }).slice(0, o.stappen.length).map(function (deel, i) {
		const p = los.plek[deel], kap = los.plek.kap;
		// Steekt de fitting nog half in de kap, dan staat zijn cijfer naast het deel dat je ziet
		const boven = deel === 'fitting' && kap ? Math.max(p[1], kap[1] + kap[3]) : p[1];
		return '<span class="opbouw-nr opbouw-nr--' + deel + '"><b style="left:' + Math.round(p[0] + p[2]) + '%;top:' + Math.round((boven + p[1] + p[3]) / 2) + '%">' + (i + 1) + '</b></span>';
	}).join('') + '</span>' : '';
	return '<section class="container pdp-opbouw' + (los ? ' pdp-opbouw--los' : '') + '" aria-labelledby="opbouw-heading">\n'
		+ '\t<div class="pdp-opbouw-uitleg">\n'
		+ '\t\t<h2 id="opbouw-heading">' + h.esc(o.kop) + '</h2>\n'
		+ '\t\t<div class="pdp-opbouw-tekst">\n'
		+ '\t\t\t<ol class="pdp-opbouw-lijst">\n'
		+ o.stappen.map(function (st) { return '\t\t\t\t<li><strong>' + h.esc(st.deel) + '</strong> ' + h.esc(st.tekst) + '</li>'; }).join('\n') + '\n'
		+ '\t\t\t</ol>\n'
		+ (o.noot ? '\t\t\t<p class="pdp-opbouw-noot">' + h.esc(o.noot) + '</p>\n' : '')
		+ '\t\t</div>\n'
		+ '\t</div>\n'
		+ '\t<div class="pdp-opbouw-baan">\n'
		+ '\t\t<figure class="pdp-opbouw-beeld"' + (los ? ' data-opbouw="' + h.esc(JSON.stringify(Object.assign({ map: root + 'assets/opbouw/' + product.id + '-' }, los))) + '"' : '') + '>' + h.img(ctx.images, o.beeld.file, { alt: o.beeld.alt, sizes: '(max-width: 900px) 100vw, 460px', root: root })
		+ cijfers + (is3d(o.beeld) ? '<span class="pdp-weergave">3D-weergave</span>' : '') + '</figure>\n'
		+ '\t</div>\n'
		+ '</section>\n';
}

// De familie waar een lamp bij hoort (shop.json > lampfamilie): allemaal naast elkaar, in de juiste verhouding
function familieSection(product, ctx, root) {
	const f = ctx.shop && ctx.shop.lampfamilie;
	if (!f || f.leden.indexOf(product.id) === -1) return '';
	return '<div class="container">' + c.familie(ctx, root, product.id) + '</div>\n';
}

// Introductieprijs: geen doorgestreepte "van"-prijs (die mag alleen als je hem echt hebt gevraagd), maar
// in gewone taal tot wanneer de prijs geldt en wat hij daarna wordt. build.js rekent de datum zelf na.
function introNote(product) {
	if (!(product.intro && product.intro.active)) return '';
	const until = new Date(product.intro.until + 'T12:00:00').toLocaleDateString('nl-NL', { day: 'numeric', month: 'long', year: 'numeric' });
	return '\t\t<p class="pdp-intro-note"><strong>Introductieprijs</strong> tot en met ' + until
		+ '. Daarna ' + h.euro(product.variants[0].regularPrice) + '.</p>\n';
}

// Echte aantallen ("geprint" in products.json, geteld uit de facturen). Bewust "geprint" en niet "tevreden klanten":
// het meeste ging via winkels.
function geprintNote(product) {
	if (!product.geprint) return '';
	return '\t\t<p class="pdp-bewijs">Al ' + h.aantalTekst(product.geprint) + ' keer geprint</p>\n';
}

function isKeuze(product) {
	return Boolean(product.bundel && product.bundel.keuze);
}

// Een los product uit een bundelgroep (de kerstornamenten): de setprijzen, en dat de winkelwagen ze vanzelf toepast.
// De prijzen komen uit de setproducten zelf, zodat ze meeveranderen.
function bundelNote(product, ctx, root) {
	if (!(product.bundel && product.bundel.kort)) return '';
	const g = groepProducten(product.bundel.groep, ctx.products);
	const delen = [];
	if (g.keuze) delen.push(g.keuze.bundel.keuze + ' naar keuze ' + h.euro(g.keuze.variants[0].price));
	if (g.alle) delen.push('alle ' + g.leden.length + ' ' + h.euro(g.alle.variants[0].price));
	if (!delen.length) return '';
	const pagina = (ctx.site.categoryPages || []).find(function (cat) { return cat.samenstellen && cat.samenstellen.groep === product.bundel.groep; });
	return '\t\t<p class="pdp-set-note">Als set voordeliger: ' + delen.join(', ') + '. Je winkelwagen rekent de setprijs vanzelf.'
		+ (pagina ? ' <a href="' + root + pagina.slug + '.html#samenstellen">Stel je set samen</a>' : '') + '</p>\n';
}

// Een kraam op een markt (shop.json > markt): op de productpagina's van die groep een regel met een link naar de melding
function marktNote(product, ctx, root) {
	const groep = product.bundel && product.bundel.groep;
	if (!groep) return '';
	const pagina = (ctx.site.categoryPages || []).find(function (cat) { return cat.samenstellen && cat.samenstellen.groep === groep; });
	return marktRegel(ctx.site, groep, pagina ? root + pagina.slug + '.html' : '');
}

// Zekerheden onder de koopknop: wat er gebeurt als je klikt. Betalen, levertijd en bedenktijd volgens de voorwaarden.
const VINK = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m5 12.5 4.6 4.6L19 7.5"/></svg>';
function zekerheden(product, ctx, root) {
	const regels = [];
	const garantie = '<a href="' + root + 'garantie.html">Je wettelijke garantierechten</a>'; // de verplichte EU-kennisgeving, met één klik te zien vóór de bestelling
	if (product.sale === 'cart') {
		const eigen = eigenKeuze(product);
		regels.push('<strong>Je betaalt nu niets.</strong> Ik neem eerst contact met je op, meestal binnen 3 tot 4 werkdagen.');
		regels.push((product.personalize ? '<strong>Speciaal voor jou 3D-geprint.</strong> Na je akkoord en betaling' : '<strong>Geprint na je bestelling.</strong> Als alles rond is,') + ' in ongeveer 1 week klaar. Nodig voor een bepaalde dag? Zet die bij je aanvraag.');
		regels.push(product.personalize
			? '<strong>Kan niet retour.</strong> Hij krijgt jouw tekst, dus controleer je spelling goed.'
			: '<strong>14 dagen bedenktijd.</strong>' + (eigen ? ' Alleen niet met ' + eigen + ', want dat maak ik voor jou alleen.' : ' Niet tevreden? Dan mag hij terug.'));
	}
	if (product.sale === 'external') return ''; // die koop je bij een ander, met de garantie van die winkel
	return (regels.length ? '\t\t<ul class="zeker">\n' + regels.map(function (r) { return '\t\t\t<li>' + VINK + '<span>' + r + '</span></li>'; }).join('\n') + '\n\t\t</ul>\n' : '')
		+ '\t\t<p class="pdp-garantie">' + garantie + '</p>\n';
}

// Wie het maakt, met een gezicht: onder de koopknop. Plus de winkels waar het product ook ligt (shop.json > verkooppunten).
function makerBlock(product, ctx, root) {
	const site = ctx.site;
	const portret = site.homeImages && site.homeImages.about;
	const winkels = (site.verkooppunten || []).filter(function (v) { return v.producten.indexOf(product.id) !== -1; });
	return '\t\t<div class="pdp-maker">\n'
		+ (portret ? '\t\t\t' + h.img(ctx.images, portret.file, { alt: '', sizes: '56px', root: root, className: 'pdp-maker-foto' }) + '\n' : '')
		+ '\t\t\t<p>Ik ontwerp en print elk stuk zelf in ' + h.esc(site.pickupLocation) + '.'
		+ (product.sale === 'external' ? ' Heb je een vraag?' : ' Vraag over kleur of maat?') + ' <a href="' + root + 'contact.html?onderwerp=tastbaar&amp;product=' + h.esc(product.id) + '">Stuur me een bericht</a>'
		+ '<span data-chat-regel hidden> of <button type="button" class="tekstknop" data-chat-open>vraag het Jelly-bot</button></span>.'
		+ '<span class="pdp-maker-naam">Jelger</span></p>\n'
		+ '\t\t</div>\n'
		+ (winkels.length ? '\t\t<p class="pdp-verkooppunten"><strong>' + (product.sale === 'external' ? 'Te koop bij' : 'Ook te koop bij') + '</strong> ' + h.esc(h.verkooppuntenZin(winkels)) + '.</p>\n' : '');
}

// Achtergrond (optioneel, "achtergrond" in products.json): het verhaal achter een ontwerp, met tussenkoppen. Voor
// D'r Joep de geschiedenis van het monument op de Markt (content-gap-analyse 16-11-2026: de top 10 vertelt dat verhaal,
// de productpagina niet). Alleen feiten uit de bronnen die daar staan.
function achtergrondSection(product) {
	const a = product.achtergrond;
	if (!a || !a.blokken || !a.blokken.length) return '';
	return '<section class="container pdp-achtergrond" aria-labelledby="achtergrond-heading">\n'
		+ '\t<h2 id="achtergrond-heading">' + h.esc(a.kop) + '</h2>\n'
		+ (a.intro ? '\t<p class="pdp-achtergrond-intro">' + h.esc(a.intro) + '</p>\n' : '')
		+ '\t<div class="pdp-achtergrond-blokken">\n'
		+ a.blokken.map(function (b) {
			return '\t\t<div class="pdp-achtergrond-blok">\n\t\t\t<h3>' + h.esc(b.kop) + '</h3>\n'
				+ b.tekst.map(function (t) { return '\t\t\t<p>' + h.esc(t) + '</p>'; }).join('\n') + '\n\t\t</div>';
		}).join('\n') + '\n'
		+ '\t</div>\n'
		+ '</section>\n';
}

// Vragen over dit product (optioneel, "faq" in products.json), ook als FAQPage voor zoekmachines
function vragenSection(product) {
	if (!product.faq || !product.faq.length) return '';
	return '<section class="container pdp-vragen" aria-labelledby="vragen-heading">\n'
		+ '\t<h2 id="vragen-heading">Vragen over dit ontwerp</h2>\n'
		+ '\t<div class="faq">\n' + product.faq.map(function (v) { return '\t\t' + c.vraag(v.q, h.esc(v.a)); }).join('\n') + '\n\t</div>\n'
		+ '</section>\n';
}

// Promovideo (optioneel, "video" in products.json). Laadt pas als de bezoeker op play drukt.
function videoSection(product, ctx, root) {
	if (!product.video) return '';
	const video = product.video;
	return '<section class="container pdp-video" aria-labelledby="video-heading">\n'
		+ '\t<h2 id="video-heading">' + h.esc(video.heading || 'Bekijk de video') + '</h2>\n'
		+ '\t<video controls preload="none" playsinline width="1280" height="720" poster="' + h.imgPath(ctx.images, video.poster, 1200, root) + '">\n'
		+ '\t\t<source src="' + root + 'assets/video/' + h.esc(video.file) + '" type="video/mp4">\n'
		+ '\t\tJe browser kan deze video niet afspelen.\n'
		+ '\t</video>\n'
		+ (video.alt ? '\t<p class="pdp-video-caption">' + h.esc(video.alt) + '</p>\n' : '')
		+ '</section>\n';
}

function productLd(product, ctx) {
	const site = ctx.site;
	const url = site.url + '/' + h.productUrl(product);
	const data = {
		'@context': 'https://schema.org',
		'@type': 'Product',
		name: product.name,
		description: product.seo.description,
		sku: product.id,
		url: url,
		image: product.images.map(function (image) { return site.url + '/' + h.imgPath(ctx.images, image.file, 1600); }),
		brand: { '@type': 'Brand', name: site.name },
		category: site.types[product.type].label
	};
	if (product.material) data.material = product.material;

	// Retourbeleid volgens de voorwaarden (art. 6): standaardproducten binnen 14 dagen na ontvangst per post terug, en de
	// koper betaalt het terugsturen zelf (ReturnShippingFees zou betekenen dat de winkel er een bedrag voor rekent, en dat
	// wil Google er dan bij). Maatwerk met een eigen tekst valt erbuiten: het hele product (personalize) of alleen de
	// uitvoering waar de tekst bij hoort (wish.variant).
	function retour(variant) {
		if (product.personalize || (product.wish && product.wish.variant === variant.id)) {
			return { '@type': 'MerchantReturnPolicy', applicableCountry: 'NL', returnPolicyCategory: 'https://schema.org/MerchantReturnNotPermitted' };
		}
		return {
			'@type': 'MerchantReturnPolicy',
			applicableCountry: 'NL',
			returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow',
			merchantReturnDays: 14,
			returnMethod: 'https://schema.org/ReturnByMail',
			returnFees: 'https://schema.org/ReturnFeesCustomerResponsibility'
		};
	}

	function offer(variant) {
		return {
			'@type': 'Offer',
			name: variant.label || product.name,
			price: variant.price.toFixed(2),
			priceCurrency: 'EUR',
			availability: 'https://schema.org/InStock',
			itemCondition: 'https://schema.org/NewCondition',
			url: url,
			// Zolang de introductieprijs loopt, weet Google tot wanneer deze prijs geldt
			priceValidUntil: product.intro && product.intro.active ? product.intro.until : undefined,
			hasMerchantReturnPolicy: retour(variant),
			seller: { '@type': 'Organization', name: site.name }
		};
	}

	if (product.sale === 'cart' && product.variants.length === 1) {
		data.offers = offer(product.variants[0]);
	} else if (product.sale === 'cart') {
		const prices = product.variants.map(function (v) { return v.price; });
		data.offers = {
			'@type': 'AggregateOffer',
			priceCurrency: 'EUR',
			lowPrice: Math.min.apply(null, prices).toFixed(2),
			highPrice: Math.max.apply(null, prices).toFixed(2),
			offerCount: product.variants.length,
			offers: product.variants.map(offer)
		};
	} else if (product.sale === 'request' && product.priceFrom != null) {
		data.offers = { '@type': 'AggregateOffer', priceCurrency: 'EUR', lowPrice: product.priceFrom.toFixed(2), url: url };
	} else {
		// Zonder aanbod (extern / binnenkort) geen Product-schema: Google keurt dat af
		return null;
	}
	return data;
}

// "Past erbij": vier producten. Eerst wat bij dit product hoort (products.json > related), aangevuld in de volgorde van de
// webshop: eerst uit dezelfde collectie, dan de rest. Niet wat al in de lampfamilie op de pagina staat.
const PAST_ERBIJ = 4;
function pastErbij(product, ctx) {
	const familie = ctx.shop && ctx.shop.lampfamilie && ctx.shop.lampfamilie.leden.indexOf(product.id) !== -1 ? ctx.shop.lampfamilie.leden : [];
	const kan = function (p) { return p && p.id !== product.id && familie.indexOf(p.id) === -1; };
	const eerst = (product.related || []).map(function (id) { return ctx.byId[id]; }).filter(kan);
	const volgorde = ((ctx.site.winkel && ctx.site.winkel.volgorde) || []).map(function (id) { return ctx.byId[id]; })
		.filter(function (p) { return kan(p) && p.sale === 'cart' && !p.seizoen && eerst.indexOf(p) === -1; });
	const zelfde = volgorde.filter(function (p) { return p.collection === product.collection; });
	return eerst.concat(zelfde, volgorde.filter(function (p) { return zelfde.indexOf(p) === -1; })).slice(0, PAST_ERBIJ);
}

function productPage(product, ctx) {
	const site = ctx.site;
	const root = '../';
	// Op de productpagina staat de eerste variant voorgeselecteerd, dus toon díe prijs (geen "Vanaf")
	const price = product.sale === 'cart' ? h.euro(product.variants[0].price) : h.priceLabel(product);
	const first = eersteFoto(product);

	// Kruimelpad met de categorie van het product (keuze eigenaar, 27-11-2026): de categoriepagina die op het type van
	// het product filtert, anders die op de collectie (shop.json > categoryPages)
	const categorie = (site.categoryPages || []).find(function (cat) { return cat.filter && cat.filter.type === product.type; })
		|| (site.categoryPages || []).find(function (cat) { return cat.filter && cat.filter.collection === product.collection; });
	const crumbs = [
		{ label: 'Home', path: '', url: root },
		{ label: 'Webshop', path: 'webshop.html', url: root + 'webshop.html' }
	].concat(categorie ? [{ label: categorie.label, path: categorie.slug + '.html', url: root + categorie.slug + '.html' }] : [])
		.concat([{ label: product.name, path: h.productUrl(product) }]);

	// De maten eerst, het materiaal als laatste
	const specs = product.specs.slice();
	if (product.material) specs.push({ label: 'Materiaal', value: product.material });

	const related = pastErbij(product, ctx);
	const feiten = product.kern.pagina.join(' · ').replace(/(\d) (?=(?:mm|cm|m)\b)/g, '$1\u00a0'); // "25 cm" blijft op één regel
	const kies = product.sale === 'cart' && !product.personalize && !isKeuze(product) ? balkKeuze(product) : '';
	const reviews = ctx.reviews.filter(function (r) { return r.products.indexOf(product.id) !== -1; });

	const main = '<div class="container pdp-container">\n'
		// In beeld zonder "Home" (het logo gaat daar al heen); voor Google blijft het hele pad staan
		+ '\t' + c.breadcrumbs(crumbs.slice(1)) + '\n'
		+ '\t<article class="pdp"' + (product.personalize ? ' data-keychain' : '') + '>\n'
		+ '\t' + (product.personalize ? keychainStage() : gallery(product, ctx, root)) + '\n'
		+ '\t<div class="pdp-buy">\n'
		+ (product.personalize && product.badge ? '\t\t<p class="pdp-badge">' + h.esc(product.badge) + '</p>\n' : '')
		+ '\t\t<h1 class="pdp-title">' + h.esc(product.name) + '</h1>\n'
		+ '\t\t<p class="pdp-feiten">' + h.esc(feiten.charAt(0).toUpperCase() + feiten.slice(1)) + '</p>\n'
		+ (price ? '\t\t<p class="pdp-prijsregel"><span class="pdp-price" id="pdp-price" aria-live="polite">' + price + '</span>' + (product.sale === 'cart' || product.sale === 'request' ? ' <small>incl. btw</small>' : '') + '</p>\n' : '\t\t<p class="pdp-price pdp-price-muted">Binnenkort beschikbaar</p>\n')
		+ introNote(product)
		+ bundelNote(product, ctx, root)
		+ marktNote(product, ctx, root)
		+ geprintNote(product)
		// "3 naar keuze" heeft geen eigen bon: je stelt hem hier samen
		+ (isKeuze(product) ? '\t\t<p class="pdp-price-note">' + h.esc(site.shipping.note) + '</p>\n' : '')
		+ '\t\t' + buyBox(product, ctx, root) + '\n'
		+ zekerheden(product, ctx, root)
		+ (product.sale === 'cart'
			? '\t\t<details class="pdp-delivery">\n\t\t\t<summary>Levering, betalen en retour</summary>\n'
				+ '\t\t\t<p>' + h.esc(site.delivery.leadTimeLong) + '</p>\n\t\t\t<p>' + h.esc(site.delivery.shipping) + ' ' + h.esc(site.delivery.pickup) + '</p>\n'
				// Betalen (keuze eigenaar, 25-12-2026): op maat altijd vooraf, een standaarduitvoering mag bij het ophalen
				+ '\t\t\t<p>' + (product.personalize
					? 'Deze sleutelhanger maak ik speciaal voor jou, met jouw tekst. Je betaalt hem vooraf met een betaalverzoek, ook als je hem ophaalt.'
					: h.esc(site.delivery.payment) + (eigenKeuze(product) ? ' Koos je ' + eigenKeuze(product) + ', dan ' + h.esc(site.delivery.paymentCustom) : ''))
				+ '</p>\n'
				// Bedenktijd volgens de voorwaarden (art. 6); bij maatwerk met een eigen tekst staat de uitzondering al bij de tool
				+ '\t\t\t<p>' + (product.personalize
					? 'Omdat hij alleen voor jou is, kan hij niet retour.'
					: 'Niet tevreden? Een standaardproduct mag je terugsturen. Laat het me binnen 14 dagen na ontvangst weten. De kosten van het terugsturen zijn voor jou.'
						+ (eigenKeuze(product) ? ' Koos je ' + eigenKeuze(product) + ', dan kan dat niet: zo\'n product maak ik alleen voor jou.' : ''))
				+ ' <a href="' + root + 'voorwaarden.html#herroepingsrecht">Lees de voorwaarden</a></p>\n\t\t</details>\n'
			: '')
		+ makerBlock(product, ctx, root)
		+ '\t</div>\n'
		+ '\t</article>\n\n'
		// Eerst de feiten (maat, wat erbij zit), dan het verhaal: wie nog twijfelt zoekt een maat, wie wil lezen scrolt door
		+ '\t<div class="pdp-details">\n'
		+ '\t\t<section class="pdp-specs" aria-labelledby="specs-heading">\n'
		+ '\t\t\t<h2 id="specs-heading">In het kort</h2>\n'
		+ '\t\t\t<ul class="feature-list">\n'
		+ product.highlights.map(function (item) { return '\t\t\t\t<li>' + h.esc(item) + '</li>'; }).join('\n') + '\n'
		+ '\t\t\t</ul>\n'
		+ (specs.length
			? '\t\t\t<dl class="spec-list">\n' + specs.map(function (s) {
				return '\t\t\t\t<div><dt>' + h.esc(s.label) + '</dt><dd>' + h.esc(s.value) + '</dd></div>';
			}).join('\n') + '\n\t\t\t</dl>\n'
			: '')
		+ handleidingLink(product, ctx, root)
		+ '\t\t</section>\n'
		+ '\t\t<section class="pdp-story" aria-labelledby="story-heading">\n'
		+ '\t\t\t<h2 id="story-heading">Het verhaal</h2>\n'
		+ '\t\t\t<p class="pdp-tagline">' + h.esc(product.tagline) + '</p>\n'
		+ product.description.map(function (p) { return '\t\t\t<p>' + h.esc(p) + '</p>'; }).join('\n') + '\n'
		+ '\t\t</section>\n'
		+ '\t</div>\n'
		+ '</div>\n\n'
		+ videoSection(product, ctx, root)
		+ familieSection(product, ctx, root)
		+ opbouwSection(product, ctx, root)
		+ achtergrondSection(product)
		+ vragenSection(product)
		+ (related.length
			? '<section class="container pdp-related" aria-labelledby="related-heading">\n'
				+ '\t<h2 id="related-heading">Past erbij</h2>\n'
				+ '\t<div class="grid grid-products winkel-raster winkel-raster--ruim">\n'
				+ related.map(function (p) { return c.productCard(p, ctx, { root: root }); }).join('\n') + '\n'
				+ '\t</div>\n'
				+ '</section>\n'
			: '')
		+ c.reviewsSection(reviews, 'Wat klanten zeggen over de ' + product.name, { root: root, product: product })
		+ (product.sale === 'cart' && !product.personalize && !isKeuze(product)
			? '<div class="pdp-sticky" data-sticky' + (kies ? ' data-kies="' + h.esc(kies) + '"' : '') + ' hidden>\n'
				+ '\t<div class="container pdp-sticky-in">\n'
				+ '\t' + h.img(ctx.images, first.file, { alt: '', sizes: '44px', root: root, crop: true, className: 'pdp-sticky-foto', attrs: 'data-sticky-foto' }) + '\n'
				+ '\t<p class="pdp-sticky-wat"><strong>' + h.esc(product.name) + '</strong><span data-sticky-keuze></span></p>\n'
				+ '\t<p class="pdp-sticky-prijs" data-sticky-price>' + price + '</p>\n'
				+ '\t<button type="button" class="btn btn-primary" data-sticky-add>' + (kies ? h.esc(kies) : 'In winkelwagen') + '</button>\n'
				+ '\t</div>\n'
				+ '</div>\n'
			: '');

	const ld = [c.breadcrumbsLd(crumbs, site)];
	const pLd = productLd(product, ctx);
	if (pLd) ld.push(pLd);
	if (product.faq && product.faq.length) {
		ld.push({
			'@context': 'https://schema.org',
			'@type': 'FAQPage',
			mainEntity: product.faq.map(function (v) { return { '@type': 'Question', name: v.q, acceptedAnswer: { '@type': 'Answer', text: v.a } }; })
		});
	}

	return {
		path: h.productUrl(product),
		root: root,
		name: 'product',
		soort: categorie ? categorie.slug : '', // voor de streep in het telefoonmenu (layout.js)
		title: product.seo.title + ' | ' + site.name,
		ogTitle: product.seo.title,
		description: product.seo.description,
		ogImage: ctx.images[h.deelbeeld(product)].og,
		ogType: 'product',
		// Bij de ontwerptool staat er een live preview in plaats van de foto: dan valt er niets vooraf te laden
		preload: product.personalize ? null : { srcset: h.cropSrcset(ctx.images, first.file, root), sizes: GALLERY_SIZES },
		jsonLd: ld,
		main: main
	};
}

module.exports = productPage;
