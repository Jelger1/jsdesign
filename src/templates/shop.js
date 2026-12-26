// De winkelpagina (webshop.html): alle producten uit data/products.json, met de categorieën als knoppen erboven.
// Het overzicht zelf staat in lijst.js, want de categoriepagina's gebruiken hetzelfde.
const h = require('./helpers');
const c = require('./components');
const l = require('./lijst');

function shopPage(ctx) {
	const site = ctx.site;
	const products = l.opVolgorde(ctx.products, site);
	const prices = products.map(h.minPrice).filter(function (p) { return p != null; });
	const crumbs = [{ label: 'Home', path: '', url: './' }, { label: 'Webshop', path: 'webshop.html' }];
	const vragen = site.faq || [];

	const main = l.kop({
		titel: 'Lampen, vazen en Limburgse cadeaus',
		tekst: 'Zelf ontworpen in Kerkrade, en pas 3D-geprint als jij bestelt.',
		feiten: l.koopFeiten(site),
		deadlines: site.deadlines || []
	})
		+ l.lijst(products, ctx, { hier: '', naam: 'Alle producten', uitgelicht: true })
		+ l.winkels(ctx)
		+ c.reviewsSection(ctx.reviews, 'Wat klanten zeggen')
		// De vragen over bestellen, betalen en leveren (shop.json > faq); ze stonden eerst op Tastbaar
		+ (vragen.length
			? '<section class="section container shop-vragen" aria-labelledby="shop-vragen-titel">\n'
				+ '\t<header class="section-head"><h2 id="shop-vragen-titel">Vragen over bestellen</h2></header>\n'
				+ '\t<div class="faq">\n' + vragen.map(function (item) { return '\t\t' + c.vraag(item.q, h.esc(item.a)); }).join('\n') + '\n\t</div>\n'
				+ '</section>\n'
			: '');

	return {
		path: 'webshop.html',
		root: '',
		name: 'shop',
		title: 'Webshop: 3D-geprinte vazen, lampen & cadeaus | ' + site.name, // 60 tekens met JelgersDesign
		description: 'Unieke 3D-geprinte designvazen, lampen en Limburgse cadeaus van ' + site.owner + '. Eigen ontwerp, speciaal voor jou geprint in Limburg. Vanaf ' + h.euro(Math.min.apply(null, prices)) + '.',
		// Een productfoto, net als op de categoriepagina's; de rest van de site deelt het beeld van de studio
		ogImage: ctx.images[h.deelbeeld(ctx.products[0])].og,
		preload: l.preload(products, ctx),
		jsonLd: [
			c.breadcrumbsLd(crumbs, site),
			{
				'@context': 'https://schema.org',
				'@type': 'ItemList',
				name: site.name + ' webshop',
				itemListElement: products.map(function (product, i) {
					return { '@type': 'ListItem', position: i + 1, url: site.url + '/' + h.productUrl(product), name: product.name };
				})
			}
		].concat(vragen.length ? [{
			'@context': 'https://schema.org',
			'@type': 'FAQPage',
			mainEntity: vragen.map(function (item) {
				return { '@type': 'Question', name: item.q, acceptedAnswer: { '@type': 'Answer', text: item.a } };
			})
		}] : []),
		main: main
	};
}

module.exports = shopPage;
