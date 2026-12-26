// "Maak je eigen sleutelhanger": koppelt het invoerveld aan de live preview en aan de knoppen.
// Werkt op twee plekken: de productpagina (volledige tool) en de teaser op de pijlerpagina Tastbaar en de oude homepage
// (daar gaat de getypte tekst mee naar de productpagina via sessionStorage).
import { drawSign, signToBlob, cleanText, MAX_LENGTH } from './keychain-sign.js';
import { addAndShow, teWijzigen } from './cart-ui.js';
import { track } from './util.js';
import { decodeMail } from './mail.js';

function slug(text) {
	return text.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'ontwerp';
}

const siteRoot = document.body.dataset.root || '';
const TEKST_KEY = 'jd-sleutelhanger'; // de tekst uit de teaser, onderweg naar de productpagina (zie privacy.html)

// Three.js heeft WebGL 2 nodig, en een grafische chip die het vlot kan tekenen ("failIfMajorPerformanceCaveat":
// zonder bruikbare chip zegt de browser nee). Kan het apparaat dat niet, dan halen we de 3D-code niet eens op.
function supports3D() {
	try {
		const gl = window.WebGL2RenderingContext && document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true });
		if (!gl) return false;
		const lose = gl.getExtension('WEBGL_lose_context');
		if (lose) lose.loseContext();
		return true;
	} catch (e) { return false; }
}

function initOne(root) {
	const canvas = root.querySelector('[data-keychain-canvas]');
	const input = root.querySelector('[data-keychain-input]');
	if (!canvas || !input) return;
	const placeholder = input.getAttribute('placeholder') || 'Jouw straat';
	const counter = root.querySelector('[data-keychain-count]');
	const hint = root.querySelector('[data-keychain-hint]');
	const needsText = Array.from(root.querySelectorAll('[data-keychain-needs-text]'));
	const teaserLink = root.querySelector('[data-keychain-link]');
	const mailLink = root.querySelector('[data-keychain-mail]');
	const form = root.querySelector('[data-keychain-form]');
	const uitleg = hint ? hint.textContent : '';

	input.maxLength = MAX_LENGTH;

	function text() { return cleanText(input.value).trim(); }

	// De preview is eerst een 2D-tekening. Komt de tool in beeld, dan wordt het draaibare 3D-model opgehaald
	// en neemt dat het over. Lukt dat niet (oude browser, geen WebGL), dan blijft de 2D-tekening gewoon staan.
	const stage = canvas.parentElement;
	let view = null, canvas3d = null;

	function describe(target) {
		target.setAttribute('aria-label', (text()
			? 'Voorbeeld van je sleutelhanger: blauw straatnaambord met de tekst ' + text()
			: 'Voorbeeld van de sleutelhanger: blauw straatnaambord met witte rand en sleutelring')
			+ (target === canvas3d ? '. Sleep of gebruik de pijltjestoetsen om het model te draaien.' : ''));
	}

	// Scherp op elk scherm: het canvas krijgt zoveel pixels als het scherm echt toont
	function render() {
		if (view) { view.setText(text()); describe(canvas3d); return; }
		const width = Math.max(320, Math.round(canvas.clientWidth * Math.min(window.devicePixelRatio || 1, 2)));
		if (canvas.width !== width) { canvas.width = width; canvas.height = Math.round(width / 2); }
		drawSign(canvas, text(), { placeholder: placeholder });
		describe(canvas);
	}
	function resized() { if (!view) render(); } // het 3D-model regelt zijn eigen formaat

	function load3D() {
		if (!supports3D()) { root.dataset.keychainMode = '2d'; return; }
		import('./keychain-3d.js').then(function (module) {
			const target = document.createElement('canvas');
			target.className = 'keychain-3d';
			target.setAttribute('role', 'img');
			stage.appendChild(target);
			return module.createKeychain3D(target, { fontUrl: siteRoot + 'assets/fonts/arimo-bold.typeface.json', placeholder: placeholder, text: text() }).then(function (created) {
				view = created;
				canvas3d = target;
				stage.keychainView = view;
				const tip = document.createElement('span');
				tip.className = 'keychain-stage-hint';
				tip.setAttribute('aria-hidden', 'true');
				tip.textContent = 'Sleep om te draaien';
				stage.appendChild(tip);
				stage.classList.add('is-3d');
				root.dataset.keychainMode = '3d';
				render();
			}, function (error) { target.remove(); throw error; });
		}).catch(function () { root.dataset.keychainMode = '2d'; });
	}

	function update() {
		// Niet-printbare tekens direct weghalen, zonder de cursor te laten verspringen
		const cleaned = cleanText(input.value);
		if (cleaned !== input.value) {
			const position = input.selectionStart - (input.value.length - cleaned.length);
			input.value = cleaned;
			try { input.setSelectionRange(position, position); } catch (e) {}
		}
		const value = text();
		render();
		if (counter) counter.textContent = input.value.length + ' / ' + MAX_LENGTH;
		needsText.forEach(function (el) {
			if (el.tagName === 'A') el.setAttribute('aria-disabled', value ? 'false' : 'true');
			else el.disabled = !value;
		});
		if (hint) hint.hidden = Boolean(value);
		if (value) toonLeeg(false);
		if (mailLink) {
			const subject = 'Nieuwe bestelling sleutelhanger: ' + value;
			const body = 'Hallo Jelger,\n\nIk wil graag deze sleutelhanger bestellen:\n\n'
				+ 'Tekst op het bord: ' + value + '\nAantal: 1\n\n'
				+ 'Mijn gegevens:\nNaam:\nTelefoon:\nVerzenden of ophalen in Kerkrade:\nAdres (bij verzenden):\n\n'
				+ 'Tip: voeg de preview die je hebt gedownload toe als bijlage.\n\nGroet,';
			mailLink.href = 'mailto:' + decodeMail(mailLink.dataset.keychainMail) + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
		}
	}

	// Toevoegen zonder tekst: zeg onder het veld wat er nog moet
	function toonLeeg(fout) {
		if (!hint) return;
		hint.textContent = fout ? hint.dataset.leeg : uitleg;
		hint.classList.toggle('is-fout', fout);
		if (fout) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid');
	}

	// De teaser geeft de getypte tekst mee in dit tabblad en niet in het adres: Google en Meta kunnen het adres van een
	// aangeklikte link meesturen, en wat iemand typt gaat nooit naar hen.
	let preset = '';
	if (teaserLink) {
		teaserLink.addEventListener('click', function () {
			try { sessionStorage.setItem(TEKST_KEY, text()); } catch (e) { /* geblokkeerd: dan typ je hem op de productpagina */ }
		});
	} else {
		try {
			preset = sessionStorage.getItem(TEKST_KEY) || '';
			sessionStorage.removeItem(TEKST_KEY);
		} catch (e) { /* geblokkeerd */ }
	}
	// Oude links hebben de tekst nog in het adres (?tekst=...). Die gaat er meteen uit: GA4 slaat bij een paginaweergave het
	// hele adres op. Dit draait in dezelfde taak als initConsent, dus vóór Tag Manager het adres leest. Laten staan.
	const zoek = new URLSearchParams(location.search);
	preset = preset || zoek.get('tekst') || '';
	if (zoek.has('tekst')) {
		zoek.delete('tekst');
		const rest = zoek.toString();
		history.replaceState(history.state, '', location.pathname + (rest ? '?' + rest : '') + location.hash);
	}
	// "Wijzig" in de winkelwagen: de tekst van die regel, en de koopknop past hem aan (cart-ui.js > teWijzigen)
	const regel = form && teWijzigen(form.dataset.product);
	if (regel) {
		const koopKnop = form.querySelector('.pdp-add');
		const koop = koopKnop.textContent;
		preset = regel.text;
		koopKnop.textContent = 'Wijziging bewaren';
		regel.klaar = function () { koopKnop.textContent = koop; };
	}
	if (preset && (regel || !input.value)) input.value = cleanText(preset);

	input.addEventListener('input', update);
	window.addEventListener('pageshow', update); // na de terugknop zet de browser de tekst pas na dit script terug
	window.addEventListener('resize', resized);
	if ('ResizeObserver' in window) new ResizeObserver(resized).observe(canvas);
	// Links die tekst nodig hebben doen niets zolang het veld leeg is
	root.addEventListener('click', function (event) {
		const link = event.target.closest('a[aria-disabled="true"]');
		if (link) { event.preventDefault(); input.focus(); }
	});

	const download = root.querySelector('[data-keychain-download]');
	if (download) {
		download.addEventListener('click', function () {
			const value = text();
			if (!value) return;
			// In 3D krijg je het model zoals je het op dat moment hebt gedraaid; anders de 2D-tekening
			(view ? view.toBlob(2400, 1200) : signToBlob(value)).then(function (blob) {
				if (!blob) return;
				const url = URL.createObjectURL(blob);
				const a = document.createElement('a');
				a.href = url;
				a.download = 'sleutelhanger-' + slug(value) + '.png';
				document.body.appendChild(a);
				a.click();
				a.remove();
				setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
				track('keychain_download', { text_length: value.length });
			});
		});
	}

	if (form) {
		form.addEventListener('submit', function (event) {
			event.preventDefault();
			const value = text();
			if (!value) {
				toonLeeg(true);
				input.focus({ preventScroll: true });
				input.scrollIntoView({ block: 'center' }); // op een telefoon staat het voorbeeld er anders voor
				return;
			}
			addAndShow(form.dataset.product, form.dataset.variant, 'ontwerptool', value);
		});
	}
	if (mailLink) mailLink.addEventListener('click', function () { if (text()) track('keychain_mail', {}); });

	update();

	// 3D pas ophalen wanneer de tool (bijna) in beeld is, en dan op een rustig moment. Bij de teaser pas als hij echt in beeld
	// is: die staat halverwege een pagina waar de meesten voor iets anders komen.
	if ('IntersectionObserver' in window) {
		const observer = new IntersectionObserver(function (entries) {
			if (!entries.some(function (entry) { return entry.isIntersecting; })) return;
			observer.disconnect();
			if ('requestIdleCallback' in window) requestIdleCallback(load3D, { timeout: 2000 }); else setTimeout(load3D, 300);
		}, { rootMargin: teaserLink ? '0px' : '300px' });
		observer.observe(stage);
	}
}

export function initKeychain() {
	document.querySelectorAll('[data-keychain]').forEach(initOne);
}
