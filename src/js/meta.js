// Meta-pixel: zet de meetmomenten van de site (track() in util.js) om naar standaardgebeurtenissen van Meta, zodat
// Meta advertenties kan sturen op productbezoek, winkelwagen en aanvragen. Alleen wat GA4 ook krijgt: product, prijs,
// aantal, bedrag en het soort aanvraag; nooit de inhoud van wat iemand typt.
//
// Vóór een keuze in de cookiemelding blijft alles in deze pagina (wachtrij, alleen in het geheugen). consent.js roept
// startMeta() aan zodra de pixel mag laden (toestemming voor marketing); dan gaat de wachtrij alsnog weg, net zoals
// Tag Manager de dataLayer van vóór de toestemming nog verwerkt. Zonder toestemming verdwijnt de wachtrij met de pagina.

const NAMEN = {
	view_item: 'ViewContent', // een productpagina
	add_to_cart: 'AddToCart', // in de winkelwagen
	begin_checkout: 'InitiateCheckout', // naar afrekenen
	generate_lead: 'Lead' // bestelling (aanvraag), contactformulier, websitecheck, maatwerk- of printaanvraag
};
const MAX_WACHTRIJ = 20;
const pixel = document.documentElement.dataset.meta || '';
const wachtrij = [];
let actief = false;

// Het nummer uit de productfeed als dat meekomt (regels.js > feedId), anders het product zelf
function nummer(item) { return String(item.feed_id || item.item_id); }

function omzetten(event, params) {
	const naam = NAMEN[event];
	if (!naam) return null;
	const p = params || {};
	const e = p.ecommerce || {};
	const items = (e.items || []).filter(function (item) { return item && item.item_id; });
	const data = {};
	if (items.length) {
		data.content_type = 'product';
		data.content_ids = items.map(nummer);
		data.contents = items.map(function (item) { return { id: nummer(item), quantity: item.quantity || 1, item_price: item.price }; });
		if (items.length === 1 && items[0].item_name) data.content_name = items[0].item_name;
		if (naam === 'InitiateCheckout') data.num_items = items.reduce(function (n, item) { return n + (item.quantity || 1); }, 0);
	} else if (p.item_id) {
		data.content_type = 'product';
		data.content_ids = [String(p.item_id)];
	}
	if (typeof e.value === 'number') { data.value = e.value; data.currency = e.currency || 'EUR'; }
	if (naam === 'Lead') data.content_category = p.lead_type || (e.transaction_id ? 'bestelling' : 'aanvraag');
	return [naam, data];
}

function verstuur(gebeurtenis) { window.fbq('track', gebeurtenis[0], gebeurtenis[1]); }

export function metaGebeurtenis(event, params) {
	if (!pixel) return; // geen pixel ingesteld (of de preview)
	const gebeurtenis = omzetten(event, params);
	if (!gebeurtenis) return;
	if (actief && window.fbq) verstuur(gebeurtenis);
	else if (!actief && wachtrij.length < MAX_WACHTRIJ) wachtrij.push(gebeurtenis);
}

// Aangeroepen door consent.js, direct na init en PageView van de pixel
export function startMeta() {
	actief = true;
	wachtrij.splice(0).forEach(verstuur);
}
