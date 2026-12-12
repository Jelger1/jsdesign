// Setprijzen (products.json > bundel). Losse producten uit één groep worden in de winkelwagen vanzelf zo voordelig
// mogelijk samengevoegd, zodat de prijs altijd klopt, hoe iemand ook kiest. Eerste groep: de Limburgse kerstornamenten
// (eigenaar 9-12-2026, prijzen 12-12-2026): €3,95 per stuk en 3 naar keuze €10. De set van alle 7 is vervallen;
// de code kan zo'n set nog steeds aan, voor een groep die hem wel heeft.
//
// Drie soorten producten in een groep (build.js controleert de opbouw):
// - los:      bundel { groep, kort }      kort = de naam in de keuzetekst ("D'r Joep")
// - keuze:    bundel { groep, keuze: 3 }  één variant; welke het zijn gaat als tekst mee ("D'r Joep, Poefel, Vlaai")
// - alle:     bundel { groep, alle: true } en set: [alle losse producten]
//
// De winkelwagen bewaart wat de klant kiest (losse ornamenten, of de hele set). Bij het tonen rekent hij het voordeel uit
// en bij het bestellen gaan de samengevoegde regels naar de functie (supabase/functions/formulier), die elke regel
// narekent als prijs × aantal. Er hoeft daar dus niets te veranderen.
//
// Geen DOM en geen imports: ook te gebruiken in de tests (tools/test-bundel.mjs).

function centen(bedrag) { return Math.round(Number(bedrag) * 100); }

// De groepen uit de catalogus: per groep de losse producten (in de volgorde van de set "alle"), het keuzeproduct en de set
export function groepen(catalog) {
	const uit = {};
	function groep(naam) {
		return uit[naam] || (uit[naam] = { naam: naam, leden: [], kort: {}, prijs: {}, variant: {}, keuze: null, alle: null });
	}
	Object.keys(catalog).forEach(function (id) {
		const p = catalog[id];
		const b = p && p.bundel;
		if (!b || p.sale !== 'cart' || !(p.variants || []).length) return;
		const g = groep(b.groep);
		const v = p.variants[0];
		if (b.kort) {
			g.leden.push(id);
			g.kort[id] = b.kort;
			g.prijs[id] = centen(v.price);
			g.variant[id] = v.id;
		} else if (b.keuze) {
			g.keuze = { id: id, variant: v.id, aantal: b.keuze, prijs: centen(v.price) };
		} else if (b.alle) {
			g.alle = { id: id, variant: v.id, prijs: centen(v.price), set: (p.set || []).slice() };
		}
	});
	// Vaste volgorde: die van de set, anders die van de catalogus
	Object.keys(uit).forEach(function (naam) {
		const g = uit[naam];
		if (g.alle && g.alle.set.length) {
			g.leden.sort(function (a, b) { return g.alle.set.indexOf(a) - g.alle.set.indexOf(b); });
			// Een set hoort precies alle losse producten te bevatten; anders telt hij hier niet als "alle"
			if (g.alle.set.length !== g.leden.length || g.alle.set.some(function (id) { return !g.kort[id]; })) g.alle = null;
		}
	});
	return uit;
}

// De goedkoopste verdeling van een stapel losse stuks: k complete sets, t keuzegroepjes, de rest los.
// stuks: { id: aantal }. Geeft { k, t, kosten (centen), los: [ids], groepjes: [[ids]] }.
function verdeel(stuks, g) {
	const n = g.leden.length;
	const totaal = g.leden.reduce(function (som, id) { return som + (stuks[id] || 0); }, 0);
	const kMax = g.alle ? Math.min.apply(null, g.leden.map(function (id) { return stuks[id] || 0; })) : 0;
	const enkel = g.leden.length ? g.prijs[g.leden[0]] : 0;
	let beste = null;
	// Van veel naar weinig sets: bij gelijke prijs wint de complete set
	for (let k = kMax; k >= 0; k--) {
		const rest = totaal - k * n;
		const t = g.keuze && g.keuze.prijs < g.keuze.aantal * enkel ? Math.floor(rest / g.keuze.aantal) : 0;
		const kosten = k * (g.alle ? g.alle.prijs : 0) + t * (g.keuze ? g.keuze.prijs : 0) + (rest - t * (g.keuze ? g.keuze.aantal : 0)) * enkel;
		if (!beste || kosten < beste.kosten) beste = { k: k, t: t, kosten: kosten };
	}
	// Wat er na de complete sets over is, op vaste volgorde; de eerste t × aantal vormen de groepjes
	const over = [];
	g.leden.forEach(function (id) {
		for (let i = 0; i < (stuks[id] || 0) - beste.k; i++) over.push(id);
	});
	const groepjes = [];
	const grootte = g.keuze ? g.keuze.aantal : 0;
	for (let i = 0; i < beste.t; i++) groepjes.push(over.slice(i * grootte, (i + 1) * grootte));
	beste.los = over.slice(beste.t * grootte);
	beste.groepjes = groepjes;
	return beste;
}

// regels: [{ id, variant, qty, text }] zoals de winkelwagen ze bewaart.
// Geeft { regels, voordeel (euro), groepen: [{ naam, voordeel, uitleg }] }:
// - regels: wat er besteld wordt, met de setproducten erin (zelfde vorm, nieuwe regels zonder "text" behalve de keuze)
// - voordeel: hoeveel goedkoper dat is dan de regels los
export function bundel(regels, catalog) {
	const gr = groepen(catalog);
	const perGroep = {};
	const uit = [];
	regels.forEach(function (r) {
		const p = catalog[r.id];
		const b = p && p.bundel;
		const g = b && gr[b.groep];
		// Alleen losse stuks en de complete set tellen mee; een keuzeregel (komt niet uit de winkelwagen) blijft zoals hij is
		const telt = g && (b.kort || (b.alle && g.alle && g.alle.id === r.id));
		if (!telt) { uit.push(r); return; }
		let s = perGroep[b.groep];
		if (!s) {
			s = perGroep[b.groep] = { stuks: {}, waarde: 0, sets: 0 };
			uit.push({ plek: b.groep }); // hier komen de regels van de groep
		}
		const variant = (p.variants || []).find(function (v) { return v.id === r.variant; }) || p.variants[0];
		s.waarde += centen(variant.price) * r.qty;
		if (b.kort) s.stuks[r.id] = (s.stuks[r.id] || 0) + r.qty;
		else {
			s.sets += r.qty;
			g.leden.forEach(function (id) { s.stuks[id] = (s.stuks[id] || 0) + r.qty; });
		}
	});

	const samenvatting = [];
	let voordeel = 0;
	const klaar = [];
	uit.forEach(function (r) {
		if (!r.plek) { klaar.push(r); return; }
		const g = gr[r.plek];
		const s = perGroep[r.plek];
		const v = verdeel(s.stuks, g);
		if (v.k) klaar.push({ id: g.alle.id, variant: g.alle.variant, qty: v.k, text: '' });
		// Gelijke groepjes worden één regel met een aantal
		const keuzes = [];
		v.groepjes.forEach(function (ids) {
			const tekst = ids.map(function (id) { return g.kort[id]; }).join(', ');
			const al = keuzes.find(function (x) { return x.text === tekst; });
			if (al) al.qty += 1;
			else keuzes.push({ id: g.keuze.id, variant: g.keuze.variant, qty: 1, text: tekst });
		});
		keuzes.forEach(function (x) { klaar.push(x); });
		const los = {};
		v.los.forEach(function (id) { los[id] = (los[id] || 0) + 1; });
		g.leden.forEach(function (id) { if (los[id]) klaar.push({ id: id, variant: g.variant[id], qty: los[id], text: '' }); });

		const verschil = s.waarde - v.kosten;
		voordeel += verschil;
		if (verschil > 0) {
			// Een set die al als set in de wagen lag, heeft zijn setprijs al: die hoort niet in de uitleg van dit voordeel
			const delen = [];
			const nieuweSets = Math.max(0, v.k - s.sets);
			if (nieuweSets) delen.push((nieuweSets > 1 ? nieuweSets + '× ' : '') + 'alle ' + g.leden.length);
			if (v.t) delen.push((v.t > 1 ? v.t + '× ' : '') + g.keuze.aantal + ' naar keuze');
			samenvatting.push({ naam: g.naam, voordeel: verschil / 100, uitleg: delen.join(' + ') });
		}
	});
	return { regels: klaar, voordeel: voordeel / 100, groepen: samenvatting };
}
