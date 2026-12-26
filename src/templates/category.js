// Categoriepagina's (vazen.html, lampen.html, ...). Anders dan de filterlinks van de webshop hebben deze
// een eigen URL met eigen tekst, titel en omschrijving, zodat Google ze als aparte pagina kan tonen.
// Welke pagina's er zijn bepaal je in data/site.json > categoryPages.
// De producten staan in hetzelfde overzicht als op de webshop (lijst.js); daaronder de tekst van de categorie.
const h = require('./helpers');
const c = require('./components');
const l = require('./lijst');
const { samensteller } = require('./samensteller');
const { marktMelding } = require('./markt');

// Lopende tekst uit shop.json: **vet** en [een link](producten/x.html) blijven leesbaar in het bestand en worden hier HTML
function rich(text) {
	return h.esc(text).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\[([^\]]+)\]\(([\w./#-]+)\)/g, '<a href="$2">$1</a>');
}

// Vergelijkingstabel (site.json > categoryPages > compare): maat en prijs per model, uit products.json
// zodat hij vanzelf klopt als er een product of prijs verandert.
function compareTable(page, products) {
	const rows = products.map(function (p) {
		// Alleen varianten die een maat zijn ("15 cm"); bij de lampen zijn het uitvoeringen (LED of wifi), dan de hoogte
		const labels = (p.variants || []).map(function (v) { return v.label; }).filter(function (l) { return /\d\s*(cm|mm)\b/i.test(l || ''); });
		const size = (p.specs || []).find(function (s) { return /^(hoogte|formaat|formaten|afmetingen)$/i.test(s.label); });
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

// Ook voor build.js: welke producten bij een categorie horen
function productsFor(page, products) { return l.inPagina(page, products); }

// Wat de categorie is, in een paar zinnen (shop.json > categoryPages > intro). Stond boven de producten; daar staat nu
// alleen "kort", zodat je op een telefoon meteen de producten ziet.
function introSectie(page) {
	return '\t<section class="category-text" aria-labelledby="over-deze-categorie">\n'
		+ '\t\t<h2 id="over-deze-categorie">' + h.esc(page.introKop || 'Over deze ' + page.label.toLowerCase()) + '</h2>\n'
		+ '\t\t<p>' + h.esc(page.intro) + '</p>\n'
		+ '\t</section>\n';
}

// Een breed sfeerbeeld tussen de producten en de tekst (shop.json > categoryPages > beeld); ook het deelbeeld van de pagina
function beeldSectie(page, ctx) {
	if (!page.beeld) return '';
	return '\t<figure class="category-beeld">' + h.img(ctx.images, page.beeld.file, { alt: page.beeld.alt, sizes: '(max-width: 1280px) 100vw, 1200px' }) + '</figure>\n';
}

function categoryPage(page, ctx) {
	const site = ctx.site;
	const products = l.opVolgorde(productsFor(page, ctx.products), site);
	const path = page.slug + '.html';
	const crumbs = [
		{ label: 'Home', path: '', url: './' },
		{ label: 'Webshop', path: 'webshop.html', url: 'webshop.html' },
		{ label: page.label, path: path }
	];
	const main = l.kop({ titel: page.heading, tekst: page.kort || page.intro, feiten: l.koopFeiten(site) })
		// Een kraam op een markt (shop.json > markt): tijdelijk, bovenaan, vóór het kiezen
		+ (page.samenstellen
			// Met een samensteller (kerstornamenten) zijn de tegels de producten: kiezen en de setprijs zien in één keer
			? '<div class="container winkel-samenstellen">\n' + l.balk(ctx, page.slug) + marktMelding(site, page.samenstellen.groep) + samensteller(page.samenstellen, ctx) + '</div>\n'
			: l.lijst(products, ctx, { hier: page.slug, naam: page.label }))
		+ '<div class="container winkel-uitleg">\n'
		// De zes lampen van één familie naast elkaar, in de juiste verhouding (ook op hun productpagina's)
		+ (page.familie ? c.familie(ctx, '') : '')
		+ introSectie(page)
		+ beeldSectie(page, ctx)
		+ (page.compare ? compareTable(page, products) : '')
		+ sections(page)
		+ faqSection(page)
		+ '</div>\n'
		+ (page.verkooppunten ? l.winkels(ctx) : '');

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
		ogImage: ctx.images[page.beeld ? page.beeld.file : h.deelbeeld(products[0])].og,
		preload: page.samenstellen ? null : l.preload(products, ctx),
		jsonLd: ld,
		main: main
	};
}

module.exports = { categoryPage: categoryPage, productsFor: productsFor };
