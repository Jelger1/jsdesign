// Twee pagina's rond de webshop (keuzepagina "Keuzes webshopverkoop", 6-11-2026):
//  - review.html: een review schrijven. Gaat als contactbericht naar de functie (src/js/review.js), dus zonder
//    nieuwe backend; Jelger zet goedgekeurde reviews zelf in data/reviews.json.
//  - zakelijk.html: voor winkels en bedrijven (inkoop en relatiegeschenken), met het aanvraagformulier van de
//    maatwerkproducten (src/js/request.js, soort "offerte").
const h = require('./helpers');
const { breadcrumbs, breadcrumbsLd, fotoTegels } = require('./components');

function reviewPage(ctx) {
	const site = ctx.site;
	// Ook wat nu buiten het seizoen valt: juist na kerst kan een koper vertellen hoe zijn Kerst-eend bevalt
	const producten = ctx.alleProducten.filter(function (p) { return p.sale === 'cart'; });
	const opties = '<option value="">Kies een product of opdracht</option>\n'
		+ producten.map(function (p) { return '\t\t\t\t<option value="' + h.esc(p.id) + '">' + h.esc(p.name) + '</option>'; }).join('\n') + '\n'
		// Ook ontwerp- en websiteklanten kunnen een review geven (search-check 15-11-2026: alleen producten stonden erin)
		+ '\t\t\t\t<option value="branding">Een logo of huisstijl</option>\n'
		+ '\t\t\t\t<option value="website">Een website of webshop</option>\n'
		+ '\t\t\t\t<option value="anders">Iets anders, bijvoorbeeld maatwerk</option>';
	const sterren = [5, 4, 3, 2, 1].map(function (n) {
		return '<label class="review-ster"><input type="radio" name="sterren" value="' + n + '"' + (n === 5 ? ' required' : '') + '><span>' + n + (n === 1 ? ' ster' : ' sterren') + '</span></label>';
	}).join('\n\t\t\t\t');

	const main = '<div class="container text-page review-page">\n'
		+ '\t<h1>Vertel hoe het <span class="highlight">bevalt</span></h1>\n'
		+ '\t<p class="text-page-intro">Kocht je iets bij mij, of maakte ik een logo, huisstijl of website voor je? Ik hoor graag wat je ervan vindt, ook als iets beter kan. Geef je toestemming, dan zet ik je review met je voornaam op de site.</p>\n'
		+ '\t<form class="request-form review-form" id="review-form" novalidate>\n'
		+ '\t\t<div class="form-row">\n'
		+ '\t\t\t<div class="form-group"><label for="rv-name">Naam <span aria-hidden="true">*</span></label><input type="text" id="rv-name" name="name" required autocomplete="name"></div>\n'
		+ '\t\t\t<div class="form-group"><label for="rv-email">E-mailadres <span aria-hidden="true">*</span></label><input type="email" id="rv-email" name="email" required autocomplete="email"></div>\n'
		+ '\t\t</div>\n'
		+ '\t\t<div class="form-group"><label for="rv-product">Waar gaat je review over?</label><select id="rv-product" name="product">\n\t\t\t\t' + opties + '\n\t\t\t</select></div>\n'
		+ '\t\t<fieldset class="review-sterren">\n'
		+ '\t\t\t<legend>Hoeveel sterren geef je? <span aria-hidden="true">*</span></legend>\n'
		+ '\t\t\t<div class="review-sterren-keuze">\n\t\t\t\t' + sterren + '\n\t\t\t</div>\n'
		+ '\t\t\t<p class="field-error" id="rv-sterren-fout" role="alert" hidden>Kies hoeveel sterren je geeft.</p>\n'
		+ '\t\t</fieldset>\n'
		+ '\t\t<div class="form-group"><label for="rv-text">Je review <span aria-hidden="true">*</span></label><textarea id="rv-text" name="review" rows="5" required maxlength="1500" placeholder="Wat vind je ervan, en voor wie was het?"></textarea></div>\n'
		+ '\t\t<div class="form-consent form-optin"><label class="form-consent-label" for="rv-plaatsen"><input type="checkbox" id="rv-plaatsen" name="plaatsen" value="ja"><span>Je mag mijn review met mijn voornaam op ' + h.esc(site.url.replace(/^https?:\/\//, '')) + ' zetten</span></label></div>\n'
		+ '\t\t<input type="checkbox" name="botcheck" class="botcheck" tabindex="-1" autocomplete="off" aria-hidden="true">\n'
		+ '\t\t' + h.privacyCheckbox(site, '', 'rv-privacy', false) + '\n'
		+ '\t\t<p class="checkout-msg" data-review-msg role="alert"></p>\n'
		+ '\t\t' + h.verzendKnop('Verstuur je review') + '\n'
		+ '\t\t<p class="pdp-note">Ik lees elke review voordat hij online komt. Je e-mailadres komt nooit op de site.</p>\n'
		+ '\t</form>\n'
		+ '\t<div class="request-success" data-review-success hidden tabindex="-1"><strong>Bedankt voor je review!</strong><p>Ik lees hem zo snel mogelijk. Gaf je toestemming, dan zie je hem binnenkort op de site.</p></div>\n'
		+ '</div>';

	return {
		path: 'review.html',
		root: '',
		name: 'text',
		title: 'Schrijf een review | ' + site.name,
		label: 'Review schrijven', // in sitemap.html
		noindex: true, // een formulier zonder zoekwaarde; klanten komen er via een link of de QR-code op het kaartje
		description: 'Kocht je iets bij ' + site.name + ', of maakte ik een logo, huisstijl of website voor je? Vertel hoe het bevalt. Met je toestemming komt je review op de site.',
		ogImage: ctx.images[site.defaultOgImage].og,
		main: main
	};
}

function zakelijkPage(ctx) {
	const site = ctx.site;
	const byId = ctx.byId;
	const projecten = {};
	(ctx.projects || []).forEach(function (p) { projecten[p.id] = p; });
	const winkels = site.verkooppunten || [];
	const product = function (id, label) { return byId[id] ? '<a href="' + h.productUrl(byId[id]) + '">' + h.esc(label || byId[id].name) + '</a>' : h.esc(label); };
	const project = function (id, label) { return projecten[id] ? '<a href="' + h.projectUrl(projecten[id]) + '">' + h.esc(label) + '</a>' : h.esc(label); };
	// Wie inkoopt, wil zien wat het is: de eerste productfoto met de naam eronder. Zonder prijs en zonder winkelwagen, want
	// een zakelijke bestelling gaat via het formulier onderaan
	const tegel = function (id, tekst, label) {
		const foto = byId[id].images[0];
		return { file: foto.file, d3: foto.weergave === '3d', kop: label ? h.esc(label) : product(id), tekst: tekst };
	};
	const geleverd = site.geprint && site.geprint.aanWinkels ? ' In ' + site.geprint.jaar + ' leverde ik ' + h.aantalTekst(site.geprint.aanWinkels) + ' stuks aan winkels.' : '';
	const stap = function (i, kop, tekst) {
		return '\t<li style="--i:' + i + '"><span class="trap-nr" aria-hidden="true">' + (i + 1) + '</span><span class="trap-lijn" aria-hidden="true"></span><span class="trap-schuin" aria-hidden="true"></span><h3>' + kop + '</h3><p>' + tekst + '</p></li>';
	};

	const formulier = '<form class="request-form" data-request="offerte" data-product="zakelijk" novalidate>\n'
		+ '\t<div class="form-row">\n'
		+ '\t\t<div class="form-group"><label for="rq-name">Naam <span aria-hidden="true">*</span></label><input type="text" id="rq-name" name="name" required autocomplete="name"></div>\n'
		+ '\t\t<div class="form-group"><label for="rq-email">E-mailadres <span aria-hidden="true">*</span></label><input type="email" id="rq-email" name="email" required autocomplete="email"></div>\n'
		+ '\t</div>\n'
		+ '\t<div class="form-row">\n'
		+ '\t\t<div class="form-group"><label for="rq-company">Bedrijf of organisatie</label><input type="text" id="rq-company" name="company" autocomplete="organization"></div>\n'
		+ '\t\t<div class="form-group form-group-narrow"><label for="rq-qty">Aantal</label><input type="number" id="rq-qty" name="quantity" min="1" value="10" inputmode="numeric"></div>\n'
		+ '\t</div>\n'
		+ '\t<div class="form-group"><label for="rq-text">Wat zoek je? <span aria-hidden="true">*</span></label><textarea id="rq-text" name="text" rows="4" required maxlength="3000" placeholder="Voor je winkel of als geschenk, welke ontwerpen of kleuren, en wanneer je het nodig hebt"></textarea></div>\n'
		+ '\t' + h.uploadField(site, 'offerte', { label: 'Je logo (optioneel)', hint: 'Voor een geschenk met je logo: het liefst als SVG, PDF of een scherpe PNG.' }) + '\n'
		+ '\t<input type="checkbox" name="botcheck" class="botcheck" tabindex="-1" autocomplete="off" aria-hidden="true">\n'
		+ '\t' + h.privacyCheckbox(site, '', 'rq-privacy', false) + '\n'
		+ '\t<p class="checkout-msg" data-request-msg role="alert"></p>\n'
		+ '\t' + h.verzendKnop('Vraag een voorstel aan') + '\n'
		+ '\t<p class="pdp-note">Vrijblijvend. Je hoort meestal binnen 3 tot 4 werkdagen van me, met een voorstel met prijs en levertijd.</p>\n'
		+ '</form>\n'
		+ '<div class="request-success" data-request-success hidden tabindex="-1"><strong>Bedankt, je aanvraag is verstuurd!</strong><p>Je hoort meestal binnen 3 tot 4 werkdagen van me, met een voorstel.</p></div>';

	const crumbs = [{ label: 'Home', path: '', url: './' }, { label: 'Webshop', path: 'webshop.html', url: 'webshop.html' }, { label: 'Relatiegeschenken en winkels', path: 'zakelijk.html' }];
	const main = '<div class="container text-page zakelijk-page">\n'
		+ '\t' + breadcrumbs(crumbs) + '\n'
		+ '\t<h1>Relatie&shy;geschenken en <span class="highlight">winkels</span></h1>\n'
		+ '\t<p class="text-page-intro">Een relatiegeschenk met je logo of in je eigen kleuren, 3D-geprint in ' + h.esc(site.pickupLocation) + '. Of mijn Limburgse ontwerpen in je winkel: ' + h.esc(h.verkooppuntenZin(winkels)) + ' verkopen ze al. Vanaf 10 stuks maak ik een zakelijke prijs.</p>\n'
		+ '\t<p class="cta-row"><a class="btn primary" href="#aanvragen">Vraag een voorstel aan</a></p>\n'
		+ '\t<h2>Relatiegeschenken en eigen ontwerpen</h2>\n'
		+ '\t<p>Een geschenk voor je klanten, je team of een jubileum: een bestaand ontwerp in je eigen kleuren, met je logo, of iets wat ik speciaal voor je ontwerp. Een nieuw 3D-ontwerp begint bij €50 (excl. btw), de prints komen daar nog bij.</p>\n'
		+ fotoTegels(ctx, [
			Object.assign(tegel('blonde-non', 'Een eigen beeld voor Brouwerij Rolduc, bij hun bier.'), { kop: project('blonde-non', 'Blonde Non') }),
			tegel('custom-lightbox', 'Je logo als lichtobject, vanaf ' + h.euro(byId['custom-lightbox'].priceFrom) + ' per stuk (incl. btw). Bij een grotere oplage krijg je korting.')
		])
		+ '\t<p>Voor ' + project('wmc', 'WMC Kerkrade') + ' maakte ik een beeld in 3D als relatiegeschenk, voor mensen die veel voor het concours betekenen.</p>\n'
		+ '\t<h2>Verkopen in je winkel</h2>\n'
		+ '\t<p>Deze ontwerpen liggen al in museum- en cadeauwinkels in Zuid-Limburg.' + geleverd + '</p>\n'
		+ fotoTegels(ctx, [
			tegel('koempel-eend', 'De badeend met mijnwerkershelm en lamp.'),
			tegel('dr-joep', '15 of 25 cm hoog, ook in andere kleuren.'),
			tegel('mijnschacht-nulland', '15 of 25 cm breed.'),
			tegel('vlaai-sleutelhanger', product('vlaai-sleutelhanger', 'Vlaai') + ', ' + product('poefel-sleutelhanger', 'poefel') + ' en ' + product('kirchroa-sleutelhanger', 'Kirchroa') + '. Voor winkels zijn vlaai en Kirchroa er ook als magneet.', 'Sleutelhangers')
		])
		+ '\t<p>Ik print op bestelling, dus je kiest zelf de aantallen en kleuren. Je krijgt een factuur met btw.</p>\n'
		+ '\t<h2>Zo werkt het</h2>\n'
		+ '\t<ol class="trap trap--staand" data-pillar="tastbaar" style="--treden:4">\n'
		+ stap(0, 'Aanvraag', 'Je vertelt wat je zoekt, hoeveel en wanneer je het nodig hebt.') + '\n'
		+ stap(1, 'Voorstel', 'Je krijgt een voorstel met prijs, levertijd en hoe je betaalt.') + '\n'
		+ stap(2, 'Printen', 'Na je akkoord print ik alles in ' + h.esc(site.pickupLocation) + '.') + '\n'
		+ stap(3, 'Levering', 'Ophalen of laten bezorgen, dat spreken we af. De factuur krijg je erbij.') + '\n'
		+ '\t</ol>\n'
		+ '\t<h2 id="aanvragen">Vraag een voorstel aan</h2>\n'
		+ formulier + '\n'
		+ '</div>';

	return {
		path: 'zakelijk.html',
		root: '',
		name: 'text',
		section: 'webshop',
		// 'Relatiegeschenk met logo' in de titel: bij die vraag noemde Google's AI alleen landelijke webshops (search-check 15-11-2026)
		title: 'Relatiegeschenken met logo laten maken | ' + site.name,
		ogTitle: 'Limburgse ontwerpen voor je winkel of als relatiegeschenk',
		label: 'Relatiegeschenken en winkels', // in sitemap.html
		description: 'Relatiegeschenken met je logo of in je eigen kleuren, 3D-geprint in Kerkrade, en Limburgse ontwerpen voor je winkel. Zakelijke prijs vanaf 10 stuks.',
		ogImage: ctx.images[site.defaultOgImage].og,
		jsonLd: [breadcrumbsLd(crumbs, site)],
		main: main
	};
}

module.exports = { reviewPage: reviewPage, zakelijkPage: zakelijkPage };
