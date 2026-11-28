// Twee pagina's onder Digitaal, uit de SEO-audit van 27-11-2026 en de antwoorden van de eigenaar (keuzepagina ronde 5):
//  - wat-kost-een-website.html: de prijzen en doorlooptijden zoals hij ze opgaf, alles exclusief btw
//  - website-laten-maken-parkstad.html: voor ondernemers in de zeven Parkstadgemeenten, met eigen werk uit de regio
// De pakketten zelf staan op één plek: pillars.json > digitaal > pagina > prijzen. Wie die aanpast, past ook deze
// pagina's aan.
const h = require('./helpers');
const c = require('./components');
const seo = require('./seo');

// Stadsregio Parkstad Limburg: de zeven gemeenten (organisaties.overheid.nl, Stadsregio Parkstad Limburg, 27-11-2026)
const PARKSTAD = ['Kerkrade', 'Heerlen', 'Landgraaf', 'Brunssum', 'Simpelveld', 'Voerendaal', 'Beekdaelen'];

const CRUMBS_DIGITAAL = [{ label: 'Home', path: '', url: './' }, { label: 'Digitaal', path: 'websites-interactie.html', url: 'websites-interactie.html' }];

function digitaal(ctx) { return ctx.pillars.find(function (p) { return p.id === 'digitaal'; }); }

// De prijslijst in dezelfde opmaak als op de pijlerpagina (pijler.css > .prijs-index)
function prijsLijst(prijzen) {
	return '\t<ol class="prijs-index">\n'
		+ prijzen.pakketten.map(function (p) {
			return '\t\t<li class="prijs-pakket"><div class="prijs-kop"><h3 class="prijs-naam">' + h.esc(p.naam) + '</h3>'
				+ '<p class="prijs-bedrag">' + h.esc(p.bedrag) + '</p></div>'
				+ '<div class="prijs-wat"><p class="prijs-tekst">' + h.esc(p.tekst) + '</p>'
				+ (p.duur ? '<p class="prijs-duur">Doorlooptijd: ' + h.esc(p.duur) + '</p>' : '') + '</div></li>';
		}).join('\n') + '\n'
		+ '\t</ol>\n';
}

// De pakketten als aanbod van de dienst, met de prijs exclusief btw (zoals op de pijlerpagina)
function aanbodLd(prijzen) {
	return prijzen.pakketten.map(function (p) {
		const getallen = (p.bedrag.match(/[\d.]+/g) || []).map(function (s) { return Number(s.replace(/\./g, '')); });
		const spec = { '@type': 'PriceSpecification', priceCurrency: 'EUR', valueAddedTaxIncluded: false };
		if (getallen.length === 1) spec.price = getallen[0];
		else { spec.minPrice = getallen[0]; if (!/\+$/.test(p.bedrag)) spec.maxPrice = getallen[1]; }
		return { '@type': 'Offer', name: p.naam, description: p.tekst, priceSpecification: spec };
	});
}

function faqHtml(vragen) {
	return '\t<div class="faq">\n' + vragen.map(function (v) { return '\t\t' + c.vraag(v.q, h.esc(v.a)); }).join('\n') + '\n\t</div>\n';
}

function faqLd(vragen) {
	return {
		'@context': 'https://schema.org',
		'@type': 'FAQPage',
		mainEntity: vragen.map(function (v) { return { '@type': 'Question', name: v.q, acceptedAnswer: { '@type': 'Answer', text: v.a } }; })
	};
}

function websitePrijsPage(ctx) {
	const site = ctx.site;
	const pr = digitaal(ctx).pagina.prijzen;
	const crumbs = CRUMBS_DIGITAAL.concat([{ label: 'Wat kost een website?', path: 'wat-kost-een-website.html' }]);
	const vragen = [
		{ q: 'Zijn de prijzen inclusief btw?', a: 'Nee, alle bedragen zijn exclusief btw.' },
		{ q: 'Krijg ik eerst een prijs voordat je begint?', a: 'Ja. Eerst gaan we in gesprek over wat je website moet doen en voor wie hij is. Daarna krijg je een prijs op maat, en pas als je akkoord bent begin ik.' },
		{ q: 'Regel je ook hosting en onderhoud?', a: 'Onderhoud doe ik, voor €45 tot €150 per maand, exclusief btw. Ik kan je website ook zo bouwen dat je zelf makkelijk dingen aanpast of toevoegt. De hosting regel je het best bij een hostingbedrijf; ik zorg ervoor dat alles netjes live komt te staan.' },
		{ q: 'Wat moet ik zelf aanleveren?', a: 'Bij een website van 5 tot 15 pagina’s lever jij de teksten en foto’s aan. Hoe eerder die klaar zijn, hoe sneller je site live staat. Wil je dat ik de teksten schrijf, dan valt dat onder maatwerk.' }
	];
	const main = '<div class="container text-page maatwerk-page">\n'
		+ '\t' + c.breadcrumbs(crumbs) + '\n'
		+ '\t<h1>Wat kost een website laten <span class="highlight">maken</span>?</h1>\n'
		+ '\t<p class="text-page-intro">Bij mij kost één pagina in je huisstijl €450. Een website van 5 tot 15 pagina’s kost meestal €1.500 tot €4.000, en maatwerk met strategie, teksten of koppelingen €4.000 tot €10.000 of meer. Alle bedragen zijn exclusief btw. Hieronder lees je wat je voor elk bedrag krijgt en hoe lang het duurt.</p>\n'
		+ '\t<p class="cta-row"><a class="btn primary" href="contact.html?onderwerp=digitaal">Bespreek je website</a> <a class="btn outline" href="websitecheck.html">Gratis websitecheck</a></p>\n'
		+ '\t<h2>Drie pakketten</h2>\n'
		+ prijsLijst(pr)
		+ '\t<h2>Waar de prijs van afhangt</h2>\n'
		+ '\t<ul>\n'
		+ '\t\t<li><strong>Het aantal pagina’s</strong>: één pagina, of een website van 5 tot 15 pagina’s.</li>\n'
		+ '\t\t<li><strong>Wie de teksten en foto’s maakt</strong>: lever jij ze aan, of schrijf ik de teksten.</li>\n'
		+ '\t\t<li><strong>Strategie en ontwerp</strong>: een huisstijl die al klaar is, of eerst strategiesessies en UX-design op maat.</li>\n'
		+ '\t\t<li><strong>Koppelingen en maatwerk</strong>: een boekingssysteem, een eigen login of iets dat helemaal voor jou wordt gebouwd. Dat vraagt programmeren en uitgebreid testen.</li>\n'
		+ '\t</ul>\n'
		+ '\t<h2>Hoe lang het duurt</h2>\n'
		+ '\t<p>Eén pagina staat meestal binnen 2 tot 4 weken live, een website van 5 tot 15 pagina’s binnen 2 tot 6 weken. Maatwerk duurt 6 weken tot 6 maanden: hoe meer er geprogrammeerd, gekoppeld en getest moet worden, hoe langer. Je ziet tussendoor hoe het werkt, zodat we vroeg kunnen bijsturen.</p>\n'
		+ '\t<h2>Vragen</h2>\n'
		+ faqHtml(vragen)
		+ '\t<p class="cta-row"><a class="btn primary" href="contact.html?onderwerp=digitaal">Bespreek je website</a> <a class="btn outline" href="website-laten-maken-parkstad.html">Website laten maken in Parkstad</a></p>\n'
		+ '</div>';
	return {
		path: 'wat-kost-een-website.html',
		root: '',
		name: 'text',
		section: 'digitaal',
		title: 'Wat kost een website laten maken? | ' + site.name,
		label: 'Wat kost een website?', // in sitemap.html
		description: 'Wat kost een website laten maken in Kerkrade? Eén pagina €450, een website van 5 tot 15 pagina’s €1.500 tot €4.000, maatwerk vanaf €4.000. Excl. btw.',
		ogImage: ctx.images[site.defaultOgImage].og,
		jsonLd: [c.breadcrumbsLd(crumbs, site), {
			'@context': 'https://schema.org',
			'@type': 'Service',
			name: 'Website laten maken',
			serviceType: 'Webdesign en webdevelopment',
			provider: { '@id': seo.ids(site).organization },
			areaServed: seo.werkgebied(),
			offers: aanbodLd(pr)
		}, faqLd(vragen)],
		main: main
	};
}

function parkstadPage(ctx) {
	const site = ctx.site;
	const pijler = digitaal(ctx);
	const pr = pijler.pagina.prijzen;
	const crumbs = CRUMBS_DIGITAAL.concat([{ label: 'Website in Parkstad', path: 'website-laten-maken-parkstad.html' }]);
	const project = function (id) { return ctx.projects.find(function (p) { return p.id === id; }); };
	// Eigen werk uit de regio; Heerlen en Kunstroute waren teamprojecten, geen opdrachten (projects.json > team)
	const werk = [
		{ id: 'rolduc', plaats: 'Kerkrade', tekst: 'website en webshop, een bezoekpagina in drie talen en een besloten bestelportaal voor 76 horecazaken.' },
		{ id: 'wmc', plaats: 'Kerkrade', tekst: 'een keuzeverhaal voor 75 jaar WMC Kerkrade, in het Nederlands en het Engels.' },
		{ id: 'heerlen', plaats: 'Heerlen', tekst: 'een interactieve geschiedenis van Heerlen in 31 hoofdstukken, gemaakt als teamproject.' },
		{ id: 'kunstroute', plaats: 'Heerlen', tekst: 'een tabletapp voor de kunstroute in het Zuyderland-ziekenhuis, gemaakt als teamproject.' }
	].filter(function (w) { return project(w.id); });
	const vragen = [
		{ q: 'In welke plaatsen werk je?', a: 'Vanuit Kerkrade werk ik voor ondernemers en verenigingen in heel Parkstad: ' + PARKSTAD.slice(0, -1).join(', ') + ' en ' + PARKSTAD[PARKSTAD.length - 1] + '. Ook in de rest van Zuid-Limburg en daarbuiten.' },
		{ q: 'Wat kost een website?', a: 'Eén pagina in je huisstijl kost €450, een website van 5 tot 15 pagina’s meestal €1.500 tot €4.000 en maatwerk €4.000 tot €10.000 of meer. Alle bedragen zijn exclusief btw.' },
		{ q: 'Hoe lang duurt het?', a: 'Eén pagina staat meestal binnen 2 tot 4 weken live, een website van 5 tot 15 pagina’s binnen 2 tot 6 weken. Maatwerk duurt 6 weken tot 6 maanden.' },
		{ q: 'Regel je ook hosting en onderhoud?', a: 'Onderhoud doe ik, voor €45 tot €150 per maand, exclusief btw. De hosting regel je het best bij een hostingbedrijf; ik zorg ervoor dat alles netjes live komt te staan.' }
	];
	const main = '<div class="container text-page maatwerk-page">\n'
		+ '\t' + c.breadcrumbs(crumbs) + '\n'
		+ '\t<h1>Website laten maken in <span class="highlight">Parkstad</span></h1>\n'
		+ '\t<p class="text-page-intro">Ik bouw websites en webshops op maat vanuit Kerkrade, voor ondernemers en verenigingen in ' + PARKSTAD.slice(0, -1).join(', ') + ' en ' + PARKSTAD[PARKSTAD.length - 1] + '. JelgersDesign is klein: je praat altijd direct met degene die je site maakt.</p>\n'
		+ '\t<p class="cta-row"><a class="btn primary" href="contact.html?onderwerp=digitaal">Bespreek je website</a> <a class="btn outline" href="websitecheck.html">Gratis websitecheck</a></p>\n'
		+ '\t<h2>Wat ik voor je bouw</h2>\n'
		+ '\t<ul>\n'
		+ pijler.pagina.diensten.map(function (d) { return '\t\t<li><strong>' + h.esc(d.naam) + '</strong>: ' + h.esc(d.tekst.charAt(0).toLowerCase() + d.tekst.slice(1)) + '</li>'; }).join('\n') + '\n'
		+ '\t</ul>\n'
		+ '\t<h2>Werk uit de regio</h2>\n'
		+ '\t<ul>\n'
		+ werk.map(function (w) {
			const p = project(w.id);
			return '\t\t<li><a href="portfolio/' + h.esc(p.id) + '.html"><strong>' + h.esc(p.title) + '</strong></a> (' + h.esc(w.plaats) + '): ' + h.esc(w.tekst) + '</li>';
		}).join('\n') + '\n'
		+ '\t</ul>\n'
		+ '\t<p>Hoe staan de websites in Parkstad er eigenlijk voor? Ik heb ze gemeten: <a href="onderzoek-websites-parkstad.html">lees het onderzoek</a>.</p>\n'
		+ '\t<h2>Wat het kost</h2>\n'
		+ prijsLijst(pr)
		+ '\t<p class="trap-noot">' + h.esc(pr.noot) + ' <a href="wat-kost-een-website.html">Wat kost een website laten maken? Alles op een rij</a></p>\n'
		+ '\t<h2>Vragen</h2>\n'
		+ faqHtml(vragen)
		+ '\t<p class="cta-row"><a class="btn primary" href="contact.html?onderwerp=digitaal">Bespreek je website</a> <a class="btn outline" href="websites-interactie.html">Alles over websites</a></p>\n'
		+ '</div>';
	return {
		path: 'website-laten-maken-parkstad.html',
		root: '',
		name: 'text',
		section: 'digitaal',
		title: 'Website laten maken in Parkstad | ' + site.name,
		label: 'Website laten maken in Parkstad', // in sitemap.html
		description: 'Website laten maken in Kerkrade, Heerlen, Landgraaf of elders in Parkstad? Op maat door JelgersDesign in Kerkrade, vanaf €450 (excl. btw).',
		ogImage: ctx.images[site.defaultOgImage].og,
		jsonLd: [c.breadcrumbsLd(crumbs, site), {
			'@context': 'https://schema.org',
			'@type': 'Service',
			name: 'Website laten maken in Parkstad',
			serviceType: 'Webdesign en webdevelopment',
			provider: { '@id': seo.ids(site).organization },
			areaServed: PARKSTAD.map(function (plaats) { return { '@type': 'City', name: plaats }; }),
			offers: aanbodLd(pr)
		}, faqLd(vragen)],
		main: main
	};
}

module.exports = { websitePrijsPage: websitePrijsPage, parkstadPage: parkstadPage };
