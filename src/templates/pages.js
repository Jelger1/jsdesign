// Losse pagina's: de privacyverklaring (tekst uit src/pages/privacy.html) en de 404-pagina.
const h = require('./helpers');
const c = require('./components');
const seo = require('./seo');
const { productsFor } = require('./category');

// datum: wanneer de tekst voor het laatst is bijgewerkt. De privacyverklaring en de voorwaarden hebben elk hun eigen datum
// (site.json > legal.updated en legal.termsUpdated). root: de weg naar de hoofdmap, voor de link achter het e-mailadres
// (de archiefpagina's staan in een submap)
// Een tabel met class "text-table--blokjes" wordt op een telefoon een rij blokjes. Boven elk stuk tekst staat dan de naam
// van zijn kolom (pages.css); die komt hier uit de kop van de tabel.
function kolomnamen(html) {
	return html.replace(/<table class="[^"]*text-table--blokjes[^"]*">[\s\S]*?<\/table>/g, function (tabel) {
		const koppen = Array.from(tabel.matchAll(/<th scope="col">([\s\S]*?)<\/th>/g), function (m) { return m[1]; });
		return tabel.replace(/<tr>[\s\S]*?<\/tr>/g, function (rij) {
			let kolom = 0; // de eerste is de kop van de rij (th)
			return rij.replace(/<td>/g, function () { kolom++; return '<td data-kop="' + h.esc(koppen[kolom]) + '">'; });
		});
	});
}

function legalValues(site, datum, root) {
	const updated = new Date((datum || (site.legal && site.legal.updated) || '2026-01-01') + 'T12:00:00').toLocaleDateString('nl-NL', { day: 'numeric', month: 'long', year: 'numeric' });
	return {
		name: h.esc(site.name), owner: h.esc(site.owner), city: h.esc((site.address && site.address.city) || site.pickupLocation),
		verzendMinimum: h.euro((site.shipping && site.shipping.minimum) || 0),
		// De vaste verzendkosten (shop.json > shipping.tarieven) in artikel 4 van de voorwaarden
		verzendBrievenbus: h.euro(((site.shipping && site.shipping.tarieven) || {}).brievenbus ? site.shipping.tarieven.brievenbus.prijs : 0),
		verzendPakket: h.euro(((site.shipping && site.shipping.tarieven) || {}).pakket ? site.shipping.tarieven.pakket.prijs : 0),
		emailLink: h.mailLink(site.email, root || ''), kvk: h.esc(site.kvk), btw: h.esc(site.btw),
		// Zonder straat op de site: eerlijk zeggen waar de klant het volledige adres wél krijgt
		addressHtml: h.addressLine(site, '<br>') + (site.address && site.address.onRequest && !site.address.street
			? ', ' + h.esc(site.address.country || 'Nederland') + '<br><span class="text-page-note">Ik werk vanuit huis. Het volledige adres staat in je orderbevestiging en op je factuur, en krijg je op verzoek per e-mail.</span>'
			: ''),
		updated: updated
	};
}

// "a", "a en b", "a, b en c"
function joinDutch(items) {
	return items.length > 1 ? items.slice(0, -1).join(', ') + ' en ' + items[items.length - 1] : items.join('');
}

function privacyPage(ctx, template) {
	const site = ctx.site;
	const analytics = site.analytics || {};
	// Alles loopt via Tag Manager, dat op elke pagina laadt (zie layout.js); zonder Tag Manager laadt er niets van Google
	const gtm = Boolean(analytics.gtm);
	const ga4 = gtm && analytics.ga4;
	const ads = gtm && analytics.googleAds;
	const services = [ga4 && 'Google Analytics', ads && 'Google Ads'].filter(Boolean);
	// De Meta-pixel laadt los van Tag Manager, alleen na toestemming voor marketing (src/js/consent.js)
	const meta = /^\d+$/.test(analytics.metaPixel || '');

	const statisticsRow = ga4
		? '\t\t<tr>\n'
			+ '\t\t\t<th scope="row">Meten hoe de website wordt gebruikt, zodat ik hem kan verbeteren (Google Analytics)</th>\n'
			+ '\t\t\t<td>Welke pagina\'s je bekijkt en wat je op de website doet, zoals producten in je winkelwagen leggen of een bestelling versturen (met de producten en het bedrag). Verder hoe je op de website kwam, je apparaat en browser, je globale locatie (land en stad) en een willekeurig cookie-ID. Volgens Google gebruikt Analytics je IP-adres alleen om die locatie te bepalen en wordt het niet opgeslagen.</td>\n'
			+ '\t\t\t<td>Jouw toestemming (art. 6 lid 1 onder a), die je altijd kunt intrekken</td>\n'
			+ '\t\t\t<td>Maximaal 14 maanden, daarna worden de gegevens van je bezoek automatisch verwijderd</td>\n'
			+ '\t\t</tr>'
		: '';

	const marketingRow = meta
		? '\t\t<tr>\n'
			+ '\t\t\t<th scope="row">Meten of mijn advertenties op Facebook en Instagram werken, en ze laten zien aan mensen die de website bezochten (Meta-pixel)</th>\n'
			+ '\t\t\t<td>Welke pagina\'s je bekijkt en op welke knoppen je klikt, welke producten je bekijkt en in je winkelwagen legt, en of je een bestelling, aanvraag of bericht verstuurt (met de producten en het bedrag, niet de inhoud van je bericht). Verder je IP-adres, je browser en apparaat en een willekeurig cookie-ID. Vul je een formulier in, dan kan de pixel ook je naam en e-mailadres meesturen als hash: een code waarin ze niet leesbaar staan, maar waarmee Meta je bezoek wel aan je Facebook- of Instagram-account kan koppelen.</td>\n'
			+ '\t\t\t<td>Jouw toestemming (art. 6 lid 1 onder a), die je altijd kunt intrekken</td>\n'
			+ '\t\t\t<td>De cookies blijven 90 dagen staan. Hoe lang Meta de gegevens zelf bewaart, staat in het privacybeleid van Meta</td>\n'
			+ '\t\t</tr>'
		: '';

	const googleSharing = (gtm
		? '<p>Geef je toestemming voor statistieken' + (ads ? ' of marketing' : '') + ', dan laadt de website <strong>Google Tag Manager</strong>' + (services.length ? ', met daarin ' + joinDutch(services) : '')
			+ '. Daarbij ontvangt Google gegevens over je bezoek. Zonder toestemming laadt de website niets van Google. Meer daarover lees je bij <a href="#cookies">cookies</a>.</p>'
		: '')
		+ (meta
			? (gtm ? '\n' : '') + '<p>Geef je toestemming voor marketing, dan laadt de website de <strong>Meta-pixel</strong> van Meta Platforms Ireland (Facebook en Instagram). Daarbij ontvangt Meta gegevens over je bezoek, zoals welke pagina je bekijkt en je IP-adres, en als je een formulier invult ook je naam en e-mailadres als hash (zie de tabel hierboven). '
				+ 'Voor het verzamelen en doorgeven van die gegevens zijn Meta en ik samen verantwoordelijk; wat Meta er daarna mee doet, valt onder het <a href="https://www.facebook.com/privacy/policy/">privacybeleid van Meta</a>. '
				+ 'Zonder toestemming voor marketing laadt de website niets van Meta.</p>'
			: '');

	const makers = [gtm && 'Google', meta && 'Meta'].filter(Boolean).join(' en ');
	const cookieText = (gtm
		? '<p>Pas als je toestemming geeft, laadt de website <strong>Google Tag Manager</strong>, een hulpmiddel van Google om meetcodes te beheren. Tag Manager plaatst zelf geen cookies, maar Google ontvangt daarbij wel technische gegevens, zoals je IP-adres en welke pagina je bekijkt. Zonder toestemming laadt de website niets van Google.</p>\n'
			+ (services.length
				? '<p>Via Tag Manager gebruik ik de volgende diensten van Google. Cookies plaatsen ze <strong>alleen met jouw toestemming</strong>:</p>\n<ul>\n'
					+ (ga4 ? '\t<li><strong>Statistieken (Google Analytics):</strong> meet hoe de website wordt gebruikt, zodat ik hem kan verbeteren. Met je toestemming plaatst Google hiervoor de cookies <code>_ga</code> en <code>_ga_' + h.esc(analytics.ga4.replace(/^G-/, '')) + '</code>, die maximaal 2 jaar na je laatste bezoek bewaard blijven.</li>\n' : '')
					+ (ads ? '\t<li><strong>Marketing (Google Ads):</strong> meet of een advertentie tot een bestelling heeft geleid. Met je toestemming plaatst Google hiervoor cookies.</li>\n' : '')
					+ '</ul>\n'
				: '<p>Via Tag Manager worden geen diensten geladen die cookies plaatsen of je volgen.</p>\n')
		: '')
		+ (meta
			? '<p>Geef je toestemming voor <strong>marketing</strong>, dan laadt de website de <strong>Meta-pixel</strong>. Die meet welke pagina\'s en producten je bekijkt, wat je in je winkelwagen legt, of je een aanvraag verstuurt en op welke knoppen je klikt, zodat ik zie of mijn advertenties op Facebook en Instagram werken, en laat Meta ze tonen aan mensen die deze website bezochten. '
				+ 'Hiervoor plaatst de pixel het cookie <code>_fbp</code> (een willekeurig ID voor je browser) en, als je via een advertentie binnenkwam, <code>_fbc</code>. Allebei blijven ze 90 dagen staan.</p>\n'
			: '')
		+ (gtm || meta
			? '<p>Je kiest per categorie en kunt je keuze altijd aanpassen of intrekken via "Cookie-instellingen" onderaan elke pagina. Trek je je toestemming in, dan verwijdert de website ook de cookies die ' + makers + ' al had' + (gtm && meta ? 'den' : '') + ' geplaatst. '
				+ makers + (gtm && meta ? ' kunnen' : ' kan') + ' je gegevens ook buiten de EER verwerken, met de waarborgen die hierboven staan. Je keuze wordt maximaal 12 maanden onthouden; daarna vraag ik het opnieuw.</p>'
			: '<p>Deze website plaatst <strong>geen analytische cookies en geen marketingcookies</strong> en volgt je niet. Verandert dat ooit, dan vraag ik je eerst om toestemming via een cookiemelding waarin weigeren net zo makkelijk is als accepteren.</p>');

	const body = h.fill(template.replace(/^<!--[\s\S]*?-->\s*/, ''), Object.assign(legalValues(site), {
		usageData: ga4 || meta ? ' en gegevens over hoe je de website gebruikt (' + joinDutch([ga4 && 'Google Analytics', meta && 'de Meta-pixel'].filter(Boolean)) + ', zie <a href="#cookies">cookies</a>)' : '',
		statisticsRow: statisticsRow,
		marketingRow: marketingRow,
		googleSharing: googleSharing,
		profielen: meta ? ', op één ding na: geef je toestemming voor marketing, dan kan Meta je bezoek gebruiken om je mijn advertenties op Facebook en Instagram te laten zien (zie <a href="#cookies">cookies</a>)' : '',
		cookieText: cookieText,
		uploadMaanden: String(site.uploads ? site.uploads.keepMonths : 6)
	}));

	return {
		path: 'privacy.html',
		root: '',
		name: 'text',
		title: 'Privacyverklaring | ' + site.name,
		description: 'Hoe ' + site.name + ' omgaat met je gegevens: welke gegevens ik ontvang bij een bestelling of bericht, waarvoor ik ze gebruik en wat je rechten zijn.',
		ogImage: ctx.images[site.defaultOgImage].og,
		main: '<div class="container text-page">\n' + kolomnamen(body) + '\n</div>'
	};
}

// 3D-printservice: iemand stuurt een bestand en ik print het. De prijzen komen uit
// data/site.json > printService, zodat de tabel en de teksten niet uit elkaar kunnen lopen.
function printServicePage(ctx, template) {
	const site = ctx.site;
	const ps = site.printService || {};
	const prijs = function (gram) { return Math.max(ps.minimumOrder, gram * ps.pricePerGram); };
	const crumbs = c.pijlerKruimels(ctx, 'tastbaar', { label: '3D-printservice', path: '3d-printservice.html' });

	// Voorbeeldgewichten: laat zien waar het minimumbedrag ophoudt en de prijs per gram begint
	const rijen = [100, 150, 250, 500, 1000].map(function (gram) {
		const bedrag = prijs(gram);
		const minimum = bedrag === ps.minimumOrder;
		return '\t\t<tr><th scope="row">' + (gram === 1000 ? '1 kilo' : gram + ' gram') + '</th>'
			+ '<td>' + h.euro(bedrag) + (minimum ? ' <span class="text-page-note">(minimumbedrag)</span>' : '') + '</td></tr>';
	}).join('\n');
	const prijstabel = '<div class="table-scroll" tabindex="0" role="region" aria-label="Prijzen per gewicht">\n<table class="text-table text-table--twee">\n'
		+ '\t<thead><tr><th scope="col">Gewicht van de print</th><th scope="col">Prijs (incl. btw)</th></tr></thead>\n'
		+ '\t<tbody>\n' + rijen + '\n\t</tbody>\n</table>\n</div>';

	const vragen = [
		{ q: 'Wat kost 3D-printen per gram?', a: 'Standaard PLA in één kleur kost ' + h.euro(ps.pricePerGram) + ' per gram, met een minimum van ' + h.euro(ps.minimumOrder) + ' per opdracht (incl. btw). Een print van 250 gram kost dus ' + h.euro(prijs(250)) + '.' },
		{ q: 'Welke bestanden kan ik aanleveren?', a: ps.formats + '. Heb je nog geen bestand maar wel een idee of een schets? Voor bedrijven en verenigingen maak ik het ontwerp; dat spreken we apart af.' },
		{ q: 'Hoe lang duurt het?', a: site.delivery.leadTimeLong },
		{ q: 'Hoe groot kan mijn model zijn?', a: 'Ik print op ' + ps.printers + ': ' + ps.maxSize + '. Stuur je bestand gerust, dan laat ik weten of het past.' },
		{ q: 'Kan ik mijn print ophalen?', a: 'Ja, ophalen in ' + site.pickupLocation + ' kan altijd. Laten bezorgen kan bij een opdracht vanaf ' + h.euro(site.shipping.minimum) + '; de verzendkosten hoor je voordat je betaalt.' },
		{ q: 'Print je ook in meerdere kleuren?', a: 'Het tarief geldt voor één kleur per print. Meerdere kleuren of een ander materiaal kunnen vaak wel, dat stemmen we vooraf af.' }
	];
	const faq = '<h2 id="veelgestelde-vragen">Veelgestelde vragen over 3D-printen</h2>\n<div class="faq">\n'
		+ vragen.map(function (item) {
			return '\t' + c.vraag(item.q, h.esc(item.a));
		}).join('\n') + '\n</div>';

	// Zelfde formulier als de maatwerkaanvraag op een productpagina (src/js/request.js)
	const formulier = '<form class="request-form" data-request="printservice" data-product="3d-printservice" novalidate>\n'
		+ '\t<div class="form-row">\n'
		+ '\t\t<div class="form-group"><label for="rq-name">Naam <span aria-hidden="true">*</span></label><input type="text" id="rq-name" name="name" required autocomplete="name"></div>\n'
		+ '\t\t<div class="form-group"><label for="rq-email">E-mailadres <span aria-hidden="true">*</span></label><input type="email" id="rq-email" name="email" required autocomplete="email"></div>\n'
		+ '\t</div>\n'
		+ '\t<div class="form-row">\n'
		+ '\t\t<div class="form-group"><label for="rq-size">Gewenste kleur</label><input type="text" id="rq-size" name="size" placeholder="Bijv. mat zwart"></div>\n'
		+ '\t\t<div class="form-group form-group-narrow"><label for="rq-qty">Aantal</label><input type="number" id="rq-qty" name="quantity" min="1" value="1" inputmode="numeric"></div>\n'
		+ '\t</div>\n'
		+ '\t' + h.uploadField(site, 'printservice', { label: 'Je 3D-bestand', hint: 'Groter bestand of nog niet klaar? Verstuur gewoon het formulier en mail het bestand later.' }) + '\n'
		+ '\t<div class="form-group"><label for="rq-text">Wat wil je laten printen? <span aria-hidden="true">*</span></label><textarea id="rq-text" name="text" rows="3" required maxlength="3000" placeholder="Waar het voor is en wanneer je het nodig hebt"></textarea></div>\n'
		+ '\t<input type="checkbox" name="botcheck" class="botcheck" tabindex="-1" autocomplete="off" aria-hidden="true">\n'
		+ '\t' + h.nieuwsbriefCheckbox('rq-nieuwsbrief') + '\n'
		+ '\t' + h.privacyCheckbox(site, '', 'rq-privacy', false) + '\n'
		+ '\t<p class="checkout-msg" data-request-msg role="alert"></p>\n'
		+ '\t' + h.verzendKnop('Verstuur je aanvraag') + '\n'
		+ '\t<p class="pdp-note">Vrijblijvend. Je hoort meestal binnen 3 tot 4 werkdagen wat het kost en hoe lang het duurt. Je betaalt pas na jouw akkoord.</p>\n'
		+ '</form>\n'
		+ '<div class="request-success" data-request-success hidden tabindex="-1"><strong>Bedankt, je aanvraag is verstuurd!</strong><p>Je hoort meestal binnen 3 tot 4 werkdagen van me wat het kost en hoe lang het duurt.</p></div>';

	const body = h.fill(template.replace(/^<!--[\s\S]*?-->\s*/, ''), {
		kruimels: c.breadcrumbs(crumbs),
		prijsPerGram: h.euro(ps.pricePerGram),
		minimum: h.euro(ps.minimumOrder),
		verzendMinimum: h.euro(site.shipping.minimum),
		formats: h.esc(ps.formats),
		formatsOf: h.esc(ps.formats.replace(' en ', ' of ')),
		materiaal: h.esc(ps.material),
		printers: h.esc(ps.printers),
		maxSize: h.esc(ps.maxSize),
		plaats: h.esc(site.pickupLocation),
		levertijd: h.esc(site.delivery.leadTime + '.'),
		maxMB: String(site.uploads ? site.uploads.maxMB : 50),
		emailLink: h.mailLink(site.email, ''),
		prijstabel: prijstabel,
		// Prints in één kleur, zoals bij deze dienst
		voorbeelden: c.fotoTegels(ctx, [['dr-joep', 'Strakke vlakken, in zwart.'], ['bold-vase', 'Fijne ribbels, waterdicht.'], ['kami-vase', '25 cm hoog, in zandkleur.', 'Kami-Vase-1kleur1.jpg']]
			.map(function (v) { const x = ctx.byId[v[0]]; return { file: v[2] || x.images[0].file, kop: '<a href="' + h.productUrl(x) + '">' + h.esc(x.name) + '</a>', tekst: v[1] }; }), 'drie'),
		faq: faq,
		formulier: formulier
	});

	return {
		path: '3d-printservice.html',
		root: '',
		name: 'text',
		// Met de plaats in de titel: bij '3d printen kerkrade' noemde Google's AI anderen (search-check 15-11-2026)
		title: '3D-printservice Kerkrade · ' + h.euro(ps.pricePerGram) + ' per gram | ' + site.name,
		ogTitle: '3D-printservice in Limburg',
		label: '3D-printservice', // in sitemap.html
		description: 'Stuur je 3D-bestand (' + ps.formats.replace(' en ', ' of ') + ') en ik print het in ' + site.pickupLocation + '. Standaard PLA ' + h.euro(ps.pricePerGram) + ' per gram, minimaal ' + h.euro(ps.minimumOrder) + ' per opdracht.',
		ogImage: ctx.images[site.defaultOgImage].og,
		jsonLd: [c.breadcrumbsLd(crumbs, site), {
			'@context': 'https://schema.org',
			'@type': 'Service',
			name: '3D-printservice',
			serviceType: '3D-printen',
			provider: { '@id': seo.ids(site).organization },
			areaServed: seo.werkgebied(),
			description: 'Je stuurt een 3D-bestand (' + ps.formats.replace(' en ', ' of ') + ') en het wordt geprint in ' + site.pickupLocation + '.',
			offers: {
				'@type': 'Offer',
				priceCurrency: 'EUR',
				priceSpecification: {
					'@type': 'UnitPriceSpecification',
					price: ps.pricePerGram.toFixed(2),
					priceCurrency: 'EUR',
					unitText: 'gram',
					minPrice: ps.minimumOrder.toFixed(2)
				}
			}
		}, {
			'@context': 'https://schema.org',
			'@type': 'FAQPage',
			mainEntity: vragen.map(function (item) {
				return { '@type': 'Question', name: item.q, acceptedAnswer: { '@type': 'Answer', text: item.a } };
			})
		}],
		main: '<div class="container text-page">\n' + body + '\n</div>'
	};
}

function termsPage(ctx, template) {
	const site = ctx.site;
	return {
		path: 'voorwaarden.html',
		root: '',
		name: 'text',
		title: 'Algemene voorwaarden | ' + site.name,
		description: 'De algemene voorwaarden van ' + site.name + ': bestellen en 3D-printwerk, ontwerp- en webopdrachten, betaling, rechten op ontwerpen en klachten.',
		ogImage: ctx.images[site.defaultOgImage].og,
		main: '<div class="container text-page">\n' + h.fill(template.replace(/^<!--[\s\S]*?-->\s*/, ''), legalValues(site, site.legal && site.legal.termsUpdated)) + '\n</div>'
	};
}

// Actievoorwaarden van de giveaway (src/pages/winactie.html); het adres staat in de reel: jelgersdesign.nl/winactie
function winactiePage(ctx, template) {
	const site = ctx.site;
	return {
		path: 'winactie.html',
		root: '',
		name: 'text',
		title: 'Actievoorwaarden giveaway | ' + site.name,
		description: 'Win een Mijnwerkerslamp van ' + site.name + ': zo doe je mee, wanneer de winnaar wordt gekozen en wat er met je gegevens gebeurt.',
		ogImage: ctx.images[site.defaultOgImage].og,
		main: '<div class="container text-page">\n' + h.fill(template.replace(/^<!--[\s\S]*?-->\s*/, ''), legalValues(site, '2026-11-15')) + '\n</div>' // laatst gewijzigd: verlengd tot 4 december (ed4d218)
	};
}

// Archief: eerdere juridische teksten, letterlijk zoals ze golden (src/pages/archief/): die van de oude sites tot de
// overstap, en eerdere voorwaarden van deze site. Wie toen bestelde of een bericht stuurde, kan zo nalezen wat gold. Niet in Google (noindex) en niet
// in de sitemap; de huidige voorwaarden en privacyverklaring linken ernaar onder "Eerdere versies".
const ARCHIEF = [
	{ slug: 'jelgersdesign-voorwaarden-2026-11-28', titel: 'Voorwaarden van 28-11-2026 (archief)', kicker: 'Archief · jelgersdesign.nl', datum: '28 november 2026', meervoud: true,
		wat: 'de algemene voorwaarden zoals ze tot en met 25 december 2026 op deze site stonden', nu: '<a href="../voorwaarden.html">algemene voorwaarden</a>',
		gold: 'Ze gelden nog voor bestellingen die je in die tijd plaatste.' },
	{ slug: 'jelgers3d-voorwaarden-2026-10-21', titel: 'Algemene voorwaarden JelgerS3D (archief)', kicker: 'Archief · jelgers3d.nl', meervoud: true,
		wat: 'de algemene voorwaarden van JelgerS3D zoals ze op jelgers3d.nl stonden', nu: '<a href="../voorwaarden.html">algemene voorwaarden</a>',
		gold: 'Ze golden tot de overstap naar jelgersdesign.nl, en gelden nog voor bestellingen die je daarvoor plaatste.' },
	{ slug: 'jelgers3d-privacy-2026-10-21', titel: 'Privacyverklaring JelgerS3D (archief)', kicker: 'Archief · jelgers3d.nl',
		wat: 'de privacyverklaring van jelgers3d.nl', nu: '<a href="../privacy.html">privacyverklaring</a>',
		gold: 'Hij gold tot de overstap naar jelgersdesign.nl.' },
	{ slug: 'jelgersieler-privacy-2026-10-21', titel: 'Privacyverklaring jelgersieler.nl (archief)', kicker: 'Archief · jelgersieler.nl',
		wat: 'de privacyverklaring van jelgersieler.nl, mijn portfoliosite', nu: '<a href="../privacy.html">privacyverklaring</a>',
		gold: 'Hij gold tot de overstap naar jelgersdesign.nl.' }
];

function archivePages(ctx, read) {
	const site = ctx.site;
	return ARCHIEF.map(function (a) {
		const datum = a.datum || '21 oktober 2026';
		const tekst = h.fill(read('src/pages/archief/' + a.slug + '.html').replace(/^<!--[\s\S]*?-->\s*/, ''), legalValues(site, null, '../'));
		const melding = '<p class="text-page-archief"><strong>Archiefversie.</strong> ' + (a.meervoud ? 'Dit zijn ' : 'Dit is ') + a.wat + ', laatst bijgewerkt op ' + datum + '. '
			+ a.gold + ' Wat nu geldt, staat in de ' + a.nu + '.</p>';
		return {
			path: 'archief/' + a.slug + '.html',
			root: '../',
			name: 'text',
			noindex: true,
			title: a.titel + ' | ' + site.name,
			description: 'Archiefversie van ' + a.wat + ', laatst bijgewerkt op ' + datum + '.',
			ogImage: ctx.images[site.defaultOgImage].og,
			main: '<div class="container text-page">\n<p class="kicker">' + h.esc(a.kicker) + '</p>\n' + tekst.replace(/(<h1>[^<]*<\/h1>)/, '$1\n' + melding) + '\n</div>'
		};
	});
}

// Buiten het seizoen (shop.json > seizoenen) staat een product nergens meer op de site, en een categorie zonder
// producten ook niet. Hun oude adres geeft dan geen 404, maar zegt kort hoe het zit: posts, mails en Google linken er nog
// naar. Met de weg naar de webshop en, als dat er is, naar iets wat erop lijkt. Niet in Google (noindex).
function seizoenPages(ctx, producten, categorieen) {
	const site = ctx.site;
	const pagina = function (o) {
		return {
			path: o.path,
			root: o.root,
			name: 'seizoen',
			noindex: true,
			title: o.naam + ' | ' + site.name,
			description: o.naam + ': ' + (o.even ? 'op dit moment niet' : 'alleen rond ' + o.seizoen) + ' te koop bij ' + site.name + '. Bekijk in de webshop wat er nu wel is.',
			ogImage: ctx.images[o.beeld].og,
			main: '<div class="container text-page not-found">\n'
				+ '\t<p class="kicker">Nu niet te koop</p>\n'
				+ '\t<h1>' + h.esc(o.naam) + '</h1>\n'
				+ '\t<p class="text-page-intro">' + h.esc(o.tekst) + '</p>\n'
				+ '\t<p class="cta-row"><a class="btn primary" href="' + o.root + 'webshop.html">Naar de webshop</a>'
				+ (o.ook ? ' <a class="btn outline" href="' + o.root + o.ook.url + '">' + h.esc(o.ook.label) + '</a>' : '') + '</p>\n'
				+ '</div>'
		};
	};
	return producten.map(function (p) {
		const lijkt = (p.related || []).map(function (id) { return ctx.byId[id]; }).filter(Boolean)[0];
		return pagina({
			path: h.productUrl(p), root: '../', naam: p.name, seizoen: p.seizoen.naam, even: Boolean(p.seizoen.tekst), beeld: h.deelbeeld(p),
			tekst: p.seizoen.tekst || 'Dit ontwerp is er alleen rond ' + p.seizoen.naam + '. Je kunt het nu niet bestellen.',
			ook: lijkt && { url: h.productUrl(lijkt), label: 'Bekijk ' + lijkt.name }
		});
	}).concat(categorieen.map(function (cat) {
		const eerste = productsFor(cat, producten)[0];
		const lijkt = (site.categoryPages || []).filter(function (c) { return c.filter && c.filter.collection === eerste.collection; })[0];
		return pagina({
			path: cat.slug + '.html', root: '', naam: cat.label, seizoen: eerste.seizoen.naam, beeld: cat.beeld ? cat.beeld.file : h.deelbeeld(eerste),
			tekst: 'Deze ontwerpen zijn er alleen rond ' + eerste.seizoen.naam + '. Je kunt ze nu niet bestellen.',
			ook: lijkt && { url: lijkt.slug + '.html', label: 'Bekijk ' + lijkt.label }
		});
	}));
}

// Bestelling herroepen (src/pages/herroepen.html, verstuurd door src/js/herroep.js): de herroepingsknop uit de wet.
// De link staat in de footer van elke pagina.
function herroepPage(ctx, template) {
	const site = ctx.site;
	return {
		path: 'herroepen.html',
		root: '',
		name: 'text',
		title: 'Bestelling herroepen | ' + site.name,
		description: 'Een bestelling uit de webshop van ' + site.name + ' herroepen: binnen 14 dagen na ontvangst, zonder reden. Je krijgt direct een ontvangstbevestiging.',
		ogImage: ctx.images[site.defaultOgImage].og,
		main: '<div class="container text-page">\n' + h.fill(template.replace(/^<!--[\s\S]*?-->\s*/, ''), { emailLink: h.mailLink(site.email, ''), knopHulp: h.KNOP_HULP }) + '\n</div>'
	};
}

// Wettelijke garantie (src/pages/garantie.html): de verplichte EU-kennisgeving. Links ernaartoe staan op elke
// productpagina, bij het afrekenen en in de footer.
function garantiePage(ctx, template) {
	const site = ctx.site;
	return {
		path: 'garantie.html',
		root: '',
		name: 'text',
		title: 'Wettelijke garantie | ' + site.name,
		description: 'Is een product van ' + site.name + ' niet in orde? Zo meld je het, met de officiële kennisgeving van de EU over je wettelijke garantie.',
		ogImage: ctx.images[site.defaultOgImage].og,
		main: '<div class="container text-page">\n' + h.fill(template.replace(/^<!--[\s\S]*?-->\s*/, ''), {
			emailLink: h.mailLink(site.email, ''), plaat: 'assets/garantie/wettelijke-garantie-eu.png'
		}) + '\n</div>'
	};
}

// GitHub Pages toont 404.html voor elk adres dat niet bestaat, ook in submappen.
// Daarom gebruikt deze pagina adressen vanaf de hoofdmap van de site (ctx.base: "/", of "/jsdesign/" in de preview).
function notFoundPage(ctx) {
	const site = ctx.site;
	// De drie pijlers met hun blokje, dan het portfolio, de webshop en contact
	const links = ctx.pillars.map(function (p) {
		return '<li data-pillar="' + p.id + '"><a class="chip-link chip-link--pijler" href="' + ctx.base + p.path + '">' + h.tweeNamen(p.label, site.menu.telefoon.naam[p.id]) + '</a></li>';
	}).concat([['portfolio/', 'Portfolio'], ['webshop.html', 'Webshop'], ['contact.html', 'Contact']].map(function (l) {
		return '<li><a class="chip-link" href="' + ctx.base + l[0] + '">' + l[1] + '</a></li>';
	})).join('\n\t\t');

	return {
		path: '404.html',
		root: ctx.base,
		name: 'text',
		noindex: true,
		title: 'Pagina niet gevonden | ' + site.name,
		description: 'Deze pagina bestaat niet (meer). Ga naar de homepage van ' + site.name + ', of kijk bij branding, websites, 3D-printen en het portfolio.',
		ogImage: ctx.images[site.defaultOgImage].og,
		main: '<div class="container text-page not-found" data-fout-adres>\n'
			+ '\t<p class="kicker">Foutcode 404</p>\n'
			+ '\t<h1>Deze pagina bestaat niet (meer)</h1>\n'
			+ '\t<p class="text-page-intro">Misschien is de link oud, of zit er een typfout in. De rest van de studio staat er gewoon.</p>\n'
			+ '\t<p class="cta-row"><a class="btn primary" href="' + ctx.base + '">Naar de homepage</a></p>\n'
			+ '\t<ul class="chips not-found-links">\n\t\t' + links + '\n\t</ul>\n'
			+ '</div>'
	};
}

// Pagina's die je alleen via een link in een mail bereikt: de bevestiging van de nieuwsbrief en de knop "Ik heb
// gereageerd" in Jelgers mail. De code staat in het adres achter # (komt dus niet in serverlogs of statistieken);
// src/js/bevestig.js stuurt hem naar de Supabase-functie en vult de tekst in.
function confirmPage(ctx, opts) {
	const site = ctx.site;
	return {
		path: opts.path,
		root: '',
		name: 'confirm',
		noindex: true,
		title: opts.title + ' | ' + site.name,
		description: opts.description,
		ogImage: ctx.images[site.defaultOgImage].og,
		main: '<div class="container checkout-page thanks-page confirm-page" data-bevestig="' + opts.action + '">\n'
			+ '\t<div class="success-icon" aria-hidden="true" data-bevestig-icoon hidden>✓</div>\n'
			+ '\t<h1 data-bevestig-titel>' + h.esc(opts.busy) + '</h1>\n'
			+ '\t<p class="thanks-intro" data-bevestig-tekst aria-live="polite"></p>\n'
			+ '\t<noscript><p class="thanks-intro">Zet JavaScript aan om dit af te ronden.</p></noscript>\n'
			+ '\t<p class="thanks-actions" data-bevestig-acties hidden>' + opts.actions + '</p>\n'
			+ '</div>'
	};
}

// jelgersdesign.nl/nieuwsbrief: aanmeldpagina om te delen op social media. Met de code uit de bevestigingsmail
// (#t=...) is dezelfde pagina de bevestiging; src/js/bevestig.js verbergt dan het aanmeldgedeelte.
// De foto's komen uit data/site.json > newsletterPage.products.
function newsletterPage(ctx) {
	const site = ctx.site;
	const ids = (site.newsletterPage && site.newsletterPage.products) || [];
	const tegels = ids.filter(function (id) { return ctx.byId[id]; }).map(function (id) {
		const p = ctx.byId[id];
		return '\t\t\t<a class="newsletter-tile" href="' + h.productUrl(p, '') + '">'
			+ h.img(ctx.images, p.images[0].file, { alt: p.images[0].alt || p.name, sizes: '(max-width: 760px) 45vw, 240px', crop: true })
			+ '<span>' + h.esc(p.name) + '</span></a>';
	}).join('\n');
	const voordelen = [
		'Als eerste weten wanneer er een nieuw ontwerp is',
		'Af en toe een actie',
		'Geen spam: alleen een mail als er echt iets te melden is',
		'Afmelden kan altijd, met één klik'
	];
	return {
		path: 'nieuwsbrief.html',
		root: '',
		name: 'confirm', // geen tweede aanmeldveld in de footer
		title: 'Nieuwsbrief | ' + site.name,
		ogTitle: 'Meld je aan voor de nieuwsbrief van ' + site.name,
		description: 'Hoor als eerste over nieuwe 3D-geprinte ontwerpen van ' + site.name + ', en af en toe over een actie. Afmelden kan altijd, met één klik.',
		ogImage: ctx.images[site.defaultOgImage].og,
		main: '<div class="container newsletter-page" data-bevestig="bevestig" data-bezig="Je aanmelding wordt bevestigd...">\n'
			+ '\t<div class="newsletter-hero">\n'
			+ '\t\t<div class="newsletter-hero-text">\n'
			+ '\t\t\t<div class="success-icon" aria-hidden="true" data-bevestig-icoon hidden>✓</div>\n'
			+ '\t\t\t<h1 data-bevestig-titel>Mis nooit meer een <span class="highlight">nieuw ontwerp</span></h1>\n'
			+ '\t\t\t<p class="newsletter-confirm-text" data-bevestig-tekst aria-live="polite" hidden></p>\n'
			+ '\t\t\t<p class="newsletter-intro" data-aanmelden>Meld je aan en hoor als eerste wanneer er iets nieuws uit mijn printers komt, en af en toe over een actie. Ontworpen en geprint in Limburg.</p>\n'
			+ '\t\t\t<ul class="feature-list" data-aanmelden>\n' + voordelen.map(function (v) { return '\t\t\t\t<li>' + h.esc(v) + '</li>'; }).join('\n') + '\n\t\t\t</ul>\n'
			+ '\t\t\t<div class="newsletter-page-form" data-aanmelden>' + h.nieuwsbriefForm('pagina', '') + '</div>\n'
			+ '\t\t\t<noscript><p>Zet JavaScript aan om je aan te melden.</p></noscript>\n'
			+ '\t\t\t<p class="thanks-actions newsletter-confirm-actions" data-bevestig-acties hidden><a class="btn btn-primary" href="webshop.html">Bekijk de webshop</a></p>\n'
			+ '\t\t\t<p class="newsletter-more" data-aanmelden><a href="webshop.html">Liever meteen rondkijken? Bekijk de webshop <span aria-hidden="true">→</span></a></p>\n'
			+ '\t\t</div>\n'
			+ '\t\t<div class="newsletter-tiles">\n' + tegels + '\n\t\t</div>\n'
			+ '\t</div>\n'
			+ '</div>'
	};
}

// Contactpagina: het contactformulier van de oude homepage (src/pages/contact.html), verstuurd door src/js/forms.js.
// Daaronder het e-mailadres (gecodeerd, zie mailLink) en Instagram.
function contactPage(ctx, template) {
	const site = ctx.site;
	const socials = site.socials || {};
	const crumbs = [{ label: 'Home', url: './', path: '' }, { label: 'Contact', path: 'contact.html' }];
	return {
		path: 'contact.html',
		root: '',
		name: 'contact',
		section: 'contact',
		schemaType: 'ContactPage',
		title: 'Contact opnemen | ' + site.name + ' in Kerkrade',
		description: 'Neem contact op met ' + site.name + ' in Kerkrade over branding, een website of een 3D-ontwerp.',
		ogImage: ctx.images[site.defaultOgImage].og,
		jsonLd: [c.breadcrumbsLd(crumbs, site)],
		main: h.fill(template.replace(/^<!--[\s\S]*?-->\s*/, ''), {
			kruimels: c.breadcrumbs(crumbs),
			// Het portret van Over naast "je krijgt antwoord van mij persoonlijk"
			portret: h.img(ctx.images, site.homeImages.about.file, { alt: site.homeImages.about.alt, sizes: '72px', className: 'contact-portret' }),
			nieuwsbriefCheckbox: h.nieuwsbriefCheckbox('cf-nieuwsbrief'),
			knopHulp: h.KNOP_HULP,
			privacyCheckbox: h.privacyCheckbox(site, '', 'cf-privacy', false),
			emailLink: h.mailLink(site.email, ''),
			instagram: h.esc(socials.instagram || site.instagram)
		})
	};
}

// jelgersdesign.nl/websitecheck: de gratis websitecheck uit de video's en posts (src/pages/websitecheck.html)
function websitecheckPage(ctx, template) {
	const site = ctx.site;
	// De vragen van een ondernemer zonder websitekennis. a is HTML (de links); de rest is gewone tekst
	const vragen = [
		{ q: 'Wat kost het?', a: 'Niets, en je zit nergens aan vast. Wil je daarna hulp bij je website, dan hoor ik het graag. Zo niet, dan heb je in elk geval je tips.' },
		{ q: 'Waarom is het gratis?', a: 'Zo leer je mij en mijn manier van werken kennen, zonder risico. En ik leer jouw bedrijf kennen.' },
		{ q: 'Heb je mijn wachtwoord of inloggegevens nodig?', a: 'Nee. Ik kijk alleen naar wat iedere bezoeker ook ziet, en ik verander niets aan je website.' },
		{ q: 'Mijn website is door iemand anders gemaakt, of met Wix of WordPress. Kan dat?', a: 'Ja. Het maakt niet uit wie je website heeft gemaakt of waarmee. Ik kijk naar wat je klanten zien.' },
		{ q: 'Ik heb nog geen website. Kan ik toch iets vragen?', a: 'Dan valt er nog niets te checken, maar ik denk graag met je mee. Stuur me een bericht via de <a href="contact.html">contactpagina</a>.' },
		{ q: 'Laat je mijn website zien in je posts of video\'s?', a: 'Nee. Het verslag is alleen voor jou. Ik laat je website nooit zonder jouw toestemming zien en noem je bedrijf niet.' },
		{ q: 'Wat doe je met mijn gegevens?', a: 'Ik gebruik je naam, e-mailadres en webadres alleen voor deze check en om je het verslag te sturen. Meer staat in de <a href="privacy.html">privacyverklaring</a>.' }
	];
	// Onder Digitaal, net als de andere websitepagina's (digitaal-extra.js)
	const crumbs = c.pijlerKruimels(ctx, 'digitaal', { label: 'Websitecheck', path: 'websitecheck.html' });
	return {
		path: 'websitecheck.html',
		root: '',
		name: 'contact',
		section: 'digitaal',
		schemaType: 'ContactPage',
		title: 'Gratis websitecheck | ' + site.name,
		description: 'Gratis websitecheck van ' + site.name + ' in Kerkrade: een kort verslag in gewone taal over je website op een telefoon, de snelheid en Google.',
		ogImage: ctx.images[site.defaultOgImage].og,
		jsonLd: [c.breadcrumbsLd(crumbs, site)],
		main: h.fill(template.replace(/^<!--[\s\S]*?-->\s*/, ''), {
			kruimels: c.breadcrumbs(crumbs),
			portret: h.img(ctx.images, site.homeImages.about.file, { alt: site.homeImages.about.alt, sizes: '72px', className: 'contact-portret' }),
			nieuwsbriefCheckbox: h.nieuwsbriefCheckbox('wc-nieuwsbrief'),
			knopHulp: h.KNOP_HULP,
			privacyCheckbox: h.privacyCheckbox(site, '', 'wc-privacy', false),
			vragen: vragen.map(function (item) { return '\t\t\t' + c.vraag(item.q, item.a); }).join('\n')
		})
	};
}

function repliedPage(ctx) {
	return confirmPage(ctx, {
		path: 'gereageerd.html', action: 'gereageerd', title: 'Gereageerd', busy: 'Even geduld...',
		description: 'Voor de eigenaar van ' + ctx.site.name + ': een bestelling of aanvraag als gereageerd markeren.',
		actions: '<a class="btn btn-primary" data-bevestig-dashboard href="https://supabase.com/dashboard" target="_blank" rel="noopener">Open in Supabase</a>'
	});
}

module.exports = {
	privacyPage: privacyPage, termsPage: termsPage, notFoundPage: notFoundPage, printServicePage: printServicePage,
	newsletterPage: newsletterPage, repliedPage: repliedPage, contactPage: contactPage, archivePages: archivePages, seizoenPages: seizoenPages, herroepPage: herroepPage, garantiePage: garantiePage,
	winactiePage: winactiePage, websitecheckPage: websitecheckPage
};
