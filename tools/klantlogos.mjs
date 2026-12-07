// Zet het logo van een klant om naar de huisversie voor de logoband op de home (data/klanten.json):
// één kleur (sage, #f3fffd) op een transparante achtergrond, strak bijgesneden.
//
//   node tools/klantlogos.mjs <bron.svg|bron.png> <id>
//
// Een SVG blijft een SVG (assets/klanten/<id>.svg): stijlen, klassen en kleuren gaan eruit, alles krijgt de vulling
// van de buitenste <svg>. Een PNG of JPG wordt een PNG van 160 px hoog (assets/klanten/<id>.png):
// - met een transparante achtergrond komt de vorm uit het alfakanaal;
// - op wit (geen transparantie) komt de vorm uit hoe donker elke pixel is: wit wordt doorzichtig, donker wordt vol en
//   een lichte kleur wordt een lichtere tint. Zo blijven twee kleuren in het logo twee tinten in plaats van één blok.
//   Een licht logo op een donkere achtergrond werkt zo niet: knip dat eerst vrij.
// Haal vooraf weg wat niet in de band hoort (een sponsorregel, een jubileumtoevoeging, een zwart vlak achter de letters).
// Werkt met lijnen (stroke) of verlopen in de bron? Dan meldt het script dat; controleer het resultaat dan zelf.
// De build leest de verhouding zelf uit het bestand; het script print hem ter controle.
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const ROOT = path.resolve(import.meta.dirname, '..');
const KLEUR = '#f3fffd';
const UIT = path.join(ROOT, 'assets/klanten');

const [bron, id] = process.argv.slice(2);
if (!bron || !id || !/^[a-z0-9-]+$/.test(id)) {
	console.error('Gebruik: node tools/klantlogos.mjs <bron.svg|bron.png> <id>   (id: kleine letters, cijfers en -)');
	process.exit(1);
}
fs.mkdirSync(UIT, { recursive: true });

// Bijsnijden: render groot, laat sharp de lege rand weghalen en reken die terug naar viewBox-eenheden
async function kader(svg, vb) {
	const B = 2400;
	const schaal = B / vb[2];
	const render = svg.replace('<svg ', '<svg width="' + B + '" height="' + Math.round(vb[3] * schaal) + '" ');
	const { info } = await sharp(Buffer.from(render)).trim({ threshold: 0 }).toBuffer({ resolveWithObject: true });
	const r = function (n) { return Math.round(n * 100) / 100; };
	return [r(vb[0] - info.trimOffsetLeft / schaal), r(vb[1] - info.trimOffsetTop / schaal), r(info.width / schaal), r(info.height / schaal)];
}

async function vanSvg() {
	let t = fs.readFileSync(bron, 'utf8').replace(/^﻿/, '');
	if (/<script|<foreignObject|\son[a-z]+=|javascript:/i.test(t)) throw new Error('De bron bevat scripts of handlers; gebruik een schone export');
	if (/<image\b/i.test(t)) throw new Error('De bron bevat een ingesloten afbeelding; gebruik een vectorexport of de PNG-route');
	if (/stroke\s*(=\s*"|:\s*)(?!none)/i.test(t) || /Gradient\b/.test(t)) console.warn('Let op: de bron gebruikt lijnen of verlopen; controleer het resultaat');
	const wortel = t.match(/<svg\b[^>]*>/i);
	if (!wortel) throw new Error('Geen <svg> gevonden');
	const vbTekst = (wortel[0].match(/viewBox="([^"]+)"/i) || [])[1];
	if (!vbTekst) throw new Error('De bron heeft geen viewBox');
	const vb = vbTekst.trim().split(/[\s,]+/).map(Number);
	let binnen = t.slice(t.indexOf(wortel[0]) + wortel[0].length, t.lastIndexOf('</svg>'))
		.replace(/<!--[\s\S]*?-->/g, '')
		.replace(/<title>[\s\S]*?<\/title>/gi, '')
		.replace(/<style[\s\S]*?<\/style>/gi, '')
		.replace(/\s(class|id|data-name|fill|fill-opacity|opacity|style)="[^"]*"/gi, '')
		.replace(/<defs>\s*<\/defs>/gi, '')
		.replace(/<defs\/>/gi, '')
		.replace(/>\s+</g, '><')
		.replace(/\s{2,}/g, ' ')
		.trim();
	const svg = function (v) { return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + v.join(' ') + '" fill="' + KLEUR + '">' + binnen + '</svg>'; };
	const v = await kader(svg(vb), vb);
	const uit = path.join(UIT, id + '.svg');
	fs.writeFileSync(uit, svg(v) + '\n');
	return { uit, verhouding: v[2] / v[3] };
}

// Op wit: dekking uit de helderheid. Onder LAAG (bijna wit, ook JPEG-ruis) is doorzichtig, vanaf HOOG vol; de wortel
// houdt een lichte kleur (geel, lichtgroen) goed zichtbaar als lichtere tint.
const LAAG = 25;
const HOOG = 190;

async function vanBeeld() {
	const { data, info } = await sharp(bron).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
	const n = info.width * info.height;
	let doorzichtig = 0;
	for (let i = 0; i < n; i++) if (data[i * 4 + 3] < 250) doorzichtig++;
	const opWit = doorzichtig / n < 0.01;
	if (opWit) console.log('Geen transparantie: de vorm komt uit de helderheid (wit wordt doorzichtig)');
	const rgb = Buffer.from(KLEUR.slice(1).match(/../g).map(function (h) { return parseInt(h, 16); }));
	const pixels = Buffer.alloc(n * 4);
	for (let i = 0; i < n; i++) {
		rgb.copy(pixels, i * 4);
		let dekking = data[i * 4 + 3];
		if (opWit) {
			const licht = 0.2126 * data[i * 4] + 0.7152 * data[i * 4 + 1] + 0.0722 * data[i * 4 + 2];
			const donker = Math.min(1, Math.max(0, (255 - licht - LAAG) / (HOOG - LAAG)));
			dekking = Math.round(Math.sqrt(donker) * dekking);
		}
		pixels[i * 4 + 3] = dekking;
	}
	const bijgesneden = await sharp(pixels, { raw: { width: info.width, height: info.height, channels: 4 } })
		.trim({ threshold: 0 }).png().toBuffer();
	const uit = path.join(UIT, id + '.png');
	const res = await sharp(bijgesneden).resize({ height: 160, withoutEnlargement: true }).png({ compressionLevel: 9, palette: true }).toFile(uit);
	return { uit, verhouding: res.width / res.height };
}

const { uit, verhouding } = /\.svg$/i.test(bron) ? await vanSvg() : await vanBeeld();
console.log(path.relative(ROOT, uit).replace(/\\/g, '/') + '  verhouding ' + verhouding.toFixed(3) + '  (' + fs.statSync(uit).size + ' bytes)');
