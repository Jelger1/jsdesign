// Content-Security-Policy per pagina, als <meta> direct na de charset: GitHub Pages kan geen headers meesturen.
// Scripts mogen alleen komen van de site zelf, van Google Tag Manager (de container heeft alleen de Google-tag voor
// GA4, geen eigen HTML of JavaScript), van Meta (de pixel, die src/js/consent.js pas na toestemming voor marketing
// laadt: fbevents.js en de instellingen van de pixel, allebei van connect.facebook.net) en de inline scripts die
// build.js zelf op de pagina zet, elk met zijn hash. Een
// script dat iemand weet in te voegen, draait dus niet. Verder: geen plug-ins, geen andere <base>, formulieren alleen
// naar de site zelf (plus het meetadres van Meta, zie FORMULIERDOELEN), en alles via https.
// Bewust niet: connect-src, img-src en style-src (de metingen van Google, de chat, de uploads en de inline stijlen
// blijven zo werken; scripts zijn de echte deur) en frame-ancestors (werkt niet in een meta-tag).
// Verandert een inline script, dan verandert de hash vanzelf mee. Komt er een nieuwe externe scriptbron bij (een
// andere tag in Tag Manager, een widget), dan moet die hieronder bij BRONNEN, anders blokkeert de browser hem.
const crypto = require('crypto');

const BRONNEN = ['https://*.googletagmanager.com', 'https://connect.facebook.net'];
// Is een meting te lang voor een gewoon adres (op pagina's met veel productgegevens), dan stuurt de Meta-pixel hem als
// formulier naar www.facebook.com/tr/. Alleen dat ene pad mag; zonder deze regel valt de paginaweergave daar weg.
const FORMULIERDOELEN = ['https://www.facebook.com/tr/'];

module.exports = function csp(html) {
	const hashes = [];
	html.replace(/<script\b([^>]*)>([\s\S]*?)<\/script>/g, function (heel, attrs, inhoud) {
		if (/\ssrc=/.test(attrs)) return heel; // een bestand: valt onder 'self' of BRONNEN
		const type = (/\stype="([^"]*)"/.exec(attrs) || [])[1] || '';
		if (/json/.test(type)) return heel; // gegevens (JSON-LD, de ankerkaart), geen code
		const hash = "'sha256-" + crypto.createHash('sha256').update(inhoud, 'utf8').digest('base64') + "'";
		if (hashes.indexOf(hash) === -1) hashes.push(hash);
		return heel;
	});
	const beleid = [
		"script-src 'self' " + hashes.concat(BRONNEN).join(' '),
		"object-src 'none'",
		"base-uri 'self'",
		"form-action 'self' " + FORMULIERDOELEN.join(' '),
		'upgrade-insecure-requests'
	].join('; ');
	return html.replace('<meta charset="utf-8">', '<meta charset="utf-8">\n\t<meta http-equiv="Content-Security-Policy" content="' + beleid + '">');
};
