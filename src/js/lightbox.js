// De foto's van een product over het hele scherm. Vegen of de pijltjes brengen je naar de volgende; een klik of tik op de foto
// haalt hem echt dichterbij, zodat je de printlaagjes ziet. De terugknop van je telefoon sluit eerst de foto.
import { openDialog, closeDialog, isOpen } from './dialog.js';
import { esc, prefersReducedMotion } from './util.js';

const venster = document.getElementById('modal');
const baan = document.getElementById('modal-baan');
const naam = document.getElementById('modal-title');
const teller = document.getElementById('modal-counter');
const vorige = document.getElementById('modal-prev');
const volgende = document.getElementById('modal-next');
let nu = 0;
let kijker = null;

function dias() { return Array.from(baan.children); }
function dichtbij() { return baan.querySelector('.is-dichtbij'); }

// De foto die in beeld staat; de buren alvast laden, zodat vegen meteen een foto laat zien
function zet(index) {
	nu = index;
	const alle = dias();
	[index, index + 1, index - 1].forEach(function (i) {
		const img = alle[i] && alle[i].querySelector('img');
		if (img && !img.hasAttribute('src')) img.src = img.dataset.src;
	});
	// Een schermlezer hoort bij het bladeren ook wat er op de foto staat
	const plek = (index + 1) + ' van ' + alle.length;
	const alt = alle[index].querySelector('img').alt;
	if (teller.textContent !== plek + ': ' + alt) teller.innerHTML = plek + '<span class="sr-only">: ' + esc(alt) + '</span>';
}

// De naam van de knop om een foto: wat een klik doet, en dan de beschrijving van de foto zelf
function zegKnop(dia, tekst) { dia.querySelector('.sr-only').textContent = tekst + ': '; }

function ga(index, direct) {
	const alle = dias();
	terug();
	zet(index);
	baan.scrollTo({ left: alle[index].offsetLeft, behavior: direct || prefersReducedMotion ? 'instant' : 'smooth' });
}

function stap(delta) {
	const n = baan.children.length;
	if (n < 2) return;
	const doel = (nu + delta + n) % n;
	ga(doel, Math.abs(doel - nu) > 1); // van de laatste naar de eerste: niet langs alle foto's terugglijden
}

// Dichterbij: de foto op zijn eigen grootte (hooguit vier keer zo breed), met het punt waar je op klikte onder je muis of
// vinger. Met de muis schuif je door te bewegen, op een telefoon met je vinger.
function haalDichterbij(dia, event) {
	const img = dia.querySelector('img');
	const r = img.getBoundingClientRect();
	if (!r.width || !img.naturalWidth) return;
	const scherp = img.naturalWidth / Math.min(window.devicePixelRatio || 1, 2);
	const x = event && event.clientX ? event.clientX : r.left + r.width / 2; // met het toetsenbord: het midden
	const y = event && event.clientY ? event.clientY : r.top + r.height / 2;
	const deelX = (x - r.left) / r.width, deelY = (y - r.top) / r.height;
	img.style.width = Math.round(Math.min(r.width * 4, Math.max(scherp, r.width * 1.8))) + 'px';
	dia.classList.add('is-dichtbij');
	baan.classList.add('is-stil');
	zegKnop(dia, 'Hele foto tonen');
	const na = img.getBoundingClientRect();
	dia.scrollLeft += na.left + deelX * na.width - x;
	dia.scrollTop += na.top + deelY * na.height - y;
}

function terug() {
	const dia = dichtbij();
	if (!dia) return;
	dia.classList.remove('is-dichtbij');
	baan.classList.remove('is-stil');
	dia.querySelector('img').style.width = '';
	zegKnop(dia, 'Dichterbij halen');
	dia.scrollTo(0, 0);
}

// fotos: [{ src, alt }]; naSluiten krijgt de foto waar je het laatst naar keek en mag teruggeven waar de focus heen moet
export function openLightbox(fotos, start, kop, naSluiten) {
	if (!venster || !fotos.length) return;
	naam.textContent = kop || '';
	baan.innerHTML = fotos.map(function (f) {
		return '<li class="foto-dia"><button type="button"><span class="sr-only">Dichterbij halen: </span><img data-src="' + esc(f.src) + '" alt="' + esc(f.alt) + '" decoding="async" draggable="false"></button></li>';
	}).join('');
	vorige.hidden = volgende.hidden = teller.hidden = fotos.length < 2;
	openDialog(venster, {
		initialFocus: document.getElementById('modal-close'),
		onClose: function () {
			if (kijker) kijker.disconnect();
			terug();
			if (history.state && history.state.foto) history.back(); // gesloten met de knop: de stap in de geschiedenis ook weg
			return naSluiten && naSluiten(nu);
		}
	});
	history.pushState(Object.assign({}, history.state, { foto: true }), '');
	ga(start || 0, true);
	if (!('IntersectionObserver' in window)) return;
	kijker = new IntersectionObserver(function (entries) {
		entries.forEach(function (e) { if (e.intersectionRatio >= 0.6) zet(dias().indexOf(e.target)); });
	}, { root: baan, threshold: 0.6 });
	dias().forEach(function (dia) { kijker.observe(dia); });
}

export function initLightbox() {
	if (!venster) return;
	document.getElementById('modal-close').addEventListener('click', function () { closeDialog(venster); });
	vorige.addEventListener('click', function () { stap(-1); });
	volgende.addEventListener('click', function () { stap(1); });
	baan.addEventListener('click', function (event) {
		const dia = event.target.closest('.foto-dia');
		if (!event.target.closest('button')) { if (dichtbij()) terug(); else closeDialog(venster); } // naast de foto
		else if (dichtbij()) terug();
		else haalDichterbij(dia, event);
	});
	baan.addEventListener('pointermove', function (event) {
		const dia = dichtbij();
		if (!dia || event.pointerType !== 'mouse') return;
		const r = dia.getBoundingClientRect();
		dia.scrollLeft = (event.clientX - r.left) / r.width * (dia.scrollWidth - dia.clientWidth);
		dia.scrollTop = (event.clientY - r.top) / r.height * (dia.scrollHeight - dia.clientHeight);
	});
	document.addEventListener('keydown', function (event) {
		if (!isOpen(venster) || dichtbij()) return;
		if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
		event.preventDefault(); // anders schuift de browser de rij zelf ook nog een stukje
		stap(event.key === 'ArrowLeft' ? -1 : 1);
	});
	window.addEventListener('popstate', function () { if (isOpen(venster)) closeDialog(venster); });
	// Telefoon gedraaid of venster versmald: dezelfde foto weer netjes in beeld. Alleen de hoogte (de adresbalk die in- en
	// uitklapt) telt niet, anders sprong je tijdens het inzoomen terug.
	let breedte = window.innerWidth;
	window.addEventListener('resize', function () {
		if (window.innerWidth === breedte) return;
		breedte = window.innerWidth;
		if (isOpen(venster)) ga(nu, true);
	});
}
