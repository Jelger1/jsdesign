// Productpagina: galerij, kleur- en uitvoeringskeuze met de prijs en de bon erbij, toevoegen en de koopbalk.
import { addAndShow, teWijzigen } from './cart-ui.js';
import { openLightbox } from './lightbox.js';
import catalog from './catalog.js';
import { andereVoet, NOG_AFSTEMMEN, vasteKleur, feedId } from './regels.js';
import { euro, prefersReducedMotion, track as trackEvent } from './util.js';

const GLIJ = prefersReducedMotion ? 'auto' : 'smooth';

function initGallery() {
	const gallery = document.querySelector('[data-gallery]');
	if (!gallery) return;
	const track = gallery.querySelector('[data-slides]');
	const slides = Array.from(track.children);
	const thumbs = Array.from(gallery.querySelectorAll('[data-slide]'));
	const teller = gallery.querySelector('[data-teller]');

	function setActive(index) {
		if (teller) teller.textContent = index + 1;
		thumbs.forEach(function (thumb, i) {
			thumb.classList.toggle('is-active', i === index);
			if (i === index) thumb.setAttribute('aria-current', 'true');
			else thumb.removeAttribute('aria-current');
		});
	}

	thumbs.forEach(function (thumb) {
		thumb.addEventListener('click', function () {
			const slide = slides[Number(thumb.dataset.slide)];
			track.scrollTo({ left: slide.offsetLeft - slides[0].offsetLeft, behavior: GLIJ });
		});
	});

	// De kleine foto en de teller volgen het swipen. De volgende foto gluurt op een telefoon al om de hoek, dus een foto
	// telt pas als hij voor het grootste deel in beeld is. (Op de verhouding letten, niet op isIntersecting: dat is in
	// Safari en Firefox al waar bij een randje.)
	if (slides.length > 1 && 'IntersectionObserver' in window) {
		const zichtbaar = slides.map(function () { return 0; });
		const observer = new IntersectionObserver(function (entries) {
			entries.forEach(function (entry) { zichtbaar[slides.indexOf(entry.target)] = entry.intersectionRatio; });
			// Staan er twee naast elkaar (kleine tablet, liggende telefoon), dan telt de eerste, en aan het eind de laatste
			const eerste = zichtbaar.findIndex(function (deel) { return deel >= 0.6; });
			const einde = track.scrollLeft > 0 && zichtbaar[slides.length - 1] >= 0.98;
			if (eerste !== -1) setActive(einde ? slides.length - 1 : eerste);
		}, { root: track, threshold: [0.6, 0.98] });
		slides.forEach(function (slide) { observer.observe(slide); });
	}

	const zoomButtons = Array.from(gallery.querySelectorAll('[data-zoom]'));
	const heading = document.querySelector('.pdp-title');
	zoomButtons.forEach(function (button) {
		// Met Tab door de foto's: de galerij schuift mee naar de foto waar je op staat
		button.addEventListener('focus', function () {
			if (button.matches(':focus-visible')) track.scrollTo({ left: slides[Number(button.dataset.zoom)].offsetLeft - slides[0].offsetLeft, behavior: 'instant' });
		});
		button.addEventListener('click', function () {
			// Pas bij het klikken uitlezen: de kleurkeuze kan de eerste foto intussen hebben gewisseld
			const photos = zoomButtons.map(function (b) { return { src: b.dataset.full, alt: b.dataset.alt }; });
			openLightbox(photos, Number(button.dataset.zoom), heading ? heading.textContent : '', function (laatst) {
				track.scrollTo({ left: slides[laatst].offsetLeft - slides[0].offsetLeft, behavior: 'instant' }); // verder waar je was
				return zoomButtons[laatst];
			});
		});
	});
}

function gekozenKleur(form) {
	return form.querySelector('input[name="kleur"]:checked');
}

// ?kleur=… en ?uitvoering=… in het adres kiezen alvast (de link in de winkelwagen, en ?variant=… uit de Google-feed).
// Geeft terug of er iets gekozen is. Zette de browser na de terugknop zelf een keuze terug, dan gaat die daarna voor.
function kiesUitAdres(form) {
	const vraag = new URLSearchParams(location.search);
	let gekozen = false;
	function kies(naam, waarde) {
		if (!waarde) return;
		const veld = Array.from(form.querySelectorAll('input[type="radio"][name="' + naam + '"]')).find(function (r) { return r.value === waarde || r.dataset.tekst === waarde; });
		if (veld) { veld.checked = true; gekozen = true; }
	}
	const uitvoering = vraag.get('uitvoering') || vraag.get('variant');
	kies('kleur', vraag.get('kleur'));
	kies('variant', uitvoering);
	// Volgt de uitvoering de kleur (volgKleur) en noemt het adres geen kleur, dan de eerste kleur met die uitvoering: zo is de prijs
	// op de pagina die van de advertentie
	if (uitvoering && !vraag.get('kleur')) {
		const kleur = Array.from(form.querySelectorAll('input[name="kleur"]')).find(function (r) { return r.dataset.variant === uitvoering; });
		if (kleur) kleur.checked = true;
	}
	return gekozen;
}

// Bij sommige lampen hangt de prijs af van de kleur (data-variant): dan hoort bij de gekozen kleur vanzelf de goede uitvoering.
// Bij een eigen kleur kies je haar zelf, op de tegels die dan verschijnen (initBuyForm > eigenTegel).
function volgKleur(form) {
	const kleur = gekozenKleur(form);
	const bij = kleur && kleur.dataset.variant;
	const veld = bij && Array.from(form.querySelectorAll('input[name="variant"]')).find(function (r) { return r.value === bij; });
	if (veld) veld.checked = true;
}

// "Wijzig" in de winkelwagen: de kleur en de uitvoering staan in het adres (kiesUitAdres), wat je zelf typte komt uit de wagen
function vulTekst(form, regel) {
	const veld = form.elements.wish;
	if (!veld || vasteKleur(catalog[regel.id], regel.text)) return;
	const eigen = regel.text.replace(/^Eigen: /, '');
	veld.value = eigen === NOG_AFSTEMMEN ? '' : eigen;
}

// Kleurkeuze: de naam van de kleur boven de stalen, het tekstveld bij een eigen kleur en, bij een lamp, de eerste foto.
// Alleen die foto wisselt; de rest van de galerij (sfeer, detail, opbouw) blijft staan.
function initKleuren(form) {
	if (!form.querySelector('input[name="kleur"]')) return;
	const naam = form.querySelector('[data-kleur-naam]');
	const wens = form.querySelector('[data-kleur-wens]');
	const bijEigen = form.querySelector('[data-bij-eigen]'); // één of twee kleuren, met hun prijs
	const bijVast = form.querySelector('[data-bij-vast]');
	const dia = document.querySelector('[data-kleur-dia]');
	const img = dia && dia.querySelector('img');
	const zoom = dia && dia.querySelector('[data-zoom]');
	const label = dia && dia.querySelector('[data-weergave]');
	const knoppen = dia ? Array.from(dia.querySelectorAll('[data-licht]')) : [];
	const klein = document.querySelectorAll('.pdp-thumb[data-slide="0"] img, [data-sticky-foto]');
	const beginknop = knoppen.find(function (k) { return k.getAttribute('aria-pressed') === 'true'; });
	let stand = beginknop ? beginknop.dataset.licht : 'aan'; // zoals de eerste foto in de HTML staat
	let zelfGezet = false; // koos de bezoeker zelf aan of uit?
	let vorige = form.querySelector('input[name="kleur"]'); // de laatste kleur met een foto; "Eigen kleuren" heeft er geen

	// Zacht van de ene naar de andere foto: een kopie van de oude ligt erbovenop en vervaagt zodra de nieuwe er is. Zo gaat het licht
	// aan en uit zoals bij een lamp. De eerste keer (bij het laden) en bij minder beweging wisselt hij gewoon.
	let geladen = false;
	function overvloeien() {
		if (!geladen || prefersReducedMotion || !img.naturalWidth) return;
		const vorigeKopie = dia.querySelector('.pdp-oud');
		if (vorigeKopie) vorigeKopie.remove();
		const oud = document.createElement('canvas');
		const r = img.getBoundingClientRect();
		const schaal = Math.min(window.devicePixelRatio || 1, 2);
		oud.width = Math.round(r.width * schaal);
		oud.height = Math.round(r.height * schaal);
		// Zelfde uitsnede als object-fit:cover
		const k = Math.max(oud.width / img.naturalWidth, oud.height / img.naturalHeight);
		const w = img.naturalWidth * k;
		const h = img.naturalHeight * k;
		oud.getContext('2d').drawImage(img, (oud.width - w) / 2, (oud.height - h) / 2, w, h);
		oud.className = 'pdp-oud';
		oud.setAttribute('aria-hidden', 'true');
		img.after(oud);
		const weg = function () { oud.classList.add('is-weg'); setTimeout(function () { oud.remove(); }, 320); };
		requestAnimationFrame(function () { img.decode().then(weg, weg); });
	}

	function toonFoto() {
		if (!dia) return;
		const keuze = gekozenKleur(form);
		const bron = keuze && keuze.dataset[stand] ? keuze : vorige;
		vorige = bron;
		const b = JSON.parse(bron.dataset[stand]);
		if (img.getAttribute('src') !== b.src) {
			overvloeien();
			img.srcset = b.srcset;
			img.src = b.src;
			img.alt = b.alt;
			zoom.dataset.full = b.full;
			zoom.dataset.alt = b.alt;
			klein.forEach(function (k) { k.srcset = b.srcset; k.src = b.src; });
		}
		if (label) label.hidden = !b.d3;
		knoppen.forEach(function (k) { k.setAttribute('aria-pressed', String(k.dataset.licht === stand)); });
	}

	function toon() {
		const keuze = gekozenKleur(form);
		if (naam && keuze) naam.textContent = keuze.dataset.naam;
		// Alleen tonen, niet de focus verplaatsen: wie met de pijltjes door de kleuren gaat, moet terug kunnen
		if (wens && keuze) wens.hidden = keuze.value !== 'eigen';
		if (bijEigen && keuze) {
			bijEigen.hidden = keuze.value !== 'eigen';
			bijVast.hidden = !bijEigen.hidden;
		}
		toonFoto();
	}

	knoppen.forEach(function (k) {
		// De andere stand alvast ophalen zodra je de knop aanwijst of aanraakt
		k.addEventListener('pointerenter', function () {
			const keuze = gekozenKleur(form);
			const bron = keuze && keuze.dataset[k.dataset.licht] ? keuze : vorige;
			const b = JSON.parse(bron.dataset[k.dataset.licht]);
			const voor = new Image();
			voor.sizes = img.sizes;
			voor.srcset = b.srcset;
		});
		k.addEventListener('click', function () {
			stand = k.dataset.licht;
			zelfGezet = true;
			toonFoto();
		});
	});

	form.addEventListener('change', function (event) {
		if (event.target.name !== 'kleur') return;
		// Met de lamp aan is de voet bijna zwart en kleurt het licht de kap: wie een kleur kiest, ziet hem met de lamp uit
		if (!zelfGezet && event.target.value !== 'eigen') stand = 'uit';
		toon();
		// Naar de eerste foto, zodat je de wissel ook ziet als je verder in de galerij stond
		const track = dia && dia.parentElement;
		if (track && track.scrollLeft > 4) track.scrollTo({ left: 0, behavior: GLIJ });
	});
	// De eerste kleur staat al goed in de HTML; koos het adres een andere, dan zie je die meteen met de lamp uit
	if (!form.querySelector('input[name="kleur"]').checked) stand = 'uit';
	toon();
	geladen = true;
	// Na de terugknop zet de browser je keuze pas na dit script terug: foto en tekstveld dan opnieuw gelijk zetten
	window.addEventListener('pageshow', toon);
}

// regel: de regel uit de wagen die je aan het wijzigen bent (teWijzigen), of null
function initBuyForm(form, alGekozen, regel) {
	const priceEl = document.getElementById('pdp-price');
	const koopKnop = form.querySelector('.pdp-add');
	const sticky = document.querySelector('[data-sticky]');
	const stickyPrice = sticky && sticky.querySelector('[data-sticky-price]');
	const stickyKeuze = sticky && sticky.querySelector('[data-sticky-keuze]');
	const stickyKnop = sticky && sticky.querySelector('[data-sticky-add]');
	const bonnen = Array.from(form.querySelectorAll('[data-bon-variant]'));
	const keuzes = Array.from(form.querySelectorAll('[data-keuze]'));

	function selectedVariant() {
		return form.elements.variant.value;
	}

	// Een eigen tekst die bij één uitvoering hoort (Rolduc-lijst "Met eigen tekst"): het veld staat er alleen als die
	// uitvoering gekozen is, en dan moet er iets in staan voordat hij de winkelwagen in kan
	const tekstVak = form.querySelector('[data-tekst-bij]');
	const tekstFout = tekstVak && tekstVak.querySelector('[data-tekst-fout]');
	function tekstNodig() {
		return Boolean(tekstVak) && selectedVariant() === tekstVak.dataset.tekstBij;
	}
	function toonTekstFout(fout) {
		tekstFout.textContent = fout ? tekstFout.dataset.leeg : '';
		tekstFout.hidden = !fout;
		form.elements.wish.setAttribute('aria-invalid', String(fout));
		form.elements.wish.setAttribute('aria-describedby', fout ? 'pdp-wish-fout pdp-wish-hint' : 'pdp-wish-hint');
	}
	function tekstOntbreekt() {
		if (!tekstNodig() || form.elements.wish.value.trim()) return false;
		tekstVak.hidden = false;
		toonTekstFout(true);
		form.elements.wish.focus();
		return true;
	}
	if (tekstVak) form.elements.wish.addEventListener('input', function () { if (!tekstFout.hidden) toonTekstFout(false); });

	// Wens van de klant (bv. een kleurwens); gaat als tekst mee met de winkelwagenregel.
	// Met een kleurkeuze: de tekst van de gekozen kleur, of "Eigen: ..." met wat de klant zelf typte.
	function wish() {
		if (tekstVak && !tekstNodig()) return ''; // de eigen tekst hoort bij een andere uitvoering
		const kleur = gekozenKleur(form);
		if (kleur && kleur.value !== 'eigen') return kleur.dataset.tekst;
		let eigen = form.elements.wish ? form.elements.wish.value.trim() : '';
		if (tekstVak) eigen = eigen.toLocaleUpperCase('nl-NL'); // de lijst wordt in hoofdletters geprint, het veld toont dat al
		if (kleur) return 'Eigen: ' + (eigen || NOG_AFSTEMMEN);
		return eigen;
	}

	// Hangt de prijs af van de kleur (volgKleur), dan kiest de klant alleen bij een eigen kleur zelf een tegel: één kleur of een andere
	// voet. Bekijkt hij tussendoor een vaste kleur, dan staat zijn eigen keuze daarna nog. Typt hij een aparte voet ("kap crème, voet
	// groen"), dan gaat die tegel vanzelf aan, en weer uit als hij het weghaalt.
	const tegels = Array.from(form.querySelectorAll('[data-bij-eigen] input[name="variant"]'));
	let eigenTegel = tegels[0];
	let vanzelf = false;
	let metVoet = false;
	function onthoudTegel() {
		if (!tegels.length) return;
		if (gekozenKleur(form).value === 'eigen') eigenTegel = tegels.find(function (t) { return t.checked; }) || eigenTegel;
		metVoet = andereVoet(form.elements.wish.value);
	}
	if (tegels.length) {
		form.addEventListener('change', function (event) {
			if (event.target.name === 'variant') {
				eigenTegel = event.target;
				vanzelf = false;
			}
			if (event.target.name === 'kleur' && event.target.value === 'eigen') eigenTegel.checked = true;
		});
		form.elements.wish.addEventListener('input', function () {
			const nu = andereVoet(form.elements.wish.value);
			if (nu === metVoet) return;
			metVoet = nu;
			if (nu ? eigenTegel !== tegels[0] : !vanzelf) return;
			vanzelf = nu;
			eigenTegel = tegels[nu ? 1 : 0];
			eigenTegel.checked = true;
			syncKeuze();
		});
	}

	// Prijs, bon, tekstveld en koopbalk volgen de keuze. Ook na de terugknop, want dan zet de browser je keuze pas later terug.
	function syncKeuze() {
		volgKleur(form);
		const variant = selectedVariant();
		const checked = form.querySelector('input[name="variant"]:checked');
		if (checked) {
			const label = euro(checked.dataset.price);
			if (priceEl.textContent !== label) priceEl.textContent = label;
			if (stickyPrice) stickyPrice.textContent = label;
			// Eén kleur of twee: de vraag boven het tekstveld past zich aan
			if (checked.dataset.vraag) {
				form.querySelector('label[for="pdp-wish"]').textContent = checked.dataset.vraag;
				form.elements.wish.placeholder = checked.dataset.voorbeeld;
			}
		}
		bonnen.forEach(function (bon) { bon.hidden = bon.dataset.bonVariant !== variant; });
		if (tekstVak) {
			tekstVak.hidden = !tekstNodig();
			toonTekstFout(false);
		}
		if (stickyKeuze) {
			const kleur = gekozenKleur(form);
			const tegel = checked && !checked.closest('[hidden]') && checked.closest('.tegel');
			stickyKeuze.textContent = [kleur ? kleur.dataset.naam : '', tegel ? tegel.querySelector('.tegel-naam').textContent : ''].filter(Boolean).join(' · ');
		}
	}
	form.addEventListener('change', function (event) {
		if (event.target.name === 'variant' || event.target.name === 'kleur') syncKeuze();
	});
	function beginKeuze() {
		onthoudTegel();
		syncKeuze();
	}
	beginKeuze();
	window.addEventListener('pageshow', beginKeuze);

	form.addEventListener('submit', function (event) {
		event.preventDefault();
		if (tekstOntbreekt()) return;
		addAndShow(form.dataset.product, selectedVariant(), 'product', wish());
	});

	// De koopbalk: zichtbaar zolang de echte knop niet in beeld is. Op een telefoon dus ook direct bij binnenkomst, zodat je
	// prijs en knop altijd ziet. Valt er iets te kiezen, dan brengt de knop je eerst naar de keuze: niemand legt zo
	// ongevraagd de eerste kleur in de wagen. Heb je de keuze gezien of gemaakt, dan is het de gewone koopknop.
	const kies = sticky && keuzes.length ? sticky.dataset.kies : '';
	let gezien = !kies || alGekozen;
	let wijzigt = Boolean(regel);
	function toonKnop() {
		const koop = wijzigt ? 'Wijziging bewaren' : 'In winkelwagen';
		if (koopKnop.textContent !== koop) koopKnop.textContent = koop;
		if (stickyKnop) stickyKnop.textContent = gezien ? koop : kies;
	}
	if (regel) {
		toonKnop();
		regel.klaar = function () { wijzigt = false; toonKnop(); };
		// Op een telefoon stond de keuze onder de koopbalk: je zag alleen "Wijziging bewaren"
		const wens = form.elements.wish;
		const doel = wens && wens.offsetParent ? wens : keuzes[keuzes.length - 1];
		// De balk zelf komt pas straks in beeld (volgKnop), maar zijn hoogte moet nu al meetellen: bij grote letters is hij hoog
		if (sticky) {
			const verborgen = sticky.hidden;
			sticky.hidden = false;
			document.documentElement.style.setProperty('--koopbalk-hoogte', sticky.offsetHeight + 'px');
			sticky.hidden = verborgen;
		}
		if (doel) doel.scrollIntoView({ block: 'nearest', behavior: 'instant' });
	}
	if (!sticky || !('IntersectionObserver' in window)) return;
	function keuzeGezien() {
		gezien = true;
		toonKnop();
	}
	toonKnop();
	if (!gezien) {
		form.addEventListener('change', keuzeGezien, { once: true });
		const kijker = new IntersectionObserver(function (entries) {
			if (entries[entries.length - 1].intersectionRatio < 0.89) return;
			kijker.disconnect();
			keuzeGezien();
		}, { threshold: 0.9, rootMargin: '-60px 0px -72px 0px' }); // tussen de header en de koopbalk
		kijker.observe(keuzes[keuzes.length - 1]);
	}
	// Even een rand om de keuze: op een hoog scherm hoeft er bijna niets te schuiven, en dan leek de knop niets te doen
	function wijsAan(keuze) {
		keuze.classList.add('is-wijs');
		setTimeout(function () { keuze.classList.remove('is-wijs'); }, 1400);
	}
	stickyKnop.addEventListener('click', function () {
		if (!gezien) {
			// Bij een lamp verandert de foto mee met de kleur: dan de kleuren onderin, zodat de foto erboven in beeld blijft
			keuzes[0].scrollIntoView({ block: keuzes[0].querySelector('[data-aan]') ? 'end' : 'start', behavior: GLIJ });
			wijsAan(keuzes[0]);
			const eerste = keuzes[0].querySelector('input:checked');
			if (eerste) eerste.focus({ preventScroll: true });
			setTimeout(keuzeGezien, 600); // op een laag scherm past de keuze nooit helemaal in beeld: de volgende tik koopt
			return;
		}
		if (tekstOntbreekt()) return;
		addAndShow(form.dataset.product, selectedVariant(), 'sticky', wish());
	});
	// De balk gaat weg zodra de echte knop in beeld is. Een knop achter de cookiemelding telt niet: dan was er geen enkele
	// koopknop te zien. Komt of gaat die melding (consent.js), dan opnieuw meten. Op een breed scherm staat de melding naast
	// de knop en telt hij niet mee, anders zie je twee koopknoppen tegelijk.
	let knopKijker = null;
	function volgKnop() {
		if (knopKijker) knopKijker.disconnect();
		const melding = document.querySelector('.cookie-banner:not([hidden])');
		const erover = melding && melding.getBoundingClientRect().right > koopKnop.getBoundingClientRect().left;
		const cookie = erover ? Math.ceil(parseFloat(document.documentElement.style.getPropertyValue('--cookie-hoogte')) || 0) : 0;
		knopKijker = new IntersectionObserver(function (entries) {
			sticky.hidden = entries[entries.length - 1].intersectionRatio >= 0.59;
			if (sticky.hidden && !gezien) keuzeGezien(); // wie bij de knop is, is de keuze gepasseerd
			// Ruimte onderin voor focus en ankers zolang de balk staat (pages.css > scroll-padding-bottom)
			if (sticky.hidden) document.documentElement.style.removeProperty('--koopbalk-hoogte');
			else document.documentElement.style.setProperty('--koopbalk-hoogte', sticky.offsetHeight + 'px');
		}, { threshold: 0.6, rootMargin: '-60px 0px -' + cookie + 'px 0px' });
		knopKijker.observe(form.querySelector('.pdp-add'));
	}
	volgKnop();
	window.addEventListener('cookiemelding', volgKnop);
}

function trackView() {
	const el = document.querySelector('[data-product]');
	const product = el && catalog[el.dataset.product];
	if (!product) return;
	const veld = document.querySelector('.pdp-form input[name="variant"]:checked'); // de link kan een andere uitvoering kiezen
	const variant = product.variants.find(function (v) { return veld && v.id === veld.value; }) || product.variants[0];
	const price = variant ? variant.price : undefined;
	trackEvent('view_item', { ecommerce: { currency: 'EUR', value: price, items: [{ item_id: el.dataset.product, item_name: product.name, price: price, feed_id: variant && feedId(el.dataset.product, product, variant.id) }] } });
}

export function initProduct() {
	initGallery();
	const form = document.querySelector('.pdp-form');
	if (form) {
		const regel = teWijzigen(form.dataset.product);
		const alGekozen = kiesUitAdres(form) || Boolean(regel);
		if (regel) vulTekst(form, regel);
		initKleuren(form);
		initBuyForm(form, alGekozen, regel);
	}
	trackView();
}
