// De samensteller (kerstornamenten.html en de pagina "3 naar keuze"): tik de ornamenten aan die je wilt en zie meteen wat
// het kost. De prijs komt uit dezelfde rekenregel als de winkelwagen (bundel.js), dus wat hier staat is wat je betaalt.
// De HTML maakt src/templates/samensteller.js.
//
// Telefoon (10-12-2026, mensen kwamen niet door het bestellen heen):
// - de bestelbalk staat vast onderin zodra je iets kiest, ook als je verder naar beneden leest;
// - "Bestellen" zet je keuze in de wagen en gaat meteen naar afrekenen (geen zijbalk ertussen);
// - een tik op de foto opent hem groot (bekijkvenster), het ronde vakje onder de foto kiest hem.
import catalog from './catalog.js';
import { bundel, groepen } from './bundel.js';
import { addMany } from './cart-ui.js';
import { openDialog, closeDialog, isOpen } from './dialog.js';
import { euro, track } from './util.js';

function init(el) {
	const g = groepen(catalog)[el.dataset.samensteller];
	if (!g) return;
	const vakjes = Array.from(el.querySelectorAll('input[data-lid]'));
	const stand = el.querySelector('[data-stand]');
	const totaalEl = el.querySelector('[data-totaal]');
	const hintEl = el.querySelector('[data-hint]');
	const alles = el.querySelector('[data-alles]');
	const knop = el.querySelector('[data-in-wagen]');
	const balk = el.querySelector('[data-balk]');
	const treden = Array.from(el.querySelectorAll('[data-trede]'));
	const smal = window.matchMedia('(max-width: 900px)');

	function gekozen() {
		return vakjes.filter(function (v) { return v.checked; }).map(function (v) { return v.value; });
	}

	// Wat de balk eronder zegt: zolang je de set nog niet hebt, hoeveel er nog bij moet; daarna wat je bespaart
	function hint(n, voordeel) {
		if (voordeel) return { tekst: 'Je bespaart ' + euro(voordeel), soort: 'bespaar' };
		if (g.keuze && n > 0 && n < g.keuze.aantal) {
			return { tekst: 'Nog ' + (g.keuze.aantal - n) + ' erbij: ' + g.keuze.aantal + ' voor ' + euro(g.keuze.prijs / 100), soort: 'tip' };
		}
		return null;
	}

	// De vaste balk onderin (telefoon): zijn hoogte gaat in --koopbalk-hoogte, zodat de chatknop en meldingen erboven
	// blijven (chat.css) en de pagina onderaan ruimte houdt (shop.css)
	function zetBalk(aan) {
		const vast = aan && smal.matches;
		balk.classList.toggle('is-vast', vast);
		document.body.classList.toggle('heeft-bestelbalk', vast);
		if (vast) document.documentElement.style.setProperty('--koopbalk-hoogte', balk.offsetHeight + 'px');
		else document.documentElement.style.removeProperty('--koopbalk-hoogte');
	}

	function toon() {
		const ids = gekozen();
		const n = ids.length;
		const b = bundel(ids.map(function (id) { return { id: id, variant: g.variant[id], qty: 1, text: '' }; }), catalog);
		const los = ids.reduce(function (som, id) { return som + g.prijs[id]; }, 0);
		stand.textContent = n ? (n === vakjes.length ? 'Alle ' + n + ' gekozen' : n + ' gekozen') : 'Nog niets gekozen';
		totaalEl.textContent = n ? euro((los - Math.round(b.voordeel * 100)) / 100) : '';
		const h = hint(n, b.voordeel);
		hintEl.textContent = h ? h.tekst : '';
		hintEl.hidden = !h;
		hintEl.dataset.soort = h ? h.soort : '';
		knop.disabled = !n;
		balk.classList.toggle('is-leeg', !n);
		// De prijstrap loopt mee: elke trede die je haalt, kleurt
		treden.forEach(function (t) { t.classList.toggle('is-bereikt', n >= Number(t.dataset.trede)); });
		alles.textContent = n === vakjes.length ? 'Wis keuze' : 'Kies alle ' + vakjes.length;
		zetBalk(n > 0);
		if (kijk.huidig > -1) kijkKnop();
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
		if (!addMany(lijst, 'samensteller').length) return;
		knop.disabled = true;
		knop.textContent = 'Even geduld…';
		// De vakjes leeg voor als je met "terug" op deze pagina komt; de keuze staat nu in de wagen
		vakjes.forEach(function (v) { v.checked = false; });
		window.location.href = el.dataset.afrekenen;
	});

	// Terug met de knop "vorige" van de browser: de pagina kan uit het geheugen komen met de knop nog op "Even geduld"
	window.addEventListener('pageshow', function () {
		knop.textContent = 'Bestellen';
		toon();
	});

	/* ---------- Bekijkvenster: groot kijken zonder je keuze kwijt te raken ---------- */
	const kijk = { huidig: -1 };
	const venster = el.querySelector('[data-kijk-venster]');
	const tegels = Array.from(el.querySelectorAll('[data-kijk]'));
	const kijkImg = venster.querySelector('[data-kijk-beeld] img');
	const kijkNaam = venster.querySelector('[data-kijk-naam]');
	const kijkTekst = venster.querySelector('[data-kijk-tekst]');
	const kijkMeer = venster.querySelector('[data-kijk-meer]');
	const kijkKies = venster.querySelector('[data-kijk-kies]');

	function kijkKnop() {
		const aan = vakjes[kijk.huidig].checked;
		kijkKies.setAttribute('aria-pressed', String(aan));
		// Gekozen: de knop wordt een omlijnde knop met een vinkje; nog een tik haalt hem weer weg
		kijkKies.classList.toggle('btn-primary', !aan);
		kijkKies.classList.toggle('outline', aan);
		kijkKies.textContent = aan ? '✓ Gekozen' : 'Kies deze';
	}

	function toonKijk(i) {
		kijk.huidig = (i + tegels.length) % tegels.length;
		const a = tegels[kijk.huidig];
		const img = a.querySelector('img');
		kijkImg.removeAttribute('srcset');
		kijkImg.src = img.currentSrc || img.src;
		if (img.srcset) {
			kijkImg.sizes = '(max-width: 560px) 92vw, 440px';
			kijkImg.srcset = img.srcset;
		}
		kijkNaam.textContent = a.dataset.naam;
		kijkTekst.textContent = a.dataset.tekst;
		kijkTekst.hidden = !a.dataset.tekst;
		kijkMeer.href = a.href;
		kijkMeer.textContent = 'Meer over ' + a.dataset.naam;
		kijkKnop();
		const p = catalog[vakjes[kijk.huidig].value];
		if (p) {
			const v = p.variants[0];
			track('view_item', { source: 'bekijkvenster', ecommerce: { currency: 'EUR', value: v.price, items: [{ item_id: vakjes[kijk.huidig].value, item_name: p.name, price: v.price }] } });
		}
	}

	function sluitKijk() {
		closeDialog(venster);
	}

	el.addEventListener('click', function (event) {
		const a = event.target.closest('[data-kijk]');
		if (!a || !el.contains(a)) return;
		// Nieuw tabblad of venster (Ctrl/Cmd, middelste knop): gewoon de productpagina
		if (event.metaKey || event.ctrlKey || event.shiftKey || event.button > 0) return;
		event.preventDefault();
		toonKijk(tegels.indexOf(a));
		openDialog(venster, { initialFocus: kijkKies, onClose: function () { kijk.huidig = -1; } });
	});

	venster.addEventListener('click', function (event) {
		if (event.target.closest('[data-kijk-dicht]')) { sluitKijk(); return; }
		const stap = event.target.closest('[data-kijk-stap]');
		if (stap) { toonKijk(kijk.huidig + Number(stap.dataset.kijkStap)); return; }
		if (event.target.closest('[data-kijk-kies]')) {
			const vak = vakjes[kijk.huidig];
			vak.checked = !vak.checked;
			toon();
		}
	});

	// Pijltjestoetsen en vegen: naar het vorige of volgende ornament
	venster.addEventListener('keydown', function (event) {
		if (event.key === 'ArrowLeft') toonKijk(kijk.huidig - 1);
		if (event.key === 'ArrowRight') toonKijk(kijk.huidig + 1);
	});
	let veegX = null;
	venster.addEventListener('touchstart', function (event) { veegX = event.touches.length === 1 ? event.touches[0].clientX : null; }, { passive: true });
	venster.addEventListener('touchend', function (event) {
		if (veegX === null || !isOpen(venster)) return;
		const dx = event.changedTouches[0].clientX - veegX;
		veegX = null;
		if (Math.abs(dx) > 50) toonKijk(kijk.huidig + (dx < 0 ? 1 : -1));
	}, { passive: true });

	// Telefoon: de chatknop lag over de kiesknoppen van de rechter rij. Zolang de tegels onderin het scherm staan (waar de
	// chatknop zit; rootMargin: de onderste 20 procent), gaat hij even weg
	// (shop.css); bij de uitleg en de vragen eronder staat hij er weer.
	const lijst = el.querySelector('.samensteller-lijst');
	if (lijst && 'IntersectionObserver' in window) {
		new IntersectionObserver(function (entries) {
			document.body.classList.toggle('samensteller-tegels-in-beeld', entries[0].isIntersecting);
		}, { rootMargin: '-80% 0px 0px 0px' }).observe(lijst);
	}

	if (smal.addEventListener) smal.addEventListener('change', toon);
	toon();
}

export function initSamensteller() {
	document.querySelectorAll('[data-samensteller]').forEach(init);
}
