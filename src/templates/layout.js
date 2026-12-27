// Het HTML-skelet van elke pagina: <head> met SEO-tags, header, footer, winkelwagen.
const h = require('./helpers');
const seo = require('./seo');
const winkelLinks = require('./lijst').winkelLinks;

// Menu-onderdelen en de pagina waar ze naartoe gaan
const NAV = {
	branding: 'design-branding.html', digitaal: 'websites-interactie.html', tastbaar: '3d-printen.html',
	portfolio: 'portfolio/index.html', webshop: 'webshop.html', over: 'over.html', contact: 'contact.html'
};
// Bij welk menu-onderdeel een pagina hoort als ze er zelf niet in staat (voor de markering in het menu)
const SECTION_BY_NAME = { shop: 'webshop', category: 'webshop', product: 'webshop', checkout: 'webshop', thanks: 'webshop' };
const PILLARS = ['branding', 'digitaal', 'tastbaar'];

// Uitklapmenu's (site.json > menu). Op de desktop krijgen Branding, Digitaal, Tastbaar en Webshop een paneel dat opengaat
// bij aanwijzen of met het pijltje naast de naam (een knop, voor toetsenbord en touchscreen; src/js/ui.js). Bovenaan
// staat het overzicht van dat onderdeel, dan de extra links (zoals de websitecheck), bij de webshop de categorieën en bij
// een pijler een rij met werk (case-pagina's). Het telefoonmenu heeft geen uitklapmenu's (menuRegels hieronder); de extra
// links staan daarom ook op de pagina van de pijler zelf (pillar.js). Geeft de waarden voor header.html: pijl:<k> en sub:<k>.
function uitklapmenus(page, ctx) {
	const site = ctx.site, root = page.root || '', menu = site.menu || {};
	const uit = {};
	const href = function (pad) { return root + pad.replace(/index\.html$/, ''); };
	const hier = function (pad) { return page.path === pad ? ' aria-current="page"' : ''; };
	const badge = function (l) { return l.badge ? ' <span class="nav-badge">' + h.esc(l.badge) + '</span>' : ''; };
	const link = function (l) {
		return '<li><a class="nav-sub-link" href="' + href(l.path) + '"' + hier(l.path) + '><span class="nav-sub-naam">' + h.esc(l.label) + badge(l) + '</span>'
			+ (l.tekst ? '<span class="nav-sub-wat">' + h.esc(l.tekst) + '</span>' : '') + '</a></li>';
	};
	const werk = function (k, lijst) {
		if (!lijst || !lijst.length) return '';
		const items = lijst.map(function (w) {
			const p = ctx.projects.find(function (x) { return x.id === w.id && x.case; });
			if (!p) throw new Error('site.json > menu > ' + k + ': "' + w.id + '" is geen case in projects.json');
			const pad = 'portfolio/' + p.id + '.html';
			return '<li><a href="' + href(pad) + '"' + hier(pad) + '>' + h.esc(w.label || p.title) + '</a></li>';
		});
		items.push('<li><a class="nav-sub-alles" href="' + href('portfolio/index.html') + '">Al het werk</a></li>');
		return '<div class="nav-sub-werk"><p class="nav-sub-kop" id="nav-sub-werk-' + k + '">Werk</p>'
			+ '<ul aria-labelledby="nav-sub-werk-' + k + '">' + items.join('') + '</ul></div>';
	};
	['branding', 'digitaal', 'tastbaar', 'webshop'].forEach(function (k) {
		const m = menu[k];
		if (!m) { uit['pijl:' + k] = uit['sub:' + k] = ''; return; }
		const pijler = ctx.pillars.find(function (p) { return p.id === k; });
		const naam = pijler ? pijler.label : 'Webshop';
		const overzicht = pijler
			? { label: 'Alles over ' + pijler.label, path: pijler.path, tekst: pijler.omschrijving }
			: { label: 'Alle ontwerpen', path: 'webshop.html', tekst: 'Eigen ontwerpen, geprint in Kerkrade' };
		const extra = (m.links || []).map(link).join('');
		const cats = k === 'webshop' && (site.categoryPages || []).length
			? '<div class="nav-sub-cats"><p class="nav-sub-kop" id="nav-sub-cats-kop">Categorieën</p><ul aria-labelledby="nav-sub-cats-kop">'
				+ site.categoryPages.map(function (c) { const pad = c.slug + '.html'; return '<li><a href="' + href(pad) + '"' + hier(pad) + '>' + h.esc(c.label) + '</a></li>'; }).join('')
				+ '</ul></div>'
			: '';
		uit['pijl:' + k] = '<span class="nav-pijl" aria-hidden="true"></span>';
		uit['sub:' + k] = '<button class="nav-uit" type="button" aria-expanded="false" aria-controls="nav-sub-' + k + '"><span class="sr-only">Meer onder ' + h.esc(naam) + '</span></button>'
			+ '<div class="nav-sub" id="nav-sub-' + k + '"><div class="nav-sub-kaart">'
			+ (cats ? '<ul class="nav-sub-links">' + link(overzicht) + '</ul>' + cats + (extra ? '<ul class="nav-sub-links nav-sub-links--na">' + extra + '</ul>' : '')
				: '<ul class="nav-sub-links">' + link(overzicht) + extra + '</ul>')
			+ werk(k, m.werk)
			+ '</div></div>';
	});
	return uit;
}

// Het telefoonmenu (site.json > menu > telefoon). Per regel één gewoon woord voor wat je er vindt; de namen Branding,
// Digitaal en Tastbaar staan er niet bij, want dan leest iemand twee woorden voor één ding (test 25-12-2026). Ben je op die
// pagina, dan staat erachter "Je bent hier". Op een pagina eronder (een product, een case) krijgt de regel alleen een streep
// (data-ancestor): daar is de link juist de weg terug naar het geheel. Bij een product staat die streep onder zijn soort, of
// onder Webshop als die soort niet in het menu staat (of niet past: data-ancestor="soort", header.css). De foto bij Webshop
// laadt pas als het menu opengaat, of eerder als de pagina klaar is (ui.js).
function menuRegels(page, ctx, section) {
	const telefoon = ctx.site.menu.telefoon, root = page.root || '';
	const HIER = '<span class="menu-hier" aria-hidden="true">Je bent hier</span>'; // aria-current zegt het al
	const href = function (pad) { return root + pad.replace(/index\.html$/, ''); };
	const hier = function (pad) { return page.path === pad ? ' aria-current="page"' : ''; };
	const staat = function (pad, eronder) { return hier(pad) || (eronder ? ' data-ancestor' : ''); };
	const soort = telefoon.soorten.find(function (slug) { return page.soort === slug || page.path === slug + '.html'; });
	const regel = function (k) {
		return '<li' + (PILLARS.includes(k) ? ' data-pillar="' + k + '"' : '') + '><a href="' + href(NAV[k]) + '"' + staat(NAV[k], section === k) + '><span class="menu-naam">' + h.esc(telefoon.naam[k]) + '</span>'
			+ (hier(NAV[k]) ? ' ' + HIER : '') + '</a></li>';
	};
	return {
		menuWinkelStaat: section === 'webshop' && soort ? ' data-ancestor="soort"' : staat(NAV.webshop, section === 'webshop'),
		menuWinkel: (hier(NAV.webshop) ? HIER : '<span class="menu-wat">' + h.esc(telefoon.winkel) + '</span>')
			+ h.img(ctx.images, telefoon.foto, { crop: true, root: root, alt: '', sizes: '(max-width: 430px) 200px, 45vw', className: 'menu-foto' }),
		menuSoorten: '<ul class="menu-soorten">' + telefoon.soorten.map(function (slug) {
			const c = ctx.site.categoryPages.find(function (x) { return x.slug === slug; });
			if (!c) throw new Error('site.json > menu > telefoon > soorten: "' + slug + '" is geen categorie in shop.json');
			return '<li><a href="' + href(slug + '.html') + '"' + staat(slug + '.html', soort === slug) + '>' + h.esc(c.label) + '</a></li>';
		}).join('') + '</ul>',
		menuDiensten: PILLARS.map(regel).join('\n\t\t\t\t\t'),
		menuRest: ['portfolio', 'over'].map(regel).join('\n\t\t\t\t\t'),
		menuContact: hier(NAV.contact) ? 'Contact ' + HIER : 'Neem contact op'
	};
}

// De aankomst van een View Transition (zie src/js/transition.js en brand.css): de nieuwe pagina zet de namen in
// "pagereveal", en dat gebeurt vóór het eerste beeld, dus voordat main.js draait. Daarom staat dit in de <head>.
// - de header heet "site-kop" en blijft staan;
// - terug met de knop van de browser krijgt het type "terug" (de pagina schuift dan de andere kant op);
// - kom je van een productkaart, dan heet de eerste foto van de galerij "productfoto"; ga je terug, dan de foto op de
//   kaart van dat product die in beeld is. Zo'n overgang krijgt het type "product" (de pagina vervaagt dan, de foto
//   groeit). De namen gaan na de overgang weer weg.
// - kom je van een projecttegel met hetzelfde beeld, dan heeft transition.js het project klaargezet in sessionStorage (vt-project)
//   en reist het beeld mee naar de casepagina (#case-cover), en met de terugknop weer terug naar de kaart van dat project (op het
//   portfolio of bij "Meer werk" onder een andere case). Type "project": de pagina zelf veegt gewoon schuin binnen.
// Kom je van buiten (Google, Instagram), dan is er geen overgang: de pagina hoeft dan niet op die foto te wachten (rel=expect).
const OVERGANG_AANKOMST = "(function(){var w=document.querySelector('link[rel=expect]');if(w&&document.referrer.indexOf(location.origin+'/')!==0)w.remove();"
	+ "if(!('CSSViewTransitionRule' in window))return;"
	+ "var P=/\\/producten\\/([^/.]+)(?:\\.html)?$/;"
	+ "function id(u){var m=P.exec(new URL(u,location.href).pathname);return m?m[1]:''}"
	+ "function foto(b){return b?b.querySelector('img:not(.product-thumb-alt)'):null}"
	+ "function noem(e,n,vt){if(!e)return;e.style.viewTransitionName=n;vt.finished.finally(function(){e.style.viewTransitionName=''})}"
	+ "addEventListener('pagereveal',function(ev){var vt=ev.viewTransition;if(!vt)return;"
	+ "noem(document.querySelector('.site-header'),'site-kop',vt);"
	+ "var a=window.navigation&&navigation.activation;if(!a||!a.from)return;"
	+ "if(a.navigationType==='traverse'&&a.entry&&a.entry.index<a.from.index&&vt.types)vt.types.add('terug');"
	+ "var j='';try{j=sessionStorage.getItem('vt-project')||'';sessionStorage.removeItem('vt-project')}catch(e){}"
	+ "if(j){var c=null,t=location.pathname.replace(/\\.html$/,'').slice(-j.length-1)==='/'+j?document.querySelectorAll('#case-cover'):document.querySelectorAll('[data-project=\"'+j+'\"] [data-projectbeeld]');"
	+ "for(var n=0;n<t.length&&!c;n++){var q=t[n].getBoundingClientRect();if(q.width&&q.bottom>0&&q.top<innerHeight)c=t[n]}"
	+ "if(vt.types)vt.types.add('project');noem(c,'productfoto',vt);return}"
	+ "var van=id(a.from.url),hier=id(location.href),p=hier||van,f=null;if(!p||van===hier)return;if(vt.types)vt.types.add('product');"
	+ "if(hier)f=foto(document.getElementById('pdp-foto'));"
	+ "else{var k=document.querySelectorAll('.product-card[data-id=\"'+p+'\"],[data-productfoto=\"'+p+'\"]');"
	+ "for(var i=0;i<k.length&&!f;i++){var g=foto(k[i]),r=g&&g.getBoundingClientRect();if(r&&r.width&&r.bottom>0&&r.top<innerHeight)f=g}}"
	+ "noem(f,'productfoto',vt)})})();";

// Terug met de knop van de browser (of vernieuwen): de browser zet je op je oude plek, en dat moet in een keer. Met het vloeiende
// scrollen van de site (styles.css) vloog de pagina soms van boven naar beneden langs.
const OUDE_PLEK = "(function(){var n=performance.getEntriesByType&&performance.getEntriesByType('navigation')[0],s=document.documentElement.style;"
	+ "if(!n||n.type==='navigate')return;s.scrollBehavior='auto';"
	+ "addEventListener('load',function(){setTimeout(function(){s.scrollBehavior=''},300)})})();";

// Komt main.js niet binnen (slecht bereik), dan is er geen tekening naast "Zo werk ik" (verhaal.js): dan de gewone trap, anders
// blijft op een breed scherm de helft leeg. Alleen main.js telt: een adblocker houdt vaak de scripts van Google en Meta tegen.
const ZONDER_SCRIPT = "addEventListener('error',function(e){if(!/\\/js\\/main\\.js/.test(e.target.src||''))return;var d=document;"
	+ "function z(){d.querySelectorAll('.verhaal').forEach(function(v){v.classList.remove('verhaal');v.firstElementChild.classList.remove('trap--verhaal')})}"
	+ "if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',z);else z()},true);";

// De nieuwsbriefmelding (site.json > nieuwsbriefMelding, gedrag in src/js/melding.js): een berichtje van Jelger dat
// linksonder verschijnt als iemand een tijdje rondkijkt. Staat verborgen in de HTML, zodat het formulier gewoon werkt
// (nieuwsbrief.js). Nooit bij afrekenen, bedankt, bevestigen of de nieuwsbriefpagina (die vragen het zelf al), en niet
// op de pagina's in nietOp. Bewust geen modal: hij blokkeert niets, en "Nu niet" houdt hem een maand weg.
const GEEN_MELDING = ['checkout', 'thanks', 'confirm'];
function nieuwsbriefMelding(page, ctx, root) {
	const cfg = ctx.site.nieuwsbriefMelding;
	if (!cfg || GEEN_MELDING.indexOf(page.name) > -1 || (cfg.nietOp || []).indexOf(page.path) > -1) return '';
	const foto = ctx.site.homeImages && ctx.site.homeImages.about;
	return '<section class="nb-melding" id="nb-melding" role="dialog" aria-modal="false" aria-labelledby="nb-melding-kop" aria-describedby="nb-melding-tekst"'
		+ ' data-na="' + Number(cfg.naSeconden || 45) + '" data-pauze="' + Number(cfg.pauzeDagen || 30) + '" hidden>\n'
		+ '\t<button type="button" class="nb-melding-sluit" data-melding-weg aria-label="Melding sluiten"><span aria-hidden="true">✕</span></button>\n'
		+ '\t<p class="nb-melding-van">'
		+ (foto ? '<span class="nb-melding-foto">' + h.img(ctx.images, foto.file, { alt: '', sizes: '52px', root: root }) + '</span>' : '')
		+ '<span class="nb-lang">Psst, je kijkt al even rond.</span><span class="nb-kort">Mijn nieuwsbrief: nieuwe ontwerpen of een actie.</span></p>\n'
		+ '\t<h2 id="nb-melding-kop" class="nb-melding-kop">Benieuwd wat ik <span class="highlight">hierna</span> maak?</h2>\n'
		+ '\t<p id="nb-melding-tekst" class="nb-melding-tekst">In mijn nieuwsbrief zie je het als eerste: nieuwe ontwerpen, projecten waar ik aan werk en af en toe een actie. Alleen als er echt iets te melden is.</p>\n'
		+ '\t' + h.nieuwsbriefForm('pagina', root, { id: 'melding', meting: 'melding' }) + '\n'
		+ '\t<p class="nb-melding-voet"><span class="nb-melding-naam">Jelger</span><button type="button" class="btn-text nb-melding-niet" data-melding-weg>Nu niet</button></p>\n'
		+ '</section>\n';
}

// page: { path, root, name, section, pillar, title, description, ogImage, ogType, schemaType, jsonLd[], preload, main, noindex }
function layout(page, ctx) {
	const site = ctx.site;
	const root = page.root || '';
	const productie = ctx.mode === 'productie';
	const canonicalPath = page.path === 'index.html' ? '' : page.path.replace(/(^|\/)index\.html$/, '$1');
	const canonical = site.url + '/' + canonicalPath;
	const defaultOg = ctx.images[site.defaultOgImage].og;
	const ogImage = site.url + '/assets/og/' + (page.ogImage || defaultOg);
	const v = '?v=' + ctx.version;
	// In de preview (en lokaal) nooit indexeren; in productie alleen pagina's die daar zelf om vragen niet
	const noindex = page.noindex || !productie;

	const section = page.section || SECTION_BY_NAME[page.name] || (page.path === '3d-printservice.html' ? 'tastbaar' : '');
	const pillar = page.pillar || (PILLARS.indexOf(section) > -1 ? section : (section === 'webshop' ? 'tastbaar' : ''));

	// Links naar de homepage gaan naar de map ("./", "../" of "/"), niet naar index.html: dat is voor Google een
	// tweede adres van dezelfde pagina
	const home = root || './';
	const socials = site.socials || {};
	const headerValues = { root: root, home: home, logo: ctx.partials.logo };
	Object.keys(NAV).forEach(function (key) {
		headerValues['nav:' + key] = page.path === NAV[key] ? ' aria-current="page"' : (section === key ? ' data-ancestor' : '');
	});
	Object.assign(headerValues, uitklapmenus(page, ctx), menuRegels(page, ctx, section));
	let header = h.fill(ctx.partials.header, headerValues);
	if (page.name === 'home') header = header.replace(/href="\.\/#/g, 'href="#');
	// Afrekenen: een rustige header zonder menu (keuze eigenaar, 27-11-2026). Logo, hulp en het mandje blijven; "Verder
	// winkelen" staat al boven het formulier. De footer met voorwaarden, privacy en herroepen blijft gewoon staan.
	if (page.name === 'checkout') {
		const merk = (header.match(/<a class="brand"[\s\S]*?<\/a>/) || [''])[0];
		const mand = (header.match(/<button id="cart-toggle"[\s\S]*?<\/button>/) || [''])[0];
		header = '<a class="skip-link" href="#main">Direct naar de inhoud</a>\n<header class="site-header site-header--kaal">\n\t<div class="header-inner">\n\t\t'
			+ merk + '\n\t\t<p class="kaal-hulp"><span class="kaal-hulp-vraag">Vragen over je aanvraag? </span><a href="' + root + 'contact.html">Neem contact op</a></p>\n\t\t'
			+ mand + '\n\t</div>\n</header>';
	}

	const footer = h.fill(ctx.partials.footer, {
		root: root,
		home: home,
		logo: ctx.partials.logo,
		year: String(ctx.year),
		name: h.esc(site.name),
		owner: h.esc(site.owner),
		slogan: h.esc(site.slogan),
		description: h.esc(site.description),
		emailLink: h.mailLink(site.email, root),
		addressLine: h.addressLine(site),
		kvk: h.esc(site.kvk),
		btw: h.esc(site.btw),
		instagram: h.esc(socials.instagram || site.instagram),
		linkedin: h.esc(socials.linkedin || ''),
		github: h.esc(socials.github || ''),
		// Aanmelden voor de nieuwsbrief, behalve waar de pagina dat zelf al vraagt (bedankt, de nieuwsbriefpagina, en het
		// vinkje bij afrekenen, contact en websitecheck), net bevestigt, of waar een tweede e-mailveld afleidt van wat de
		// bezoeker komt doen: herroepen, garantie, een review schrijven, de voorwaarden en de privacyverklaring (audit 27-11-2026)
		newsletter: ['thanks', 'confirm', 'checkout', 'contact'].indexOf(page.name) > -1
			|| ['websitecheck.html', 'nieuwsbrief.html', 'herroepen.html', 'garantie.html', 'review.html', 'voorwaarden.html', 'privacy.html'].indexOf(page.path) > -1
			? '' : '<section class="footer-newsletter" aria-labelledby="footer-newsletter-heading">'
			+ '<div class="footer-newsletter-text"><h2 id="footer-newsletter-heading">Als eerste horen over nieuwe ontwerpen?</h2>'
			+ '<p>Laat je e-mailadres achter. Je krijgt alleen een mail over nieuwe ontwerpen of een actie. Afmelden kan altijd.</p></div>'
			+ h.nieuwsbriefForm('footer', root)
			+ '</section>',
		pillarLinks: ctx.pillars.map(function (p) {
			return '<li><a href="' + root + p.path + '" data-pillar="' + p.id + '">' + h.tweeNamen(p.label, site.menu.telefoon.naam[p.id]) + '</a></li>';
		}).join('\n\t\t\t\t\t'),
		categoryLinks: (site.categoryPages || []).map(function (cat) {
			return '<li><a href="' + root + cat.slug + '.html">' + h.esc(cat.label) + '</a></li>';
		}).join('\n\t\t\t\t\t')
	});

	const melding = nieuwsbriefMelding(page, ctx, root);

	// De winkelwagen (src/js/cart-ui.js). Bij het afrekenen sluit hij gewoon: daar ben je al aan het afronden.
	const afrekenen = page.name === 'checkout';
	const cart = h.fill(ctx.partials.cart, {
		root: root,
		sluiten: afrekenen ? 'Sluiten' : 'Verder winkelen',
		verder: afrekenen ? 'Verder met je aanvraag' : 'Aanvraag afronden',
		ophaalplaats: h.esc(site.pickupLocation),
		links: winkelLinks(ctx).map(function (l) { return '<li><a href="' + root + h.esc(l.href) + '">' + h.esc(l.label) + '</a></li>'; }).join(''),
		deadlines: h.esc(JSON.stringify(site.deadlines || []))
	});

	// Google Tag Manager alleen in productie, en pas na toestemming voor statistieken of marketing (besluit 13):
	// src/js/consent.js laadt hem dan (data-gtm op <html>). In de head staat alleen de standaardtoestemming (Consent Mode
	// v2, met een eerder gemaakte keuze), zodat Tag Manager die meteen kent. Opslagnaam en termijn (12 maanden) moeten
	// gelijk blijven aan src/js/consent.js. In de preview laadt er geen analytics en vraagt de banner dus ook niets.
	const analytics = productie ? (site.analytics || {}) : {};
	const gtm = /^GTM-[A-Z0-9]+$/.test(analytics.gtm || '') ? analytics.gtm : '';
	const gtmHead = gtm
		? '\t<script>window.dataLayer=window.dataLayer||[];(function(){function gtag(){dataLayer.push(arguments);}'
			+ 'gtag("consent","default",{analytics_storage:"denied",ad_storage:"denied",ad_user_data:"denied",ad_personalization:"denied"});'
			+ 'try{var c=JSON.parse(localStorage.getItem("js3d-consent-v2"));'
			+ 'if(c&&c.date&&Date.now()-new Date(c.date).getTime()<=365*864e5){var a=c.marketing?"granted":"denied";'
			+ 'gtag("consent","update",{analytics_storage:c.statistics?"granted":"denied",ad_storage:a,ad_user_data:a,ad_personalization:a});}'
			+ '}catch(e){}})();</script>\n'
		: '';
	// Welke toestemmingscategorieën er zijn, leest consent.js hieruit (ga4 = Statistieken, googleAds en metaPixel = Marketing)
	const metaPixel = /^\d+$/.test(analytics.metaPixel || '') ? analytics.metaPixel : '';
	const analyticsAttrs = (site.backend && site.backend.url ? ' data-backend="' + h.esc(site.backend.url) + '"' : '') // waar formulieren heen gaan (src/js/util.js)
		+ (site.chat && site.chat.url ? ' data-chat="' + h.esc(process.env.CHAT_URL || site.chat.url) + '"' : '') // de server van Jelly-bot (src/js/chat.js); CHAT_URL om lokaal te testen
		+ (gtm ? ' data-gtm="' + gtm + '"' : '') // Tag Manager, geladen door consent.js na toestemming
		+ (analytics.ga4 ? ' data-ga4="' + h.esc(analytics.ga4) + '"' : '')
		+ (analytics.googleAds ? ' data-ads="' + h.esc(analytics.googleAds) + '"' : '')
		+ (metaPixel ? ' data-meta="' + metaPixel + '"' : ''); // Meta-pixel, geladen door consent.js na toestemming voor marketing

	const preload = page.preload
		? '\t<link rel="preload" as="image" imagesrcset="' + h.esc(page.preload.srcset) + '" imagesizes="' + h.esc(page.preload.sizes) + '" fetchpriority="high">\n'
		: '';

	// Eén samenhangende graaf: organisatie, persoon, website, deze pagina en wat de pagina zelf toevoegt
	const graph = seo.graph(page, site, { canonical: canonical, ogImage: ogImage, orgImage: site.url + '/assets/og/' + defaultOg });

	return '<!doctype html>\n'
		+ '<!-- GEGENEREERD BESTAND: pas dit niet handmatig aan. Bewerk data/ of src/ en draai "npm run build". -->\n'
		+ '<html lang="nl-NL"' + analyticsAttrs + '>\n<head>\n'
		+ '\t<meta charset="utf-8">\n'
		+ gtmHead
		+ '\t<meta name="viewport" content="width=device-width, initial-scale=1">\n'
		+ '\t<title>' + h.esc(page.title) + '</title>\n'
		+ '\t<meta name="description" content="' + h.esc(page.description) + '">\n'
		+ '\t<meta name="robots" content="' + (noindex ? 'noindex, ' + (productie ? 'follow' : 'nofollow') : 'index, follow, max-snippet:-1, max-image-preview:large') + '">\n'
		+ '\t<link rel="canonical" href="' + h.esc(canonical) + '">\n'
		+ '\t<meta name="theme-color" content="#080a0d">\n'
		// Bing Webmaster Tools controleert het eigendom op de homepage (ook via BingSiteAuth.xml, build.js stap 6). Laten staan.
		+ (page.name === 'home' && site.verificatie && site.verificatie.bing ? '\t<meta name="msvalidate.01" content="' + h.esc(site.verificatie.bing) + '">\n' : '')
		+ '\t<meta property="og:type" content="' + (page.ogType || 'website') + '">\n'
		+ '\t<meta property="og:url" content="' + h.esc(canonical) + '">\n'
		+ '\t<meta property="og:title" content="' + h.esc(page.ogTitle || page.title) + '">\n'
		+ '\t<meta property="og:description" content="' + h.esc(page.description) + '">\n'
		+ '\t<meta property="og:image" content="' + h.esc(ogImage) + '">\n'
		+ '\t<meta property="og:image:width" content="1200">\n'
		+ '\t<meta property="og:image:height" content="630">\n'
		+ '\t<meta property="og:site_name" content="' + h.esc(site.name) + '">\n'
		+ '\t<meta property="og:locale" content="nl_NL">\n'
		+ '\t<meta name="twitter:card" content="summary_large_image">\n'
		+ '\t<link rel="icon" type="image/svg+xml" href="' + root + 'assets/brand/js-icon-tegel.svg">\n'
		+ '\t<link rel="icon" type="image/png" sizes="96x96" href="' + root + 'assets/brand/favicon-96.png">\n'
		+ '\t<link rel="apple-touch-icon" href="' + root + 'assets/brand/apple-touch-icon.png">\n'
		+ ctx.fonts.map(function (font) { return '\t<link rel="preload" as="font" type="font/woff2" href="' + root + 'assets/fonts/' + font + '" crossorigin>\n'; }).join('')
		// Op een productpagina is de grote foto het eerste wat je zoekt: voor de stylesheet staat hij er op een trage telefoon ruim een
		// halve seconde eerder. Elders wacht de tekst dan juist op de foto, dus daar komt hij erna.
		+ (page.name === 'product' ? preload : '')
		+ '\t<link rel="stylesheet" href="' + root + 'css/styles.css' + v + '">\n'
		+ (page.name === 'product' ? '' : preload)
		// Paginaovergang: kwam je hier via een link op de site (src/js/transition.js), dan begint de pagina achter het doek.
		// pc-kwam blijft staan (pc-arriving niet): daarop wacht de aankomst van de tegel op de pijlerpagina's (pijler.css)
		+ '\t<script>try{var pc=+sessionStorage.getItem(\'pc\');sessionStorage.removeItem(\'pc\');if(Date.now()-pc<5000&&!matchMedia(\'(prefers-reduced-motion: reduce)\').matches)document.documentElement.classList.add(\'pc-arriving\',\'pc-kwam\')}catch(e){}</script>\n'
		+ '\t<script>' + OUDE_PLEK + ZONDER_SCRIPT + '</script>\n'
		// Op een product- en casepagina wacht het eerste beeld op de grote foto, zodat de foto van de kaart ernaartoe kan groeien. Voor
		// het aankomstscript: dat haalt de regel weg als je van buiten komt.
		+ (page.name === 'product' ? '\t<link rel="expect" href="#pdp-foto" blocking="render">\n' : '')
		+ (page.name === 'case' ? '\t<link rel="expect" href="#case-cover" blocking="render">\n' : '')
		+ '\t<script>' + OVERGANG_AANKOMST + '</script>\n'
		// Pagina's alvast ophalen als iemand een link aanwijst, zodat doorklikken (en de overgang) snel is.
		// Niet voor stappen met een eigen werking (afrekenen, bevestigen, gereageerd).
		+ '\t<script type="speculationrules">{"prefetch":[{"where":{"and":[{"href_matches":"/*"},{"not":{"href_matches":"*afrekenen*"}},{"not":{"href_matches":"*bedankt*"}},{"not":{"href_matches":"*gereageerd*"}},{"not":{"href_matches":"*nieuwsbrief*"}}]},"eagerness":"moderate"}]}</script>\n'
		+ '\t' + h.jsonLd(graph) + '\n'
		+ '\t<script type="module" src="' + root + 'js/main.js' + v + '"></script>\n'
		+ '</head>\n'
		+ '<body data-page="' + page.name + '" data-root="' + root + '"' + (pillar ? ' data-pillar="' + pillar + '"' : '') + '>\n'
		+ ctx.partials.curtain
		+ header + '\n'
		+ '<main id="main">\n' + page.main + '\n</main>\n'
		+ footer + '\n'
		+ melding
		+ cart + '\n'
		+ '</body>\n</html>\n';
}

module.exports = layout;
