// Bouwt de complete site in dist/ vanuit data/ en src/.
// Gebruik: npm run build   (of dubbelklik build.bat)
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const { processImages } = require('./tools/images');
const layout = require('./src/templates/layout');
const homePage = require('./src/templates/home');
const shopPage = require('./src/templates/shop');
const productPage = require('./src/templates/product');
const { checkoutPage, thanksPage } = require('./src/templates/checkout');
const { categoryPage, productsFor } = require('./src/templates/category');
const { privacyPage, termsPage, notFoundPage, printServicePage, newsletterPage, repliedPage, contactPage, archivePages, herroepPage, garantiePage, winactiePage, websitecheckPage, seizoenPages } = require('./src/templates/pages');
const { pillarPage } = require('./src/templates/pillar');
const { reviewPage, zakelijkPage } = require('./src/templates/winkel-extra');
const { prototypePage, gebouwPage } = require('./src/templates/maatwerk');
const { websitePrijsPage, parkstadPage } = require('./src/templates/digitaal-extra');
const { onderzoekPage } = require('./src/templates/onderzoek');
const { handleidingPages } = require('./src/templates/handleiding');
const overPage = require('./src/templates/over');
const portfolioPage = require('./src/templates/portfolio');
const { casePage, caseImages, caseCover, caseTitel, hoofdstukAnker } = require('./src/templates/case');
const discovery = require('./src/templates/discovery');
const sitemap = require('./src/templates/sitemap');
const koppen = require('./src/templates/koppen');
const csp = require('./src/templates/csp');
const h = require('./src/templates/helpers');

const ROOT = __dirname;
const DIST = path.join(ROOT, 'dist');
// Bouwmodus. "preview" (standaard, ook lokaal): niets wordt geïndexeerd en er laadt geen analytics.
// "productie": alleen voor jelgersdesign.nl zelf, gezet door de deploy-workflow (repo-variabele SITE_MODE).
const MODE = process.env.SITE_MODE === 'productie' ? 'productie' : 'preview';
// De map waarin de site staat: "/" op jelgersdesign.nl, "/jsdesign/" in de preview op jelger1.github.io (alleen nodig
// voor 404.html, de enige pagina met adressen vanaf de hoofdmap)
const BASE = (process.env.BASE_PATH || '/').replace(/\/?$/, '/');
// Git Bash op Windows maakt van "/jsdesign/" ongemerkt "C:/Program Files/Git/jsdesign/"
if (!BASE.startsWith('/')) {
	console.error('\nBASE_PATH moet met "/" beginnen, maar is "' + BASE + '". In Git Bash: zet MSYS_NO_PATHCONV=1 ervoor, of gebruik PowerShell.\n');
	process.exit(1);
}
const SALE_TYPES = ['cart', 'external', 'request', 'soon'];
// Volgorde is van belang: later wint van eerder. Alles wordt samengevoegd tot één css/styles.css.
const CSS_FILES = ['fonts.css', 'tokens.css', 'reset.css', 'styles.css', 'components.css', 'bon.css', 'product.css', 'shop.css', 'checkout.css', 'home.css', 'held.css', 'licht.css', 'klanten.css', 'pages.css', 'pijler.css', 'over.css', 'portfolio.css', 'case.css', 'wijzer.css', 'keychain.css', 'kijk.css', 'header.css', 'footer.css', 'chat.css', 'brand.css'];

// Lettertypen die elke pagina vooraf laadt: de koppen (Saira) en de lopende tekst (DM Sans). De rest staat in fonts.css.
const PRELOAD_FONTS = ['saira-latin.woff2', 'dm-sans-latin.woff2'];

function readJson(file) {
	try {
		return JSON.parse(fs.readFileSync(path.join(ROOT, file), 'utf8'));
	} catch (e) {
		throw new Error('Kan ' + file + ' niet lezen: ' + e.message);
	}
}

function read(file) { return fs.readFileSync(path.join(ROOT, file), 'utf8'); }

// HTML-commentaar (bouwnotities en uitleg uit de templates) hoort niet in de gepubliceerde pagina's (audit 27-11-2026);
// de bronnen houden het. Wat in een <script> of <style> staat, blijft ongemoeid.
function zonderCommentaar(html) {
	return html.replace(/(<script\b[\s\S]*?<\/script>|<style\b[\s\S]*?<\/style>)|<!--[\s\S]*?-->\n?/gi, function (m, blok) { return blok || ''; });
}

function write(file, content) {
	const target = path.join(DIST, file);
	fs.mkdirSync(path.dirname(target), { recursive: true });
	fs.writeFileSync(target, content);
}

// De webshop (shop.json > winkel): de volgorde, de knoppen boven de producten en de blokken ertussen
function validateWinkel(site, products, errors, warnings) {
	const w = site.winkel || {};
	const ids = products.map(function (p) { return p.id; });
	const where = 'shop.json > winkel > ';
	(w.volgorde || []).forEach(function (id, i, lijst) {
		if (ids.indexOf(id) === -1) errors.push(where + 'volgorde: product "' + id + '" bestaat niet');
		if (lijst.indexOf(id) !== i) errors.push(where + 'volgorde: "' + id + '" staat er dubbel in');
	});
	products.forEach(function (p) {
		if (!p.seizoen && (w.volgorde || []).indexOf(p.id) === -1) warnings.push(where + 'volgorde: "' + p.id + '" staat er niet in en komt dus achteraan in de webshop');
	});
	(w.rij || []).forEach(function (r) {
		if (r.pagina && !(site.categoryPages || []).some(function (cat) { return cat.slug === r.pagina; })) errors.push(where + 'rij: categoriepagina "' + r.pagina + '" bestaat niet');
		if (r.prijs && !(site.priceBuckets || []).some(function (b) { return b.id === r.prijs; })) errors.push(where + 'rij: prijsgrens "' + r.prijs + '" staat niet in priceBuckets');
		if (!r.pagina === !r.prijs) errors.push(where + 'rij: elke knop heeft een "pagina" of een "prijs"');
	});
	(w.uitgelicht || []).forEach(function (u) {
		const p = products.find(function (x) { return x.id === u.id; });
		if (!p) errors.push(where + 'uitgelicht: product "' + u.id + '" bestaat niet');
		else if (u.soort === 'ontwerp' ? !p.personalize : (p.sale !== 'cart' || p.variants.length !== 1)) errors.push(where + 'uitgelicht: "' + u.id + '" past niet bij soort "' + u.soort + '"');
	});
}

// Controleert de data. Fouten stoppen de build, waarschuwingen en todo's niet.
// Setprijzen (products.json > bundel, src/js/bundel.js): per groep losse producten ("kort") met één variant en dezelfde
// prijs, hooguit één "x naar keuze" en hooguit één complete set ("alle", met set = precies alle losse producten).
// De keuze gaat als tekst naar de functie, die 60 tekens bewaart; de winkelwagen houdt 40 aan.
function validateBundels(products, site, errors) {
	const groepen = {};
	products.forEach(function (p) {
		const b = p.bundel;
		if (!b) return;
		const where = 'products.json > "' + p.id + '" > bundel';
		const soorten = ['kort', 'keuze', 'alle'].filter(function (k) { return b[k]; });
		if (!b.groep || !/^[a-z0-9-]+$/.test(b.groep)) errors.push(where + ': groep ontbreekt of bevat andere tekens dan a-z, 0-9 en -');
		if (soorten.length !== 1) errors.push(where + ': precies één van kort, keuze of alle');
		if (p.sale !== 'cart' || (p.variants || []).length !== 1) errors.push(where + ': een bundelproduct heeft sale "cart" en precies één variant');
		if (p.personalize || p.wish || p.kleuren) errors.push(where + ': een bundelproduct heeft geen personalize, wish of kleuren (de keuzetekst gebruikt dat veld)');
		if (b.keuze && !(Number.isInteger(b.keuze) && b.keuze >= 2)) errors.push(where + ': keuze moet een geheel getal van 2 of meer zijn');
		const g = groepen[b.groep] || (groepen[b.groep] = { leden: [], keuze: [], alle: [] });
		if (b.kort) g.leden.push(p); else if (b.keuze) g.keuze.push(p); else if (b.alle) g.alle.push(p);
	});
	Object.keys(groepen).forEach(function (naam) {
		const g = groepen[naam];
		const where = 'products.json > bundelgroep "' + naam + '"';
		if (!g.leden.length) { errors.push(where + ': geen losse producten (bundel.kort)'); return; }
		const prijs = g.leden[0].variants[0].price;
		if (g.leden.some(function (p) { return p.variants[0].price !== prijs; })) errors.push(where + ': alle losse producten moeten dezelfde prijs hebben');
		if (g.keuze.length > 1 || g.alle.length > 1) errors.push(where + ': hooguit één keuzeproduct en één complete set');
		const k = g.keuze[0];
		if (k) {
			if (k.bundel.keuze > g.leden.length * 3) errors.push(where + ': keuze is groter dan zinvol');
			if (!(k.variants[0].price < k.bundel.keuze * prijs)) errors.push(where + ': "' + k.bundel.keuze + ' naar keuze" moet goedkoper zijn dan los');
			const langste = g.leden.map(function (p) { return p.bundel.kort.length; }).sort(function (a, b) { return b - a; })[0];
			if (langste * k.bundel.keuze + 2 * (k.bundel.keuze - 1) > 40) errors.push(where + ': de korte namen zijn te lang; ' + k.bundel.keuze + ' keer de langste past niet in 40 tekens');
			if (!(site.categoryPages || []).some(function (cat) { return cat.samenstellen && cat.samenstellen.groep === naam; })) errors.push(where + ': het keuzeproduct heeft een categoriepagina met samenstellen.groep "' + naam + '" nodig (shop.json)');
		}
		const a = g.alle[0];
		if (a) {
			const setIds = (a.set || []).map(function (d) { return d.id; }).sort().join(',');
			const ledenIds = g.leden.map(function (p) { return p.id; }).sort().join(',');
			if (setIds !== ledenIds) errors.push(where + ': de complete set ("' + a.id + '") moet in "set" precies alle losse producten noemen');
			if (!(a.variants[0].price < g.leden.length * prijs)) errors.push(where + ': de complete set moet goedkoper zijn dan alles los');
		}
	});
	(site.categoryPages || []).forEach(function (cat) {
		if (cat.samenstellen && !groepen[cat.samenstellen.groep]) errors.push('shop.json > categoryPages > "' + cat.slug + '": samenstellen.groep "' + cat.samenstellen.groep + '" bestaat niet in products.json');
		if (cat.samenstellen && !(cat.samenstellen.kop && cat.samenstellen.meervoud)) errors.push('shop.json > categoryPages > "' + cat.slug + '": samenstellen heeft een kop en een meervoud nodig');
	});
}

function validate(products, reviews, site) {
	const errors = [], warnings = [], todos = [];
	const ids = new Set();

	products.forEach(function (p, i) {
		const where = 'products.json > "' + (p.id || '#' + i) + '"';
		if (!p.id || !/^[a-z0-9-]+$/.test(p.id)) errors.push(where + ': id ontbreekt of bevat andere tekens dan a-z, 0-9 en -');
		if (ids.has(p.id)) errors.push(where + ': id komt dubbel voor');
		ids.add(p.id);
		if (!p.name) errors.push(where + ': name ontbreekt');
		if (!site.types[p.type]) errors.push(where + ': onbekend type "' + p.type + '" (voeg toe in site.json > types)');
		if (!site.collections[p.collection]) errors.push(where + ': onbekende collection "' + p.collection + '"');
		if (SALE_TYPES.indexOf(p.sale) === -1) errors.push(where + ': sale moet een van ' + SALE_TYPES.join(', ') + ' zijn');
		if (p.sale === 'cart' && !(p.variants && p.variants.length)) errors.push(where + ': een product in de winkelwagen heeft minstens één variant met prijs nodig');
		(p.variants || []).forEach(function (v) {
			if (!v.id || typeof v.price !== 'number' || !(v.price > 0)) errors.push(where + ': variant zonder id of geldige prijs');
		});
		if ((p.variants || []).length > 1 && p.variants.some(function (v) { return !v.label; })) errors.push(where + ': bij meerdere varianten heeft elke variant een label nodig');
		if (p.sale === 'external' && !p.externalUrl) errors.push(where + ': externalUrl ontbreekt');
		if (p.personalize && (p.sale !== 'cart' || (p.variants || []).length !== 1)) errors.push(where + ': een product met "personalize" moet sale "cart" hebben en precies één variant');
		if (p.intro) {
			if (!(p.intro.price > 0) || !/^\d{4}-\d{2}-\d{2}$/.test(p.intro.until || '')) errors.push(where + ': "intro" heeft een price en een until nodig (datum als "2026-12-31")');
			else if ((p.variants || []).length !== 1) errors.push(where + ': een introductieprijs kan alleen bij precies één variant (anders is onduidelijk welke prijs verlaagd wordt)');
			else if (p.intro.price >= p.variants[0].price) errors.push(where + ': de introductieprijs moet lager zijn dan de gewone prijs in "variants"');
		}
		if (p.wish && p.wish.variant && !(p.variants || []).some(function (v) { return v.id === p.wish.variant; })) errors.push(where + ': "wish" hoort bij variant "' + p.wish.variant + '", maar die bestaat niet');
		if (p.seizoen) {
			const datum = /^\d{4}-\d{2}-\d{2}$/;
			if (!p.seizoen.naam || !datum.test(p.seizoen.tot || '') || (p.seizoen.van && !datum.test(p.seizoen.van))) errors.push(where + ': het seizoen heeft in shop.json > seizoenen een naam en een tot nodig, en eventueel een van (datums als "2026-12-26")');
			else if (p.seizoen.van && p.seizoen.van > p.seizoen.tot) errors.push(where + ': het seizoen begint na de laatste dag (shop.json > seizoenen)');
		}
		if (p.video) {
			if (!p.video.file || !fs.existsSync(path.join(ROOT, 'assets/video', p.video.file))) errors.push(where + ': video "' + (p.video.file || '') + '" staat niet in assets/video/ (maak hem met "npm run video")');
			if (!p.video.poster) errors.push(where + ': video heeft een "poster" nodig (een foto uit assets/ als voorbeeld)');
			if (!p.video.alt) warnings.push(where + ': video zonder "alt", beschrijf kort wat er te zien is');
		}
		if (!(p.images && p.images.length)) errors.push(where + ': minstens één afbeelding nodig');
		// Kleurkeuze (lampen): per combinatie een foto aan en uit, en een korte tekst die mee gaat in de bestelling
		(p.kleuren || []).forEach(function (k) {
			if (!k.id || !k.naam || !k.tekst) errors.push(where + ': elke kleur heeft id, naam en tekst nodig');
			if ((k.tekst || '').length > 40) errors.push(where + ': kleur "' + k.id + '": tekst is langer dan 40 tekens (past niet in de winkelwagenregel)');
			if (!/^#[0-9a-f]{6}$/i.test(k.kap || '') || !/^#[0-9a-f]{6}$/i.test(k.voet || '')) errors.push(where + ': kleur "' + k.id + '": kap en voet moeten een hexkleur zijn');
			['aan', 'uit'].forEach(function (stand) {
				const b = k[stand];
				if (!b || !b.file || !fs.existsSync(path.join(ROOT, 'assets', b.file))) errors.push(where + ': kleur "' + k.id + '": foto "' + stand + '" ontbreekt in assets/');
				else if (!b.alt) warnings.push(where + ': kleur "' + k.id + '": alt-tekst ontbreekt bij ' + b.file);
			});
		});
		// Hangt de prijs af van de kleur ("variant" bij elke kleur, zoals bij de Meander Lamp)? De eerste uitvoering is voor kap en voet
		// in één kleur, een andere voor een voet in een andere kleur. Bij elke uitvoering hoort een kleur: de link en de foto in de feed.
		if ((p.kleuren || []).some(function (k) { return k.variant !== undefined; })) {
			p.kleuren.forEach(function (k, i) {
				if (!p.variants.some(function (v) { return v.id === k.variant; })) errors.push(where + ': kleur "' + k.id + '": variant "' + k.variant + '" bestaat niet');
				else if ((k.kap === k.voet) !== (k.variant === p.variants[0].id)) errors.push(where + ': kleur "' + k.id + '": de eerste variant is voor kap en voet in één kleur, een andere voor een voet in een andere kleur');
				if (i === 0 && k.variant !== p.variants[0].id) errors.push(where + ': de eerste kleur hoort bij de eerste variant (die prijs staat op de pagina)');
			});
			p.variants.forEach(function (v) { if (!p.kleuren.some(function (k) { return k.variant === v.id; })) errors.push(where + ': variant "' + v.id + '" heeft geen kleur'); });
		}
		// Standaardkleuren naast een eigen kleur (wish > vast): de eerste is de kleur van de eerste foto
		if (p.wish && p.wish.vast) {
			if (p.kleuren) errors.push(where + ': kies "kleuren" of "wish > vast", niet allebei');
			if (!Array.isArray(p.wish.vast) || !p.wish.vast.length) errors.push(where + ': "wish > vast" moet een lijst met minstens één kleur zijn');
			else p.wish.vast.forEach(function (k) {
				if (!k.id || k.id === 'eigen' || !k.naam || !k.tekst) errors.push(where + ': elke kleur in "wish > vast" heeft een id (niet "eigen"), naam en tekst nodig');
				if ((k.tekst || '').length > 40) errors.push(where + ': kleur "' + k.id + '": tekst is langer dan 40 tekens (past niet in de winkelwagenregel)');
				if (!Array.isArray(k.vlakken) || !k.vlakken.length || k.vlakken.length > 3 || k.vlakken.some(function (v) { return !/^#[0-9a-f]{6}$/i.test(v); })) errors.push(where + ': kleur "' + k.id + '": "vlakken" is een lijst van een tot drie hexkleuren');
				if (k.foto && !fs.existsSync(path.join(ROOT, 'assets', k.foto))) errors.push(where + ': kleur "' + k.id + '": foto "' + k.foto + '" staat niet in assets/');
			});
		}
		if (p.kleuren && p.kleuren.length && p.images[0].file !== p.kleuren[0].aan.file) errors.push(where + ': de eerste foto moet de foto "aan" van de eerste kleur zijn (daar wisselt de kleurkeuze)');
		if (p.lichtBegin !== undefined && !(p.lichtBegin === 'uit' && p.kleuren && p.kleuren.length)) errors.push(where + ': "lichtBegin" kan alleen "uit" zijn, en alleen bij een lamp met "kleuren"');
		if (p.deelbeeld && !fs.existsSync(path.join(ROOT, 'assets', p.deelbeeld))) errors.push(where + ': "deelbeeld" (de foto bij een gedeelde link) ontbreekt in assets/');
		if (p.opbouw && !(p.opbouw.beeld && fs.existsSync(path.join(ROOT, 'assets', p.opbouw.beeld.file)))) errors.push(where + ': opbouw.beeld ontbreekt in assets/');
		// Eigen kaartbeeld (winkelkaarten): de eerste foto, en de tweede die bij hover invloeit
		if (p.kaart) {
			if (!Array.isArray(p.kaart) || !p.kaart.length || p.kaart.length > 2) errors.push(where + ': "kaart" moet een lijst van één of twee foto\'s zijn');
			else p.kaart.forEach(function (b) {
				if (!b || !b.file || !fs.existsSync(path.join(ROOT, 'assets', b.file))) errors.push(where + ': kaartfoto "' + ((b && b.file) || '') + '" staat niet in assets/');
				else if (!b.alt) warnings.push(where + ': alt-tekst ontbreekt bij kaartfoto ' + b.file);
			});
		}
		(p.images || []).forEach(function (image) {
			if (!fs.existsSync(path.join(ROOT, 'assets', image.file))) errors.push(where + ': afbeelding assets/' + image.file + ' bestaat niet');
			if (!image.alt) warnings.push(where + ': alt-tekst ontbreekt bij ' + image.file);
			const s = image.subject;
			if (!s) warnings.push(where + ': geen "subject" bij ' + image.file + ', de foto wordt vanuit het midden bijgesneden');
			else if (!Array.isArray(s) || s.length !== 4 || s.some(function (n) { return typeof n !== 'number' || n < 0 || n > 100; }) || s[0] >= s[2] || s[1] >= s[3]) {
				errors.push(where + ': "subject" bij ' + image.file + ' moet [links, boven, rechts, onder] zijn, in procenten van 0 tot 100');
			}
		});
		if (!p.seo || !p.seo.title || !p.seo.description) errors.push(where + ': seo.title en seo.description zijn verplicht');
		else {
			const volledigeTitel = p.seo.title.length + site.name.length + 3; // Google toont "<titel> | <sitenaam>"
			if (volledigeTitel > 60) warnings.push(where + ': de titel wordt met " | ' + site.name + '" ' + volledigeTitel + ' tekens; Google kapt af rond 60');
			if (p.seo.description.length > 160) warnings.push(where + ': seo.description is ' + p.seo.description.length + ' tekens (richtlijn: max 160)');
		}
		if (!p.material) todos.push(p.name + ': materiaal');
		// Het korte feit op de kaart en de feitenregel op de productpagina (maat eerst): zonder zie je niet hoe groot iets is
		if (!p.kern || !p.kern.kaart || !(Array.isArray(p.kern.pagina) && p.kern.pagina.length)) errors.push(where + ': "kern" ontbreekt, met "kaart" (kort feit, liefst de maat) en "pagina" (lijst met feiten)');
		else {
			if (p.kern.kaart.length > 26) warnings.push(where + ': kern.kaart is ' + p.kern.kaart.length + ' tekens; op een telefoon past ongeveer 24 op één regel');
			if (/\{los\}/.test(JSON.stringify(p.kern)) && !p.set) errors.push(where + ': {los} in "kern" kan alleen bij een set');
		}
	});
	validateWinkel(site, products, errors, warnings);
	// Het menu op een telefoon (layout.js > menuRegels): elk onderdeel heeft een naam die op één regel past, en het blok Webshop
	// een zin en een lijst met soorten
	const telefoon = (site.menu && site.menu.telefoon) || {};
	const namen = telefoon.naam || {};
	if (!telefoon.winkel || !(telefoon.soorten || []).length) errors.push('site.json > menu > telefoon: "winkel" (een korte zin) en "soorten" (een lijst met categorieën) zijn nodig');
	['branding', 'digitaal', 'tastbaar', 'portfolio', 'over'].forEach(function (k) {
		if (!namen[k]) errors.push('site.json > menu > telefoon > naam: "' + k + '" ontbreekt');
		else if (namen[k].length > 18) warnings.push('site.json > menu > telefoon > naam > ' + k + ' is ' + namen[k].length + ' tekens; op een telefoon passen er ongeveer 18');
	});

	products.forEach(function (p) {
		(p.related || []).forEach(function (id) {
			if (!ids.has(id) || id === p.id) errors.push('products.json > "' + p.id + '": related "' + id + '" bestaat niet');
		});
	});
	validateBundels(products, site, errors);
	// Een kraam op een markt (shop.json > markt, src/templates/markt.js): een datum, een bestaande groep en tekst
	if (site.markt) {
		const m = site.markt;
		if (!/^\d{4}-\d{2}-\d{2}$/.test(m.tot || '')) errors.push('shop.json > markt: "tot" is een datum als "2026-12-20"');
		if (!products.some(function (p) { return p.bundel && p.bundel.groep === m.groep; })) errors.push('shop.json > markt: groep "' + m.groep + '" bestaat niet in products.json');
		if (!m.kop || !(m.tekst || []).length) errors.push('shop.json > markt: een kop en tekst zijn nodig');
	}
	(site.categoryPages || []).forEach(function (cat) {
		if (!/^[a-z0-9-]+$/.test(cat.slug || '')) errors.push('site.json > categoryPages: slug "' + cat.slug + '" mag alleen a-z, 0-9 en - bevatten');
		if (cat.beeld && !(cat.beeld.file && cat.beeld.alt && fs.existsSync(path.join(ROOT, 'assets', cat.beeld.file)))) errors.push('site.json > categoryPages > "' + cat.slug + '": beeld heeft een file in assets/ en een alt nodig');
		if (!productsFor(cat, products).length) errors.push('site.json > categoryPages > "' + cat.slug + '": geen enkel product past bij dit filter');
		if ((cat.seoTitle || '').length + site.name.length + 3 > 60) warnings.push('site.json > categoryPages > "' + cat.slug + '": de titel wordt met " | ' + site.name + '" te lang; Google kapt af rond 60 tekens');
		if ((cat.seoDescription || '').length > 160) warnings.push('site.json > categoryPages > "' + cat.slug + '": seoDescription is ' + cat.seoDescription.length + ' tekens (richtlijn: max 160)');
	});
	reviews.forEach(function (r) {
		(r.products || []).forEach(function (id) {
			if (!ids.has(id)) errors.push('reviews.json > ' + r.author + ': product "' + id + '" bestaat niet');
		});
	});

	// Een ID in het verkeerde veld breekt niets zichtbaars, er wordt dan alleen stilletjes niets gemeten
	const analytics = site.analytics || {};
	const idFormats = { gtm: ['GTM-', /^GTM-[A-Z0-9]+$/], ga4: ['G-', /^G-[A-Z0-9]+$/], googleAds: ['AW-', /^AW-\d+$/] };
	Object.keys(idFormats).forEach(function (key) {
		if (analytics[key] && !idFormats[key][1].test(analytics[key])) warnings.push('site.json > analytics.' + key + ': "' + analytics[key] + '" is geen geldig ID (dat begint met ' + idFormats[key][0] + ')');
	});
	if (!(site.backend && site.backend.url)) warnings.push('site.json > backend.url ontbreekt: bestellingen en formulieren kunnen dan nergens heen');
	if (analytics.gtm && !analytics.ga4 && !analytics.googleAds) warnings.push('site.json > analytics: zonder ga4 of googleAds vraagt de cookiemelding nergens toestemming voor, dus tags in Tag Manager die toestemming nodig hebben starten nooit');
	if (!analytics.gtm && (analytics.ga4 || analytics.googleAds)) warnings.push('site.json > analytics: Google Analytics en Google Ads worden alleen via Tag Manager geladen; zonder gtm meet de site niets');
	if ('adsConversionLabel' in analytics) warnings.push('site.json > analytics.adsConversionLabel wordt niet meer gebruikt: stel de Google Ads-conversie in Tag Manager in (gebeurtenis generate_lead)');

	return { errors: errors, warnings: warnings, todos: todos };
}

// De pijlers (data/pillars.json): elk een eigen pagina, titel en omschrijving binnen de grenzen van Google
function validatePillars(pillars, site, report) {
	const paths = new Set();
	pillars.forEach(function (p) {
		const where = 'pillars.json > "' + p.id + '"';
		if (!/^[a-z0-9-]+\.html$/.test(p.path || '')) report.errors.push(where + ': path moet eindigen op .html en alleen a-z, 0-9 en - bevatten');
		if (paths.has(p.path)) report.errors.push(where + ': path komt dubbel voor');
		paths.add(p.path);
		// De korte omschrijving staat in het uitklapmenu en bij "Ook bij JelgersDesign" op de andere pijlerpagina's
		if (!p.omschrijving) report.errors.push(where + ': omschrijving is verplicht (bijvoorbeeld "Websites en interactieve verhalen")');
		if (!p.seo || !p.seo.title || !p.seo.description) report.errors.push(where + ': seo.title en seo.description zijn verplicht');
		else {
			const titel = p.seo.title.length + site.name.length + 3;
			if (titel > 60) report.errors.push(where + ': de titel wordt met " | ' + site.name + '" ' + titel + ' tekens (maximaal 60)');
			if (p.seo.description.length > 155) report.errors.push(where + ': seo.description is ' + p.seo.description.length + ' tekens (maximaal 155)');
		}
	});
}

// De inhoud van de pijlerpagina's (pillars.json > pagina) en de vaardigheden (data/skills.json). Een case of bewijs
// dat (nog) niet in projects.json staat, slaat de pagina over: dat is een waarschuwing. Een vraag mag op de hele site
// maar één keer voorkomen (home, webshop, categoriepagina's en pijlers), anders spreken de FAQ-gegevens elkaar tegen.
function validatePagina(pillars, projects, site, skills, report) {
	const projectIds = projects.map(function (p) { return p.id; });
	const pillarIds = pillars.map(function (p) { return p.id; });
	const vragen = new Map();
	function vraag(q, where) {
		const key = String(q || '').trim().toLowerCase();
		if (vragen.has(key)) report.errors.push(where + ': de vraag "' + q + '" staat ook al bij ' + vragen.get(key));
		else vragen.set(key, where);
	}
	(site.homeFaq || []).forEach(function (item) { vraag(item.q, 'site.json > homeFaq'); });
	(site.faq || []).forEach(function (item) { vraag(item.q, 'shop.json > faq'); });
	(site.categoryPages || []).forEach(function (cat) { (cat.faq || []).forEach(function (item) { vraag(item.q, 'shop.json > categoryPages > "' + cat.slug + '"'); }); });
	pillars.forEach(function (p) {
		const where = 'pillars.json > "' + p.id + '" > pagina';
		const pagina = p.pagina;
		if (!pagina || !pagina.kort || !pagina.werkwoord) {
			report.errors.push(where + ': kort en werkwoord zijn verplicht');
			return;
		}
		const woorden = pagina.kort.split(/\s+/).length;
		if (woorden < 35 || woorden > 70) report.warnings.push(where + ' > kort: ' + woorden + ' woorden (richtlijn: 40 tot 60)');
		[['diensten', ['naam', 'tekst']], ['aanpak', ['stap', 'tekst']], ['faq', ['q', 'a']]].forEach(function (lijst) {
			const items = pagina[lijst[0]];
			if (!Array.isArray(items) || !items.length) report.errors.push(where + ': ' + lijst[0] + ' moet een lijst met minstens één item zijn');
			else if (items.some(function (item) { return lijst[1].some(function (key) { return !item[key]; }); })) report.errors.push(where + ' > ' + lijst[0] + ': elk item heeft ' + lijst[1].join(' en ') + ' nodig');
		});
		if (Array.isArray(pagina.aanpak) && (pagina.aanpak.length < 3 || pagina.aanpak.length > 6)) report.errors.push(where + ' > aanpak: 3 tot 6 stappen (de trap past er dan op)');
		(pagina.cases || []).forEach(function (id) {
			const project = projects.find(function (x) { return x.id === id; });
			if (!project) report.warnings.push(where + ' > cases: project "' + id + '" staat (nog) niet in projects.json en wordt overgeslagen');
			// Elk werk staat er als beeldkaart; een project uit tier B linkt naar zijn plek op het portfolio
			else if (!project.image) report.errors.push(where + ' > cases: project "' + id + '" heeft geen image (de kaart heeft een beeld nodig)');
		});
		(pagina.faq || []).forEach(function (item) { vraag(item.q, where + ' > faq'); });
	});
	const groepen = (skills && skills.groepen) || [];
	if (!groepen.length) report.errors.push('skills.json: groepen ontbreekt of is leeg');
	groepen.forEach(function (g, i) {
		const where = 'skills.json > groepen > "' + (g.groep || '#' + i) + '"';
		if (!g.groep || !Array.isArray(g.items) || !g.items.length) report.errors.push(where + ': groep en minstens één item zijn verplicht');
		if (g.pijler !== null && pillarIds.indexOf(g.pijler) === -1) report.errors.push(where + ': pijler moet een id uit pillars.json zijn, of null voor elk project');
		(g.bewijs || []).forEach(function (id) {
			if (projectIds.indexOf(id) === -1) report.warnings.push(where + ' > bewijs: project "' + id + '" staat (nog) niet in projects.json en wordt overgeslagen');
		});
	});
	((skills && skills.gereedschap) || []).forEach(function (g, i) {
		if (!g.groep || !Array.isArray(g.items) || !g.items.length) report.errors.push('skills.json > gereedschap > #' + (i + 1) + ': groep en minstens één item zijn verplicht');
	});
}

// Kaartbeelden (projects.json > kaart): per project beelden die speciaal voor de tegels op de home ("43" voor 4:3,
// "staand" voor de grote eerste tegel, "219" voor de brede vierde), de kaarten op de pijlerpagina's ("1610") en de
// kleine beelden in "Ook gemaakt" ("43") zijn gemaakt, met een rustige onderkant voor de tekst. Zonder kaartbeeld
// gebruikt de site de gewone afbeelding (image).
const KAART_VORMEN = ['43', 'staand', '219', '1610'];
function kaartBeelden(p) {
	return p.kaart ? KAART_VORMEN.map(function (v) { return p.kaart[v]; }).filter(Boolean) : [];
}

// De projecten (data/projects.json). Tier A krijgt een eigen casepagina (portfolio/<id>.html, src/templates/case.js),
// tier B staat kort in "Ook gemaakt" op het portfolio, met zijn id als anker (portfolio/#dekentje) en een klein beeld als
// image is ingevuld. De pijler is een id uit pillars.json. "klantopdracht": true zet het label Klantopdracht op de
// kaarten (alleen voor echt opdrachtwerk). "urlSoort": "prototype" zegt dat url naar een prototype gaat en niet naar een
// live site (llms.txt en de kennisbank van de chatbot noemen hem dan geen "Live"). Beelden moeten in assets/ staan, met
// de juiste hoofdletters (de online build draait op Linux).
function validateProjects(projects, pillars, site, report) {
	const ids = new Set();
	const pillarIds = pillars.map(function (p) { return p.id; });
	const assets = fs.readdirSync(path.join(ROOT, 'assets'));
	const cases = projects.filter(function (p) { return p.tier === 'A'; }).map(function (p) { return p.id; });
	projects.forEach(function (p, i) {
		const where = 'projects.json > "' + (p.id || '#' + i) + '"';
		if (!/^[a-z0-9-]+$/.test(p.id || '')) report.errors.push(where + ': id ontbreekt of bevat andere tekens dan a-z, 0-9 en -');
		if (ids.has(p.id)) report.errors.push(where + ': id komt dubbel voor');
		ids.add(p.id);
		if (p.tier !== 'A' && p.tier !== 'B') report.errors.push(where + ': tier moet "A" (eigen casepagina) of "B" (korte vermelding) zijn');
		if (pillarIds.indexOf(p.pillar) === -1) report.errors.push(where + ': onbekende pillar "' + p.pillar + '" (moet een id uit pillars.json zijn)');
		if (!p.title || !p.text || !p.tags) report.errors.push(where + ': title, tags en text zijn verplicht');
		if (p.image && assets.indexOf(p.image) === -1) report.errors.push(where + ': afbeelding "' + p.image + '" staat niet in assets/ (let op hoofdletters)');
		if (p.image && !p.alt) report.warnings.push(where + ': alt-tekst ontbreekt bij ' + p.image);
		if (p.url && !/^https:\/\//.test(p.url)) report.errors.push(where + ': url moet met https:// beginnen');
		if (p.klantopdracht !== undefined && typeof p.klantopdracht !== 'boolean') report.errors.push(where + ': klantopdracht moet true of false zijn');
		if (p.urlSoort !== undefined && (p.urlSoort !== 'prototype' || !p.url)) report.errors.push(where + ': urlSoort kan alleen "prototype" zijn, en alleen bij een url');
		if (p.kaart) {
			const beelden = kaartBeelden(p);
			if (!beelden.length) report.errors.push(where + ' > kaart: geef minstens één beeld (' + KAART_VORMEN.join(', ') + ')');
			beelden.forEach(function (b) { if (assets.indexOf(b) === -1) report.errors.push(where + ' > kaart: afbeelding "' + b + '" staat niet in assets/ (let op hoofdletters)'); });
			if (!p.kaart.alt) report.errors.push(where + ' > kaart: alt ontbreekt (wat staat er op het kaartbeeld?)');
		}
		if (p.tier === 'A') validateCase(p, where, cases, site, assets, report);
	});
	// Toestemming van opdrachtgevers, teamgenoten en makers: zolang die niet is vastgelegd, meldt elke build het
	const zonderAkkoord = projects.filter(function (p) { return p.tier === 'A' && p.case && p.case.akkoord !== true; }).map(function (p) { return p.id; });
	if (zonderAkkoord.length) report.warnings.push('projects.json: nog geen akkoord vastgelegd voor de cases ' + zonderAkkoord.join(', ') + ' (zet "akkoord": true in case zodra de toestemmingen er zijn)');
}

// Een case (projects.json > case): specificaties, "In het kort" (40-60 woorden), hoofdstukken met korte alinea's en
// beelden met alt-tekst en bijschrift, het resultaat en precies twee verwante cases
function validateCase(p, where, cases, site, assets, report) {
	const k = p.case;
	if (!p.image) report.errors.push(where + ': een case heeft een image nodig (voor het portfolio en de home)');
	if (!k) {
		report.errors.push(where + ': een project uit tier A heeft een "case" nodig');
		return;
	}
	['gemaakt', 'jaar', 'context', 'rol', 'team', 'lead', 'kort', 'beschrijving'].forEach(function (key) {
		if (!k[key]) report.errors.push(where + ' > case: ' + key + ' ontbreekt');
	});
	if (!Array.isArray(k.techniek) || !k.techniek.length) report.errors.push(where + ' > case: techniek moet een lijst zijn');
	if (k.gemaakt && !/^\d{4}-\d{2}-\d{2}$/.test(k.gemaakt)) report.errors.push(where + ' > case: gemaakt moet een datum zijn, zoals "2026-04-11"');
	const woorden = (k.kort || '').split(/\s+/).filter(Boolean).length;
	if (k.kort && (woorden < 40 || woorden > 60)) report.warnings.push(where + ' > case: "kort" telt ' + woorden + ' woorden (richtlijn: 40 tot 60)');
	const titel = caseTitel(p, site);
	if (titel.length > 60) report.errors.push(where + ' > case: de titel "' + titel + '" wordt ' + titel.length + ' tekens (maximaal 60, geef een kortere seoTitel)');
	if ((k.beschrijving || '').length > 155) report.errors.push(where + ' > case: beschrijving is ' + k.beschrijving.length + ' tekens (maximaal 155)');
	if (k.kader && k.kader !== 'browser') report.errors.push(where + ' > case: kader kan alleen "browser" zijn');
	if (k.pagina && (!k.pagina.href || !k.pagina.label || /^(?:https?:)?\/\//.test(k.pagina.href))) report.errors.push(where + ' > case: pagina heeft een label en een href op deze site nodig');
	if (!k.resultaat || !Array.isArray(k.resultaat.alineas)) report.errors.push(where + ' > case: resultaat met alineas ontbreekt');
	if (!Array.isArray(k.hoofdstukken) || !k.hoofdstukken.length) report.errors.push(where + ' > case: minstens één hoofdstuk nodig');

	const beelden = k.cover ? [{ file: k.cover, alt: k.coverAlt, plek: where + ' > case > cover', cover: true }] : [];
	(k.hoofdstukken || []).concat(k.resultaat ? [Object.assign({ titel: 'Resultaat' }, k.resultaat)] : []).forEach(function (hs, i) {
		const plek = where + ' > case > ' + (hs.titel || 'hoofdstuk ' + (i + 1));
		if (!hs.titel) report.errors.push(plek + ': titel ontbreekt');
		if (!Array.isArray(hs.alineas) || !hs.alineas.length) report.errors.push(plek + ': minstens één alinea nodig');
		// Scanbaar: korte alinea's, de rest achter "Lees meer"
		(hs.alineas || []).concat(hs.meer || []).forEach(function (a) {
			const n = a.split(/\s+/).filter(Boolean).length;
			if (n > 60) report.warnings.push(plek + ': een alinea telt ' + n + ' woorden (richtlijn: hooguit 60): "' + a.slice(0, 40) + '…"');
		});
		if (hs.paar && (hs.beelden || []).length < 2) report.errors.push(plek + ': "paar" heeft minstens twee beelden nodig');
		(hs.beelden || []).forEach(function (b) { beelden.push({ file: b.file, alt: b.alt, bijschrift: b.bijschrift, plek: plek }); });
	});
	beelden.forEach(function (b) {
		if (!b.file || assets.indexOf(b.file) === -1) report.errors.push(b.plek + ': afbeelding "' + (b.file || '') + '" staat niet in assets/ (let op hoofdletters)');
		if (!b.alt) report.errors.push(b.plek + ': alt-tekst ontbreekt bij ' + b.file);
		if (!b.cover && !b.bijschrift) report.warnings.push(b.plek + ': geen bijschrift bij ' + b.file);
	});
	if (!Array.isArray(k.verwant) || k.verwant.length !== 2) report.errors.push(where + ' > case: verwant moet precies twee cases noemen');
	(k.verwant || []).forEach(function (id) {
		if (cases.indexOf(id) === -1 || id === p.id) report.errors.push(where + ' > case: verwant "' + id + '" is geen andere case uit tier A');
	});
}

// De logoband op de home (data/klanten.json, src/templates/klanten.js). Elk logo moet in assets/klanten/ staan (maak het
// met node tools/klantlogos.mjs); de verhouding komt uit het bestand zelf: de viewBox van een SVG, de maat van een PNG.
function laadKlanten(report) {
	if (!fs.existsSync(path.join(ROOT, 'data/klanten.json'))) return null;
	const klanten = readJson('data/klanten.json');
	if (!klanten.kop) report.errors.push('klanten.json: kop ontbreekt');
	const ids = new Set();
	(klanten.logos || []).forEach(function (l, i) {
		const where = 'klanten.json > logos > "' + (l.id || '#' + (i + 1)) + '"';
		if (!l.id || !l.naam || !l.logo) { report.errors.push(where + ': id, naam en logo zijn verplicht'); return; }
		if (ids.has(l.id)) report.errors.push(where + ': id komt dubbel voor');
		ids.add(l.id);
		if (!/^klanten\/[a-z0-9-]+\.(svg|png)$/.test(l.logo)) { report.errors.push(where + ': logo moet klanten/<naam>.svg of .png zijn'); return; }
		const pad = path.join(ROOT, 'assets', l.logo);
		if (!fs.existsSync(pad)) { report.errors.push(where + ': assets/' + l.logo + ' bestaat niet (maak het met node tools/klantlogos.mjs)'); return; }
		l.verhouding = logoVerhouding(pad);
		if (!(l.verhouding > 0)) report.errors.push(where + ': de verhouding van assets/' + l.logo + ' is niet te lezen (een SVG heeft een viewBox nodig)');
		if (l.schaal !== undefined && !(l.schaal >= 0.5 && l.schaal <= 2)) report.errors.push(where + ': schaal moet tussen 0.5 en 2 liggen');
	});
	return klanten;
}

function logoVerhouding(pad) {
	const buf = fs.readFileSync(pad);
	if (/\.png$/i.test(pad)) return buf.readUInt32BE(16) / buf.readUInt32BE(20); // breedte en hoogte uit de IHDR-kop
	const vb = (buf.toString('utf8').match(/viewBox="([^"]+)"/) || [])[1];
	if (!vb) return NaN;
	const d = vb.trim().split(/[\s,]+/).map(Number);
	return d[2] / d[3];
}

// Wat ik kan, als bewijs (data/skills.json > bewijzen): een bewering (kop) met één zin bewijs uit een echte case of een
// product. {…} in de tekst is de naam van het project, die vet staat. De link gaat naar het hoofdstuk van de case waar
// het bewijs staat (de titel moet bestaan, het anker volgt uit de volgorde; zie hoofdstukAnker in case.js) of naar de
// productpagina. bewijsHome kiest per pijler één bewijs voor de home, bewijsPijler twee tot vier voor de pijlerpagina.
// Een lange kop of tekst past niet meer op één regel: dat is een waarschuwing.
function validateBewijs(skills, pillars, projects, products, report) {
	const bewijzen = (skills && skills.bewijzen) || [];
	const ids = bewijzen.map(function (b) { return b.id; });
	if (!bewijzen.length) report.errors.push('skills.json: bewijzen ontbreekt of is leeg');
	bewijzen.forEach(function (b, i) {
		const where = 'skills.json > bewijzen > "' + (b.id || '#' + (i + 1)) + '"';
		if (!b.id || !b.label || !b.kop || !b.tekst) report.errors.push(where + ': id, label, kop en tekst zijn verplicht');
		if (ids.indexOf(b.id) !== i) report.errors.push(where + ': dit id staat er twee keer in');
		if ((String(b.tekst).match(/\{[^}]+\}/g) || []).length !== 1) report.errors.push(where + ': de tekst moet precies één {projectnaam} hebben');
		if (b.product) {
			if (!products.some(function (p) { return p.id === b.product; })) report.errors.push(where + ': onbekend product "' + b.product + '"');
		} else {
			const project = projects.find(function (p) { return p.id === b.project; });
			if (!project) report.errors.push(where + ': onbekend project "' + b.project + '" (of geef een product)');
			else if (project.tier !== 'A') report.errors.push(where + ': project "' + b.project + '" heeft geen casepagina (tier A)');
			// Zonder hoofdstukken meldt validateCase het al; dan hier niet verder (anders crasht de build vóór de foutenlijst)
			else if (b.hoofdstuk && Array.isArray(project.case && project.case.hoofdstukken) && !hoofdstukAnker(project, b.hoofdstuk)) report.errors.push(where + ': project "' + b.project + '" heeft geen hoofdstuk "' + b.hoofdstuk + '"');
		}
		if (b.kop && b.kop.length > 32) report.warnings.push(where + ': kop is ' + b.kop.length + ' tekens (richtlijn: hooguit 32)');
		if (b.tekst && b.tekst.replace(/[{}]/g, '').length > 90) report.warnings.push(where + ': tekst is ' + b.tekst.replace(/[{}]/g, '').length + ' tekens (richtlijn: hooguit 90)');
	});
	const home = (skills && skills.bewijsHome) || {};
	const pijler = (skills && skills.bewijsPijler) || {};
	pillars.forEach(function (p) {
		if (ids.indexOf(home[p.id]) === -1) report.errors.push('skills.json > bewijsHome > ' + p.id + ': kies één bestaand bewijs');
		const lijst = pijler[p.id];
		if (!Array.isArray(lijst) || lijst.length < 2 || lijst.length > 4) report.errors.push('skills.json > bewijsPijler > ' + p.id + ': twee tot vier bewijzen');
		else lijst.forEach(function (id, i) {
			if (ids.indexOf(id) === -1) report.errors.push('skills.json > bewijsPijler > ' + p.id + ': onbekend bewijs "' + id + '"');
			if (lijst.indexOf(id) !== i) report.errors.push('skills.json > bewijsPijler > ' + p.id + ': "' + id + '" staat er twee keer in');
		});
	});
}

// Introductieprijs ("intro": { "price": 49.95, "until": "2026-12-31" }). Zolang die loopt is dat de echte prijs:
// op de kaart, op de productpagina, in de winkelwagen, in de productfeed en in schema.org. Is de datum voorbij,
// dan rekent de site vanaf de eerstvolgende build vanzelf weer de gewone prijs uit "variants".
// De ACM staat geen doorgestreepte "van"-prijs toe die niet echt is gevraagd; daarom noemt de pagina alleen
// "introductieprijs tot <datum>, daarna <prijs>". Die gewone prijs moet je daarna dus ook echt rekenen.
// De actievoorwaarden van de giveaway (winactie.html) blijven staan tot de nieuwe trekking voorbij is: winnaar op
// 5 december, die heeft 7 dagen om te reageren. Daarna bouwt de nachtelijke build de pagina niet meer (keuze 27-11-2026: weg).
const WINACTIE_TOT = '2026-12-12';

// Seizoensproducten ("seizoen" in products.json noemt een naam uit shop.json > seizoenen, daar staan de datums): alleen
// van en tot en met die dagen op de site; "van" mag weg. Daarbuiten staan ze nergens meer (webshop, menu, zoekwoorden,
// feed, sitemap, Jelly-bot) en geeft hun oude adres een korte melding (seizoenPages). De nachtelijke build regelt het
// wisselen, dus volgend jaar hoeven alleen de datums anders. Eerste keer: de kerstspullen van 2026 (eigenaar, 25-12-2026).
function inSeizoen(product, today) {
	const s = product.seizoen;
	return !s || ((!s.van || s.van <= today) && s.tot >= today); // ISO-datums zijn als tekst te vergelijken
}

// Welke producten er nu zijn, en wat er buiten het seizoen valt. Een categoriepagina zonder producten gaat mee weg, en
// geen enkel product verwijst nog naar iets dat er niet is.
function volgSeizoen(alle, site, today) {
	const products = alle.filter(function (p) { return inSeizoen(p, today); });
	const ids = products.map(function (p) { return p.id; });
	products.forEach(function (p) {
		if (p.related) p.related = p.related.filter(function (id) { return ids.indexOf(id) !== -1; });
	});
	const categorieen = site.categoryPages || [];
	site.categoryPages = categorieen.filter(function (cat) { return productsFor(cat, products).length; });
	return {
		products: products,
		weg: alle.filter(function (p) { return ids.indexOf(p.id) === -1; }),
		wegCategorieen: categorieen.filter(function (cat) { return site.categoryPages.indexOf(cat) === -1; })
	};
}

function applyIntro(products, today) {
	products.forEach(function (product) {
		if (!product.intro) return;
		product.intro.active = product.intro.until >= today; // ISO-datums zijn als tekst te vergelijken
		if (!product.intro.active) return;
		product.variants.forEach(function (variant) {
			variant.regularPrice = variant.price;
			variant.price = product.intro.price;
		});
		if (!product.badge) product.badge = 'Introductieprijs';
	});
}

// Wat de onderdelen van een set los kosten: rekenen, niet typen, zodat het blijft kloppen als een prijs verandert.
// In products.json > kern staat daarvoor {los}.
function vulKern(products) {
	products.filter(function (p) { return p.set; }).forEach(function (p) {
		p.kern.los = Math.round(p.set.reduce(function (som, deel) {
			const q = products.find(function (x) { return x.id === deel.id; });
			const v = q.variants.find(function (x) { return x.id === deel.variant; }) || q.variants[0];
			return som + v.price * 100;
		}, 0)) / 100;
		const vul = function (tekst) { return tekst.replace('{los}', h.euro(p.kern.los)); };
		p.kern.kaart = vul(p.kern.kaart);
		p.kern.pagina = p.kern.pagina.map(vul);
	});
}

// Zet ?v=<versie> achter relatieve imports, zodat browsers na een update nooit oude en nieuwe modules mengen
function versionImports(source, version) {
	return source.replace(/(from\s+|import\s+|import\s*\(\s*)(['"])(\.\/[^'"]+?\.js)\2/g, function (m, keyword, quote, spec) {
		return keyword + quote + spec + '?v=' + version + quote;
	});
}

// Foto's van de kleurkeuze (aan en uit per kleurcombinatie), voor verwerking en uitsnede
function kleurBeelden(p) {
	return (p.kleuren || []).flatMap(function (k) { return [k.aan, k.uit]; }).filter(Boolean);
}

// Acht foto's stonden als verkleinde kopie van 1000 px in assets/ en zijn op 25-12-2026 vervangen door het origineel van
// 2000 px. De maten die toen op de site stonden blijven bestaan: Google Afbeeldingen, de feed en gedeelde links wijzen ernaar.
const OUDE_BEELDMATEN = {
	'Kami-Vase-3kleuren2.jpg': { heel: [1000], uitsnede: [960] },
	'Kami-Vase-3kleuren1.jpg': { heel: [1000], uitsnede: [696] },
	'Wavase-Tafel.jpg': { heel: [1000], uitsnede: [636] },
	'BOLD-Vase2.jpg': { heel: [1000], uitsnede: [980] },
	'BOLD-Vase1.jpg': { heel: [1000], uitsnede: [920] },
	'Helio-Lamp-Roze-2.jpg': { heel: [1000], uitsnede: [658] },
	'Helio-Lamp-Oranje-2.jpg': { heel: [1000], uitsnede: [565] },
	'Helio-Lamp-Roze.jpg': { heel: [1000], uitsnede: [600] }
};

// Deelbeelden (assets/og) die eerder bij een pagina hoorden: een gedeelde link of een verstuurde mail vraagt ze nog op
const OUDE_DEELBEELDEN = ['swirl-lamp-aan-felroze.jpg', 'kolk-lamp-aan-turquoise-grijs.jpg', 'meander-lamp-aan-zonnebloemgeel.jpg',
	'trekzak-lamp-aan-groen.jpg', 'paddenstoel-lamp-aan-matwit-steenkoolzwart.jpg', 'helio-lamp-sfeer-avond.jpg', 'Helio-Lamp-Knop.jpg'];
// Foto's in al verstuurde mails (assets/mail) die nu niet meer de eerste foto of een kleur van een product zijn
const OUDE_MAILBEELDEN = ['Helio-Lamp-Knop.jpg'];

function catalogData(products, images) {
	const catalog = {};
	products.forEach(function (p) {
		catalog[p.id] = {
			name: p.name,
			url: h.productUrl(p),
			image: h.imgPath(images, p.images[0].file, 400, '', true),
			sale: p.sale,
			variants: p.variants || [],
			related: p.related || [],
			personalize: Boolean(p.personalize),
			// "3 naar keuze" (bundel.keuze): welke drie het zijn gaat als tekst mee, net als een wens; de functie bewaart die
			wish: Boolean(p.wish || p.kleuren || (p.bundel && p.bundel.keuze))
		};
		// Een set: welke producten erin zitten, zodat de winkelwagen hem niet voorstelt naast wat er al in ligt
		if (p.set) catalog[p.id].set = p.set.map(function (deel) { return deel.id; });
		// Setprijzen (src/js/bundel.js): de winkelwagen voegt losse producten uit een groep vanzelf samen
		if (p.bundel) catalog[p.id].bundel = p.bundel.kort ? { groep: p.bundel.groep, kort: p.bundel.kort } : (p.bundel.keuze ? { groep: p.bundel.groep, keuze: p.bundel.keuze } : { groep: p.bundel.groep, alle: true });
		// Al voordeliger (een set of een lopende introductieprijs): daar geldt een kortingscode niet voor
		if (p.set || (p.bundel && p.bundel.keuze) || (p.intro && p.intro.active)) catalog[p.id].geenKorting = true;
	});
	return catalog;
}

// De catalogus voor de browser: ook wat alleen de winkelwagen nodig heeft (src/js/regels.js, src/js/levering.js)
function buildCatalog(products, images, site) {
	const catalog = catalogData(products, images);
	products.forEach(function (p) {
		// Per vaste kleur de foto van die kleur; de winkelwagen herkent de kleur aan de tekst die met de regel meegaat.
		// Met de lamp uit: brandt hij, dan is de voet bijna zwart en zie je niet welke kleur je hebt gekozen.
		if (p.kleuren && p.kleuren.length) {
			catalog[p.id].kleurFotos = {};
			p.kleuren.forEach(function (k) { catalog[p.id].kleurFotos[k.tekst] = h.imgPath(images, k.uit.file, 400, '', true); });
			// Hangt de prijs af van de kleur, dan ook welke uitvoering bij welke kleur hoort (regels.js > variantBij)
			if (p.kleuren[0].variant) {
				catalog[p.id].kleurVariant = {};
				p.kleuren.forEach(function (k) { catalog[p.id].kleurVariant[k.tekst] = k.variant; });
			}
		}
		// Hetzelfde voor de standaardkleur naast een eigen kleur (wish > vast): die is niet op maat gemaakt (regels.js)
		if (p.wish && p.wish.vast) {
			catalog[p.id].kleurFotos = {};
			p.wish.vast.forEach(function (k) { catalog[p.id].kleurFotos[k.tekst] = h.imgPath(images, k.foto || p.images[0].file, 400, '', true); });
		}
		// Welke uitvoering van elk onderdeel in een set zit: dan kan de winkelwagen losse onderdelen omruilen voor de set
		if (p.set) {
			catalog[p.id].setDelen = p.set.map(function (deel) {
				const q = products.find(function (x) { return x.id === deel.id; });
				return { id: deel.id, variant: deel.variant || q.variants[0].id };
			});
		}
		// Een eigen tekst die bij één uitvoering hoort, met zijn eigen prijs
		if (p.wish && p.wish.variant) catalog[p.id].tekstBij = p.wish.variant;
	});
	// Verzenden: het minimum, de tarieven en welke producten door de brievenbus passen (shop.json > shipping)
	const verzend = { minimum: site.shipping.minimum || 0, standaard: 'pakket', tarieven: {}, labels: {} };
	Object.keys(site.shipping.tarieven).forEach(function (k) { verzend.tarieven[k] = { prijs: site.shipping.tarieven[k].prijs, label: site.shipping.tarieven[k].label }; });
	products.forEach(function (p) {
		const k = h.verzendTarief(site, p);
		if (k !== verzend.standaard) verzend.labels[p.id] = k;
	});
	return 'export default ' + JSON.stringify(catalog, null, '\t') + ';\nexport const verzend = ' + JSON.stringify(verzend, null, '\t') + ';\n';
}

// Voor de Supabase-functie "formulier" (supabase/functions/formulier): bedrijfsgegevens, de actuele prijzen en de
// productfoto's voor de mails, zodat de bevestiging precies dezelfde prijzen noemt als de site. Eén bron: data/*.json.
// Het e-mailadres staat er net als op de pagina's gecodeerd in (zie mailCode in src/templates/helpers.js).
// De slogan is die van de webshop (shop.json), niet de merkregel van JelgersDesign: de mails gaan over bestellingen.
// Het logo bovenaan de mails (de functie gebruikt het als winkel.json het noemt; de oude sites hebben alleen het teken)
const MAIL_LOGO = { beeld: 'assets/mail/logo-js-design.png', breedte: 140, hoogte: 41 };

// De koppen van de functiemails als plaatje (data/mail-koppen.json, gemaakt door tools/mail-koppen-functie.mjs):
// { tekst: { src, w, h } }. De functie gebruikt een plaatje als de tekst van een kop hier precies in staat.
function mailKoppen() {
	const lijstPad = path.join(ROOT, 'data/mail-koppen.json');
	if (!fs.existsSync(lijstPad)) return undefined;
	const lijst = JSON.parse(fs.readFileSync(lijstPad, 'utf8'));
	const uit = {};
	Object.keys(lijst).forEach(function (tekst) {
		const k = lijst[tekst];
		if (!fs.existsSync(path.join(ROOT, 'assets/mailkoppen', k.bestand))) throw new Error('Mailkop ontbreekt: assets/mailkoppen/' + k.bestand + ' (draai node tools/mail-koppen-functie.mjs)');
		uit[tekst] = { src: 'assets/mailkoppen/' + k.bestand, w: k.breedte, h: k.hoogte };
	});
	return uit;
}

function buildWinkel(products, images, site, shop) {
	const a = site.address || {};
	const catalogus = catalogData(products, images);
	products.forEach(function (p) {
		catalogus[p.id].mailImage = 'assets/mail/' + mailImageName(p, images);
		// De kleuren die je kunt aanklikken: geen maatwerk, dus bij het ophalen te betalen (logica.js > betaalwijze)
		const vast = p.kleuren || (p.wish && p.wish.vast);
		if (vast) catalogus[p.id].vasteKleuren = vast.map(function (k) { return k.tekst; });
		// Per lampkleur de foto voor in de mail, dezelfde als in de winkelwagen (buildCatalog > kleurFotos)
		if (p.kleuren && p.kleuren.length) {
			catalogus[p.id].mailKleuren = {};
			p.kleuren.forEach(function (k) { catalogus[p.id].mailKleuren[k.tekst] = 'assets/mail/' + mailNaam(k.uit.file, images); });
		}
	});
	const verzending = { tarieven: {}, brievenbus: products.filter(function (p) { return h.verzendTarief(site, p) === 'brievenbus'; }).map(function (p) { return p.id; }) };
	Object.keys(site.shipping.tarieven).forEach(function (k) { verzending.tarieven[k] = { prijs: site.shipping.tarieven[k].prijs, label: site.shipping.tarieven[k].label }; });
	return JSON.stringify({
		winkel: {
			naam: site.name, eigenaar: site.owner, mail: h.mailCode(site.email), url: site.url, instagram: site.instagram, slogan: shop.slogan,
			adres: [a.street, [a.postcode, a.city].filter(Boolean).join(' ')].filter(Boolean).join(', '),
			kvk: site.kvk, btw: site.btw, ophaalplaats: site.pickupLocation, levertijd: site.delivery.leadTimeLong,
			logo: MAIL_LOGO,
			herroepen: 'herroepen.html', // de link "Bestelling herroepen" onder de mails
			garantie: 'garantie.html', // de link "Wettelijke garantie" onder de bevestiging van een bestelling
			verzending: verzending, // zodat de mail hetzelfde totaal noemt als de winkelwagen
			// Kortingscode voor wie zich aanmeldt voor de nieuwsbrief (shop.json > nieuwsbriefKorting); zonder dit blok
			// maakt en accepteert de functie geen codes
			korting: shop.nieuwsbriefKorting ? { procent: shop.nieuwsbriefKorting.procent, maanden: shop.nieuwsbriefKorting.maanden } : undefined,
			mailKoppen: mailKoppen() // koppen in de mails als plaatje in de letters van de site
		},
		catalogus: catalogus,
		uploads: site.uploads || null // welke bestanden bij een aanvraag mogen (types, aantal, grootte, bewaartermijn)
	});
}

// Plaatjes voor die mails: het logo als PNG (Gmail toont geen SVG) en per product een kleine JPG van de uitsnede
// (klassiek Outlook toont geen WebP). Een plaatje wordt alleen opnieuw gemaakt als de bron nieuwer is.
function mailImageName(product, images) {
	return mailNaam(product.images[0].file, images);
}
function mailNaam(file, images) {
	return path.basename(h.imgPath(images, file, 400, '', true)).replace(/\.\w+$/, '.jpg');
}

async function buildMailImages(products, images) {
	const sharp = require('sharp');
	const dir = path.join(DIST, 'assets/mail');
	fs.mkdirSync(dir, { recursive: true });
	const jobs = [{
		src: path.join(ROOT, 'assets/brand/js-icon.svg'), out: 'logo.png',
		make: function () { return sharp(this.src, { density: 300 }).resize({ width: 88 }).png({ compressionLevel: 9 }); } // 2x van 44x41
	}, {
		// Het hele logo voor bovenaan de mails (zie MAIL_LOGO): het logo uit de header, met de kleuren die header.css het
		// geeft (de drie delen van het teken in de pijlerkleuren, DESIGN in Misty Sage), want een mail heeft die CSS niet
		src: path.join(ROOT, 'src/partials/logo.svg'), out: path.basename(MAIL_LOGO.beeld),
		make: function () {
			const kleuren = { digitaal: '#03bcca', branding: '#f10067', tastbaar: '#f3fffd' };
			const svg = fs.readFileSync(this.src, 'utf8')
				.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ')
				.replace(/class="logo-deel logo-deel--(\w+)"/g, function (m, deel) { return 'fill="' + kleuren[deel] + '"'; })
				.replace('fill="currentColor"', 'fill="#f3fffd"');
			return sharp(Buffer.from(svg), { density: 300 }).resize({ width: MAIL_LOGO.breedte * 2 }).png({ compressionLevel: 9 });
		}
	}].concat(Array.from(new Set(products.flatMap(function (p) {
		// Van een lamp ook de foto van elke kleur: verstuurde mails wijzen naar de foto die toen de eerste was
		return [p.images[0].file].concat((p.kleuren || []).flatMap(function (k) { return [k.aan.file, k.uit.file]; }));
	}).concat(OUDE_MAILBEELDEN))).map(function (file) {
		return {
			src: path.join(DIST, h.imgPath(images, file, 400, '', true)), out: mailNaam(file, images),
			make: function () { return sharp(this.src).resize(120, 150, { fit: 'cover' }).flatten({ background: '#ffffff' }).jpeg({ quality: 82, mozjpeg: true }); }
		};
	}));
	for (const job of jobs) {
		const out = path.join(dir, job.out);
		if (fs.existsSync(out) && fs.statSync(out).mtimeMs >= fs.statSync(job.src).mtimeMs) continue;
		await job.make().toFile(out);
	}
	const keep = new Set(jobs.map(function (job) { return job.out; }));
	fs.readdirSync(dir).forEach(function (f) { if (!keep.has(f)) fs.rmSync(path.join(dir, f)); });
}

// Het JS-teken voor browsers en Google: de SVG's uit assets/brand, plus PNG's waar SVG niet werkt (app-icoon op de
// iPhone, favicon in de zoekresultaten, logo in de gestructureerde gegevens). Bron is de tegel: teken op Midnight Slate.
async function buildBrandImages() {
	const sharp = require('sharp');
	const src = path.join(ROOT, 'assets/brand');
	const dir = path.join(DIST, 'assets/brand');
	fs.mkdirSync(dir, { recursive: true });
	fs.readdirSync(src).filter(function (f) { return /\.(svg|webp)$/i.test(f); }).forEach(function (f) { // webp: de avatar van Jelly-bot
		fs.copyFileSync(path.join(src, f), path.join(dir, f));
	});
	const tegelPad = path.join(src, 'js-icon-tegel.svg');
	const tegel = fs.readFileSync(tegelPad, 'utf8');
	const vierkant = Buffer.from(tegel.replace('rx="112"', 'rx="0"')); // de iPhone rondt de hoeken zelf af
	const jobs = [
		{ out: 'apple-touch-icon.png', input: vierkant, size: 180 },
		{ out: 'favicon-96.png', input: Buffer.from(tegel), size: 96 }, // Google wil een veelvoud van 48 px
		{ out: 'js-logo-512.png', input: vierkant, size: 512 }
	];
	for (const job of jobs) {
		const out = path.join(dir, job.out);
		if (fs.existsSync(out) && fs.statSync(out).mtimeMs >= fs.statSync(tegelPad).mtimeMs) continue;
		await sharp(job.input, { density: 300 }).resize(job.size, job.size).png({ compressionLevel: 9 }).toFile(out);
	}
	// /favicon.ico in de root: feedlezers en sommige crawlers vragen dat adres zonder naar de <link> te kijken (audit
	// 27-11-2026: gaf een 404). Een ICO-bestand mag één PNG bevatten: kop van 6 bytes, één item van 16 bytes, dan de PNG.
	const ico = path.join(DIST, 'favicon.ico');
	if (!fs.existsSync(ico) || fs.statSync(ico).mtimeMs < fs.statSync(tegelPad).mtimeMs) {
		const png = await sharp(Buffer.from(tegel), { density: 300 }).resize(48, 48).png({ compressionLevel: 9 }).toBuffer();
		const kop = Buffer.alloc(22);
		kop.writeUInt16LE(0, 0); kop.writeUInt16LE(1, 2); kop.writeUInt16LE(1, 4); // gereserveerd, type icoon, 1 beeld
		kop.writeUInt8(48, 6); kop.writeUInt8(48, 7); kop.writeUInt8(0, 8); kop.writeUInt8(0, 9); // 48×48, geen palet
		kop.writeUInt16LE(1, 10); kop.writeUInt16LE(32, 12); // kleurvlakken, bits per pixel
		kop.writeUInt32LE(png.length, 14); kop.writeUInt32LE(22, 18); // grootte en begin van de PNG
		fs.writeFileSync(ico, Buffer.concat([kop, png]));
	}
}

// Productfeed voor Google Merchant Center (dist/feed.xml): één regel per bestelbare variant.
function buildFeed(products, images, site, shop) {
	function x(value) { return h.esc(value).replace(/'/g, '&apos;'); }
	const items = [];
	products.filter(function (p) { return p.sale === 'cart'; }).forEach(function (p) {
		p.variants.forEach(function (v) {
			const multi = p.variants.length > 1;
			// Hoort de uitvoering bij een kleur (kleuren > variant), dan met de foto van die kleur voorop
			const kleur = (p.kleuren || []).find(function (k) { return k.variant === v.id; });
			const fotos = kleur ? [kleur.aan].concat(p.images.filter(function (image) { return image.file !== kleur.aan.file; })) : p.images;
			items.push('\t\t<item>\n'
				+ '\t\t\t<g:id>' + x(p.id + (multi ? '-' + v.id : '')) + '</g:id>\n'
				+ (multi ? '\t\t\t<g:item_group_id>' + x(p.id) + '</g:item_group_id>\n' : '')
				+ '\t\t\t<g:title>' + x(p.name + (multi ? ' – ' + v.label : '')) + '</g:title>\n'
				+ '\t\t\t<g:description>' + x(p.description.join(' ')) + '</g:description>\n'
				// De link kiest de uitvoering alvast (src/js/product.js), zodat de prijs op de pagina die van de advertentie is
				+ '\t\t\t<g:link>' + x(site.url + '/' + h.productUrl(p) + (v === p.variants[0] ? '' : '?variant=' + v.id)) + '</g:link>\n'
				+ '\t\t\t<g:image_link>' + x(site.url + '/' + h.imgPath(images, fotos[0].file, 1200, '', true)) + '</g:image_link>\n'
				+ fotos.slice(1, 10).map(function (image) { return '\t\t\t<g:additional_image_link>' + x(site.url + '/' + h.imgPath(images, image.file, 1200, '', true)) + '</g:additional_image_link>\n'; }).join('')
				+ '\t\t\t<g:price>' + v.price.toFixed(2) + ' EUR</g:price>\n'
				+ '\t\t\t<g:availability>in_stock</g:availability>\n'
				+ '\t\t\t<g:condition>new</g:condition>\n'
				+ '\t\t\t<g:brand>' + x(site.name) + '</g:brand>\n'
				+ '\t\t\t<g:identifier_exists>no</g:identifier_exists>\n'
				+ '\t\t\t<g:product_type>' + x(site.types[p.type].label) + '</g:product_type>\n'
				+ (p.material ? '\t\t\t<g:material>' + x(p.material) + '</g:material>\n' : '')
				// Verzendlabel voor de verzendregels in Merchant Center (shop.json > shipping.tarieven): brievenbus of pakket
				+ '\t\t\t<g:shipping_label>' + x(h.verzendTarief(site, p)) + '</g:shipping_label>\n'
				+ '\t\t</item>');
		});
	});
	return '<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">\n\t<channel>\n'
		+ '\t\t<title>' + x(site.name) + '</title>\n\t\t<link>' + x(site.url) + '</link>\n\t\t<description>' + x(shop.slogan) + '</description>\n'
		+ items.join('\n') + '\n\t</channel>\n</rss>\n';
}

// Vult {minimum}, {brievenbus} en {pakket} in elke tekst van shop.json (ook in de vragen en de categoriepagina's), zodat
// elk bedrag op één plek staat (shop.json > shipping)
function vulMinimum(waarde, bedragen) {
	if (typeof waarde === 'string') return Object.keys(bedragen).reduce(function (t, k) { return t.split('{' + k + '}').join(bedragen[k]); }, waarde);
	if (Array.isArray(waarde)) { waarde.forEach(function (w, i) { waarde[i] = vulMinimum(w, bedragen); }); return waarde; }
	if (waarde && typeof waarde === 'object') Object.keys(waarde).forEach(function (k) { waarde[k] = vulMinimum(waarde[k], bedragen); });
	return waarde;
}

async function build() {
	const started = Date.now();
	// Merk en bedrijf (site.json) en de webshop (shop.json) zijn aparte bestanden. Templates lezen ze als één
	// object "site"; bij dezelfde sleutel wint het merk (site.json).
	const brand = readJson('data/site.json');
	const shop = readJson('data/shop.json');
	h.zonder3dWeergave(shop, shop);
	const site = Object.assign({}, shop, brand);
	// Het minimumbedrag voor verzenden (shop.json > shipping.minimum) staat als {minimum} in de teksten over verzenden
	// en de vaste verzendkosten (shipping.tarieven, sinds 27-11-2026) als {brievenbus} en {pakket}
	if (site.shipping && site.shipping.minimum) {
		const tarieven = site.shipping.tarieven || {};
		const bedragen = { minimum: h.euro(site.shipping.minimum) };
		Object.keys(tarieven).forEach(function (k) { bedragen[k] = h.euro(tarieven[k].prijs); });
		vulMinimum(site, bedragen);
	}
	const pillars = readJson('data/pillars.json');
	const projects = h.zonder3dWeergave(readJson('data/projects.json'), shop);
	const alleProducten = h.zetSeizoenen(h.zonder3dWeergave(readJson('data/products.json'), shop), shop); // ook wat nu buiten het seizoen valt; "products" (verderop) is wat er te koop is
	// Productprijzen in de teksten van shop.json (sinds 9-12-2026, de kerstornamenten): {prijs:<id>} wordt de prijs van
	// de eerste variant, zodat een categoriepagina of vraag nooit een oude prijs noemt
	const productPrijzen = {};
	alleProducten.forEach(function (p) { if ((p.variants || []).length) productPrijzen['prijs:' + p.id] = h.euro(p.variants[0].price); });
	vulMinimum(site, productPrijzen);
	const onbekendePrijs = JSON.stringify(site).match(/\{prijs:[^}]*\}/);
	if (onbekendePrijs) throw new Error('shop.json: ' + onbekendePrijs[0] + ' verwijst naar een product dat niet bestaat');
	const reviews = readJson('data/reviews.json');
	const skills = readJson('data/skills.json');
	// Handleidingen bij producten (src/templates/handleiding.js, de pdf's via tools/handleiding-pdf.mjs)
	const handleidingen = fs.existsSync(path.join(ROOT, 'data/handleidingen.json')) ? readJson('data/handleidingen.json') : {};
	alleProducten.forEach(function (p) {
		if (p.handleiding && !handleidingen[p.handleiding]) throw new Error('products.json > "' + p.id + '": handleiding "' + p.handleiding + '" staat niet in data/handleidingen.json');
		if (p.handleiding && !fs.existsSync(path.join(ROOT, 'assets/handleidingen', handleidingen[p.handleiding].pdf))) throw new Error('Handleiding-pdf ontbreekt: assets/handleidingen/' + handleidingen[p.handleiding].pdf + ' (draai node tools/handleiding-pdf.mjs)');
	});

	const today = new Date().toISOString().slice(0, 10);
	const report = validate(alleProducten, reviews, site); // eerst controleren, daarna pas prijzen aanpassen
	validatePillars(pillars, site, report);
	validateProjects(projects, pillars, site, report);
	validatePagina(pillars, projects, site, skills, report);
	validateBewijs(skills, pillars, projects, alleProducten, report);
	const klanten = laadKlanten(report);
	if (report.errors.length) {
		console.error('\nBuild gestopt, los eerst deze fouten op:\n - ' + report.errors.join('\n - ') + '\n');
		process.exit(1);
	}
	applyIntro(alleProducten, today);
	vulKern(alleProducten);
	if (site.markt) site.markt.actief = site.markt.tot >= today; // na "tot" staat de marktmelding nergens meer

	// 1. Afbeeldingen (incrementeel)
	// Elke foto die een pagina als deelbeeld gebruikt, krijgt een OG-versie (1200x630). Eerder kreeg de foto bovenaan
	// de 3D-printservice er geen, waardoor die pagina og:image ".../og/undefined" had. Een casepagina deelt haar cover.
	const cases = projects.filter(function (p) { return p.tier === 'A'; });
	// Ook van seizoensproducten die nu niet te koop zijn: verstuurde mails en gedeelde links houden zo hun foto
	const ogFor = alleProducten.map(h.deelbeeld)
		.concat(site.defaultOgImage, site.homeImages.hero.file, site.homeImages.about.file)
		.concat(cases.map(caseCover))
		.concat(pillars.map(function (p) { return p.pagina && p.pagina.ogImage; }).filter(Boolean))
		.concat((site.categoryPages || []).map(function (cat) { return cat.beeld && cat.beeld.file; }).filter(Boolean)) // deelbeeld van een categoriepagina
		.concat(OUDE_DEELBEELDEN);
	// Elke productfoto krijgt een uitsnede met het product in het midden (zie "subject" in products.json)
	const crops = {};
	alleProducten.forEach(function (p) {
		p.images.concat(kleurBeelden(p)).forEach(function (image) {
			crops[image.file] = { subject: image.subject || null, background: image.background || null, fill: image.fill || null };
		});
	});
	// Alleen foto's die de site echt toont worden verwerkt en meegestuurd
	const used = alleProducten.flatMap(function (p) { return p.images.concat(kleurBeelden(p)).map(function (image) { return image.file; }); })
		.concat(alleProducten.filter(function (p) { return p.opbouw; }).map(function (p) { return p.opbouw.beeld.file; }))
		.concat(alleProducten.flatMap(function (p) { return (p.kaart || []).map(function (b) { return b.file; }); }))
		.concat(shop.lampfamilie ? [shop.lampfamilie.beeld.file] : [])
		.concat(alleProducten.map(h.deelbeeld)) // een deelbeeld mag een eigen, brede foto zijn
		.concat((site.categoryPages || []).map(function (cat) { return cat.beeld && cat.beeld.file; }).filter(Boolean)) // breed beeld op een categoriepagina
		.concat(alleProducten.filter(function (p) { return p.video; }).map(function (p) { return p.video.poster; })) // voorbeeldbeeld van de video
		.concat(site.defaultOgImage, site.homeImages.hero.file, site.homeImages.about.file, site.homeImages.licht.aan, site.homeImages.licht.uit)
		.concat(projects.filter(function (p) { return p.image; }).map(function (p) { return p.image; }))
		.concat(projects.flatMap(kaartBeelden)) // de beelden die speciaal voor de tegels en kaarten zijn gemaakt
		.concat(cases.flatMap(caseImages)) // cover en beelden van elke casepagina
		.concat(OUDE_DEELBEELDEN);
	const imageResult = await processImages({
		srcDir: path.join(ROOT, 'assets'),
		outDir: path.join(DIST, 'assets/img'),
		ogDir: path.join(DIST, 'assets/og'),
		ogFor: ogFor,
		only: used,
		crops: crops,
		frame: site.productFrame,
		oudeMaten: OUDE_BEELDMATEN,
		// De muur achter de brandende lamp loopt heel geleidelijk van kleur: op gewone kwaliteit zie je er blokjes in
		kwaliteit: { [site.homeImages.licht.aan]: 88, [site.homeImages.licht.uit]: 84 }
	});
	const images = imageResult.manifest;

	// Vanaf hier telt alleen wat er vandaag te koop is (shop.json > seizoenen)
	const seizoen = volgSeizoen(alleProducten, site, today);
	const products = seizoen.products;

	// 2. Oude gegenereerde bestanden opruimen (de afbeeldingen blijven staan)
	['css', 'js', 'producten', 'portfolio', 'ai'].forEach(function (dir) {
		fs.rmSync(path.join(DIST, dir), { recursive: true, force: true });
	});
	// Een deel van de sitemap kan wegvallen of een andere naam krijgen
	fs.readdirSync(DIST).filter(function (f) { return /^sitemap-.+\.xml$/.test(f); }).forEach(function (f) {
		fs.rmSync(path.join(DIST, f));
	});

	// 3. CSS en JS, met een versienummer tegen verouderde browsercache
	const css = CSS_FILES.map(function (f) { return read('src/css/' + f); }).join('\n');
	const jsFiles = fs.readdirSync(path.join(ROOT, 'src/js')).filter(function (f) { return f.endsWith('.js'); });
	const catalog = buildCatalog(products, images, site);
	const hash = crypto.createHash('md5').update(css).update(catalog);
	jsFiles.forEach(function (f) { hash.update(read('src/js/' + f)); });
	hash.update('js/main.js als één bundel'); // nieuw nummer bij de overstap van losse modules naar één bestand (november 2026)
	// De 3D-modules (src/3d/) worden met Three.js erbij gebundeld tot één compact bestand per module.
	// De site laadt ze pas wanneer ze nodig zijn, zodat gewone pagina's er niet zwaarder van worden.
	const bundles = fs.readdirSync(path.join(ROOT, 'src/3d')).filter(function (f) { return f.endsWith('.js'); });
	bundles.forEach(function (f) { hash.update(read('src/3d/' + f)); });
	// Gedeelde stukken van de 3D-modules (src/3d/lib/) worden geen eigen bundel, maar tellen wel mee voor het versienummer
	const lib = path.join(ROOT, 'src/3d/lib');
	if (fs.existsSync(lib)) fs.readdirSync(lib).filter(function (f) { return f.endsWith('.js'); }).forEach(function (f) { hash.update(read('src/3d/lib/' + f)); });
	hash.update(JSON.parse(read('node_modules/three/package.json')).version);
	const version = hash.digest('hex').slice(0, 8);

	// Geminificeerd: zonder commentaar en witruimte (scheelt ruim 20 kB na gzip); src/css houdt de uitleg
	write('css/styles.css', require('esbuild').transformSync(css, { loader: 'css', minify: true, legalComments: 'none' }).code);
	write('js/catalog.js', catalog);
	write('js/winkel.json', buildWinkel(products, images, site, shop));
	// Alle JavaScript van de site als één bestand (js/main.js), met de catalogus erin: één verzoek in plaats van ruim
	// dertig losse modules (die haalde Google in oktober vooral op). De 3D-modules blijven apart en laden pas als ze
	// nodig zijn; hun import krijgt, net als de pagina's, het versienummer.
	const siteJs = await require('esbuild').build({
		entryPoints: [path.join(ROOT, 'src/js/main.js')], bundle: true, write: false,
		minify: true, format: 'esm', target: 'es2020', legalComments: 'none', logLevel: 'warning',
		plugins: [{ name: 'dist', setup: function (b) {
			b.onResolve({ filter: /^\.\/catalog\.js$/ }, function () { return { path: path.join(DIST, 'js/catalog.js') }; });
			b.onResolve({ filter: /-3d\.js$/ }, function (a) { return { path: a.path, external: true }; });
		} }]
	});
	write('js/main.js', versionImports(siteJs.outputFiles[0].text, version));
	if (bundles.length) {
		// Met splitting komt Three.js in één gedeeld bestand (js/3d-<hash>.js) dat het teken op de home en de sleutelhanger
		// allebei gebruiken: wie van de home naar Tastbaar gaat, downloadt het maar één keer. De modules zelf houden hun
		// naam (js/held-3d.js, js/keychain-3d.js); het gedeelde stuk heeft een inhoudshash en hoeft dus geen ?v= te hebben.
		require('esbuild').buildSync({
			entryPoints: bundles.map(function (f) { return path.join(ROOT, 'src/3d', f); }),
			outdir: path.join(DIST, 'js'),
			entryNames: '[name]', chunkNames: '3d-[hash]', splitting: true,
			bundle: true, minify: true, format: 'esm', target: 'es2020', legalComments: 'eof', logLevel: 'warning'
		});
	}

	// 4. Statische bestanden
	fs.readdirSync(path.join(ROOT, 'assets')).filter(function (f) { return /\.svg$/i.test(f); }).forEach(function (f) {
		fs.copyFileSync(path.join(ROOT, 'assets', f), path.join(DIST, 'assets', f));
	});
	await buildBrandImages();
	// Plaatjes voor nieuwsbrieven (gemaakt door tools/nieuwsbrief-beelden.mjs): mails die al verstuurd zijn, laden ze van
	// de site, dus deze blijven staan
	if (fs.existsSync(path.join(ROOT, 'assets/nieuwsbrief'))) {
		fs.cpSync(path.join(ROOT, 'assets/nieuwsbrief'), path.join(DIST, 'assets/nieuwsbrief'), { recursive: true });
	}
	// Koppen voor de mails van de functie (tools/mail-koppen-functie.mjs); verstuurde mails laden ze van de site
	// Handleidingen als pdf (tools/handleiding-pdf.mjs), om te downloaden vanaf de pagina en de productpagina
	if (fs.existsSync(path.join(ROOT, 'assets/handleidingen'))) {
		fs.cpSync(path.join(ROOT, 'assets/handleidingen'), path.join(DIST, 'assets/handleidingen'), { recursive: true });
	}
	if (fs.existsSync(path.join(ROOT, 'assets/mailkoppen'))) {
		fs.cpSync(path.join(ROOT, 'assets/mailkoppen'), path.join(DIST, 'assets/mailkoppen'), { recursive: true });
	}
	// De e-mailhandtekening (tools/handtekening.mjs): verstuurde mails laden de plaatjes van de site, dus oude versies blijven staan
	if (fs.existsSync(path.join(ROOT, 'assets/handtekening'))) {
		fs.cpSync(path.join(ROOT, 'assets/handtekening'), path.join(DIST, 'assets/handtekening'), { recursive: true });
	}
	// De officiële EU-kennisgeving over de wettelijke garantie (garantie.html): ongewijzigd kopiëren, nooit omzetten
	fs.cpSync(path.join(ROOT, 'assets/garantie'), path.join(DIST, 'assets/garantie'), { recursive: true });
	// De logo's van klanten voor de logoband op de home (tools/klantlogos.mjs)
	if (fs.existsSync(path.join(ROOT, 'assets/klanten'))) {
		fs.cpSync(path.join(ROOT, 'assets/klanten'), path.join(DIST, 'assets/klanten'), { recursive: true });
	}

	// De losse delen van de lampen voor "Zo zit hij in elkaar" (socials/lampen-collectie/tools/lagen-naar-site.cjs)
	if (fs.existsSync(path.join(ROOT, 'assets/opbouw'))) {
		fs.cpSync(path.join(ROOT, 'assets/opbouw'), path.join(DIST, 'assets/opbouw'), { recursive: true });
	}

	// Video's worden niet door de build gecomprimeerd (daar is ffmpeg voor nodig): "npm run video" maakt de
	// webversie in assets/video/, hier gaat alleen de kopie naar dist/
	const videoDir = path.join(ROOT, 'assets/video');
	if (fs.existsSync(videoDir)) {
		fs.mkdirSync(path.join(DIST, 'assets/video'), { recursive: true });
		fs.readdirSync(videoDir).filter(function (f) { return /\.(mp4|webm)$/i.test(f); }).forEach(function (f) {
			fs.copyFileSync(path.join(videoDir, f), path.join(DIST, 'assets/video', f));
		});
	}

	fs.mkdirSync(path.join(DIST, 'assets/fonts'), { recursive: true });
	fs.readdirSync(path.join(ROOT, 'assets/fonts')).filter(function (f) { return /\.(woff2|json)$/i.test(f); }).forEach(function (f) { // .json = lettertype voor de 3D-letters
		fs.copyFileSync(path.join(ROOT, 'assets/fonts', f), path.join(DIST, 'assets/fonts', f));
	});

	await buildMailImages(alleProducten, images);

	// 5. Pagina's
	const byId = {};
	products.forEach(function (p) { byId[p.id] = p; });
	const ctx = {
		site: site, brand: brand, shop: shop, pillars: pillars, projects: projects, products: products, alleProducten: alleProducten, reviews: reviews, images: images, byId: byId,
		skills: skills,
		klanten: klanten, // de logoband op de home
		// Onderzoek websites Parkstad (alleen totalen; ruwe data privé in search-work/onderzoek-parkstad)
		onderzoek: fs.existsSync(path.join(ROOT, 'data/onderzoek-parkstad.json')) ? readJson('data/onderzoek-parkstad.json') : null,
		opbouw: fs.existsSync(path.join(ROOT, 'data/opbouw.json')) ? readJson('data/opbouw.json') : {},
		handleidingen: handleidingen,
		legacy: JSON.parse(read('data/legacy.json')),
		version: version, year: new Date().getFullYear(), mode: MODE, base: BASE,
		fonts: PRELOAD_FONTS,
		partials: {
			header: read('src/partials/header.html'),
			footer: read('src/partials/footer.html'),
			curtain: read('src/partials/curtain.html'),
			cart: read('src/partials/cart.html'),
			logo: read('src/partials/logo.svg').trim()
		}
	};

	// Alle pagina's van de site. Volgorde: home, de drie pijlers, Over, het portfolio met een casepagina per project uit
	// tier A, contact, webshop, overige pagina's, producten. De pijler Tastbaar krijgt na zijn eigen inhoud de
	// webshopsecties uit src/pages/tastbaar.html.
	const tastbaarTemplate = read('src/pages/tastbaar.html');
	const pages = [homePage(ctx, read('src/pages/index.html'))]
		.concat(pillars.map(function (p) { return pillarPage(p, ctx, tastbaarTemplate); }))
		.concat([overPage(ctx, read('src/pages/over.html'))])
		.concat([portfolioPage(ctx)])
		.concat(cases.map(function (p) { return casePage(p, ctx); }))
		.concat([contactPage(ctx, read('src/pages/contact.html'))])
		.concat([shopPage(ctx)])
		.concat((site.categoryPages || []).map(function (cat) { return categoryPage(cat, ctx); }))
		.concat([checkoutPage(ctx), thanksPage(ctx), printServicePage(ctx, read('src/pages/3d-printservice.html')), privacyPage(ctx, read('src/pages/privacy.html')), termsPage(ctx, read('src/pages/voorwaarden.html')), herroepPage(ctx, read('src/pages/herroepen.html')), garantiePage(ctx, read('src/pages/garantie.html')), ...(today <= WINACTIE_TOT ? [winactiePage(ctx, read('src/pages/winactie.html'))] : []), websitecheckPage(ctx, read('src/pages/websitecheck.html')), reviewPage(ctx), zakelijkPage(ctx), prototypePage(ctx), gebouwPage(ctx), websitePrijsPage(ctx), parkstadPage(ctx), ...[onderzoekPage(ctx)].filter(Boolean), ...handleidingPages(ctx), notFoundPage(ctx), newsletterPage(ctx), repliedPage(ctx)])
		.concat(archivePages(ctx, read))
		.concat(products.map(function (p) { return productPage(p, ctx); }))
		.concat(seizoenPages(ctx, seizoen.weg, seizoen.wegCategorieen));
	// De leesbare sitemap: alle pagina's die in Google horen
	pages.push(sitemap.sitemapPage(ctx, pages.filter(function (p) { return !p.noindex; })));
	const seen = new Set();
	pages.forEach(function (page) {
		if (seen.has(page.path)) throw new Error('Twee pagina\'s met hetzelfde pad: ' + page.path);
		seen.add(page.path);
		write(page.path, csp(zonderCommentaar(koppen(layout(page, ctx))))); // de koppen woord voor woord (blur-reveal, src/templates/koppen.js), dan de CSP (src/templates/csp.js)
	});

	// 6. Voor zoekmachines en AI-assistenten: de sitemap (een index met delen), robots.txt, llms.txt en de kennisbank
	// van Jelly-bot. lastmod komt uit .sitemap-stand.json: per pagina een vingerafdruk van de inhoud en de dag waarop
	// die veranderde. Op GitHub bewaart de deploy-workflow dat bestand van build tot build, zodat lastmod de dag is
	// waarop nieuwe inhoud live ging. Zonder het bestand krijgt elke pagina de datum van vandaag.
	const indexeerbaar = pages.filter(function (p) { return !p.noindex; });
	const standFile = path.join(ROOT, '.sitemap-stand.json');
	let vorigeStand = {};
	try {
		if (fs.existsSync(standFile)) vorigeStand = JSON.parse(fs.readFileSync(standFile, 'utf8'));
	} catch (e) {
		report.warnings.push('.sitemap-stand.json is onleesbaar en begint opnieuw: elke pagina krijgt lastmod ' + today);
	}
	const stand = sitemap.stand(indexeerbaar, vorigeStand, today);
	fs.writeFileSync(standFile, JSON.stringify(stand, null, '\t') + '\n');
	// Foto's in de sitemap: alle foto's van een product en van een case, in de grootste variant
	const groot = function (file) { return site.url + '/' + h.imgPath(images, file, Infinity); };
	const beelden = {};
	products.forEach(function (p) { beelden[h.productUrl(p)] = p.images.map(function (image) { return groot(image.file); }); });
	cases.forEach(function (p) {
		beelden[h.projectUrl(p, '')] = caseImages(p).filter(function (file, i, all) { return all.indexOf(file) === i; }).map(groot);
	});
	const sitemapFiles = sitemap.bestanden(site, indexeerbaar, stand, beelden);
	Object.keys(sitemapFiles).forEach(function (file) { write(file, sitemapFiles[file]); });
	write('feed.xml', buildFeed(products, images, site, shop));
	write('robots.txt', discovery.robots(site, MODE));
	// Bing Webmaster Tools: eigendomsbewijs in de hoofdmap, met dezelfde code als de metatag op de homepage. Laten staan.
	if (site.verificatie && site.verificatie.bing) write('BingSiteAuth.xml', '<?xml version="1.0"?>\n<users>\n\t<user>' + site.verificatie.bing + '</user>\n</users>');
	write('llms.txt', discovery.llms(ctx, false));
	write('llms-full.txt', discovery.llms(ctx, true));
	write('ai/kennis.json', JSON.stringify(discovery.kennis(ctx), null, '\t') + '\n');
	// Bouwmarker: bij de livegang is hiermee te controleren dat jelgersdesign.nl echt de juiste build serveert
	write('build.txt', 'versie=' + version + '\nmodus=' + MODE + '\ncommit=' + (process.env.GITHUB_SHA || 'lokaal') + '\ngebouwd=' + new Date().toISOString() + '\n');

	// 7. Verslag
	console.log('\n✓ ' + pages.length + ' pagina\'s gebouwd in dist/ (' + products.length + ' producten, versie ' + version + ', modus ' + MODE + (MODE === 'preview' ? ': niet indexeerbaar, geen analytics' : '') + ')');
	console.log('✓ Afbeeldingen: ' + imageResult.processed + ' nieuw verwerkt, ' + imageResult.total + ' totaal');
	if (report.warnings.length) console.log('\nWaarschuwingen:\n - ' + report.warnings.join('\n - '));
	// Een introductieprijs is een belofte met een datum: laat zien wanneer hij afloopt of dat hij voorbij is
	products.filter(function (p) { return p.intro; }).forEach(function (p) {
		const days = Math.round((new Date(p.intro.until) - new Date(today)) / 86400000);
		if (!p.intro.active) console.log('\nDe introductieprijs van de ' + p.name + ' is voorbij (' + p.intro.until + '): de site rekent nu ' + h.euro(p.variants[0].price) + '.');
		else if (days <= 14) console.log('\nLet op: de introductieprijs van de ' + p.name + ' loopt nog ' + days + ' dag(en), tot ' + p.intro.until + '. Daarna wordt het vanzelf ' + h.euro(p.variants[0].regularPrice) + '.');
	});
	// Seizoensproducten: wat er nu niet op staat, en wat er nog wel op staat en tot wanneer
	if (seizoen.weg.length) console.log('\nBuiten het seizoen, dus niet op de site: ' + seizoen.weg.map(function (p) { return p.name; }).join(', ') + '.');
	products.filter(function (p) { return p.seizoen; }).forEach(function (p) { console.log('\nNog tot en met ' + p.seizoen.tot + ' op de site: ' + p.name + '.'); });
	if (site.markt && !site.markt.actief) console.log('\nDe marktmelding (shop.json > markt, tot ' + site.markt.tot + ') is voorbij en staat niet meer op de site: haal hem gerust weg uit shop.json.');
	const address = site.address || {};
	if (!address.street && !address.onRequest) {
		console.log('\n⚠ WETTELIJK VERPLICHT: vul je vestigingsadres in bij data/site.json > address (street en postcode).\n  Nu staat alleen "' + (address.city || '') + '" in de footer, de privacyverklaring en de algemene voorwaarden.');
	} else if (address.street && !address.postcode) {
		console.log('\nLet op: bij data/site.json > address ontbreekt je postcode nog. Het adres staat nu als "' + address.street + ', ' + (address.city || '') + '" op de site.');
	}
	if (report.todos.length) console.log('\nNog in te vullen in data/products.json:\n - ' + report.todos.join('\n - '));
	console.log('\nKlaar in ' + ((Date.now() - started) / 1000).toFixed(1) + 's. Zet je wijzigingen op GitHub (branch main) om ze live te zetten.\n');
}

build().catch(function (error) {
	console.error('\nBuild mislukt: ' + error.message + '\n');
	process.exit(1);
});
