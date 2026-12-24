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

// --- Alleen voor wat-kost-een-website.html (10-12-2026: de eigenaar vond de pagina "niet nice"; was één smalle kolom
// tekst). De pijlerpagina en de Parkstadpagina houden de rijen van prijsLijst.

// Een bedrag als "€4.000 – €10.000+" breekt alleen na het streepje af, nooit midden in een bedrag
function bedragHtml(bedrag) {
	return bedrag.split(/\s+–\s+/).map(function (deel, i, delen) {
		return '<span>' + h.esc(deel) + (i < delen.length - 1 ? ' –' : '') + '</span>';
	}).join(' ');
}

// De pakketten als trap, zoals "Zo werk ik" op de pijlerpagina: elke trede ligt een stuk hoger, met een lijn onder 30°
// ertussen. Het stapeltje blokjes op de lijn groeit mee (1, 2, 3 lagen), net als het geprinte merkteken.
function prijsTrap(prijzen) {
	return '\t\t<ol class="prijs-trap" style="--treden:' + prijzen.pakketten.length + '">\n'
		+ prijzen.pakketten.map(function (p, i) {
			return '\t\t\t<li class="prijs-trede" style="--i:' + i + '">'
				+ '<span class="prijs-stapel" aria-hidden="true" style="--lagen:' + (i + 1) + '">' + new Array(i + 2).join('<i></i>') + '</span>'
				+ '<h3 class="prijs-trede-naam">' + h.esc(p.naam) + '</h3>'
				+ '<p class="prijs-trede-bedrag">' + bedragHtml(p.bedrag) + '</p>'
				+ '<p class="prijs-trede-tekst">' + h.esc(p.tekst) + '</p></li>';
		}).join('\n') + '\n'
		+ '\t\t</ol>\n';
}

// "2 tot 4 weken" of "6 weken tot 3 maanden" als [van, tot] in weken; null als de tekst anders luidt (dan geen balk)
function inWeken(duur) {
	const m = /^(\d+)\s*(weken|maanden)?\s+tot\s+(\d+)\s+(weken|maanden)$/.exec(String(duur || '').trim());
	if (!m) return null;
	const weken = function (n, eenheid) { return Number(n) * (eenheid === 'maanden' ? 52 / 12 : 1); };
	return [weken(m[1], m[2] || m[4]), weken(m[3], m[4])];
}

// De doorlooptijden op één tijdas in maanden. De tekst ("2 tot 4 weken") staat er altijd bij: de balk is de vorm,
// de tekst is de waarde (ook voor schermlezers en zoekmachines).
function duurGrafiek(prijzen) {
	const rijen = prijzen.pakketten.filter(function (p) { return p.duur; }).map(function (p) { return { naam: p.naam, duur: p.duur, w: inWeken(p.duur) }; });
	const maanden = Math.max(1, Math.ceil(Math.max.apply(null, rijen.map(function (r) { return r.w ? r.w[1] : 0; })) / (52 / 12) - 0.01));
	const pct = function (weken) { return Math.round(weken / (maanden * 52 / 12) * 1000) / 10 + '%'; };
	const as = [];
	for (let m = 0; m <= maanden; m++) as.push('<span style="--x:' + Math.round(m / maanden * 1000) / 10 + '%">' + m + (m === maanden ? ' mnd' : '') + '</span>');
	return '\t\t\t<ul class="duur">\n'
		+ rijen.map(function (r) {
			return '\t\t\t\t<li class="duur-rij"><span class="duur-naam">' + h.esc(r.naam) + '</span><span class="duur-waarde">' + h.esc(r.duur) + '</span>'
				+ (r.w ? '<span class="duur-baan" aria-hidden="true"><span class="duur-balk" style="--van:' + pct(r.w[0]) + ';--tot:' + pct(r.w[1]) + '"></span></span>' : '') + '</li>';
		}).join('\n') + '\n'
		+ '\t\t\t\t<li class="duur-rij duur-as-rij" aria-hidden="true"><span class="duur-as">' + as.join('') + '</span></li>\n'
		+ '\t\t\t</ul>\n';
}

const PRIJS_FACTOREN = [
	['Het aantal pagina’s', 'Eén pagina, of een website van 5 tot 15 pagina’s.'],
	['Wie de teksten en foto’s maakt', 'Lever jij ze aan, of schrijf ik de teksten.'],
	['Strategie en ontwerp', 'Een huisstijl die al klaar is, of eerst strategiesessies en UX-design op maat.'],
	['Koppelingen en maatwerk', 'Een boekingssysteem, een eigen login of iets dat helemaal voor jou wordt gebouwd. Dat vraagt programmeren en uitgebreid testen.']
];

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
	// Eén keer elk feit: de bedragen staan in de trap, de doorlooptijden in de grafiek, btw onder de trap
	const main = '<div class="container prijs-pagina">\n'
		+ '\t' + c.breadcrumbs(crumbs) + '\n'
		+ '\t<header class="prijs-held">\n'
		+ '\t\t<h1>Wat kost een website laten <span class="highlight">maken</span>?</h1>\n'
		+ '\t\t<p class="prijs-lead">Wat een website kost, hangt af van wat hij moet doen. Je ziet hier per pakket wat je krijgt en hoe lang het duurt. Na een eerste gesprek hoor je wat het voor jou kost.</p>\n'
		+ '\t\t<p class="cta-row"><a class="btn primary" href="contact.html?onderwerp=digitaal">Bespreek je website</a> <a class="btn outline" href="websitecheck.html">Gratis websitecheck</a></p>\n'
		+ '\t</header>\n'
		+ '\t<section class="prijs-deel" aria-labelledby="pakketten-titel">\n'
		+ '\t\t<h2 id="pakketten-titel">Drie pakketten</h2>\n'
		+ prijsTrap(pr)
		+ '\t\t<p class="prijs-btw">Alle bedragen zijn exclusief btw.</p>\n'
		+ '\t</section>\n'
		+ '\t<section class="prijs-deel prijs-deel--naast" aria-labelledby="duur-titel">\n'
		+ '\t\t<header><h2 id="duur-titel">Hoe lang het duurt</h2><p>Je ziet tussendoor hoe het werkt, zodat we vroeg kunnen bijsturen.</p></header>\n'
		+ '\t\t<div>\n' + duurGrafiek(pr) + '\t\t</div>\n'
		+ '\t</section>\n'
		+ '\t<section class="prijs-deel prijs-deel--naast" aria-labelledby="afhangt-titel">\n'
		+ '\t\t<header><h2 id="afhangt-titel">Waar de prijs van afhangt</h2></header>\n'
		+ '\t\t<ul class="prijs-factoren">\n'
		+ PRIJS_FACTOREN.map(function (f) { return '\t\t\t<li><h3>' + h.esc(f[0]) + '</h3><p>' + h.esc(f[1]) + '</p></li>'; }).join('\n') + '\n'
		+ '\t\t</ul>\n'
		+ '\t</section>\n'
		+ '\t<section class="prijs-deel prijs-deel--naast" aria-labelledby="vragen-titel">\n'
		+ '\t\t<header><h2 id="vragen-titel">Vragen</h2></header>\n'
		+ faqHtml(vragen)
		+ '\t</section>\n'
		+ '</div>\n'
		// Het einde zoals op de pijlerpagina: de contactband vol breed in aqua, daaronder twee pagina's om verder te lezen
		+ '<section class="section container pijler-cta" aria-labelledby="cta-titel">\n'
		+ '\t<div class="cta-band" data-surface="digitaal">\n'
		+ '\t\t<div class="cta-band-tekst">\n'
		+ '\t\t\t<h2 id="cta-titel">Benieuwd wat jouw website kost?</h2>\n'
		+ '\t\t\t<p>Vertel kort wat je zoekt. Je krijgt antwoord van mij persoonlijk, meestal binnen 3 tot 4 werkdagen.</p>\n'
		+ '\t\t</div>\n'
		+ '\t\t<p class="cta-row"><a class="btn primary" href="contact.html?onderwerp=digitaal">Bespreek je website</a> <span class="cta-band-mail">of mail naar ' + h.mailLink(site.email, '') + '</span></p>\n'
		+ '\t</div>\n'
		+ '\t<nav class="pijler-ook" aria-label="Lees ook">\n'
		+ '\t\t<p class="pijler-label">Lees ook</p>\n'
		+ '\t\t<ul>\n'
		+ '\t\t\t<li data-pillar="digitaal"><a href="website-laten-maken-parkstad.html"><span class="pijler-ook-naam">Website in Parkstad</span> <span class="pijler-ook-wat">Voor ondernemers in Kerkrade, Heerlen en de rest van Parkstad</span></a></li>\n'
		+ '\t\t\t<li data-pillar="digitaal"><a href="websites-interactie.html"><span class="pijler-ook-naam">Digitaal</span> <span class="pijler-ook-wat">' + h.esc(digitaal(ctx).omschrijving) + '</span></a></li>\n'
		+ '\t\t</ul>\n'
		+ '\t</nav>\n'
		+ '</section>';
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
		{ id: 'wieetsjaf', plaats: 'Kerkrade', tekst: 'een website met een eigen beheersysteem, aanvragen per mail en een nieuwsbrief.' },
		{ id: 'wmc', plaats: 'Kerkrade', tekst: 'een keuzeverhaal voor 75 jaar WMC Kerkrade, in het Nederlands en het Engels.' },
		{ id: 'heerlen', plaats: 'Heerlen', tekst: 'een interactieve geschiedenis van Heerlen in 31 hoofdstukken, gemaakt als teamproject.' },
		{ id: 'kunstroute', plaats: 'Heerlen', tekst: 'een tabletapp voor de kunstroute in het Zuyderland-ziekenhuis, gemaakt als teamproject.' }
	].filter(function (w) { return project(w.id); });
	const vragen = [
		{ q: 'In welke plaatsen werk je?', a: 'Vanuit Kerkrade werk ik voor ondernemers en verenigingen in heel Parkstad: ' + PARKSTAD.slice(0, -1).join(', ') + ' en ' + PARKSTAD[PARKSTAD.length - 1] + '. Ook in de rest van Zuid-Limburg en daarbuiten.' },
		{ q: 'Wat kost een website?', a: 'Eén pagina in je huisstijl kost €450, een website van 5 tot 15 pagina’s meestal €1.500 tot €4.000 en maatwerk €4.000 tot €10.000 of meer. Alle bedragen zijn exclusief btw.' },
		{ q: 'Hoe lang duurt het?', a: 'Eén pagina staat meestal binnen 2 tot 4 weken live, een website van 5 tot 15 pagina’s binnen 2 tot 6 weken. Maatwerk duurt 6 weken tot 3 maanden.' },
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
