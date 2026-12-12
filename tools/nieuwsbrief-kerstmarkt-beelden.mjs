// Maakt de plaatjes voor de nieuwsbrief "Kom je langs op Rolduc?" (tools/mail-kerstmarkt.mjs) in
// assets/nieuwsbrief/2026-12/. De build zet ze op de site, zodat de mail ze daar laadt.
// JPG en PNG (klassiek Outlook toont geen WebP), op dubbele grootte voor scherpe schermen.
//
//   node tools/nieuwsbrief-kerstmarkt-beelden.mjs
//
// Bronnen: de productbeelden in assets/ en de beelden van de Kerstwereld-posts (socials/posts/Kerstwereld-Rolduc).
// Geen label "3D-weergave" in de beelden: Jelger wil dat in deze mail nergens (12-12-2026).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const UIT = path.join(ROOT, 'assets/nieuwsbrief/2026-12');
const POSTS = path.join(ROOT, '../socials/posts/Kerstwereld-Rolduc/_bron/beeld');
fs.mkdirSync(UIT, { recursive: true });
const jpg = { quality: 82, mozjpeg: true };

// 1. Abdij Rolduc: het eigen 3D-model in avondlicht, doorzichtig, op het donkere paneel (528 breed in de mail)
async function rolduc() {
	const buf = await sharp(path.join(POSTS, 'rolduc-nacht.png')).trim().toBuffer();
	await sharp(buf).resize(1056).png({ palette: true, quality: 90, compressionLevel: 9 }).toFile(path.join(UIT, 'rolduc.png'));
}

// 2. De zeven kersthangers (248 x 310 in de mail)
async function kersthangers() {
	await sharp(path.join(POSTS, 'kersthangers-groep.png')).resize(496, 620)
		.jpeg(jpg).toFile(path.join(UIT, 'kersthangers.jpg'));
}

// 3. De Koempel-eend Kerst-editie, over de hele breedte van het paneel (600 x 450 in de mail)
async function kerstEend() {
	await sharp(path.join(ROOT, 'assets/koempel-eend-kerst-01.jpg'))
		.extract({ left: 0, top: 600, width: 2000, height: 1500 }).resize(1200, 900)
		.jpeg(jpg).toFile(path.join(UIT, 'kerst-eend.jpg'));
}

// 4. Ook op de kraam, in vier vlakken van 2 x 2 (256 x 256 in de mail): echte productfoto's (vrijstaand) op een licht
// tegeltje, en een vierde vlak voor wat nog niet in de webshop staat. Het tegeltje zit in het plaatje, zodat een zwarte
// D'r Joep ook in een donkere modus zichtbaar blijft.
const TEGEL = { b: 512, h: 512, kleur: '#e1efed' };
function tegel(kleur) {
	return Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="' + TEGEL.b + '" height="' + TEGEL.h + '"><rect width="' + TEGEL.b + '" height="' + TEGEL.h + '" rx="28" fill="' + (kleur || TEGEL.kleur) + '"/></svg>');
}
async function past(bestand, b, h) {
	return sharp(path.join(POSTS, bestand)).trim().resize(b, h, { fit: 'inside' }).png().toBuffer({ resolveWithObject: true });
}
async function opTegel(naar, lagen) {
	const delen = [];
	for (const l of lagen) {
		const { data, info } = await past(l.bestand, l.b, l.h);
		delen.push({ input: data, left: Math.round(l.x - info.width / 2), top: Math.round(l.y - info.height / 2) });
	}
	await sharp(tegel()).composite(delen).png({ compressionLevel: 9 }).toFile(path.join(UIT, naar));
}
// Vlak 4: drie blokjes uit de huisstijl (--js-blok) op elkaar, als lagen van een print. De bovenste is nog een
// stippellijn: nog in de maak. Geen tekst in het beeld, die staat eronder in de mail.
const BLOK = [[100, 43.5], [50.3, 100], [0, 56.5], [49.7, 0]];
function blok(x, y, breed, stijl) {
	const pts = BLOK.map(([a, b]) => (x + a * breed / 100).toFixed(1) + ',' + (y + b * breed / 100).toFixed(1)).join(' ');
	return '<polygon points="' + pts + '" ' + stijl + '/>';
}
async function meer() {
	const B = 250, x = (TEGEL.b - B) / 2;
	const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + TEGEL.b + '" height="' + TEGEL.h + '">'
		// de stippellijn eerst, zodat het aqua blokje eroverheen valt en de lijn er alleen bovenuit steekt
		+ blok(x, 56, B, 'fill="none" stroke="#f3fffd" stroke-width="6" stroke-dasharray="18 14" stroke-linejoin="round"')
		+ blok(x, 214, B, 'fill="#f10067"')
		+ blok(x, 135, B, 'fill="#03bcca"')
		+ '</svg>';
	await sharp(tegel('#151920')).composite([{ input: Buffer.from(svg) }]).png({ compressionLevel: 9 }).toFile(path.join(UIT, 'kraam-meer.png'));
}
async function kraam() {
	await opTegel('kraam-joep.png', [{ bestand: 'dr-joep-zwart.png', b: 300, h: 440, x: 256, y: 256 }]);
	await opTegel('kraam-lamp.png', [{ bestand: '3d-mijnlamp2.png', b: 300, h: 440, x: 256, y: 256 }]);
	await opTegel('kraam-sleutelhangers.png', [
		{ bestand: 'Kirchroa-Sleutelhanger.png', b: 380, h: 200, x: 256, y: 150 },
		{ bestand: 'Vlaai-sleutelhanger.png', b: 210, h: 190, x: 142, y: 368 },
		{ bestand: 'Poefel-Sleutelhanger.png', b: 210, h: 180, x: 372, y: 374 }
	]);
	await meer();
}

await Promise.all([rolduc(), kersthangers(), kerstEend(), kraam()]);
for (const f of fs.readdirSync(UIT)) {
	const m = await sharp(path.join(UIT, f)).metadata();
	console.log(f.padEnd(26), (m.width + 'x' + m.height).padEnd(10), Math.round(fs.statSync(path.join(UIT, f)).size / 1024) + ' kB');
}
