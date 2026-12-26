// afrekenen.html: de bon, verzenden of ophalen, validatie en het versturen van de aanvraag naar de
// Supabase-functie "formulier", die de prijzen narekent, de bestelling opslaat en beide mails verstuurt.
// Na succes gaat de bezoeker naar bedankt.html; de bestelling reist mee via sessionStorage.
import * as cart from './cart.js';
import * as bezorg from './levering.js';
import { bonHtml, stuks } from './bon.js';
import { betaalUitleg } from './regels.js';
import { esc, euro, verstuur, track, trackItems } from './util.js';
import { validateForm, watchForm } from './validate.js';

export const LAST_ORDER_KEY = 'js3d-last-order';
// Wat je al invulde, blijft in dit tabblad staan als je nog even verder winkelt (levering.js, zie privacy.html). De vinkjes
// voor akkoord en nieuwsbrief bewust niet: die zet je elke keer zelf. Na het versturen is het weg.
const VELDEN = ['name', 'email', 'phone', 'address', 'postcode', 'city', 'notes', 'kortingscode'];
const root = document.body.dataset.root || '';

// De regels zoals de functie ze narekent (alleen id, variant, aantal en een eventuele tekst)
function regelsVoorFunctie(lines) {
	return lines.map(function (line) { return { id: line.id, variant: line.variant, aantal: line.qty, tekst: line.text || '' }; });
}

export function initCheckout() {
	const form = document.getElementById('checkout-form');
	if (!form) return;
	const layout = document.getElementById('checkout-layout');
	const message = document.getElementById('checkout-msg');
	const submitBtn = document.getElementById('checkout-submit');
	const SUBMIT_LABEL = submitBtn.textContent;
	const bezigEl = form.querySelector('[data-bezig]');
	let sending = false;

	// Zonder dit script zouden je gegevens bij het versturen in het adres komen te staan: de knop staat in de HTML uit
	submitBtn.disabled = false;
	// aria-disabled en niet disabled: dan houdt de knop de focus, en hoort een schermlezer wat er gebeurt
	function zetBezig(aan) {
		sending = aan;
		if (aan) submitBtn.setAttribute('aria-disabled', 'true'); else submitBtn.removeAttribute('aria-disabled');
		submitBtn.textContent = aan ? 'Verzenden...' : SUBMIT_LABEL;
		bezigEl.textContent = aan ? 'Je aanvraag wordt verstuurd.' : '';
	}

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
		if (tekst) form.querySelector('[data-korting-vak]').open = true;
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

	// Staat er iets bij Opmerkingen, dan zegt de regel over betalen ook wat er geldt voor een eigen kleur of naam
	function metOpmerking() { return Boolean(form.elements.notes.value.trim()); }
	let hadOpmerking = metOpmerking();
	form.elements.notes.addEventListener('input', function () {
		if (metOpmerking() !== hadOpmerking) render();
	});

	const mist = document.querySelector('[data-mist]'); // "Wat er niet meer te koop is, is uit je winkelwagen gehaald"
	const keuzes = Array.from(form.querySelectorAll('input[name="delivery"]'));
	const adres = form.querySelector('[data-address]');
	function zet(naam, tekst) {
		layout.querySelectorAll('[data-' + naam + ']').forEach(function (el) { if (el.textContent !== tekst) el.textContent = tekst; });
	}
	function render() {
		if (sending) return; // tijdens het versturen wordt de wagen geleegd; laat de pagina dan met rust
		hadOpmerking = metOpmerking();
		const lines = cart.getLines();
		layout.hidden = lines.length === 0;
		document.getElementById('checkout-empty').hidden = lines.length !== 0;
		if (mist && cart.mist()) { mist.hidden = false; cart.mistGezien(); }
		if (!lines.length) return;

		// Verzenden kan vanaf een minimumbedrag aan producten (shop.json > shipping.minimum); ophalen kan altijd. Onder het
		// minimum staat bij Verzenden wat er nog bij moet en staat Ophalen aan. Komt er genoeg bij, dan geldt weer wat je
		// zelf koos (levering.js).
		const hoe = bezorg.levering();
		const tekort = bezorg.tekort();
		const kosten = bezorg.kosten('Verzenden');
		keuzes.forEach(function (keuze) {
			keuze.checked = keuze.value === hoe;
			keuze.disabled = keuze.value === 'Verzenden' && tekort > 0;
		});
		zet('verzendprijs', tekort ? '' : euro(kosten.bedrag));
		zet('verzenduitleg', tekort ? 'Kan vanaf ' + euro(bezorg.minimum) + ', nog ' + euro(tekort) : 'Als ' + kosten.soort + ', binnen Nederland');
		zet('betalen', betaalUitleg(lines, hoe, metOpmerking()));
		// Wie komt ophalen hoeft geen adres in te vullen. Een uitgeschakeld fieldset telt niet mee bij validatie en verzenden.
		adres.hidden = adres.disabled = hoe === 'Ophalen';

		document.getElementById('checkout-summary').innerHTML = bonHtml(lines, { total: cart.total(), voordeel: cart.voordeel(), korting: korting, verzending: bezorg.kosten() });
		zet('samen', euro(bezorg.samen(korting)));
		zet('samen-uitleg', hoe === 'Ophalen' ? 'incl. btw' : 'incl. btw en verzenden');
		zet('balk-aantal', stuks(cart.count()));
		layout.querySelector('[data-balk-fotos]').innerHTML = lines.slice(0, 3).map(function (line) { return '<img src="' + root + esc(line.image) + '" alt="" width="36" height="45">'; }).join('');
	}

	// Telefoon: de bon is één regel, met de producten eronder uit te klappen (checkout.css)
	const balk = layout.querySelector('[data-toon-regels]');
	balk.addEventListener('click', function () {
		const open = balk.getAttribute('aria-expanded') !== 'true';
		balk.setAttribute('aria-expanded', String(open));
		zet('balk-doe', open ? 'Verberg' : 'Bekijk of wijzig');
	});

	function bewaar() {
		if (sending) return;
		const velden = {};
		VELDEN.forEach(function (naam) { if (form.elements[naam]) velden[naam] = form.elements[naam].value; });
		bezorg.bewaarVelden(velden);
	}
	const bewaard = bezorg.leesVelden();
	// De functie houdt alles wat binnen twee tellen na het laden wordt verstuurd voor een robot. Kwam je hier eerder in dit
	// bezoek, dan staat alles al ingevuld en kan een mens dat ook: daarom telt de tijd vanaf de eerste keer.
	const begonnen = Number(bewaard.begonnen) || Date.now();
	if (!bewaard.begonnen) bezorg.bewaarVelden({ begonnen: begonnen });
	VELDEN.forEach(function (naam) {
		const veld = form.elements[naam];
		if (veld && typeof bewaard[naam] === 'string' && !veld.value) veld.value = bewaard[naam];
	});
	form.addEventListener('input', bewaar);
	form.addEventListener('change', bewaar);

	cart.subscribe(render);
	bezorg.subscribe(render);
	// 'click' en niet 'change': zet de browser het rondje zelf al goed, dan komt er geen 'change'
	keuzes.forEach(function (keuze) { keuze.addEventListener('click', function () { bezorg.kies(keuze.value); }); });
	render();
	watchForm(form);

	// "Nog niet alles is goed ingevuld" gaat weg zodra er geen gemarkeerd veld meer is; een melding van de server blijft
	// staan. De kortingscode telt niet mee: die heeft zijn eigen melding.
	function wisVeldMelding() {
		if (!message.dataset.velden || form.querySelector('[aria-invalid="true"]:not(:disabled):not([name="kortingscode"])')) return;
		delete message.dataset.velden;
		message.textContent = '';
		message.className = 'checkout-msg';
	}
	['input', 'change', 'focusout'].forEach(function (soort) { form.addEventListener(soort, wisVeldMelding); });

	if (codeVeld) {
		form.querySelector('[data-korting-controleer]').addEventListener('click', function () { controleVoor = ''; controleerCode(); });
		// Enter in het codeveld controleert de code in plaats van de bestelling te versturen
		codeVeld.addEventListener('keydown', function (event) { if (event.key === 'Enter') { event.preventDefault(); controleVoor = ''; controleerCode(); } });
		codeVeld.addEventListener('change', controleerCode);
		form.elements.email.addEventListener('change', function () { if (codeVeld.value.trim()) controleerCode(); });
		cart.subscribe(function () { if (codeVeld.value.trim() && !sending) controleerCode(); });
	}

	// Terug via de terugknop of na herladen zet de browser de velden pas na dit script terug: dan alles opnieuw gelijk
	// zetten. Kom je terug van de bedanktpagina, dan is de aanvraag weg en begint de pagina opnieuw.
	window.addEventListener('pageshow', function (event) {
		if (event.persisted && sending) { location.reload(); return; }
		render();
		if (codeVeld && codeVeld.value.trim()) controleerCode();
	});

	if (cart.count() > 0) {
		track('begin_checkout', { ecommerce: { currency: 'EUR', value: cart.total(), items: trackItems(cart.orderLines()) } });
	}

	form.addEventListener('submit', function (event) {
		event.preventDefault();
		if (sending || cart.count() === 0) return;
		if (!validateForm(form)) {
			message.textContent = 'Nog niet alles is goed ingevuld. Kijk even bij de gemarkeerde velden.';
			message.className = 'checkout-msg checkout-msg-error';
			message.dataset.velden = '1';
			return;
		}

		const values = {};
		new FormData(form).forEach(function (value, key) { values[key] = String(value).trim(); });
		const lines = cart.getLines();
		const total = cart.total();
		const voordeel = cart.voordeel();
		// Wat er besteld wordt: losse kerstornamenten samengevoegd tot de setproducten (bundel.js); de functie rekent die na
		const regels = cart.orderLines();
		const verzending = bezorg.kosten();

		zetBezig(true);
		message.textContent = '';
		message.className = 'checkout-msg';
		delete message.dataset.velden;

		// Alleen wat nodig is: de functie zoekt naam en prijs zelf op in de catalogus van de site
		verstuur({
			soort: 'bestelling',
			naam: values.name,
			email: values.email,
			telefoon: values.phone,
			nieuwsbrief: values.nieuwsbrief === 'ja',
			akkoord: Boolean(values.privacy),
			botcheck: form.elements.botcheck.checked,
			duur: Math.max(Math.round(performance.now()), Date.now() - begonnen),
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
			// Zonder nummer is er niets bewaard (de functie hield het voor een robot): leeg de wagen dan niet en zeg het
			if (!antwoord.id) throw new Error('Dat ging net te snel. Druk nog een keer op Aanvraag versturen.');
			try {
				sessionStorage.setItem(LAST_ORDER_KEY, JSON.stringify({ id: antwoord.id, mail: antwoord.mail === true, nieuwsbrief: values.nieuwsbrief === 'ja', korting: antwoord.korting || null, lines: lines, regels: regels, voordeel: voordeel, total: total, levering: values.delivery, opmerking: Boolean(String(values.notes || '').trim()), opmerkingTekst: String(values.notes || '').trim(), verzending: verzending, tracked: false }));
			} catch (e) { /* zonder sessionStorage toont de bedanktpagina alleen de algemene tekst */ }
			bezorg.wisVelden();
			cart.clear();
			location.href = form.dataset.thanks;
		}).catch(function (error) {
			zetBezig(false);
			render(); // koos je onder het versturen iets anders, dan kloppen het bedrag en het adresblok weer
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
		tekst.textContent = 'Meld je hieronder aan voor de nieuwsbrief en bevestig je aanmelding via de mail. Je hoort als eerste over nieuwe ontwerpen en af en toe een actie. Afmelden kan altijd.';
	}

	// Vinkje voor de nieuwsbrief al aangezet: dan geen tweede aanmeldveld, maar een verwijzing naar de knop in de mail
	if (newsletter && !korting && order.nieuwsbrief && order.mail) {
		document.getElementById('thanks-newsletter-heading').textContent = 'Nog één klik voor de nieuwsbrief';
		tekst.textContent = 'Je vinkte de nieuwsbrief aan. Bevestig dat met de knop in je bevestigingsmail; pas dan sta je op de lijst' + (voorwaarden ? ' en krijg je je kortingscode.' : '.');
		const form = newsletter.querySelector('form');
		if (form) form.remove();
	}

	document.getElementById('thanks-lines').innerHTML = bonHtml(order.lines, { total: order.total, voordeel: order.voordeel, korting: korting, verzending: order.verzending });
	// Wat iemand bij Opmerkingen schreef. In de mail staat alleen dát die is aangekomen (logica.js > mailKlant)
	const opmerking = document.getElementById('thanks-opmerking');
	if (opmerking && order.opmerkingTekst) {
		opmerking.querySelector('span').textContent = order.opmerkingTekst;
		opmerking.hidden = false;
	}
	box.hidden = false;
	// Wat er nu gebeurt, voor deze bestelling: verzenden of ophalen, en hoe je betaalt
	const ophalen = order.levering === 'Ophalen';
	const waarover = document.getElementById('thanks-waarover');
	if (waarover && ophalen) waarover.textContent = waarover.dataset.ophalen;
	const betalen = document.querySelector('[data-stap="betalen"]');
	if (betalen && order.levering) {
		betalen.textContent = betaalUitleg(order.lines, order.levering, order.opmerking);
		// Haal je iets op dat niet op maat is, dan print ik eerst en betaal je daarna
		if (ophalen && !order.lines.some(function (line) { return line.opMaat; })) betalen.closest('li').querySelector('.trap-kop').textContent = 'Printen en betalen';
	}
	const klaar = document.querySelector('[data-stap="klaar"]');
	if (klaar && order.levering) klaar.textContent = ophalen ? klaar.dataset.ophalen : klaar.dataset.verzenden;
	// Het nummer, en alleen als de ontvangstbevestiging echt is verstuurd ook dat die in je mail staat
	const number = document.getElementById('thanks-number');
	if (number && order.id) {
		number.innerHTML = 'Je aanvraagnummer is <strong>' + esc(order.id) + '</strong>.' + (order.mail ? ' Je krijgt ook een bevestiging per mail.' : '');
		number.hidden = false;
	}

	if (!order.tracked) {
		const waarde = korting ? Math.round((order.total - korting.bedrag) * 100) / 100 : order.total;
		track('generate_lead', { ecommerce: { transaction_id: order.id, currency: 'EUR', value: waarde, coupon: korting ? 'nieuwsbrief' : undefined, items: trackItems(order.regels || order.lines) } });
		order.tracked = true;
		try { sessionStorage.setItem(LAST_ORDER_KEY, JSON.stringify(order)); } catch (e) {}
	}
}
