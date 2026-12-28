// Regels van de winkelwagen die los staan van de pagina: welke tekst bij een product hoort, welke foto, wat op maat is,
// wat verzenden kost en hoe je betaalt. Geen DOM en geen imports, zodat ze te testen zijn (tools/test-regels.mjs).

const MAX_TEKST = 60; // zoveel tekens bewaart de bestelfunctie per regel (logica.js)

// Is deze tekst een van de vaste kleuren die je op de productpagina kunt aanklikken?
export function vasteKleur(product, tekst) {
	return Boolean(product.kleurFotos) && Object.prototype.hasOwnProperty.call(product.kleurFotos, tekst);
}

// Bij sommige lampen hangt de prijs af van de kleur: een voet in een andere kleur dan de kap kost meer (products.json > kleuren >
// variant). Bij een vaste kleur hoort dus altijd dezelfde uitvoering, wat er ook in het adres of in een bewaarde wagen stond. Bij een
// eigen kleur kiest de klant haar zelf.
export function variantBij(product, variant, tekst) {
	const bij = (product && product.kleurVariant) || {};
	return Object.prototype.hasOwnProperty.call(bij, tekst) ? bij[tekst] : variant;
}

// Noemt de klant bij een eigen kleur een aparte voet ("kap crème, voet groen", "wit met zwarte sokkel")? "Kap en voet groen" en
// "groen, ook de voet" zijn één kleur. Zeker is het nooit, dus dit helpt alleen bij het typen; de klant kan altijd zelf een tegel kiezen.
const VOET = '(?:voet(?:je)?|sokkel)';
const EN = '\\s*(?:en|&|\\+|\\/)\\s*(?:de\\s+)?';
const APART = new RegExp('\\b' + VOET + '\\b', 'i');
const SAMEN = new RegExp('\\bkap' + EN + VOET + '\\b|\\b' + VOET + EN + 'kap\\b|\\b(?:zelfde|allebei|beide|zowel|ook)\\b', 'i');
export function andereVoet(tekst) {
	const t = String(tekst || '');
	return APART.test(t) && !SAMEN.test(t);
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

// Zo staat de tekst bij een regel in de winkelwagen: een kleur uit de lijst of de keuze van drie ornamenten gewoon, een
// eigen kleur als "Eigen kleur: zeegroen", en wat de klant verder zelf typte tussen aanhalingstekens. De opgeslagen tekst
// ("Eigen: zeegroen", product.js) blijft zoals hij is: die staat ook in bewaarde winkelwagens en in de bestelmail.
export const NOG_AFSTEMMEN = 'kleur nog afstemmen';
export function toonTekst(product, tekst) {
	if (!tekst) return '';
	if (vasteKleur(product, tekst) || (product.bundel && product.bundel.keuze)) return tekst;
	if (product.kleurFotos && tekst.indexOf('Eigen: ') === 0) {
		const eigen = tekst.slice(7);
		return eigen === NOG_AFSTEMMEN ? 'Eigen kleur, in overleg' : 'Eigen kleur: ' + eigen;
	}
	return '“' + tekst + '”';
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

// Verzendkosten volgens shop.json > shipping.tarieven (catalog.js > verzend): past alles door de brievenbus, zoals
// sleutelhangers, dan is het een brievenbuspakje; anders een pakket. Ophalen is gratis.
export function verzendKosten(lines, levering, data) {
	if (!data || !data.tarieven || !lines.length) return null;
	if (levering === 'Ophalen') return { label: 'Ophalen in Kerkrade', bedrag: 0 };
	const alleBrievenbus = lines.every(function (line) { return data.labels[line.id] === 'brievenbus'; });
	const tarief = data.tarieven[alleBrievenbus ? 'brievenbus' : data.standaard] || data.tarieven[data.standaard];
	return tarief ? { label: 'Verzenden als ' + tarief.label.toLowerCase(), soort: tarief.label.toLowerCase(), bedrag: tarief.prijs } : null;
}

// Liggen er onderdelen van een set los in de wagen, dan is de hele set vaak de betere koop: de Koempel-eend en D'r Joep
// kosten los samen € 19,90, de Mijnstreek-set met de vlaai erbij € 19,95. tekort: wat er nog bij moet om te kunnen
// verzenden. Dan telt een set die je eroverheen helpt ook als er pas één onderdeel ligt, met een grotere stap.
// Geeft { id, weg: [{ id, variant }], erbij: [ids], waarde, verschil } of null; waarde is wat "erbij" los kost,
// verschil wat de set meer (+) of minder (-) kost dan wat er nu ligt.
const SET_MEER = 5; // kan verzenden al, dan is meer dan dit erbij geen aanbod meer maar een extra aankoop
export function setVoorstel(items, catalog, tekort) {
	const prijs = function (id, variant) { return Math.round(catalog[id].variants.find(function (v) { return v.id === variant; }).price * 100); };
	let beste = null;
	Object.keys(catalog).forEach(function (id) {
		const set = catalog[id];
		if (!set.setDelen || set.sale !== 'cart' || items.some(function (i) { return i.id === id; })) return;
		const inWagen = function (deel) { return items.some(function (i) { return i.id === deel.id && i.variant === deel.variant && !i.text; }); };
		const weg = set.setDelen.filter(inWagen);
		if (weg.length < (tekort > 0 ? 1 : 2)) return;
		const erbij = set.setDelen.filter(function (deel) { return !inWagen(deel); });
		const verschil = Math.round(set.variants[0].price * 100) - weg.reduce(function (som, deel) { return som + prijs(deel.id, deel.variant); }, 0);
		const waarde = erbij.reduce(function (som, deel) { return som + prijs(deel.id, deel.variant); }, 0);
		if (verschil >= waarde) return; // geen voordeel
		if (tekort > 0 ? verschil < Math.round(tekort * 100) : verschil > SET_MEER * 100) return; // helpt niet, of een te grote stap
		if (!beste || verschil < beste.verschil * 100) beste = { id: id, weg: weg, erbij: erbij.map(function (deel) { return deel.id; }), waarde: waarde / 100, verschil: verschil / 100 };
	});
	return beste;
}

// Het nummer van een uitvoering in de productfeed (build.js > buildFeed). Meta herkent een product in een meting daaraan.
export function feedId(id, product, variant) {
	return id + (product.variants.length > 1 ? '-' + variant : '');
}

// Hoe je betaalt (keuze eigenaar, 25-12-2026): wat ik speciaal voor jou maak, betaal je vooraf. Een standaarduitvoering
// in een kleur uit de webshop mag je bij het ophalen betalen. Laten verzenden: altijd eerst een betaalverzoek.
// opmerking: de klant schreef iets bij Opmerkingen. Daar kan een eigen kleur of naam staan (de site wijst er zelf naar,
// zoals bij de Mijnstreek-set) en dat ziet de winkelwagen niet; dan staat erbij wat er in dat geval geldt.
export function betaalUitleg(lines, levering, opmerking) {
	if (!lines.length) return '';
	if (levering !== 'Ophalen') return 'Na jouw akkoord krijg je een betaalverzoek. Is je betaling binnen, dan ga ik printen.';
	const opMaat = lines.filter(function (line) { return line.opMaat; }).length;
	if (!opMaat) return 'Na jouw akkoord ga ik printen. Je betaalt contant als je het komt ophalen.' + (opmerking ? ' Heb je bij de opmerkingen een eigen kleur, naam of tekst gezet? Dan betaal je vooraf met een betaalverzoek.' : '');
	if (opMaat === lines.length) return 'Dit maak ik speciaal voor jou, dus je betaalt vooraf. Na jouw akkoord krijg je een betaalverzoek.';
	return 'Wat ik speciaal voor jou maak, betaal je vooraf met een betaalverzoek. De rest betaal je contant als je het komt ophalen.';
}
