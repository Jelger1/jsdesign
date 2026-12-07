// Welke klanten uit de boekhouding (factuur-maker-jelgers3d) staan nog niet in de logoband op de home?
//
//   node tools/klanten-check.mjs [pad/naar/administratie.sqlite]
//
// Leest de database alleen (er verandert niets). Zonder pad: de map uit JD_DATA, anders
// Documenten/JelgersDesign Administratie, net als de boekhouding zelf. Een klant telt als verwerkt als zijn naam in
// data/klanten.json staat, bij een logo (administratie) of bij nietInDeBand. Particulieren en inactieve klanten slaat
// het over. Nieuwe klant met logo: node tools/klantlogos.mjs <bron> <id> en een regel in data/klanten.json > logos.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const ROOT = path.resolve(import.meta.dirname, '..');
const map = process.env.JD_DATA || path.join(os.homedir(), 'Documents', 'JelgersDesign Administratie');
const db = process.argv[2] || path.join(map, 'administratie.sqlite');
if (!fs.existsSync(db)) {
	console.error('Geen administratie gevonden op ' + db + '. Geef het pad mee: node tools/klanten-check.mjs <administratie.sqlite>');
	process.exit(1);
}

const klanten = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/klanten.json'), 'utf8'));
const bekend = new Set(klanten.logos.flatMap(function (l) { return l.administratie || []; })
	.concat((klanten.nietInDeBand || []).map(function (n) { return n.administratie; }))
	.map(function (n) { return n.normalize('NFC').toLowerCase(); }));

const verbinding = new DatabaseSync(db, { readOnly: true });
const rijen = verbinding.prepare(
	"SELECT k.naam, (SELECT COUNT(*) FROM facturen f WHERE f.klant_id = k.id) AS facturen, " +
	"(SELECT MAX(f.factuurdatum) FROM facturen f WHERE f.klant_id = k.id) AS laatste " +
	'FROM klanten k WHERE k.is_particulier = 0 AND k.actief = 1 ORDER BY k.naam'
).all();
verbinding.close();

const nieuw = rijen.filter(function (r) { return !bekend.has(String(r.naam).normalize('NFC').toLowerCase()); });
console.log(rijen.length + ' zakelijke klanten in de boekhouding, ' + klanten.logos.length + ' logo\'s in de band.');
if (!nieuw.length) {
	console.log('Alles verwerkt: elke klant staat in de band of bewust bij nietInDeBand.');
} else {
	console.log('\nNog niet verwerkt (' + nieuw.length + '):');
	nieuw.forEach(function (r) { console.log(' - ' + r.naam + ' (' + r.facturen + ' facturen' + (r.laatste ? ', laatste ' + r.laatste : '') + ')'); });
	console.log('\nVraag eerst toestemming voor het logo. Dan: node tools/klantlogos.mjs <bron> <id> en een regel in data/klanten.json > logos,');
	console.log('of zet de klant met een reden bij nietInDeBand.');
	process.exitCode = 2;
}
