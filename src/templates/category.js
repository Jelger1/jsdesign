// Categoriepagina's (vazen.html, lampen.html, ...). Anders dan de filterlinks van de webshop hebben deze
// een eigen URL met eigen tekst, titel en omschrijving, zodat Google ze als aparte pagina kan tonen.
// Welke pagina's er zijn bepaal je in data/site.json > categoryPages.
const h = require('./helpers');
const c = require('./components');
const { samensteller } = require('./samensteller');
const { marktMelding } = require('./markt');

function highlight(text) {
	return h.esc(text).replace(/\*(.+?)\*/g, '<span class="highlight">$1</span>');
}

// Lopende tekst uit site.json: **vet** blijft leesbaar in het bestand en wordt hier <strong>
function rich(text) {
	return h.esc(text).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
}

// Vergelijkingstabel (site.json > categoryPages > compare): maat en prijs per model, uit products.json
// zodat hij vanzelf klopt als er een product of prijs verandert.
function compareTable(page, products) {
	const rows = products.map(function (p) {
		// Alleen varianten die een maat zijn ("15 cm"); bij de lampen zijn het uitvoeringen (LED of wifi), dan de hoogte
		const labels = (p.variants || []).map(function (v) { return v.label; }).filter(function (l) { return /\d\s*(cm|mm)\b/i.test(l || ''); });
		const size = (p.specs || []).find(function (s) { return /^(hoogte|formaat|formaten)$/i.test(s.label); });
		const maat = labels.length > 1 ? labels.join(' of ') : (size ? size.value : 'Eén uitvoering');
		return '\t\t\t\t<tr><th scope="row"><a href="' + h.productUrl(p) + '">' + h.esc(p.name) + '</a></th>'
			+ '<td>' + h.esc(maat) + '</td><td>' + h.priceLabel(p) + '</td></tr>';
	}).join('\n');
	return '\t<section class="category-text" aria-labelledby="vergelijk">\n'
		+ '\t\t<h2 id="vergelijk">' + h.esc(page.label) + ' vergelijken</h2>\n'
		+ '\t\t<div class="table-scroll" tabindex="0" role="region" aria-labelledby="vergelijk">\n\t\t\t<table class="text-table">\n'
		+ '\t\t\t\t<thead><tr><th scope="col">Model</th><th scope="col">Maat of uitvoering</th><th scope="col">Prijs</th></tr></thead>\n'
		+ '\t\t\t\t<tbody>\n' + rows + '\n\t\t\t\t</tbody>\n'
		+ '\t\t\t</table>\n\t\t</div>\n'
		+ '\t</section>\n';
}

// Tekstblokken onder de producten: koppen met alinea's, een opsomming en/of genummerde stappen
function sections(page) {
	return (page.sections || []).map(function (s, i) {
		const id = 'sectie-' + (i + 1);
		return '\t<section class="category-text" aria-labelledby="' + id + '">\n'
			+ '\t\t<h2 id="' + id + '">' + h.esc(s.heading) + '</h2>\n'
			+ (s.text || []).map(function (p) { return '\t\t<p>' + rich(p) + '</p>\n'; }).join('')
			+ (s.list ? '\t\t<ul class="category-list">\n' + s.list.map(function (item) { return '\t\t\t<li>' + rich(item) + '</li>\n'; }).join('') + '\t\t</ul>\n' : '')
			+ (s.steps ? '\t\t<ol class="category-steps">\n' + s.steps.map(function (item) { return '\t\t\t<li>' + rich(item) + '</li>\n'; }).join('') + '\t\t</ol>\n' : '')
			+ (s.after || []).map(function (p) { return '\t\t<p>' + rich(p) + '</p>\n'; }).join('')
			+ '\t</section>\n';
	}).join('');
}

function faqSection(page) {
	if (!(page.faq || []).length) return '';
	return '\t<section class="category-text category-faq" aria-labelledby="veelgestelde-vragen">\n'
		+ '\t\t<h2 id="veelgestelde-vragen">Veelgestelde vragen</h2>\n'
		+ '\t\t<div class="faq">\n'
		+ page.faq.map(function (item) {
			return '\t\t\t' + c.vraag(item.q, h.esc(item.a)) + '\n';
		}).join('')
		+ '\t\t</div>\n\t</section>\n';
}

function productsFor(page, products) {
	return products.filter(function (p) {
		return (!page.filter.type || p.type === page.filter.type)
			&& (!page.filter.collection || p.collection === page.filter.collection);
	});
}

// "Ook in de winkel" (shop.json > categoryPages > verkooppunten: true): de winkels uit shop.json > verkooppunten en het
// echte aantal van dit jaar (shop.json > geprint), met een link naar de pagina voor winkels en bedrijven
function verkooppuntenSectie(page, site) {
	const lijst = site.verkooppunten || [];
	if (!page.verkooppunten || !lijst.length) return '';
	const geprint = site.geprint && site.geprint.totaal
		? ' In ' + site.geprint.jaar + ' gingen er al ' + h.aantalTekst(site.geprint.totaal) + ' ontwerpen de deur uit.'
		: '';
	return '\t<section class="category-text" aria-labelledby="ook-in-de-winkel">\n'
		+ '\t\t<h2 id="ook-in-de-winkel">Ook in de winkel</h2>\n'
		+ '\t\t<p>Liever eerst in het echt zien? De Koempel-eend, D\'r Joep en andere ontwerpen liggen ook bij ' + h.esc(h.verkooppuntenZin(lijst)) + '.' + geprint + '</p>\n'
		+ '\t\t<p>Heb je zelf een winkel of zoek je relatiegeschenken? <a href="zakelijk.html">Lees hoe je ze inkoopt</a>.</p>\n'
		+ '\t</section>\n';
}

// Een breed sfeerbeeld tussen de producten en de tekst (shop.json > categoryPages > beeld); ook het deelbeeld van de pagina
function beeldSectie(page, ctx) {
	if (!page.beeld) return '';
	return '\t<figure class="category-beeld">' + h.img(ctx.images, page.beeld.file, { alt: page.beeld.alt, sizes: '(max-width: 1280px) 100vw, 1200px' }) + '</figure>\n';
}

function categoryPage(page, ctx) {
	const site = ctx.site;
	const products = productsFor(page, ctx.products);
	const path = page.slug + '.html';
	const crumbs = [
		{ label: 'Home', path: '', url: './' },
		{ label: 'Webshop', path: 'webshop.html', url: 'webshop.html' },
		{ label: page.label, path: path }
	];
	const others = site.categoryPages.filter(function (other) { return other.slug !== page.slug; });
	// Zegt elke kaart hetzelfde boven de naam ("Vaas · Design collectie" op Vazen), dan zegt de pagina dat al: weg ermee
	// Filtert de pagina op type (Lampen, Vazen), dan staat het type al in de h1: dan alleen de collectie (audit 27-11-2026:
	// op Lampen stond zeven keer "Lamp · Design collectie" onder "3D-geprinte designlampen")
	const alleenCollectie = Boolean(page.filter && page.filter.type);
	const kickers = products.map(function (p) { return c.kicker(p, ctx, alleenCollectie); });
	const zonderKicker = kickers.every(function (k) { return k === kickers[0]; });

	const main = '<div class="container">\n'
		+ '\t' + c.breadcrumbs(crumbs) + '\n'
		+ '\t<header class="page-header category-header">\n'
		+ '\t\t<h1>' + highlight(page.heading) + '</h1>\n'
		+ '\t\t<p class="page-description">' + h.esc(page.intro) + '</p>\n'
		+ '\t</header>\n'
		// Een kraam op een markt (shop.json > markt): tijdelijk, bovenaan, vóór het kiezen
		+ marktMelding(site, page.samenstellen && page.samenstellen.groep)
		// Met een samensteller (kerstornamenten) zijn de tegels de producten: kiezen en de setprijs zien in één keer
		+ (page.samenstellen
			? samensteller(page.samenstellen, ctx)
			: '\t<section aria-label="' + h.esc(page.label) + '">\n'
				+ '\t\t<div class="grid grid-products products">\n'
				+ products.map(function (p, i) { return c.productCard(p, ctx, { eager: i < 4, heading: 'h2', zonderKicker: zonderKicker, alleenCollectie: alleenCollectie }); }).join('\n') + '\n'
				+ '\t\t</div>\n'
				+ '\t</section>\n')
		+ beeldSectie(page, ctx)
		+ (page.compare ? compareTable(page, products) : '')
		+ sections(page)
		+ verkooppuntenSectie(page, site)
		+ faqSection(page)
		+ '\t<nav class="category-more" aria-label="Meer categorieën">\n'
		+ '\t\t<p>Verder kijken</p>\n'
		+ '\t\t<ul class="chips">\n'
		+ others.map(function (other) { return '\t\t\t<li><a class="chip-link" href="' + other.slug + '.html">' + h.esc(other.label) + '</a></li>'; }).join('\n') + '\n'
		+ '\t\t\t<li><a class="chip-link" href="webshop.html">Alle producten</a></li>\n'
		+ '\t\t\t<li><a class="chip-link" href="producten/custom-lightbox.html">Op maat</a></li>\n'
		+ '\t\t</ul>\n'
		+ '\t</nav>\n'
		+ '</div>';

	const ld = [
		c.breadcrumbsLd(crumbs, site),
		{
			'@context': 'https://schema.org',
			'@type': 'CollectionPage',
			name: page.seoTitle,
			description: page.seoDescription,
			url: site.url + '/' + path,
			mainEntity: {
				'@type': 'ItemList',
				itemListElement: products.map(function (p, i) {
					return { '@type': 'ListItem', position: i + 1, url: site.url + '/' + h.productUrl(p), name: p.name };
				})
			}
		}
	];
	if ((page.faq || []).length) {
		ld.push({
			'@context': 'https://schema.org',
			'@type': 'FAQPage',
			mainEntity: page.faq.map(function (item) {
				return { '@type': 'Question', name: item.q, acceptedAnswer: { '@type': 'Answer', text: item.a } };
			})
		});
	}

	return {
		path: path,
		root: '',
		name: 'category',
		title: page.seoTitle + ' | ' + site.name,
		ogTitle: page.seoTitle,
		description: page.seoDescription,
		ogImage: ctx.images[page.beeld ? page.beeld.file : products[0].images[0].file].og,
		jsonLd: ld,
		main: main
	};
}

module.exports = { categoryPage: categoryPage, productsFor: productsFor };
