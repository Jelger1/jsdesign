// afrekenen.html en bedankt.html. De inhoud van de winkelwagen vult de browser in (src/js/checkout.js, src/js/bon.js).
// bedankt.html is een eigen pagina, zodat je in Google Ads/Analytics een conversie op die URL kunt meten.
const h = require('./helpers');

function field(opts) {
	const id = 'co-' + opts.name;
	const required = opts.required !== false;
	const control = opts.type === 'textarea'
		? '<textarea id="' + id + '" name="' + opts.name + '" rows="3"' + (opts.max ? ' maxlength="' + opts.max + '"' : '') + (opts.placeholder ? ' placeholder="' + h.esc(opts.placeholder) + '"' : '') + (opts.hint ? ' aria-describedby="' + id + '-hint"' : '') + '></textarea>'
		: '<input type="' + (opts.type || 'text') + '" id="' + id + '" name="' + opts.name + '"'
			+ (required ? ' required' : '')
			+ (opts.autocomplete ? ' autocomplete="' + opts.autocomplete + '"' : '')
			+ (opts.inputmode ? ' inputmode="' + opts.inputmode + '"' : '')
			+ (opts.autocapitalize ? ' autocapitalize="' + opts.autocapitalize + '"' : '')
			+ (opts.placeholder ? ' placeholder="' + h.esc(opts.placeholder) + '"' : '')
			+ ' aria-describedby="' + id + '-error' + (opts.hint ? ' ' + id + '-hint' : '') + '">';
	return '<div class="form-group' + (opts.className ? ' ' + opts.className : '') + '">\n'
		+ '\t\t\t\t\t<label for="' + id + '">' + h.esc(opts.label) + (required ? ' <span aria-hidden="true">*</span>' : ' <span class="optional">(optioneel)</span>') + '</label>\n'
		+ '\t\t\t\t\t' + control + '\n'
		+ '\t\t\t\t\t<p class="field-error" id="' + id + '-error" hidden></p>\n'
		+ (opts.hint ? '\t\t\t\t\t<p class="veld-hint" id="' + id + '-hint">' + h.esc(opts.hint) + '</p>\n' : '')
		+ '\t\t\t\t</div>';
}

// Boven het formulier: waar je bent, in één regel. De uitleg staat bij de knop en op de bedanktpagina.
function stappen() {
	return '<ol class="stappen" aria-label="Zo gaat het">'
		+ ['Aanvragen', 'Contact', 'Betalen'].map(function (stap, i) {
			return '<li' + (i ? '' : ' class="is-nu" aria-current="step"') + '><span class="stappen-nr" aria-hidden="true">' + (i + 1) + '</span><span>' + stap + '</span></li>';
		}).join('') + '</ol>';
}

// Op de bedanktpagina: wat er nu gebeurt, als staande trap in de taal van de werkwijze (pijler.css > .trap), maar stil
// (.trap--vast). Wat gedaan is en de stap waar je nu bent, staan massief; wat nog komt, is een stippeltekening. De teksten
// met data-stap vult checkout.js in voor deze bestelling: verzenden of ophalen, standaard of op maat.
function vervolg(site) {
	const stap = [
		['Aangevraagd', 'Je hebt nog niets betaald.'],
		['Ik neem contact met je op', 'Meestal binnen 3 tot 4 werkdagen, om <span id="thanks-waarover" data-ophalen="de details en het ophaalmoment">kleur, details en verzending</span> door te spreken. Niets gehoord? Kijk dan ook in je ongewenste mail.'],
		['Betalen en printen', '<span data-stap="betalen">Pas na jouw akkoord ga ik printen. Je betaalt bij het ophalen; bij verzenden en maatwerk betaal je vooraf.</span>'],
		['Klaar', '<span data-stap="klaar" data-verzenden="Ik streef ernaar dat het binnen een week onderweg is." data-ophalen="Ik streef ernaar dat het binnen een week klaarligt in ' + h.esc(site.pickupLocation) + '.">Ik streef ernaar dat het binnen een week klaar is om te verzenden of op te halen.</span>']
	];
	return '<ol class="trap trap--staand trap-wacht trap--vast checkout-trap" style="--treden:' + stap.length + '">\n' + stap.map(function (s, i) {
		return '\t\t\t<li style="--i:' + i + '"' + (i === 0 ? ' class="is-aan is-klaar"' : i === 1 ? ' class="is-aan" aria-current="step"' : '') + '>'
			+ '<span class="trap-nr" aria-hidden="true">' + (i ? i + 1 : '✓') + '</span><span class="trap-lijn" aria-hidden="true"></span><span class="trap-schuin" aria-hidden="true"></span>'
			+ '<strong class="trap-kop">' + s[0] + '</strong><p>' + s[1] + '</p></li>';
	}).join('\n') + '\n\t\t</ol>';
}

function checkoutPage(ctx) {
	const site = ctx.site;
	const korting = site.nieuwsbriefKorting;
	// Verzenden of ophalen. Wat meestal klopt (een pakket, dus vooraf betalen), staat er al: dan verspringt de pagina niet als
	// checkout.js de prijs, wat er nog bij moet en de betaalregel voor deze wagen invult (test-regels.mjs bewaakt de zin)
	const keuze = function (waarde, naam, prijs, tekst, extra) {
		return '\t\t\t\t\t<label class="choice-card"><input type="radio" name="delivery" value="' + waarde + '"' + (extra || '') + '><span><strong>' + naam + ' <b' + prijs + '</b></strong><small' + tekst + '</small></span></label>\n';
	};
	const main = '<div class="container checkout-page">\n'
		+ '\t<p class="checkout-back"><a href="webshop.html"><span aria-hidden="true">‹</span> Verder winkelen</a></p>\n'
		+ '\t<h1 data-stil>Aanvraag afronden</h1>\n'
		+ '\t' + stappen() + '\n'
		+ '\t<p class="checkout-mist" role="status" data-mist hidden>Wat er niet meer te koop is, is uit je winkelwagen gehaald.</p>\n'
		+ '\t<div class="checkout-empty" id="checkout-empty" hidden>\n'
		+ '\t\t<p><strong>Je winkelwagen is nog leeg.</strong></p>\n'
		+ '\t\t<p><a class="btn btn-primary" href="webshop.html">Bekijk de webshop</a></p>\n'
		+ '\t</div>\n'
		+ '\t<div class="checkout-layout" id="checkout-layout">\n'
		// De bon: op een telefoon één regel die je kunt uitklappen, op een groot scherm rechts en hij loopt mee
		+ '\t\t<aside class="checkout-aside" aria-labelledby="summary-heading">\n'
		+ '\t\t\t<div class="bon checkout-bon">\n'
		+ '\t\t\t\t<h2 class="bon-kop" id="summary-heading">Jouw aanvraag</h2>\n'
		+ '\t\t\t\t<button type="button" class="bon-balk" data-toon-regels aria-expanded="false" aria-controls="checkout-uitklap">'
		+ '<span class="bon-balk-fotos" data-balk-fotos aria-hidden="true"></span>'
		+ '<span class="bon-wat"><strong data-balk-aantal></strong><small data-balk-doe>Bekijk of wijzig</small></span>'
		+ '<strong class="bon-balk-prijs" data-samen></strong></button>\n'
		+ '\t\t\t\t<div class="checkout-uitklap" id="checkout-uitklap">\n'
		+ '\t\t\t\t\t<div id="checkout-summary"></div>\n'
		+ '\t\t\t\t\t<p class="bon-wijzig"><button type="button" data-open-cart>Winkelwagen wijzigen</button></p>\n'
		+ '\t\t\t\t</div>\n'
		+ '\t\t\t</div>\n'
		+ '\t\t\t<p class="deadline-note" data-deadlines="' + h.esc(JSON.stringify(site.deadlines || [])) + '" hidden></p>\n'
		+ '\t\t</aside>\n'
		+ '\t\t<form id="checkout-form" class="checkout-form" novalidate data-thanks="bedankt.html">\n'
		+ '\t\t\t<fieldset>\n'
		+ '\t\t\t\t<legend>Hoe wil je het krijgen?</legend>\n'
		+ '\t\t\t\t<div class="choice-cards">\n'
		+ keuze('Verzenden', 'Verzenden', ' data-verzendprijs>' + h.euro(site.shipping.tarieven.pakket.prijs), ' data-verzenduitleg>Als pakket, binnen Nederland', ' checked')
		+ keuze('Ophalen', 'Ophalen', '>gratis', '>In ' + h.esc(site.pickupLocation) + ', op afspraak')
		+ '\t\t\t\t</div>\n'
		+ '\t\t\t\t<p class="checkout-betalen" role="status"><span data-betalen>Na jouw akkoord krijg je een betaalverzoek. Is je betaling binnen, dan ga ik printen.</span> Het maken duurt meestal ongeveer een week.</p>\n'
		+ '\t\t\t</fieldset>\n'
		+ '\t\t\t<fieldset>\n'
		+ '\t\t\t\t<legend>Jouw gegevens</legend>\n'
		+ '\t\t\t\t' + field({ name: 'name', label: 'Naam', autocomplete: 'name' }) + '\n'
		+ '\t\t\t\t' + field({ name: 'email', label: 'E-mailadres', type: 'email', autocomplete: 'email' }) + '\n'
		+ '\t\t\t\t' + field({ name: 'phone', label: 'Telefoonnummer', type: 'tel', autocomplete: 'tel', hint: 'Alleen om je aanvraag door te spreken, nooit voor reclame.' }) + '\n'
		+ '\t\t\t</fieldset>\n'
		+ '\t\t\t<fieldset data-address>\n'
		+ '\t\t\t\t<legend>Bezorgadres</legend>\n'
		+ '\t\t\t\t' + field({ name: 'address', label: 'Straat en huisnummer', autocomplete: 'street-address' }) + '\n'
		+ '\t\t\t\t<div class="form-row">\n'
		+ '\t\t\t\t' + field({ name: 'postcode', label: 'Postcode', autocomplete: 'postal-code', className: 'form-group-narrow', autocapitalize: 'characters' }) + '\n'
		+ '\t\t\t\t' + field({ name: 'city', label: 'Plaats', autocomplete: 'address-level2' }) + '\n'
		+ '\t\t\t\t</div>\n'
		// Jelger levert alleen in Nederland (keuzepagina, 25-10-2026): geen landkeuze, wel de controle op een Nederlandse
		// postcode (validate.js leest country). Dat verzenden alleen binnen Nederland kan, staat bij de keuze hierboven
		+ '\t\t\t\t<input type="hidden" name="country" value="Nederland">\n'
		+ '\t\t\t</fieldset>\n'
		+ '\t\t\t<fieldset>\n'
		+ '\t\t\t\t<legend>Nog iets?</legend>\n'
		+ '\t\t\t\t' + field({ name: 'notes', label: 'Opmerkingen', type: 'textarea', required: false, max: 2000,
			hint: 'Heb je het voor een bepaalde dag nodig? Zet die erbij, dan zeg ik eerlijk of het lukt. Vraag je om een eigen kleur, naam of tekst, dan maak ik het alleen voor jou: het kan niet retour en je betaalt vooraf.' }) + '\n'
		// Persoonlijke kortingscode van de nieuwsbrief: src/js/checkout.js laat de functie hem controleren (actie "korting")
		// en toont de korting in het overzicht; bij de bestelling zelf controleert de functie hem opnieuw. Dichtgeklapt: wie
		// geen code heeft, hoeft er niet naar te gaan zoeken.
		+ (korting
			? '\t\t\t\t<details class="kortingscode" data-korting-vak>\n'
				+ '\t\t\t\t\t<summary>Kortingscode invullen</summary>\n'
				+ '\t\t\t\t\t<div class="form-group">\n'
				+ '\t\t\t\t\t<label class="sr-only" for="co-kortingscode">Kortingscode</label>\n'
				+ '\t\t\t\t\t<div class="kortingscode-rij"><input type="text" id="co-kortingscode" name="kortingscode" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="20" placeholder="JD-XXXX-XXXX" aria-describedby="co-kortingscode-status">'
				+ '<button type="button" class="btn outline" data-korting-controleer>Controleer</button></div>\n'
				+ '\t\t\t\t\t<p class="kortingscode-status" id="co-kortingscode-status" role="status" hidden></p>\n'
				+ '\t\t\t\t\t</div>\n'
				+ '\t\t\t\t</details>\n'
			: '')
		+ '\t\t\t</fieldset>\n'
		// Onzichtbaar veld tegen spamrobots: is het aangevinkt, dan gooit de Supabase-functie de inzending stil weg
		+ '\t\t\t<input type="checkbox" name="botcheck" class="botcheck" tabindex="-1" autocomplete="off" aria-hidden="true">\n'
		+ '\t\t\t' + h.nieuwsbriefCheckbox('co-nieuwsbrief', korting
			? 'Dan krijg je ' + korting.procent + '% korting op je volgende bestelling. Af en toe een mail over nieuwe ontwerpen of een actie, afmelden kan altijd.'
			: '') + '\n'
		+ '\t\t\t' + h.privacyCheckbox(site, '', 'co-privacy', true) + '\n'
		+ '\t\t\t<p id="checkout-msg" class="checkout-msg" role="alert"></p>\n'
		+ '\t\t\t<p class="bon bon-samen checkout-samen"><span>Samen <small data-samen-uitleg>incl. btw</small></span> <strong data-samen></strong></p>\n'
		+ '\t\t\t' + h.verzendKnop('Aanvraag versturen', 'checkout-submit') + '\n'
		+ '\t\t\t<p class="checkout-disclaimer"><strong>Je betaalt nu niets.</strong> Ik neem meestal binnen 3 tot 4 werkdagen contact met je op.</p>\n'
		// De vragen over bestellen en de verplichte EU-kennisgeving (garantie.html); in een nieuw tabblad, zodat het formulier blijft staan
		+ '\t\t\t<p class="checkout-disclaimer checkout-garantie"><a href="webshop.html#shop-vragen-titel" target="_blank" rel="noopener">Vragen over bestellen</a> · <a href="garantie.html" target="_blank" rel="noopener">Je wettelijke garantierechten</a></p>\n'
		+ '\t\t</form>\n'
		+ '\t</div>\n'
		+ '</div>';

	return {
		path: 'afrekenen.html',
		root: '',
		name: 'checkout',
		noindex: true,
		title: 'Aanvraag afronden | ' + site.name,
		description: 'Rond je aanvraag bij ' + site.name + ' af. Je betaalt pas na persoonlijke bevestiging.',
		ogImage: ctx.images[site.defaultOgImage].og,
		main: main
	};
}

function thanksPage(ctx) {
	const site = ctx.site;
	const korting = site.nieuwsbriefKorting;
	const main = '<div class="container checkout-page thanks-page thanks-raster">\n'
		+ '\t<div class="thanks-kop">\n'
		+ '\t\t<div class="success-icon" aria-hidden="true">✓</div>\n'
		+ '\t\t<h1>Bedankt voor je aanvraag!</h1>\n'
		+ '\t\t<p class="thanks-intro">Je aanvraag is bij mij binnengekomen. <span id="thanks-number" hidden></span></p>\n'
		+ '\t</div>\n'
		// Eerst wat je hebt aangevraagd, dan pas wat er nu gebeurt (25-12-2026)
		+ '\t<section class="bon thanks-order" id="thanks-order" aria-labelledby="thanks-heading" hidden>\n'
		+ '\t\t<h2 class="bon-kop" id="thanks-heading">Dit heb je aangevraagd</h2>\n'
		+ '\t\t<div id="thanks-lines"></div>\n'
		+ '\t\t<p class="bon-noot thanks-opmerking" id="thanks-opmerking" hidden><strong>Jouw opmerking:</strong> <span></span></p>\n'
		+ '\t</section>\n'
		+ '\t<section class="thanks-verder" aria-labelledby="thanks-verder">\n'
		+ '\t\t<h2 id="thanks-verder">Zo gaat het verder</h2>\n'
		+ '\t\t' + vervolg(site) + '\n'
		+ '\t</section>\n'
		// Aanmelden voor de nieuwsbrief. Stond het vinkje bij afrekenen al aan, dan vervangt checkout.js dit door een
		// verwijzing naar de bevestigingsknop in de mail.
		+ '\t<section class="thanks-newsletter" id="thanks-newsletter" aria-labelledby="thanks-newsletter-heading">\n'
		+ '\t\t<h2 id="thanks-newsletter-heading">Als eerste horen over nieuwe ontwerpen?</h2>\n'
		+ '\t\t<p id="thanks-newsletter-text">Laat je e-mailadres achter. Je krijgt alleen een mail over nieuwe ontwerpen of een actie. Afmelden kan altijd.</p>\n'
		+ '\t\t' + h.nieuwsbriefForm('bedankt', '') + '\n'
		// Korting op je volgende bestelling (shop.json > nieuwsbriefKorting): na het bevestigen van de aanmelding maakt de
		// functie een persoonlijke code en mailt die. checkout.js toont dit blok alleen na een bestelling zonder code.
		+ (korting
			? '\t\t<p class="thanks-korting-voorwaarden" id="thanks-korting" data-procent="' + korting.procent + '" hidden>Na het bevestigen krijg je per mail een persoonlijke code. Hij geldt ' + korting.maanden + ' maanden, één keer, met je e-mailadres, voor de producten (niet de verzendkosten) en niet voor producten die al voordeliger zijn, zoals een set.</p>\n'
			: '')
		+ '\t</section>\n'
		+ '\t<p class="thanks-actions"><a class="btn btn-primary" href="webshop.html">Verder kijken in de webshop</a> <a class="btn outline" href="' + h.esc(site.instagram) + '" target="_blank" rel="noopener noreferrer">Volg op Instagram</a></p>\n'
		+ '</div>';

	return {
		path: 'bedankt.html',
		root: '',
		name: 'thanks',
		noindex: true,
		title: 'Bedankt voor je aanvraag | ' + site.name,
		description: 'Bedankt voor je aanvraag bij ' + site.name + '. Ik neem zo snel mogelijk persoonlijk contact met je op.',
		ogImage: ctx.images[site.defaultOgImage].og,
		main: main
	};
}

module.exports = { checkoutPage: checkoutPage, thanksPage: thanksPage };
