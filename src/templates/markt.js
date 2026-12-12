// Een kraam op een markt (shop.json > markt), tijdelijk: een melding bovenaan de categoriepagina van de groep en een
// regel op de productpagina's van die groep. Eerste keer: de kerstornamenten op Kerstwereld Kerkrade (eigenaar 12-12-2026).
// Na "tot" laat de build hem weg (build.js zet markt.actief) en verbergt de browser hem zelf (src/js/ui.js, data-tot),
// zodat hij ook na de datum nooit blijft staan als er een nachtelijke build uitvalt.
const h = require('./helpers');

// **vet** in de tekst wordt <strong>, net als in de tekstblokken van de categoriepagina's
function rich(text) {
	return h.esc(text).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
}

function actief(site, groep) {
	const m = site.markt;
	return Boolean(m && m.actief && groep && m.groep === groep);
}

// Bovenaan de categoriepagina, tussen de kop en de samensteller (id "markt": de productpagina's linken ernaar)
function marktMelding(site, groep) {
	if (!actief(site, groep)) return '';
	const m = site.markt;
	return '\t<section class="markt-melding" id="markt" aria-labelledby="markt-kop" data-tot="' + h.esc(m.tot) + '">\n'
		+ '\t\t<h2 id="markt-kop">' + h.esc(m.kop) + '</h2>\n'
		+ (m.tekst || []).map(function (p) { return '\t\t<p>' + rich(p) + '</p>\n'; }).join('')
		+ '\t</section>\n';
}

// Op de productpagina, onder de setprijs: de korte regel met een link naar de melding
function marktRegel(site, groep, href) {
	if (!actief(site, groep) || !site.markt.kort) return '';
	return '\t\t<p class="pdp-markt" data-tot="' + h.esc(site.markt.tot) + '">' + h.esc(site.markt.kort)
		+ (href ? ' <a href="' + href + '#markt">Zo haal je ze daar op</a>' : '') + '</p>\n';
}

module.exports = { marktMelding: marktMelding, marktRegel: marktRegel };
