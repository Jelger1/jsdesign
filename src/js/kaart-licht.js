// Lampkaarten op een aanraakscherm: het knopje "Licht aan" (components.js > productCard) toont het tweede kaartbeeld,
// dezelfde scène met de lamp aan. Met een muis gebeurt dat bij hover. Eén luisteraar voor de hele pagina, zodat het
// ook werkt voor kaarten die de webshop na het filteren opnieuw ordent.
export function initKaartLicht() {
	document.addEventListener('click', function (event) {
		const knop = event.target.closest('[data-kaart-licht]');
		if (!knop) return;
		const kaart = knop.closest('.product-card');
		if (!kaart) return;
		const aan = !kaart.classList.contains('is-aan');
		kaart.classList.toggle('is-aan', aan);
		knop.setAttribute('aria-pressed', aan ? 'true' : 'false');
	});
}
