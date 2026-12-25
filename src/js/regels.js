// Regels van de winkelwagen die los staan van de pagina: welke tekst bij een product hoort, welke foto, wat op maat is
// en hoe je het betaalt. Geen DOM en geen imports, zodat ze te testen zijn (tools/test-regels.mjs).

const MAX_TEKST = 40; // zoveel tekens bewaart de bestelfunctie per regel

// Is deze tekst een van de vaste kleuren die je op de productpagina kunt aanklikken?
export function vasteKleur(product, tekst) {
	return Boolean(product.kleurFotos) && Object.prototype.hasOwnProperty.call(product.kleurFotos, tekst);
}

// Persoonlijke tekst bij een regel: verplicht bij "personalize" (de tekst op de sleutelhanger) en optioneel bij
// producten met een wensveld, zoals een kleurwens. Bij de rest wordt tekst genegeerd.
// Hoort de tekst bij één uitvoering (tekstBij, zoals "Met eigen tekst"), dan telt hij alleen daar: anders krijg je je
// eigen tekst voor de prijs van de standaarduitvoering (Rolduc-lijst, 25-12-2026).
export function schoneTekst(product, variant, tekst) {
	if (!product || !(product.personalize || product.wish)) return '';
	if (product.tekstBij && product.tekstBij !== variant) return '';
	return String(tekst || '').replace(/\s+/g, ' ').trim().slice(0, MAX_TEKST);
}

// De foto bij een regel: koos je een lamp in een vaste kleur, dan die lamp in die kleur; anders de eerste productfoto
export function fotoVan(product, tekst) {
	return vasteKleur(product, tekst) ? product.kleurFotos[tekst] : product.image;
}

// Speciaal voor deze klant gemaakt: een eigen tekst, naam of kleur. Een vaste kleur uit de webshop en de keuze van drie
// ornamenten zijn dat niet. Dit bepaalt hoe je betaalt en of het retour kan (voorwaarden, art. 4 en 6).
export function isOpMaat(product, variant, tekst) {
	if (product.personalize) return true;
	if (product.bundel && product.bundel.keuze) return false;
	if (product.tekstBij) return product.tekstBij === variant;
	return Boolean(tekst) && !vasteKleur(product, tekst);
}

// Hoe je betaalt (keuze eigenaar, 25-12-2026): wat ik speciaal voor jou maak, betaal je vooraf. Een standaarduitvoering
// in een kleur uit de webshop mag je bij het ophalen betalen. Laten verzenden: altijd eerst een betaalverzoek.
// opmerking: de klant schreef iets bij Opmerkingen. Daar kan een eigen kleur of naam staan (de site wijst er zelf naar,
// zoals bij de Mijnstreek-set) en dat ziet de winkelwagen niet; dan staat erbij wat er in dat geval geldt.
export function betaalUitleg(lines, levering, opmerking) {
	if (!lines.length) return '';
	if (levering !== 'Ophalen') return 'Na jouw akkoord krijg je een betaalverzoek. Is je betaling binnen, dan ga ik printen.';
	const opMaat = lines.filter(function (line) { return line.opMaat; }).length;
	if (!opMaat) return 'Je betaalt contant als je het komt ophalen.' + (opmerking ? ' Heb je bij de opmerkingen een eigen kleur, naam of tekst gezet? Dan betaal je vooraf met een betaalverzoek.' : '');
	if (opMaat === lines.length) return 'Dit maak ik speciaal voor jou, dus je betaalt vooraf. Na jouw akkoord krijg je een betaalverzoek.';
	return 'Wat ik speciaal voor jou maak, betaal je vooraf met een betaalverzoek. De rest betaal je contant als je het komt ophalen.';
}
