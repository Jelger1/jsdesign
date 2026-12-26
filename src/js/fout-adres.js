// De foutpagina (404.html): een adres met een streep of een hoofdletter te veel ("/webshop/", "/Webshop") gaat vanzelf naar de
// goede pagina. Eerst kijken of die bestaat, dan pas erheen; anders blijft de foutpagina gewoon staan. "/producten" is de map
// van de productpagina's en heeft zelf geen pagina: dan de webshop. Het portfolio is een map met een eigen beginpagina.
export function initFoutAdres() {
	if (!document.querySelector('[data-fout-adres]')) return;
	// Dubbele strepen worden één: een adres dat met // begint, zou anders naar een andere site wijzen
	const pad = location.pathname.toLowerCase().replace(/\/{2,}/g, '/').replace(/\/$/, '');
	const mappen = { '/producten': '/webshop.html', '/portfolio': '/portfolio/' };
	const goed = mappen[pad] || (/\.html$/.test(pad) ? pad : pad + '.html');
	if (!pad || goed === location.pathname) return;
	fetch(goed, { method: 'HEAD' }).then(function (antwoord) {
		if (antwoord.ok) location.replace(goed + location.search + location.hash);
	}).catch(function () { /* geen verbinding: dan blijft de foutpagina staan */ });
}
