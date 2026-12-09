// De samensteller (kerstornamenten.html en de pagina "3 naar keuze"): tik de ornamenten aan die je wilt en zie meteen wat
// het kost. De prijs komt uit dezelfde rekenregel als de winkelwagen (bundel.js), dus wat hier staat is wat je betaalt.
// De HTML maakt src/templates/samensteller.js.
import catalog from './catalog.js';
import { bundel, groepen } from './bundel.js';
import { addManyAndShow } from './cart-ui.js';
import { euro } from './util.js';

function init(el) {
	const g = groepen(catalog)[el.dataset.samensteller];
	if (!g) return;
	const vakjes = Array.from(el.querySelectorAll('input[data-lid]'));
	const stand = el.querySelector('[data-stand]');
	const totaalEl = el.querySelector('[data-totaal]');
	const bespaarEl = el.querySelector('[data-bespaar]');
	const alles = el.querySelector('[data-alles]');
	const knop = el.querySelector('[data-in-wagen]');
	const treden = Array.from(el.querySelectorAll('[data-trede]'));

	function gekozen() {
		return vakjes.filter(function (v) { return v.checked; }).map(function (v) { return v.value; });
	}

	function toon() {
		const ids = gekozen();
		const n = ids.length;
		const b = bundel(ids.map(function (id) { return { id: id, variant: g.variant[id], qty: 1, text: '' }; }), catalog);
		const los = ids.reduce(function (som, id) { return som + g.prijs[id]; }, 0);
		stand.textContent = n ? n + ' gekozen' : 'Nog niets gekozen';
		totaalEl.textContent = n ? euro((los - Math.round(b.voordeel * 100)) / 100) : '';
		bespaarEl.textContent = b.voordeel ? 'Je bespaart ' + euro(b.voordeel) : '';
		bespaarEl.hidden = !b.voordeel;
		knop.disabled = !n;
		// De prijstrap loopt mee: elke trede die je haalt, kleurt
		treden.forEach(function (t) { t.classList.toggle('is-bereikt', n >= Number(t.dataset.trede)); });
		alles.textContent = n === vakjes.length ? 'Wis keuze' : 'Kies alle ' + vakjes.length;
	}

	el.addEventListener('change', function (event) {
		if (event.target.matches('[data-lid]')) toon();
	});

	alles.addEventListener('click', function () {
		const aan = gekozen().length !== vakjes.length;
		vakjes.forEach(function (v) { v.checked = aan; });
		toon();
	});

	knop.addEventListener('click', function () {
		const ids = gekozen();
		if (!ids.length) return;
		// Alle zeven: de hele set als één regel. Anders de losse ornamenten; de wagen voegt ze zelf samen tot de setprijs.
		const lijst = ids.length === g.leden.length && g.alle
			? [{ id: g.alle.id, variant: g.alle.variant }]
			: ids.map(function (id) { return { id: id, variant: g.variant[id] }; });
		const melding = ids.length === 1 ? catalog[ids[0]].name + ' is toegevoegd' : ids.length + ' ' + el.dataset.meervoud + ' zijn toegevoegd';
		if (addManyAndShow(lijst, 'samensteller', melding)) {
			vakjes.forEach(function (v) { v.checked = false; });
			toon();
		}
	});

	toon();

	// Op een telefoon staat de balk onderin (shop.css). Zolang de samensteller in beeld is, gaat de chatknop erboven staan
	// (chat.css leest --koopbalk-hoogte, net als bij de koopbalk op een productpagina)
	const balk = el.querySelector('.samensteller-balk');
	const smal = window.matchMedia('(max-width: 900px)');
	if (balk && 'IntersectionObserver' in window) {
		new IntersectionObserver(function (entries) {
			if (entries[0].isIntersecting && smal.matches) document.documentElement.style.setProperty('--koopbalk-hoogte', balk.offsetHeight + 'px');
			else document.documentElement.style.removeProperty('--koopbalk-hoogte');
		}).observe(el);
	}
}

export function initSamensteller() {
	document.querySelectorAll('[data-samensteller]').forEach(init);
}
