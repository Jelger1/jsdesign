// De lampfamilie op een rij (components.js > familie, product.css): op lampen.html en onder elke lamp. Komt de foto in beeld, dan
// gaan ze één voor één aan, van links naar rechts, in minder dan een seconde. Eén keer: wie terugkomt met de terugknop, of wie de
// foto bij het laden al in beeld heeft, ziet ze gewoon branden. Zonder JavaScript en bij minder beweging branden ze ook.
import { onderBedekt, prefersReducedMotion } from './util.js';

export function initFamilie() {
	const vak = document.querySelector('[data-familie]');
	if (!vak || prefersReducedMotion || !('IntersectionObserver' in window)) return;
	const nav = performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
	if (nav && nav.type === 'back_forward') return;
	const beeld = vak.querySelector('.pdp-familie-beeld');
	if (beeld.getBoundingClientRect().top < window.innerHeight) return;
	vak.classList.add('is-donker');

	// Aan zodra je de rij echt ziet: negen tiende van de foto, of op een groot scherm 260 px ervan, boven de koopbalk en de
	// cookiemelding. Op een telefoon is de foto niet veel hoger dan die twee, en dan gingen de lampen erachter aan.
	let kijker = null;
	function wacht() {
		if (kijker) kijker.disconnect();
		const onder = Math.round(onderBedekt());
		const vrij = (window.innerHeight - onder - 60) * 0.8; // 60: de menubalk
		kijker = new IntersectionObserver(function (entries) {
			if (!entries[entries.length - 1].isIntersecting) return;
			kijker.disconnect();
			window.removeEventListener('cookiemelding', wacht);
			vak.classList.replace('is-donker', 'gaat-aan'); // na elkaar aan, alleen deze keer: aanwijzen moet daarna meteen werken
			setTimeout(function () { vak.classList.remove('gaat-aan'); }, 1000);
		}, { threshold: Math.max(0.1, Math.min(0.9, Math.min(260, vrij) / beeld.offsetHeight)), rootMargin: '0px 0px -' + onder + 'px 0px' });
		kijker.observe(beeld);
	}
	// Pas meten als de rij in de buurt komt (dan staat de koopbalk er), en opnieuw als de cookiemelding weggaat
	const dichtbij = new IntersectionObserver(function (entries) {
		if (!entries[entries.length - 1].isIntersecting) return;
		dichtbij.disconnect();
		wacht();
		window.addEventListener('cookiemelding', wacht);
	}, { rootMargin: '30% 0px' });
	dichtbij.observe(beeld);
}
