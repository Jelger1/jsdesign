// Links uit mails: de bevestiging van de nieuwsbrief (nieuwsbrief.html#t=...) en "Ik heb gereageerd"
// (gereageerd.html#b=...). De code staat achter # in het adres. Hij gaat meteen uit de adresbalk (dan komt hij ook niet in
// de statistieken) en blijft in history.state tot het gelukt is: viel het internet weg, dan werkt opnieuw laden zodra het
// er weer is. (Laad je eerder opnieuw, dan wist de foutpagina van de browser hem; de link uit de mail werkt dan nog.)
// Zonder code is nieuwsbrief.html gewoon de aanmeldpagina. Zie newsletterPage en confirmPage in
// src/templates/pages.js.
import { verstuur } from './util.js';

export function initBevestig() {
	const pagina = document.querySelector('[data-bevestig]');
	if (!pagina) return;
	// De link uit de mail geplakt terwijl deze pagina al openstond: dan verandert alleen het stuk achter # en laadt er niets
	window.addEventListener('hashchange', function () { if (/[#&][tbm]=/.test(location.hash)) location.reload(); });
	const titel = pagina.querySelector('[data-bevestig-titel]');
	const tekst = pagina.querySelector('[data-bevestig-tekst]');
	const icoon = pagina.querySelector('[data-bevestig-icoon]');
	const acties = pagina.querySelector('[data-bevestig-acties]');
	const bewaard = history.state && typeof history.state.bevestig === 'string' ? history.state.bevestig : '';
	const adres = location.hash.slice(1) || bewaard;
	const code = new URLSearchParams(adres);
	if (pagina.dataset.bevestig === 'bevestig' && !code.get('t')) return; // gewoon de aanmeldpagina
	// Zonder code in het adres valt er niets te bevestigen: dan ook niet naar de functie (audit 27-11-2026)
	if (!Array.from(code.keys()).length) {
		titel.textContent = 'Deze link is niet compleet';
		tekst.textContent = 'Open de link uit de mail opnieuw. Werkt dat niet, kopieer dan het hele adres uit de mail.';
		tekst.hidden = false;
		return;
	}
	history.replaceState({ bevestig: adres }, '', location.pathname);

	// Bevestigen: het aanmeldgedeelte weg, de status in beeld
	pagina.querySelectorAll('[data-aanmelden]').forEach(function (el) { el.hidden = true; });
	if (pagina.dataset.bezig) titel.textContent = pagina.dataset.bezig;
	tekst.hidden = false;

	function klaar(kop, uitleg, gelukt) {
		titel.textContent = kop;
		tekst.textContent = uitleg;
		icoon.hidden = !gelukt;
		acties.hidden = false;
	}

	function toonCode(k) {
		const tot = new Date(k.geldigTot).toLocaleDateString('nl-NL', { day: 'numeric', month: 'long', year: 'numeric' });
		const blok = document.createElement('div');
		blok.className = 'bevestig-code';
		blok.innerHTML = '<p><strong data-code></strong><span>' + k.procent + '% korting · geldig tot en met ' + tot + '</span></p>'
			+ '<button type="button" class="btn outline" data-kopieer>Kopieer code</button>';
		blok.querySelector('[data-code]').textContent = k.code;
		const knop = blok.querySelector('[data-kopieer]');
		knop.addEventListener('click', function () {
			const gelukt = function () { knop.textContent = 'Gekopieerd'; };
			if (navigator.clipboard) navigator.clipboard.writeText(k.code).then(gelukt, function () {});
		});
		tekst.insertAdjacentElement('afterend', blok);
	}

	let gegevens;
	if (pagina.dataset.bevestig === 'bevestig') {
		gegevens = { actie: 'bevestig', token: code.get('t') || '' };
	} else {
		const tabel = code.has('b') ? 'b' : 'm';
		gegevens = { actie: 'gereageerd', tabel: tabel, id: code.get(tabel) || '', k: code.get('k') || '' };
	}

	verstuur(Object.assign({ pagina: location.pathname }, gegevens)).then(function (antwoord) {
		history.replaceState(null, '', location.pathname);
		if (gegevens.actie === 'bevestig') {
			// De persoonlijke kortingscode (de functie maakt hem bij het bevestigen; per adres hooguit één)
			const k = antwoord.korting;
			if (k && !k.gebruikt && !k.verlopen) {
				klaar('Je bent aangemeld!', (k.al ? 'Je had al een kortingscode. ' : 'Als welkom krijg je ' + k.procent + '% korting op je volgende bestelling. ')
					+ 'Vul de code in bij het afrekenen, met dit e-mailadres. Hij staat ook in je mail.', true);
				toonCode(k);
				return;
			}
			klaar('Je bent aangemeld!', 'Je hoort het als eerste als er een nieuw ontwerp is. Afmelden kan altijd, met één klik onderaan elke mail.', true);
			return;
		}
		klaar(antwoord.al ? 'Stond al op gereageerd' : 'Gemarkeerd als gereageerd', antwoord.wat + '. Hier krijg je geen herinnering meer over.', true);
		const dashboard = pagina.querySelector('[data-bevestig-dashboard]');
		if (dashboard && antwoord.dashboard) dashboard.href = antwoord.dashboard;
	}).catch(function (error) {
		klaar('Dat lukte niet', error.message, false);
		if (gegevens.actie !== 'bevestig') return;
		// Verlopen link: dan kan iemand zich hier meteen opnieuw aanmelden. Daarna is de oude code niet meer nodig; bleef hij
		// staan, dan kwam na opnieuw laden dezelfde fout terug
		pagina.querySelectorAll('.newsletter-page-form').forEach(function (el) { el.hidden = false; });
		pagina.addEventListener('nieuwsbrief:aangemeld', function () { history.replaceState(null, '', location.pathname); });
	});
}
