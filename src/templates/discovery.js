// Vindbaarheid buiten de pagina's zelf: robots.txt (ook voor AI-bots), llms.txt (een samenvatting van de site in
// Markdown voor taalmodellen, zie llmstxt.org) en /ai/kennis.json (de kennisbank van Jelly-bot).
// Alles komt uit dezelfde data als de pagina's, zodat site, AI-assistenten en Jelly-bot nergens iets anders zeggen.
const h = require('./helpers');

// Zoekmachines en AI-assistenten zijn welkom. Trainingsbots staan apart, zodat je ze met één regel kunt blokkeren
// ("Allow: /" vervangen door "Disallow: /"). In de preview staat er geen sitemap in: die pagina's zijn noindex.
function robots(site, mode) {
	if (mode !== 'productie') return 'User-agent: *\nAllow: /\n';
	return '# JelgersDesign · robots.txt\n'
		+ '# Zoekmachines en AI-assistenten zijn welkom: alles op deze site is bedoeld om gevonden te worden.\n'
		+ 'User-agent: *\nAllow: /\n\n'
		+ '# AI-zoek- en antwoordbots (bezoeken pagina\'s om vragen van gebruikers te beantwoorden)\n'
		+ 'User-agent: OAI-SearchBot\nUser-agent: ChatGPT-User\nUser-agent: PerplexityBot\nUser-agent: Perplexity-User\n'
		+ 'User-agent: Claude-SearchBot\nUser-agent: Claude-User\nAllow: /\n\n'
		+ '# AI-trainingsbots (bewust toegestaan; blokkeren kan door hier "Allow: /" te vervangen door "Disallow: /")\n'
		+ 'User-agent: GPTBot\nUser-agent: ClaudeBot\nUser-agent: Google-Extended\nUser-agent: Applebot-Extended\nUser-agent: CCBot\nAllow: /\n\n'
		+ 'Sitemap: ' + site.url + '/sitemap.xml\n';
}

function prijs(product) {
	const prices = (product.variants || []).map(function (v) { return v.price; });
	if (!prices.length) return h.minPrice(product) == null ? '' : 'vanaf ' + h.euro(h.minPrice(product)); // de Custom Lightbox
	const min = Math.min.apply(null, prices);
	return (prices.length > 1 ? 'vanaf ' : '') + h.euro(min);
}

function link(site, path, label) { return '[' + label + '](' + site.url + '/' + path + ')'; }

// De vragen van de pijlerpagina's (pillars.json > pagina.faq), in de volgorde van de pijlers
function pijlerFaq(ctx) {
	return ctx.pillars.reduce(function (alle, p) { return alle.concat((p.pagina && p.pagina.faq) || []); }, []);
}

// full = false: llms.txt (kort, met links). full = true: llms-full.txt (ook producten, FAQ en de printservice).
function llms(ctx, full) {
	const site = ctx.site;
	const ps = site.printService || {};
	const lines = [
		'# ' + site.name,
		'',
		'> ' + site.description + ' Voorheen JelgerS3D. ' + site.name + ' ontwerpt merken, bouwt websites en interactieve verhalen, en maakt ideeën tastbaar in 3D, met een eigen webshop.',
		'',
		'- Studio: ' + site.name + ' (voorheen JelgerS3D), eenmanszaak van ' + site.owner + ', ' + [site.address && site.address.city, site.region].filter(Boolean).join(', ') + '. KvK ' + site.kvk + '.',
		'- Bestellen in de webshop gaat via een aanvraag: je krijgt eerst persoonlijk contact en betaalt pas na bevestiging. Ophalen in ' + site.pickupLocation + ' kan.',
		'- 3D-printservice: ' + h.euro(ps.pricePerGram) + ' per gram, minimaal ' + h.euro(ps.minimumOrder) + ' per opdracht (incl. btw); aanleveren als ' + ps.formats + '.',
		'',
		'## Diensten',
		''
	];
	// "Huisstijl" wordt "huisstijl" midden in een zin; afkortingen zoals "UI/UX-design" blijven staan
	const inZin = function (s) { return /^[A-Z][a-z]/.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s; };
	ctx.pillars.forEach(function (p) {
		lines.push('- ' + link(site, p.path, p.h1) + ': ' + p.summary + ' Diensten: ' + p.services.map(inZin).join(', ') + '.');
	});
	// De link van een project: de live site, of een prototype dat (nog) niet live staat (projects.json > urlSoort)
	const bekijk = function (p) { return p.url ? (p.urlSoort === 'prototype' ? ' Prototype (niet live): ' : ' Live: ') + p.url : ''; };
	// Werk: de cases (tier A) met een link naar hun casepagina, daarna kort wat er verder gemaakt is (tier B)
	const projects = ctx.projects || [];
	lines.push('', '## Werk', '');
	projects.filter(function (p) { return p.tier === 'A'; }).forEach(function (p) {
		lines.push('- ' + link(site, h.projectUrl(p), p.title) + ' (' + p.case.jaar + ', ' + inZin(p.case.context) + '): ' + (full ? p.case.kort : p.text) + bekijk(p));
	});
	const ook = projects.filter(function (p) { return p.tier === 'B'; });
	if (ook.length) {
		lines.push('', '### Ook gemaakt', '');
		ook.forEach(function (p) { lines.push('- ' + p.title + ': ' + p.text + bekijk(p)); });
	}
	lines.push('', '## Webshop', '', '- ' + link(site, 'webshop.html', 'Webshop') + ': eigen 3D-geprinte ontwerpen, gemaakt in Limburg.');
	(site.categoryPages || []).forEach(function (cat) {
		lines.push('- ' + link(site, cat.slug + '.html', cat.label) + (cat.seoDescription ? ': ' + cat.seoDescription : ''));
	});
	lines.push('- ' + link(site, '3d-printservice.html', '3D-printservice') + ': je eigen 3D-bestand laten printen.');
	if (full) {
		lines.push('', '## Producten', '');
		ctx.products.forEach(function (p) {
			lines.push('- ' + link(site, h.productUrl(p), p.name) + (prijs(p) ? ' (' + prijs(p) + ')' : '') + ': ' + (p.seo && p.seo.description ? p.seo.description : (p.tagline || '')));
		});
		lines.push('', '## Veelgestelde vragen', '');
		(site.homeFaq || []).concat(pijlerFaq(ctx), site.faq || []).forEach(function (item) { lines.push('### ' + item.q, '', item.a, ''); });
	}
	lines.push('', '## Over en contact', '',
		'- ' + link(site, 'over.html', 'Over JelgersDesign'),
		'- ' + link(site, 'contact.html', 'Contact'),
		'- ' + link(site, 'privacy.html', 'Privacyverklaring'),
		'- ' + link(site, 'voorwaarden.html', 'Algemene voorwaarden'));
	if (!full) lines.push('', '## Optional', '', '- ' + link(site, 'llms-full.txt', 'Volledige versie met alle producten en veelgestelde vragen'));
	return lines.join('\n') + '\n';
}

// Verzenden, voor Jelly-bot: de twee tarieven en het minimumbedrag apart, en bij elk product welk tarief erbij hoort en
// of het bedrag alleen genoeg is. Zo hoeft hij het niet uit losse teksten af te leiden.
function verzendKennis(site, products) {
	const s = site.shipping || {};
	const t = s.tarieven || {};
	const uit = { minimum: 'Verzenden kan alleen als de producten samen ' + h.euro(s.minimum) + ' of meer kosten (zonder de verzendkosten). Is het minder, dan kan de klant de bestelling zelf ophalen in ' + site.pickupLocation + ' of er iets bij bestellen.' };
	if (t.brievenbus) uit.brievenbuspakje = h.euro(t.brievenbus.prijs) + ', alleen als er niets anders in de bestelling zit dan ' + t.brievenbus.types.filter(function (k) { return products.some(function (p) { return p.type === k; }); })
		.map(function (k) { return site.types[k].label.toLowerCase(); }).join(' en ');
	if (t.pakket) uit.pakket = h.euro(t.pakket.prijs) + ', voor alle andere bestellingen';
	uit.gratis = 'Verzenden is nooit gratis, ook niet bij een hoog bedrag.';
	uit.gebied = 'Alleen binnen Nederland. Wie in een ander land woont, zoals Duitsland of België, kan de bestelling ophalen in ' + site.pickupLocation + '.';
	uit.ophalen = 'Zelf ophalen in ' + site.pickupLocation + ' kan bij elk bedrag en is gratis.';
	return uit;
}

function verzendRegel(site, p) {
	const s = site.shipping || {};
	const tarief = (s.tarieven || {})[h.verzendTarief(site, p)];
	if (p.sale !== 'cart' || !tarief) return undefined;
	const prijzen = p.variants.map(function (v) { return v.price; });
	const kosten = tarief.label.toLowerCase() + ' ' + h.euro(tarief.prijs);
	if (Math.min.apply(null, prijzen) >= s.minimum) return kosten;
	// Het minimum staat in de zin zelf: tussen haakjes liet Jelly-bot het bedrag vaak weg (proef van 26-12-2026)
	return kosten + ', maar pas als de producten samen ' + h.euro(s.minimum) + ' of meer kosten: '
		+ (Math.max.apply(null, prijzen) < s.minimum ? 'één stuk' : 'de goedkoopste uitvoering') + ' is daarvoor te weinig';
}

// Kan dit product terug? Per product, want uit de algemene regel haalde hij dat een gewone Koempel-eend niet terug kan, omdat
// elk product na de bestelling wordt geprint (proef van 25-12-2026).
function terugRegel(p) {
	if (p.sale === 'request') return 'Nee: hij wordt met het logo of ontwerp van de klant alleen voor die klant gemaakt.';
	if (p.sale !== 'cart') return undefined;
	if (p.personalize) return 'Nee: hij krijgt de tekst van de klant en wordt alleen voor die klant gemaakt.';
	const eigen = h.eigenKeuze(p);
	return 'Ja, als de klant het binnen 14 dagen na ontvangst meldt.' + (eigen ? ' Alleen niet met ' + eigen + '.' : '');
}

// De maten, uitvoeringen en kleuren van een product, zoals ze op de productpagina staan
function productKennis(p) {
	const vast = p.kleuren || (p.wish && p.wish.vast) || [];
	const eigen = h.eigenKeuze(p);
	// Hangt de prijs af van de kleur (kleuren > variant), dan staat die erbij
	const prijsBij = function (k) { return k.variant ? ': ' + h.euro(p.variants.find(function (v) { return v.id === k.variant; }).price) : ''; };
	const kleuren = vast.map(function (k) { return k.naam + prijsBij(k); }).concat(/kleur/.test(eigen) ? [eigen + ' (in overleg)'] : []);
	const specs = {};
	// "Drie combinaties, of je eigen kleuren" nam Jelly-bot letterlijk over, zonder de kleuren te noemen (proef van 27-12-2026). Bij een
	// lamp met vaste kleuren staan de namen in "kleuren".
	p.specs.forEach(function (s) { if (!(p.kleuren && s.label === 'Kleur')) specs[s.label] = s.value; });
	return {
		kort: p.kern.pagina.join(', '),
		specificaties: p.specs.length ? specs : undefined,
		uitvoeringen: p.sale === 'cart' && p.variants.length > 1 ? p.variants.map(function (v) { return v.label + ': ' + h.euro(v.price); }) : undefined,
		kleuren: kleuren.length ? kleuren : undefined
	};
}

// De kennisbank voor Jelly-bot: de server (server/server.js) haalt hem elk half uur op. Bewust zonder e-mailadres: dat leest elke robot.
function kennis(ctx) {
	const site = ctx.site;
	const socials = site.socials || {};
	return {
		bron: site.url,
		merk: {
			naam: site.name, voorheen: site.formerNames, eigenaar: site.owner, omschrijving: site.description,
			plaats: site.address && site.address.city, regio: site.region, kvk: site.kvk,
			socials: socials, contactpagina: site.url + '/contact.html'
		},
		pijlers: ctx.pillars.map(function (p) {
			return { id: p.id, label: p.label, titel: p.h1, samenvatting: p.summary, diensten: p.services, url: site.url + '/' + p.path };
		}),
		webshop: {
			url: site.url + '/webshop.html',
			bestellen: 'Een bestelling is een aanvraag: eerst persoonlijk contact, betalen pas na bevestiging.',
			prijzen: 'De prijzen in de webshop en van de 3D-printservice zijn inclusief btw, zonder verzendkosten. De prijs van een nieuw 3D-model is exclusief btw.',
			// Keuze eigenaar, 25-12-2026 (voorwaarden, art. 4)
			betalen: {
				standaard: 'Een product in een standaarduitvoering, ook in een kleur die op de productpagina te kiezen is: ophalen in ' + site.pickupLocation + ' is contant betalen bij het ophalen. Laten verzenden is vooraf betalen, met een betaalverzoek dat de klant na zijn akkoord krijgt.',
				opMaat: 'Koos de klant een eigen kleur, naam, tekst, logo of ontwerp, of laat de klant een eigen 3D-bestand printen: altijd vooraf betalen met een betaalverzoek, ook bij ophalen.'
			},
			levertijd: site.delivery && site.delivery.leadTimeLong,
			ophalen: site.pickupLocation,
			verzending: verzendKennis(site, ctx.products),
			// Zoals in de voorwaarden (art. 6 en 7) en op de productpagina
			terugsturen: {
				standaard: 'Een product in een standaarduitvoering, ook in een kleur die op de productpagina te kiezen is, kan terug. De klant meldt het binnen 14 dagen na ontvangst en stuurt het daarna binnen 14 dagen terug. De kosten van het terugsturen zijn voor de klant. Dat elk product pas na de bestelling wordt geprint, maakt hiervoor niet uit.',
				opMaat: 'Koos de klant een eigen kleur, naam, tekst, logo of ontwerp, of liet de klant een eigen 3D-bestand printen, dan is het speciaal voor die klant gemaakt en kan het niet terug. Dat geldt ook voor lampen en vazen in een eigen kleur.',
				kapot: 'Komt een product kapot aan of klopt er iets niet, dan zoekt Jelger een oplossing: herstel, vervanging of geld terug. Dat geldt ook bij eigen kleuren, een eigen tekst of een eigen logo. De klant meldt het zo snel mogelijk via de contactpagina, het liefst met een foto.',
				hoe: site.url + '/herroepen.html',
				garantie: site.url + '/garantie.html'
			},
			nieuwOntwerp: 'Een nieuw 3D-model ontwerpt Jelger alleen voor bedrijven en verenigingen, vanaf €50 per 3D-model (excl. btw). De prints komen daar nog bij. Het 3D-bestand blijft van Jelger, tenzij ze iets anders afspreken. Dat geldt ook voor een model van een gebouw. Voor particulieren maakt hij geen nieuw ontwerp, dus ook geen model van hun eigen huis. Een particulier kan wel een eigen 3D-bestand laten printen via de 3D-printservice, en de Custom Lightbox en de sleutelhanger met eigen tekst bestellen.',
			categorieen: (site.categoryPages || []).map(function (cat) { return { naam: cat.label, url: site.url + '/' + cat.slug + '.html' }; }),
			producten: ctx.products.map(function (p) {
				return Object.assign({ id: p.id, naam: p.name, prijs: prijs(p), url: site.url + '/' + h.productUrl(p), type: site.types[p.type].label, collectie: site.collections[p.collection].label, verkoop: p.sale },
					productKennis(p), { verzending: verzendRegel(site, p), terugsturen: terugRegel(p), teKoopTotEnMet: p.seizoen ? p.seizoen.tot : undefined });
			}),
			printservice: Object.assign({ url: site.url + '/3d-printservice.html' }, site.printService)
		},
		// Cases (tier A) met hun casepagina en de kern van de case; tier B kort, met een anker op het portfolio
		projecten: (ctx.projects || []).map(function (p) {
			const prototype = p.urlSoort === 'prototype';
			const project = { titel: p.title, pijler: p.pillar, soort: p.tags, omschrijving: p.text, url: site.url + '/' + h.projectUrl(p), live: prototype ? null : (p.url || null), teamproject: Boolean(p.team), case: p.tier === 'A' };
			// Een prototype staat (nog) niet live: dan geen "live", wel de link naar het prototype
			if (prototype) project.prototype = p.url;
			if (p.tier === 'A') Object.assign(project, { jaar: p.case.jaar, context: p.case.context, rol: p.case.rol, inHetKort: p.case.kort });
			return project;
		}),
		// Eerst de vragen over JelgersDesign zelf (home), dan die over de pijlers en die over de webshop
		faq: (site.homeFaq || []).concat(pijlerFaq(ctx)).map(function (item) { return { q: item.q, a: item.a }; }).concat(site.faq || [])
	};
}

module.exports = { robots: robots, llms: llms, kennis: kennis };
