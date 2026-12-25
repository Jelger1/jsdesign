// afrekenen.html en bedankt.html. De inhoud van de winkelwagen vult de browser in (src/js/checkout.js).
// bedankt.html is een eigen pagina, zodat je in Google Ads/Analytics een conversie op die URL kunt meten.
const h = require('./helpers');

function field(opts) {
	const id = 'co-' + opts.name;
	const required = opts.required !== false;
	const control = opts.type === 'textarea'
		? '<textarea id="' + id + '" name="' + opts.name + '" rows="3"' + (opts.placeholder ? ' placeholder="' + h.esc(opts.placeholder) + '"' : '') + (opts.hint ? ' aria-describedby="' + id + '-hint"' : '') + '></textarea>'
		: '<input type="' + (opts.type || 'text') + '" id="' + id + '" name="' + opts.name + '"'
			+ (required ? ' required' : '')
			+ (opts.autocomplete ? ' autocomplete="' + opts.autocomplete + '"' : '')
			+ (opts.inputmode ? ' inputmode="' + opts.inputmode + '"' : '')
			+ (opts.autocapitalize ? ' autocapitalize="' + opts.autocapitalize + '"' : '')
			+ (opts.placeholder ? ' placeholder="' + h.esc(opts.placeholder) + '"' : '')
			+ ' aria-describedby="' + id + '-error">';
	return '<div class="form-group' + (opts.className ? ' ' + opts.className : '') + '">\n'
		+ '\t\t\t\t\t<label for="' + id + '">' + h.esc(opts.label) + (required ? ' <span aria-hidden="true">*</span>' : ' <span class="optional">(optioneel)</span>') + '</label>\n'
		+ '\t\t\t\t\t' + control + '\n'
		+ (opts.hint ? '\t\t\t\t\t<p class="checkout-land" id="' + id + '-hint">' + h.esc(opts.hint) + '</p>\n' : '')
		+ '\t\t\t\t\t<p class="field-error" id="' + id + '-error" hidden></p>\n'
		+ '\t\t\t\t</div>';
}

const STEPS = [
	['Aanvraag versturen', 'Je vult je gegevens in. Je betaalt nu nog niets.'],
	['Persoonlijk contact', 'Ik neem contact op over kleur, details en levering.'],
	['Betalen & printen', 'Pas na jouw akkoord ga ik printen. Je betaalt bij het ophalen; bij verzenden en maatwerk betaal je vooraf.']
];

// De drie stappen als kleine trap, in de taal van de werkwijze (pijler.css > .trap), maar stil (.trap--vast, trap.js
// laat hem met rust): wat gedaan is en de stap waar je nu bent, staan massief; wat nog komt, is een stippeltekening
// (.trap-wacht zonder .is-aan). Geen drie gelijke kaarten op een rij.
function steps(active) {
	return '<ol class="trap trap-wacht trap--vast checkout-trap" style="--treden:' + STEPS.length + '">\n' + STEPS.map(function (step, i) {
		return '\t\t<li style="--i:' + i + '"' + (i === active ? ' class="is-aan" aria-current="step"' : (i < active ? ' class="is-aan is-klaar"' : '')) + '>'
			+ '<span class="trap-nr" aria-hidden="true">' + (i < active ? '✓' : i + 1) + '</span><span class="trap-lijn" aria-hidden="true"></span><span class="trap-schuin" aria-hidden="true"></span>'
			+ '<strong class="trap-kop">' + (i < active ? '<span class="sr-only">Gedaan: </span>' : '') + h.esc(step[0]) + '</strong><p>' + h.esc(step[1]) + '</p></li>';
	}).join('\n') + '\n\t</ol>';
}

// Verzendkosten voor het overzicht bij afrekenen (src/js/checkout.js): de tarieven uit shop.json > shipping.tarieven en
// per product het tarief (brievenbus voor de types die erbij staan, anders pakket)
function verzendData(ctx) {
	const tarieven = (ctx.site.shipping && ctx.site.shipping.tarieven) || {};
	const labels = {};
	ctx.products.forEach(function (p) {
		const k = h.verzendTarief(ctx.site, p);
		if (k !== 'pakket') labels[p.id] = k;
	});
	const prijzen = {};
	Object.keys(tarieven).forEach(function (t) { prijzen[t] = { prijs: tarieven[t].prijs, label: tarieven[t].label }; });
	return { tarieven: prijzen, standaard: 'pakket', labels: labels };
}

function checkoutPage(ctx) {
	const site = ctx.site;
	const korting = site.nieuwsbriefKorting;
	const main = '<div class="container checkout-page">\n'
		+ '\t<p class="checkout-back"><a href="webshop.html">← Verder winkelen</a></p>\n'
		+ '\t<h1>Aanvraag afronden</h1>\n'
		+ '\t' + steps(0) + '\n'
		+ '\t<p class="checkout-verzend checkout-mist" role="status" data-mist hidden>Wat er niet meer te koop is, is uit je winkelwagen gehaald.</p>\n'
		+ '\t<div class="checkout-empty" id="checkout-empty" hidden>\n'
		+ '\t\t<p><strong>Je winkelwagen is nog leeg.</strong></p>\n'
		+ '\t\t<p><a class="btn btn-primary" href="webshop.html">Bekijk de webshop</a></p>\n'
		+ '\t</div>\n'
		+ '\t<div class="checkout-layout" id="checkout-layout">\n'
		+ '\t\t<form id="checkout-form" class="checkout-form" novalidate data-thanks="bedankt.html" data-verzend-minimum="' + (site.shipping.minimum || 0) + '" data-verzend="' + h.esc(JSON.stringify(verzendData(ctx))) + '">\n'
		+ '\t\t\t<fieldset>\n'
		+ '\t\t\t\t<legend>Jouw gegevens</legend>\n'
		+ '\t\t\t\t' + field({ name: 'name', label: 'Naam', autocomplete: 'name', placeholder: 'Je volledige naam' }) + '\n'
		+ '\t\t\t\t' + field({ name: 'email', label: 'E-mailadres', type: 'email', autocomplete: 'email', placeholder: 'je@email.nl' }) + '\n'
		+ '\t\t\t\t' + field({ name: 'phone', label: 'Telefoonnummer', type: 'tel', autocomplete: 'tel', placeholder: '06 12345678' }) + '\n'
		+ '\t\t\t</fieldset>\n'
		+ '\t\t\t<fieldset>\n'
		+ '\t\t\t\t<legend>Levering</legend>\n'
		+ '\t\t\t\t<div class="choice-cards" role="radiogroup" aria-label="Hoe wil je het ontvangen?">\n'
		+ '\t\t\t\t\t<label class="choice-card"><input type="radio" name="delivery" value="Verzenden" checked><span><strong>Verzenden</strong><small>' + h.esc(site.delivery.shipping) + '</small></span></label>\n'
		+ '\t\t\t\t\t<label class="choice-card"><input type="radio" name="delivery" value="Ophalen"><span><strong>Zelf ophalen in ' + h.esc(site.pickupLocation) + '</strong><small>Bij elk bedrag, zonder verzendkosten. Adres en moment spreken we samen af.</small></span></label>\n'
		+ '\t\t\t\t</div>\n'
		// Onder het minimum voor verzenden (src/js/checkout.js): wat er nog bij moet, of zelf ophalen
		+ '\t\t\t\t<p class="checkout-verzend" data-verzend-melding role="status" hidden></p>\n'
		+ '\t\t\t</fieldset>\n'
		+ '\t\t\t<fieldset data-address>\n'
		+ '\t\t\t\t<legend>Bezorgadres</legend>\n'
		+ '\t\t\t\t' + field({ name: 'address', label: 'Straat en huisnummer', autocomplete: 'street-address', placeholder: 'Straat 12' }) + '\n'
		+ '\t\t\t\t<div class="form-row">\n'
		+ '\t\t\t\t' + field({ name: 'postcode', label: 'Postcode', autocomplete: 'postal-code', placeholder: '1234 AB', className: 'form-group-narrow', autocapitalize: 'characters' }) + '\n'
		+ '\t\t\t\t' + field({ name: 'city', label: 'Plaats', autocomplete: 'address-level2', placeholder: 'Woonplaats' }) + '\n'
		+ '\t\t\t\t</div>\n'
		// Jelger levert alleen in Nederland (keuzepagina, 25-10-2026): geen landkeuze, wel de controle op een Nederlandse
		// postcode (validate.js leest country)
		+ '\t\t\t\t<input type="hidden" name="country" value="Nederland">\n'
		+ '\t\t\t\t<p class="checkout-land">Ik lever alleen in Nederland. Zelf ophalen in Kerkrade kan ook.</p>\n'
		+ '\t\t\t</fieldset>\n'
		+ '\t\t\t<fieldset>\n'
		+ '\t\t\t\t<legend>Wensen</legend>\n'
		+ '\t\t\t\t' + field({ name: 'notes', label: 'Opmerkingen', type: 'textarea', required: false, placeholder: 'Gewenste kleur, eigen naam, bijzonderheden...',
			hint: 'Vraag je om een eigen kleur, naam of tekst? Dan maak ik het alleen voor jou: het kan niet retour en je betaalt vooraf.' }) + '\n'
		// Persoonlijke kortingscode van de nieuwsbrief: src/js/checkout.js laat de functie hem controleren (actie "korting")
		// en toont de korting in het overzicht; bij de bestelling zelf controleert de functie hem opnieuw
		+ (korting
			? '\t\t\t\t<div class="form-group kortingscode">\n'
				+ '\t\t\t\t\t<label for="co-kortingscode">Kortingscode <span class="optional">(optioneel)</span></label>\n'
				+ '\t\t\t\t\t<div class="kortingscode-rij"><input type="text" id="co-kortingscode" name="kortingscode" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="20" placeholder="JD-XXXX-XXXX" aria-describedby="co-kortingscode-status">'
				+ '<button type="button" class="btn outline" data-korting-controleer>Controleer</button></div>\n'
				+ '\t\t\t\t\t<p class="kortingscode-status" id="co-kortingscode-status" role="status" hidden></p>\n'
				+ '\t\t\t\t</div>\n'
			: '')
		+ '\t\t\t</fieldset>\n'
		// Onzichtbaar veld tegen spamrobots: is het aangevinkt, dan gooit de Supabase-functie de inzending stil weg
		+ '\t\t\t<input type="checkbox" name="botcheck" class="botcheck" tabindex="-1" autocomplete="off" aria-hidden="true">\n'
		+ '\t\t\t' + h.nieuwsbriefCheckbox('co-nieuwsbrief', korting
			? 'Houd me op de hoogte van nieuwe ontwerpen en geef me ' + korting.procent + '% korting op mijn volgende bestelling (af en toe een mail, afmelden kan altijd)'
			: '') + '\n'
		+ '\t\t\t' + h.privacyCheckbox(site, '', 'co-privacy', true) + '\n'
		+ '\t\t\t<p id="checkout-msg" class="checkout-msg" role="alert"></p>\n'
		+ '\t\t\t<button type="submit" id="checkout-submit" class="btn btn-primary btn-block">Aanvraag versturen</button>\n'
		+ '\t\t\t<p class="checkout-disclaimer">Het totaal is inclusief btw en verzendkosten. Dit is een aanvraag: je betaalt pas na bevestiging.</p>\n'
		// De verplichte EU-kennisgeving (garantie.html); in een nieuw tabblad, zodat het formulier blijft staan
		+ '\t\t\t<p class="checkout-disclaimer checkout-garantie"><a href="garantie.html" target="_blank" rel="noopener">Je wettelijke garantierechten</a></p>\n'
		+ '\t\t</form>\n'
		+ '\t\t<aside class="checkout-aside" aria-labelledby="summary-heading">\n'
		+ '\t\t\t<h2 id="summary-heading">Jouw aanvraag</h2>\n'
		// Telefoon (10-12-2026): de regels zijn ingeklapt, het totaal blijft staan; zo begint het invullen een scherm eerder
		+ '\t\t\t<button type="button" class="checkout-toon-regels" data-toon-regels aria-expanded="false" aria-controls="checkout-summary">Toon je artikelen</button>\n'
		+ '\t\t\t<div id="checkout-summary" class="checkout-lines"></div>\n'
		+ '\t\t\t<button type="button" class="btn-text" data-open-cart>Winkelwagen wijzigen</button>\n'
		+ '\t\t\t<p class="deadline-note" data-deadlines="' + h.esc(JSON.stringify(site.deadlines || [])) + '" hidden></p>\n'
		+ '\t\t\t<ul class="pdp-usps">\n'
		+ site.productUsps.map(function (usp) { return '\t\t\t\t<li>' + h.esc(usp) + '</li>'; }).join('\n') + '\n'
		+ '\t\t\t</ul>\n'
		+ '\t\t</aside>\n'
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
	const main = '<div class="container checkout-page thanks-page">\n'
		+ '\t<div class="success-icon" aria-hidden="true">✓</div>\n'
		+ '\t<h1>Bedankt voor je aanvraag!</h1>\n'
		+ '\t<p class="thanks-intro">Je aanvraag is bij mij binnengekomen. Ik neem meestal binnen 3 tot 4 werkdagen <strong>persoonlijk contact</strong> met je op om <span id="thanks-waarover" data-ophalen="de details en het ophaalmoment">kleur, details en verzending</span> door te spreken.</p>\n'
		+ '\t<p class="thanks-intro" id="thanks-number" hidden></p>\n'
		// Eerst wat je hebt aangevraagd, dan pas wat er nu gebeurt (25-12-2026)
		+ '\t<section class="checkout-aside thanks-order" id="thanks-order" aria-labelledby="thanks-heading" hidden>\n'
		+ '\t\t<h2 id="thanks-heading">Dit heb je aangevraagd</h2>\n'
		+ '\t\t<div id="thanks-lines" class="checkout-lines"></div>\n'
		+ '\t</section>\n'
		+ '\t' + steps(1) + '\n'
		// Aanmelden voor de nieuwsbrief. Stond het vinkje bij afrekenen al aan, dan vervangt checkout.js dit door een
		// verwijzing naar de bevestigingsknop in de mail.
		+ '\t<section class="thanks-newsletter" id="thanks-newsletter" aria-labelledby="thanks-newsletter-heading">\n'
		+ '\t\t<h2 id="thanks-newsletter-heading">Als eerste horen over nieuwe ontwerpen?</h2>\n'
		+ '\t\t<p id="thanks-newsletter-text">Laat je e-mailadres achter. Je krijgt alleen een mail als er iets nieuws is, en afmelden kan altijd.</p>\n'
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
