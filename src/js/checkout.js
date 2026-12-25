// afrekenen.html: overzicht van de winkelwagen, validatie en het versturen van de aanvraag naar de
// Supabase-functie "formulier", die de prijzen narekent, de bestelling opslaat en beide mails verstuurt.
// Na succes gaat de bezoeker naar bedankt.html; de bestelling reist mee via sessionStorage.
import * as cart from './cart.js';
import { esc, euro, verstuur, track, trackItems } from './util.js';
import { validateForm, watchForm } from './validate.js';
import { betaalUitleg } from './regels.js';

export const LAST_ORDER_KEY = 'js3d-last-order';
const root = document.body.dataset.root || '';

// Regels als HTML; wordt ook op de bedanktpagina gebruikt.
// total: het totaal van de regels; korting: { code, procent, bedrag } van de functie, dan staat het totaal na korting eronder.
// verzending: { label, bedrag } (afrekenen en bedankt): dan staat er een verzendregel en is het totaal inclusief verzending.
// voordeel: { bedrag, uitleg } van de setprijs (cart.voordeel(), bundel.js); total is dan al het bedrag ná dat voordeel.
// betalen: hoe je deze bestelling betaalt (betaalUitleg, regels.js).
export function linesHtml(lines, total, korting, verzending, voordeel, betalen) {
	return '<ul class="checkout-line-list">' + lines.map(function (line) {
		return '<li class="checkout-line">'
			+ '<img src="' + root + esc(line.image) + '" alt="" width="56" height="70" loading="lazy">'
			+ '<div><strong>' + esc(line.name) + '</strong>'
			+ (line.label ? '<span>' + esc(line.label) + '</span>' : '')
			+ '<span>Aantal: ' + line.qty + '</span></div>'
			+ '<span class="checkout-line-price">' + euro(line.lineTotal) + '</span>'
			+ '</li>';
	}).join('') + '</ul>'
		+ (voordeel && voordeel.bedrag ? '<div class="checkout-item checkout-item-korting"><span>' + esc(voordeel.uitleg) + '</span><span>−' + euro(voordeel.bedrag) + '</span></div>' : '')
		+ (korting
			? '<div class="checkout-item"><span>Subtotaal</span><span>' + euro(total) + '</span></div>'
				+ '<div class="checkout-item checkout-item-korting"><span>Korting ' + korting.procent + '% (' + esc(korting.code) + ')</span><span>−' + euro(korting.bedrag) + '</span></div>'
			: '')
		+ (verzending && !korting ? '<div class="checkout-item"><span>Producten</span><span>' + euro(total) + '</span></div>' : '')
		+ (verzending ? '<div class="checkout-item checkout-item-verzending"><span>' + esc(verzending.label) + '</span><span>' + (verzending.bedrag ? euro(verzending.bedrag) : 'gratis') + '</span></div>' : '')
		+ '<div class="checkout-item checkout-item-total"><strong>Totaal</strong><strong>' + euro(Math.round(((korting ? total - korting.bedrag : total) + (verzending ? verzending.bedrag : 0)) * 100) / 100) + '</strong></div>'
		+ (verzending && verzending.bedrag ? '<p class="checkout-item-noot">Het definitieve bedrag hoor je van mij voordat je betaalt.</p>' : '')
		+ (betalen ? '<p class="checkout-betalen"><strong>Zo betaal je</strong> ' + esc(betalen) + '</p>' : '');
}

// Verzendkosten volgens shop.json > shipping.tarieven (via data-verzend op het formulier): alleen producten die door de
// brievenbus passen, zoals sleutelhangers, gaan als brievenbuspakje; anders is het een pakket. Ophalen is gratis.
export function verzendKosten(lines, levering, data) {
	if (!data || !data.tarieven || !lines.length) return null;
	if (levering === 'Ophalen') return { label: 'Zelf ophalen in Kerkrade', bedrag: 0 };
	const alleBrievenbus = lines.every(function (line) { return data.labels[line.id] === 'brievenbus'; });
	const tarief = data.tarieven[alleBrievenbus ? 'brievenbus' : data.standaard] || data.tarieven[data.standaard];
	return tarief ? { label: 'Verzenden (' + tarief.label.toLowerCase() + ')', bedrag: tarief.prijs } : null;
}

// De regels zoals de functie ze narekent (alleen id, variant, aantal en een eventuele tekst)
function regelsVoorFunctie(lines) {
	return lines.map(function (line) { return { id: line.id, variant: line.variant, aantal: line.qty, tekst: line.text || '' }; });
}

export function initCheckout() {
	const form = document.getElementById('checkout-form');
	if (!form) return;
	const layout = document.getElementById('checkout-layout');
	const empty = document.getElementById('checkout-empty');
	const summary = document.getElementById('checkout-summary');
	const message = document.getElementById('checkout-msg');
	const submitBtn = document.getElementById('checkout-submit');
	const SUBMIT_LABEL = submitBtn.textContent;
	let sending = false;

	// Kortingscode: de functie controleert hem (bestaat, hoort bij dit e-mailadres, niet verlopen of gebruikt) en rekent
	// de korting uit over de producten waarvoor hij geldt. "korting" hoort bij precies deze code, dit adres en deze wagen.
	const codeVeld = form.elements.kortingscode;
	const codeStatus = document.getElementById('co-kortingscode-status');
	let korting = null;
	let controleVoor = '';
	function sleutel() {
		return [codeVeld ? codeVeld.value.trim().toUpperCase() : '', form.elements.email.value.trim().toLowerCase(), JSON.stringify(regelsVoorFunctie(cart.orderLines()))].join('|');
	}
	function toonStatus(tekst, soort) {
		if (!codeStatus) return;
		codeStatus.textContent = tekst;
		codeStatus.className = 'kortingscode-status' + (soort ? ' is-' + soort : '');
		codeStatus.hidden = !tekst;
		if (codeVeld) codeVeld.setAttribute('aria-invalid', soort === 'fout' ? 'true' : 'false');
	}
	function controleerCode() {
		if (!codeVeld) return;
		const nu = sleutel();
		if (nu === controleVoor) return;
		controleVoor = nu;
		korting = null;
		render();
		const code = codeVeld.value.trim();
		if (!code) { toonStatus('', ''); return; }
		if (!form.elements.email.value.trim()) { toonStatus('Vul eerst je e-mailadres in: de code hoort bij het adres waarmee je je aanmeldde.', 'fout'); controleVoor = ''; return; }
		if (!cart.count()) return;
		toonStatus('Code controleren…', '');
		verstuur({ actie: 'korting', code: code, email: form.elements.email.value.trim(), regels: regelsVoorFunctie(cart.orderLines()) }).then(function (a) {
			if (sleutel() !== nu) return; // intussen veranderd: de nieuwe controle telt
			korting = { code: a.code, procent: a.procent, bedrag: a.bedrag };
			codeVeld.value = a.code;
			controleVoor = sleutel();
			toonStatus('✓ ' + a.procent + '% korting: −' + euro(a.bedrag) + (a.uitgesloten && a.uitgesloten.length ? '. Niet op ' + a.uitgesloten.join(', ') + ', die zijn al voordeliger.' : '.'), 'ok');
			render();
		}).catch(function (error) {
			if (sleutel() !== nu) return;
			toonStatus(error.message, 'fout');
		});
	}

	// Staat er iets bij Opmerkingen, dan zegt "Zo betaal je" ook wat er geldt voor een eigen kleur of naam
	function metOpmerking() { return Boolean(form.elements.notes.value.trim()); }
	let hadOpmerking = metOpmerking();
	form.elements.notes.addEventListener('input', function () {
		if (metOpmerking() !== hadOpmerking) render();
	});

	let verzendData = null;
	try { verzendData = JSON.parse(form.dataset.verzend || 'null'); } catch (e) { verzendData = null; }
	const mist = document.querySelector('[data-mist]'); // "Wat er niet meer te koop is, is uit je winkelwagen gehaald"
	function render() {
		if (sending) return; // tijdens het versturen wordt de wagen geleegd; laat de pagina dan met rust
		hadOpmerking = metOpmerking();
		const lines = cart.getLines();
		layout.hidden = lines.length === 0;
		if (mist && cart.mist()) { mist.hidden = false; cart.mistGezien(); }
		empty.hidden = lines.length !== 0;
		summary.innerHTML = linesHtml(lines, cart.total(), korting, verzendKosten(lines, form.elements.delivery.value, verzendData), cart.voordeel(), betaalUitleg(lines, form.elements.delivery.value, metOpmerking()));
		toonRegelsLabel();
	}

	// Telefoon: de regels van het overzicht in- en uitklappen (checkout.css verbergt ze tot je erop tikt)
	const toonRegels = document.querySelector('[data-toon-regels]');
	const aside = toonRegels && toonRegels.closest('.checkout-aside');
	function toonRegelsLabel() {
		if (!toonRegels) return;
		const open = aside.classList.contains('toont-regels');
		const n = cart.count();
		toonRegels.textContent = open ? 'Verberg je artikelen' : 'Toon je ' + (n === 1 ? 'artikel' : n + ' artikelen');
		toonRegels.setAttribute('aria-expanded', String(open));
	}
	if (toonRegels) {
		toonRegels.addEventListener('click', function () {
			aside.classList.toggle('toont-regels');
			toonRegelsLabel();
		});
	}

	cart.subscribe(render);
	render();
	watchForm(form);

	if (codeVeld) {
		form.querySelector('[data-korting-controleer]').addEventListener('click', function () { controleVoor = ''; controleerCode(); });
		// Enter in het codeveld controleert de code in plaats van de bestelling te versturen
		codeVeld.addEventListener('keydown', function (event) { if (event.key === 'Enter') { event.preventDefault(); controleVoor = ''; controleerCode(); } });
		codeVeld.addEventListener('change', controleerCode);
		form.elements.email.addEventListener('change', function () { if (codeVeld.value.trim()) controleerCode(); });
		cart.subscribe(function () { if (codeVeld.value.trim() && !sending) controleerCode(); });
	}

	// Wie komt ophalen hoeft geen adres in te vullen. Een uitgeschakeld fieldset telt niet mee bij validatie en verzenden.
	const addressFields = form.querySelector('[data-address]');
	function syncAddress() {
		const pickup = form.elements.delivery.value === 'Ophalen';
		addressFields.hidden = pickup;
		addressFields.disabled = pickup;
	}
	function syncDelivery() {
		syncAddress();
		syncMinimum();
		render();
	}

	// Verzenden kan vanaf een minimumbedrag aan producten (shop.json > shipping.minimum); zelf ophalen kan altijd.
	// Onder het minimum staat bij "Verzenden" wat er nog bij moet; versturen kan dan alleen met "Zelf ophalen".
	const MINIMUM = Number(form.dataset.verzendMinimum) || 0;
	const verzendMelding = form.querySelector('[data-verzend-melding]');
	function tekortVoorVerzenden() {
		return form.elements.delivery.value === 'Verzenden' ? Math.max(0, Math.round((MINIMUM - cart.total()) * 100) / 100) : 0;
	}
	// Onder het minimum kan Verzenden niet: die keuze staat dan uit en Ophalen staat aan, met erbij wat er nog bij moet
	// (27-11-2026; eerder stond Verzenden aan en kwam de weigering pas na het invullen van het adres).
	// Komt er genoeg bij, dan gaat de keuze vanzelf terug naar Verzenden, tenzij je zelf voor Ophalen koos.
	const verzendKeuze = form.querySelector('input[name="delivery"][value="Verzenden"]');
	const ophaalKeuze = form.querySelector('input[name="delivery"][value="Ophalen"]');
	let vanzelfOphalen = false;
	function syncMinimum() {
		const tekort = MINIMUM ? Math.max(0, Math.round((MINIMUM - cart.total()) * 100) / 100) : 0;
		verzendKeuze.disabled = tekort > 0;
		if (tekort > 0 && verzendKeuze.checked) { ophaalKeuze.checked = true; vanzelfOphalen = true; syncAddress(); render(); }
		else if (!tekort && vanzelfOphalen) { verzendKeuze.checked = true; vanzelfOphalen = false; syncAddress(); render(); }
		verzendMelding.hidden = !tekort;
		if (tekort) verzendMelding.textContent = 'Verzenden kan bij een bestelling vanaf ' + euro(MINIMUM) + '. Voeg nog ' + euro(tekort) + ' toe, of haal je bestelling op in Kerkrade: dat kan bij elk bedrag.';
	}
	cart.subscribe(syncMinimum);
	form.addEventListener('change', function (event) {
		if (event.target.name !== 'delivery') return;
		vanzelfOphalen = false; // nu koos je zelf
		// Een oude melding over het minimum hoort niet meer bij de nieuwe keuze
		if (message.classList.contains('checkout-msg-error')) { message.textContent = ''; message.className = 'checkout-msg'; }
		syncDelivery();
	});
	syncDelivery();
	// Terug via de terugknop of na herladen zet de browser de velden pas na dit script terug: dan alles opnieuw gelijk
	// zetten. Kom je terug van de bedanktpagina, dan is de aanvraag weg en begint de pagina opnieuw.
	window.addEventListener('pageshow', function (event) {
		if (event.persisted && sending) { location.reload(); return; }
		syncDelivery();
	});

	if (cart.count() > 0) {
		track('begin_checkout', { ecommerce: { currency: 'EUR', value: cart.total(), items: trackItems(cart.orderLines()) } });
	}

	form.addEventListener('submit', function (event) {
		event.preventDefault();
		if (sending || cart.count() === 0) return;
		if (tekortVoorVerzenden()) {
			message.textContent = 'Verzenden kan vanaf ' + euro(MINIMUM) + ' aan producten. Voeg nog iets toe, of kies Zelf ophalen.';
			message.className = 'checkout-msg checkout-msg-error';
			form.querySelector('input[name="delivery"]:checked').focus();
			return;
		}
		if (!validateForm(form)) {
			message.textContent = 'Nog niet alles is goed ingevuld. Kijk even bij de gemarkeerde velden.';
			message.className = 'checkout-msg checkout-msg-error';
			return;
		}

		const values = {};
		new FormData(form).forEach(function (value, key) { values[key] = String(value).trim(); });
		const lines = cart.getLines();
		const total = cart.total();
		const voordeel = cart.voordeel();
		// Wat er besteld wordt: losse kerstornamenten samengevoegd tot de setproducten (bundel.js); de functie rekent die na
		const regels = cart.orderLines();

		sending = true;
		submitBtn.disabled = true;
		submitBtn.textContent = 'Verzenden...';
		message.textContent = '';
		message.className = 'checkout-msg';

		// Alleen wat nodig is: de functie zoekt naam en prijs zelf op in de catalogus van de site
		verstuur({
			soort: 'bestelling',
			naam: values.name,
			email: values.email,
			telefoon: values.phone,
			nieuwsbrief: values.nieuwsbrief === 'ja',
			akkoord: Boolean(values.privacy),
			botcheck: form.elements.botcheck.checked,
			bestelling: {
				levering: values.delivery,
				adres: values.address,
				postcode: values.postcode,
				plaats: values.city,
				land: values.country,
				opmerkingen: values.notes,
				kortingscode: values.kortingscode || '', // de functie controleert hem opnieuw en markeert hem als gebruikt
				regels: regelsVoorFunctie(regels)
			}
		}).then(function (antwoord) {
			try {
				sessionStorage.setItem(LAST_ORDER_KEY, JSON.stringify({ id: antwoord.id, mail: antwoord.mail === true, nieuwsbrief: values.nieuwsbrief === 'ja', korting: antwoord.korting || null, lines: lines, regels: regels, voordeel: voordeel, total: total, levering: values.delivery, opmerking: Boolean(String(values.notes || '').trim()), verzending: verzendKosten(lines, values.delivery, verzendData), tracked: false }));
			} catch (e) { /* zonder sessionStorage toont de bedanktpagina alleen de algemene tekst */ }
			cart.clear();
			location.href = form.dataset.thanks;
		}).catch(function (error) {
			sending = false;
			submitBtn.disabled = false;
			submitBtn.textContent = SUBMIT_LABEL;
			message.textContent = error.message + ' Je gegevens blijven staan.';
			message.className = 'checkout-msg checkout-msg-error';
			submitBtn.focus();
			// Lag het aan de kortingscode (verlopen, net gebruikt), dan staat dat ook bij het veld
			if (codeVeld && codeVeld.value.trim()) { controleVoor = ''; controleerCode(); }
		});
	});
}

// bedankt.html: toon wat er is aangevraagd en zet (één keer) de conversie klaar voor Ads/Analytics
export function initThanks() {
	const box = document.getElementById('thanks-order');
	if (!box) return;
	let order = null;
	try { order = JSON.parse(sessionStorage.getItem(LAST_ORDER_KEY)); } catch (e) {}
	if (!order || !order.lines || !order.lines.length) return;

	// Wie al een kortingscode gebruikte, staat al op de nieuwsbrief: dan geen aanmeldblok
	const korting = order.korting && typeof order.korting === 'object' ? order.korting : null;
	const newsletter = document.getElementById('thanks-newsletter');
	if (newsletter && korting) newsletter.hidden = true;

	// Korting op je volgende bestelling voor wie zich aanmeldt (shop.json > nieuwsbriefKorting): de code komt per mail
	// na het bevestigen (de functie maakt hem dan)
	const voorwaarden = document.getElementById('thanks-korting');
	const tekst = document.getElementById('thanks-newsletter-text');
	if (newsletter && !korting && voorwaarden) {
		voorwaarden.hidden = false;
		document.getElementById('thanks-newsletter-heading').textContent = voorwaarden.dataset.procent + '% korting op je volgende bestelling';
		tekst.textContent = 'Meld je hieronder aan voor de nieuwsbrief en bevestig je aanmelding via de mail. Je hoort als eerste over nieuwe ontwerpen, en afmelden kan altijd.';
	}

	// Vinkje voor de nieuwsbrief al aangezet: dan geen tweede aanmeldveld, maar een verwijzing naar de knop in de mail
	if (newsletter && !korting && order.nieuwsbrief && order.mail) {
		tekst.textContent = 'Je vinkte aan dat je op de hoogte wilt blijven. Bevestig dat met de knop in je bevestigingsmail; pas dan sta je op de lijst' + (voorwaarden ? ' en krijg je je kortingscode.' : '.');
		const form = newsletter.querySelector('form');
		if (form) form.remove();
	}

	document.getElementById('thanks-lines').innerHTML = linesHtml(order.lines, order.total, korting, order.verzending || null, order.voordeel || null, order.levering ? betaalUitleg(order.lines, order.levering, order.opmerking) : '');
	const waarover = document.getElementById('thanks-waarover');
	if (waarover && order.levering === 'Ophalen') waarover.textContent = waarover.dataset.ophalen;
	box.hidden = false;
	// Bestelnummer, en alleen als de ontvangstbevestiging echt is verstuurd ook dat het in je mail staat
	const number = document.getElementById('thanks-number');
	if (number && order.id) {
		number.innerHTML = 'Je aanvraag heeft nummer <strong>' + esc(order.id) + '</strong>.' + (order.mail ? ' Je krijgt ook een ontvangstbevestiging per mail.' : '')
			+ (korting ? ' Je kortingscode ' + esc(korting.code) + ' is verrekend: −' + euro(korting.bedrag) + '.' : '');
		number.hidden = false;
	}

	if (!order.tracked) {
		const waarde = korting ? Math.round((order.total - korting.bedrag) * 100) / 100 : order.total;
		track('generate_lead', { ecommerce: { transaction_id: order.id, currency: 'EUR', value: waarde, coupon: korting ? 'nieuwsbrief' : undefined, items: trackItems(order.regels || order.lines) } });
		order.tracked = true;
		try { sessionStorage.setItem(LAST_ORDER_KEY, JSON.stringify(order)); } catch (e) {}
	}
}
