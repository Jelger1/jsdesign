// Onderzoekspagina "Websites in Parkstad 2026" (keuzepagina ronde 5: ja). Alle cijfers komen uit de meting van
// 27-11-2026 (data/onderzoek-parkstad.json); de ruwe data per site, de scripts en de volledige werkwijze staan privé
// in search-work/onderzoek-parkstad. Geen bedrijfsnamen of domeinen op deze pagina.
// De bedrijvenlijst komt uit OpenStreetMap: de bronvermelding (© OpenStreetMap-bijdragers, ODbL) is verplicht.
const h = require('./helpers');
const c = require('./components');
const seo = require('./seo');

function pct(deel, geheel) { return Math.round(deel / geheel * 100) + '%'; }
function cel(deel, geheel) { return deel == null ? '–' : deel + ' van ' + geheel + ' (' + pct(deel, geheel) + ')'; }
function datumNl(iso) {
	const maanden = ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december'];
	const d = iso.split('-').map(Number);
	return d[2] + ' ' + maanden[d[1] - 1] + ' ' + d[0];
}

function onderzoekPage(ctx) {
	const site = ctx.site;
	const o = ctx.onderzoek;
	if (!o) return null;
	const w = o.werktNiet;
	const g = o.gemeten;
	const rij = function (label) { return o.rijen.find(function (r) { return r.label.indexOf(label) === 0; }); };
	const pdf = rij('Menukaart');
	const redirect = rij('http://');
	const crumbs = [{ label: 'Home', path: '', url: './' }, { label: 'Digitaal', path: 'websites-interactie.html', url: 'websites-interactie.html' },
		{ label: 'Onderzoek websites Parkstad', path: 'onderzoek-websites-parkstad.html' }];
	const plaatsen = o.gemeenten.slice(0, -1).join(', ') + ' en ' + o.gemeenten[o.gemeenten.length - 1];

	// De vier uitkomsten die tellen, als cijferlijst (dezelfde rij-opbouw als de prijslijsten; geen kaarten naast elkaar)
	const uitkomsten = [
		{ getal: '1 op 7', kop: 'Links die niet naar een werkende site van het bedrijf leiden', tekst: w.totaal + ' van de ' + o.lijst.totaal + ' websites: ' + w.geenVerbinding + ' gaven geen verbinding, ' + w.foutcode + ' een foutmelding en ' + w.geenBedrijfssite + ' waren geen site van het bedrijf meer.' },
		{ getal: String(w.spam), kop: 'Domeinen overgenomen door gok- of spamsites', tekst: 'Het adres stond nog bij het bedrijf op de kaart, maar wie erop klikt, komt op een site die er niets mee te maken heeft. Dat gebeurt als een domeinnaam niet wordt verlengd.' },
		{ getal: pct(redirect.totaal, g.totaal), kop: 'Sites die http:// niet doorsturen naar https', tekst: redirect.totaal + ' van de ' + g.totaal + ' werkende sites. Wie het oude adres intypt of een oude link volgt, krijgt dan een onbeveiligde pagina of een melding van de browser.' },
		{ getal: pct(pdf.horeca, g.horeca), kop: 'Horecazaken met de menukaart als pdf', tekst: pdf.horeca + ' van de ' + g.horeca + ' werkende horecasites linken op de homepage naar een pdf-menu. Op een telefoon moet je dan inzoomen, en Google leest de gerechten slechter dan gewone tekst.' }
	];

	const tabel = '\t<div class="table-scroll" tabindex="0" role="region" aria-label="Alle cijfers van de meting">\n\t<table class="text-table onderzoek-tabel">\n'
		+ '\t\t<caption>Werkende bedrijfssites in Parkstad, gemeten op ' + h.esc(datumNl(o.meetdatum)) + '</caption>\n'
		+ '\t\t<thead><tr><th scope="col">Wat ik mat</th><th scope="col">Ambachten en diensten</th><th scope="col">Horeca</th><th scope="col">Samen</th></tr></thead>\n'
		+ '\t\t<tbody>\n'
		+ '\t\t\t<tr><th scope="row">Werkende sites (gemeten)</th><td>' + g.diensten + '</td><td>' + g.horeca + '</td><td>' + g.totaal + '</td></tr>\n'
		+ o.rijen.map(function (r) {
			return '\t\t\t<tr><th scope="row">' + h.esc(r.label) + '</th><td>' + cel(r.diensten, g.diensten) + '</td><td>' + cel(r.horeca, g.horeca) + '</td><td>' + cel(r.totaal, g.totaal) + '</td></tr>';
		}).join('\n') + '\n'
		+ '\t\t</tbody>\n\t</table>\n\t</div>\n';

	const main = '<div class="container text-page maatwerk-page onderzoek-page">\n'
		+ '\t' + c.breadcrumbs(crumbs) + '\n'
		+ '\t<p class="kicker">Onderzoek · ' + h.esc(datumNl(o.meetdatum)) + '</p>\n'
		+ '\t<h1>Hoe staan de websites in <span class="highlight">Parkstad</span> ervoor?</h1>\n'
		+ '\t<p class="text-page-intro">Ik heb de websites gemeten van ' + o.lijst.totaal + ' lokale bedrijven in ' + h.esc(plaatsen) + ': ambachten, winkels, kantoren en horeca. De meeste werken goed. Het grootste probleem is iets anders dan je zou denken: 1 op de 7 links naar een bedrijfssite leidt niet naar een werkende site van dat bedrijf.</p>\n'
		+ '\t<h2>Wat ik vond</h2>\n'
		+ '\t<ol class="prijs-index cijfer-index">\n'
		+ uitkomsten.map(function (u) {
			return '\t\t<li class="prijs-pakket"><div class="prijs-kop"><p class="cijfer-getal">' + h.esc(u.getal) + '</p><h3 class="prijs-naam">' + h.esc(u.kop) + '</h3></div>'
				+ '<div class="prijs-wat"><p class="prijs-tekst">' + h.esc(u.tekst) + '</p></div></li>';
		}).join('\n') + '\n'
		+ '\t</ol>\n'
		+ '\t<h2>Alle cijfers</h2>\n'
		+ '\t<p>De percentages hieronder gaan over de ' + g.totaal + ' sites die werkten en echt van het bedrijf waren. Van de sites met een copyrightjaar onderaan (' + o.copyright.gevonden + ') noemde ' + o.copyright.oud + ' (' + pct(o.copyright.oud, o.copyright.gevonden) + ') 2023 of eerder.</p>\n'
		+ tabel
		+ '\t<h2>Wat je er zelf aan doet</h2>\n'
		+ '\t<ul>\n'
		+ '\t\t<li><strong>Klopt je adres overal?</strong> Kijk op Google Maps en andere kaarten of de link naar je website nog werkt. Een oude of verkeerde link stuurt klanten naar niets, of naar iets wat je niet wilt.</li>\n'
		+ '\t\t<li><strong>Verleng je domeinnaam</strong>, ook als je een nieuwe site hebt. Laat je hem verlopen, dan kan iemand anders hem kopen en er een spamsite op zetten.</li>\n'
		+ '\t\t<li><strong>Stuur http:// door naar https://.</strong> Je hostingpartij kan dat meestal met één instelling aanzetten.</li>\n'
		+ '\t\t<li><strong>Zet je menukaart als tekst op je site</strong>, niet als pdf. Dan is hij goed te lezen op een telefoon en kan Google hem vinden.</li>\n'
		+ '\t</ul>\n'
		+ '\t<p class="cta-row"><a class="btn primary" href="websitecheck.html">Vraag een gratis websitecheck aan</a> <a class="btn outline" href="website-laten-maken-parkstad.html">Website laten maken in Parkstad</a></p>\n'
		+ '\t<h2>Zo heb ik gemeten</h2>\n'
		+ '\t<ul>\n'
		+ '\t\t<li><strong>De lijst</strong>: alle bedrijven in de zeven Parkstadgemeenten die in OpenStreetMap staan met een website, in twee groepen: ambachten, winkels en kantoren, en horeca. Ketens en landelijke organisaties heb ik eruit gehaald, net als dubbele adressen. Dat leverde ' + o.lijst.totaal + ' websites op.</li>\n'
		+ '\t\t<li><strong>De meting</strong>: van elke site heb ik op ' + h.esc(datumNl(o.meetdatum)) + ' één keer de homepage opgehaald. Ik heb niets ingevuld of verstuurd. Gemeten: of de site werkt, of er een geldig https-certificaat is, of http:// doorstuurt naar https, of de pagina is ingericht voor een telefoon (de viewport-tag) en, bij horeca, of de homepage naar een pdf-menu linkt.</li>\n'
		+ '\t\t<li><strong>Apart geteld</strong>: ' + o.geweigerd + ' sites weigerden de meting, meestal door beveiliging tegen bots. Die werken waarschijnlijk wel in een browser en tellen nergens mee.</li>\n'
		+ '\t</ul>\n'
		+ '\t<h3>Kanttekeningen</h3>\n'
		+ '\t<ul>\n'
		+ '\t\t<li>OpenStreetMap wordt door vrijwilligers bijgehouden. Niet elk bedrijf staat erin, en van de bedrijven die erin staan, had maar ' + o.osmDekking.diensten + '% (ambachten en diensten) en ' + o.osmDekking.horeca + '% (horeca) een website ingevuld. Dit is dus een steekproef, geen telling van alle bedrijven.</li>\n'
		+ '\t\t<li>De viewport-tag zegt of een site is ingericht voor een telefoon, niet of hij daar ook prettig werkt.</li>\n'
		+ '\t\t<li>Een domein dat niet meer werkt, kan ook betekenen dat het bedrijf gestopt is en de kaart verouderd is.</li>\n'
		+ '\t\t<li>Een pdf-menu op een andere pagina dan de homepage telt niet mee. Het echte aantal is dus hoger.</li>\n'
		+ '\t\t<li>Per gemeente zijn de aantallen te klein voor harde conclusies, daarom staan ze hier niet apart.</li>\n'
		+ '\t</ul>\n'
		+ '\t<p class="trap-noot">Bronnen: bedrijvenlijst uit <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> (© OpenStreetMap-bijdragers, ODbL), stand ' + h.esc(datumNl(o.meetdatum)) + '. De zeven gemeenten volgens de <a href="https://www.parkstad-limburg.nl/">Stadsregio Parkstad Limburg</a>. Meting en analyse door ' + h.esc(site.name) + ', met eigen scripts die de meting herhaalbaar maken. Vragen over de werkwijze? Mail naar ' + h.mailLink(site.email, '') + '.</p>\n'
		+ '</div>';

	return {
		path: 'onderzoek-websites-parkstad.html',
		root: '',
		name: 'text',
		section: 'digitaal',
		title: 'Onderzoek: websites in Parkstad 2026 | ' + site.name,
		label: 'Onderzoek websites Parkstad 2026', // in sitemap.html
		description: 'Ik mat de websites van ' + o.lijst.totaal + ' bedrijven in Parkstad. De meeste werken goed, maar 1 op de 7 links leidt niet naar een werkende site van het bedrijf.',
		ogImage: ctx.images[site.defaultOgImage].og,
		jsonLd: [c.breadcrumbsLd(crumbs, site), {
			'@context': 'https://schema.org',
			'@type': 'Article',
			headline: 'Hoe staan de websites in Parkstad ervoor?',
			description: 'Meting van de websites van ' + o.lijst.totaal + ' lokale bedrijven in de zeven Parkstadgemeenten, ' + datumNl(o.meetdatum) + '.',
			datePublished: o.meetdatum,
			author: { '@id': seo.ids(site).person },
			publisher: { '@id': seo.ids(site).organization },
			about: o.gemeenten.map(function (plaats) { return { '@type': 'City', name: plaats }; }),
			inLanguage: 'nl-NL'
		}],
		main: main
	};
}

module.exports = { onderzoekPage: onderzoekPage };
