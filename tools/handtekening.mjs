// E-mailhandtekening voor Gmail in de stijl van de site: maakt de plaatjes en docs/mails/handtekening.html.
//
//   node tools/handtekening.mjs
//
// Het merkdeel is een donkere kaart zoals de site: links het logo, rechts de drie pijlers als label in de vorm van het
// blokje (zoals .kaart-label in components.css), elk een link naar de pijlerpagina. Daaronder de knop "Bekijk mijn werk",
// aqua met de raspberry extrude (.btn.primary bij aanwijzen). De kaart is in stukken gesneden (logo + drie labels), zodat
// elk label apart klikbaar is; in de mail sluiten de stukken naadloos op elkaar aan. De achtergrond zit in de plaatjes:
// een kleur in de HTML zou de donkere modus van de Gmail-app omkeren, plaatjes laat hij met rust.
// Naam, adres en links blijven gewone tekst, zodat ze leesbaar zijn als iemand plaatjes uit heeft staan.
//
// Edge (headless) tekent alles op 3x in de lettertypen van de site (assets/fonts). Gmail bewaart plaatjes per adres:
// verander je iets aan de plaatjes, verhoog dan VERSIE, draai dit opnieuw, rol uit en plak de handtekening opnieuw.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const VERSIE = 'v2';
const UIT = path.join(ROOT, 'assets/handtekening', VERSIE);
const SCHAAL = 3;
const site = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/site.json'), 'utf8'));
const pijlers = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/pillars.json'), 'utf8'));
const KLEUR = { slate: '#080a0d', sage: '#f3fffd', aqua: '#03bcca', raspberry: '#f10067' };
const PIJLERKLEUR = { branding: KLEUR.raspberry, digitaal: KLEUR.aqua, tastbaar: KLEUR.sage };
const KNOP = { tekst: 'Bekijk mijn werk', pad: 'portfolio/' };

const BROWSERS = [
	process.env.MAIL_BROWSER,
	'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
	'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
	'C:/Program Files/Google/Chrome/Application/chrome.exe'
].filter(Boolean);

// Het logo uit de header in de kleuren van header.css (zoals gekleurdLogoSvg in build.js)
function logoSvg() {
	const kleuren = { digitaal: KLEUR.aqua, branding: KLEUR.raspberry, tastbaar: KLEUR.sage };
	return fs.readFileSync(path.join(ROOT, 'src/partials/logo.svg'), 'utf8')
		.replace(/class="logo-deel logo-deel--(\w+)"/g, (m, deel) => 'fill="' + kleuren[deel] + '"')
		.replace('fill="currentColor"', 'fill="' + KLEUR.sage + '"')
		.replace(/ (width|height)="[\d.]+"/g, '');
}

// De tekenpagina. Kolom 2 en de knop krijgen na het laden een hele breedte in pixels, zodat de stukken precies passen.
function tekenpagina() {
	const fonts = 'file:///' + path.join(ROOT, 'assets/fonts').replace(/\\/g, '/');
	const labels = pijlers.map((p, i) => '<div class="cel rij' + (i + 1) + '" id="label-' + p.id + '"><span class="label" style="background:' + PIJLERKLEUR[p.id] + '">' + p.label + '</span></div>').join('');
	return '<!doctype html><html><head><meta charset="utf-8"><style>'
		+ '@font-face{font-family:"DM Sans";font-weight:300 700;src:url("' + fonts + '/dm-sans-latin.woff2") format("woff2")}'
		+ '@font-face{font-family:"JetBrains Mono";font-weight:300 800;src:url("' + fonts + '/jetbrains-mono-latin.woff2") format("woff2")}'
		+ 'html,body{margin:0;padding:0;background:transparent;-webkit-font-smoothing:antialiased}'
		+ '.kaart{position:absolute;left:20px;top:20px;display:grid;grid-template-columns:168px auto;grid-template-rows:40px 30px 40px;border-radius:10px;overflow:hidden}'
		+ '.kaart>div{background:' + KLEUR.slate + '}'
		+ '#logo{grid-row:1 / 4;display:flex;align-items:center;padding:0 18px}'
		+ '#logo svg{display:block;width:132px;height:auto}'
		+ '.cel{display:flex;padding-right:18px}'
		+ '.rij1{align-items:flex-end;padding-bottom:4px}.rij2{align-items:center}.rij3{align-items:flex-start;padding-top:4px}'
		// Het label in de vorm van het blokje: .kaart-label (components.css), 22 px hoog
		+ '.label{--h:22px;--tl:calc(var(--h) * 0.808);--bl:calc(var(--h) * 0.818);display:inline-flex;align-items:center;height:var(--h);padding:0 calc(var(--h) * 0.95);'
		+ 'color:' + KLEUR.slate + ';font:700 10.5px/1 "JetBrains Mono";letter-spacing:0.08em;text-transform:uppercase;white-space:nowrap;'
		+ 'clip-path:polygon(0 56.5%, var(--tl) 0, calc(100% - var(--bl)) 0, 100% 43.5%, calc(100% - var(--tl)) 100%, var(--bl) 100%)}'
		// De knop: .btn.primary in de stand bij aanwijzen (een laag omhoog, raspberry eronder), iets kleiner voor een mail
		+ '#knop{position:absolute;left:20px;top:180px;box-sizing:border-box;padding:9px 18px;border-radius:9999px;background:' + KLEUR.aqua + ';color:' + KLEUR.slate + ';'
		+ 'font:700 13.5px/16px "DM Sans";white-space:nowrap;box-shadow:4px 4px 0 0 ' + KLEUR.raspberry + '}'
		+ '</style></head><body>'
		+ '<div class="kaart" id="kaart"><div id="logo">' + logoSvg() + '</div>' + labels + '</div>'
		+ '<div id="knop">' + KNOP.tekst + '</div>'
		+ '</body></html>';
}

async function tekenStukken() {
	const browser = BROWSERS.find((b) => fs.existsSync(b));
	if (!browser) throw new Error('Geen Edge of Chrome gevonden; zet MAIL_BROWSER op het pad van de browser');
	const profiel = fs.mkdtempSync(path.join(os.tmpdir(), 'handtekening-'));
	const proces = spawn(browser, ['--headless=new', '--hide-scrollbars', '--no-first-run', '--allow-file-access-from-files', '--remote-debugging-port=0', '--user-data-dir=' + profiel, 'about:blank'], { stdio: 'ignore' });
	const slaap = (ms) => new Promise((r) => setTimeout(r, ms));
	let poort;
	for (let i = 0; i < 150 && !poort; i++) { await slaap(100); const f = path.join(profiel, 'DevToolsActivePort'); if (fs.existsSync(f)) poort = fs.readFileSync(f, 'utf8').split('\n')[0].trim(); }
	if (!poort) throw new Error('De browser startte niet');
	const v = await (await fetch('http://127.0.0.1:' + poort + '/json/version')).json();
	const ws = new WebSocket(v.webSocketDebuggerUrl);
	await new Promise((r) => { ws.onopen = r; });
	let id = 0; const wacht = new Map();
	ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && wacht.has(m.id)) { wacht.get(m.id)(m.result || m.error); wacht.delete(m.id); } };
	const stuur = (method, params = {}, sessionId) => { const i = ++id; ws.send(JSON.stringify({ id: i, method, params, sessionId })); return new Promise((r) => wacht.set(i, r)); };
	const maten = {};
	try {
		const { targetId } = await stuur('Target.createTarget', { url: 'about:blank' });
		const { sessionId } = await stuur('Target.attachToTarget', { targetId, flatten: true });
		const s = (m, p) => stuur(m, p, sessionId);
		await s('Page.enable');
		await s('Emulation.setDeviceMetricsOverride', { width: 600, height: 400, deviceScaleFactor: SCHAAL, mobile: false });
		await s('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } });
		const pad = path.join(profiel, 'handtekening.html');
		fs.writeFileSync(pad, tekenpagina());
		await s('Page.navigate', { url: 'file:///' + pad.replace(/\\/g, '/') });
		await slaap(300);
		// Hele pixels: kolom 2 zo breed als het breedste label (plus de rand), de knop naar boven afgerond
		const r = await s('Runtime.evaluate', { returnByValue: true, awaitPromise: true, expression: `document.fonts.ready.then(() => {
			const kaart = document.getElementById('kaart'), knop = document.getElementById('knop');
			const kolom2 = Math.ceil(Math.max(...[...document.querySelectorAll('.cel')].map((c) => c.getBoundingClientRect().width)));
			kaart.style.gridTemplateColumns = '168px ' + kolom2 + 'px';
			knop.style.width = Math.ceil(knop.getBoundingClientRect().width) + 'px';
			const vak = (el, extra) => { const b = el.getBoundingClientRect(); return { x: b.left, y: b.top, w: b.width + extra, h: b.height + extra }; };
			const uit = { logo: vak(document.getElementById('logo'), 0), knop: vak(knop, 4) };
			document.querySelectorAll('.cel').forEach((c) => { uit[c.id] = vak(c, 0); });
			uit.fonts = [...document.fonts].filter((f) => f.status === 'loaded').length;
			return JSON.stringify(uit);
		})` });
		const vakken = JSON.parse(r.result.value);
		if (vakken.fonts < 2) throw new Error('Lettertypen niet geladen');
		delete vakken.fonts;
		fs.mkdirSync(UIT, { recursive: true });
		for (const [naam, b] of Object.entries(vakken)) {
			for (const k of ['x', 'y', 'w', 'h']) if (!Number.isInteger(b[k])) throw new Error(naam + ': geen hele pixel (' + k + ' = ' + b[k] + ')');
			const foto = await s('Page.captureScreenshot', { format: 'png', clip: { x: b.x, y: b.y, width: b.w, height: b.h, scale: 1 }, captureBeyondViewport: true });
			fs.writeFileSync(path.join(UIT, naam + '.png'), Buffer.from(foto.data, 'base64'));
			maten[naam] = { w: b.w, h: b.h };
		}
	} finally {
		ws.close();
		proces.kill();
	}
	return maten;
}

const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// De handtekening zelf: alles inline, want Gmail laadt geen stylesheets
function handtekening(maten) {
	const basis = site.url + '/assets/handtekening/' + VERSIE + '/';
	const img = (naam, alt) => '<img src="' + basis + naam + '.png" width="' + maten[naam].w + '" height="' + maten[naam].h + '" alt="' + esc(alt) + '" style="display:block;width:' + maten[naam].w + 'px;height:' + maten[naam].h + 'px;border:0;">';
	const link = (href, inhoud, stijl) => '<a href="' + esc(href) + '" style="' + (stijl || 'text-decoration:none;') + '">' + inhoud + '</a>';
	const tekstlink = 'color:#027a84;text-decoration:none;';
	const punt = '<span style="color:#b4bcc4;">&nbsp;&nbsp;&middot;&nbsp;&nbsp;</span>';
	const a = site.address || {};
	const tabel = 'cellpadding="0" cellspacing="0" border="0" role="presentation" style="border-collapse:collapse;"';
	const labels = pijlers.map((p) => '<tr><td style="padding:0;">' + link(site.url + '/' + p.path, img('label-' + p.id, p.label)) + '</td></tr>').join('\n');
	return '<table cellpadding="0" cellspacing="0" border="0" role="presentation" style="border-collapse:collapse;font-family:Arial,Helvetica,sans-serif;">\n'
		+ '<tr><td style="padding:0;font-size:16px;line-height:20px;font-weight:bold;color:#151920;">' + esc(site.owner) + '</td></tr>\n'
		+ '<tr><td style="padding:4px 0 0 0;font-size:13px;line-height:20px;">' + link('mailto:' + site.email, esc(site.email), 'color:#151920;text-decoration:none;') + '</td></tr>\n'
		+ '<tr><td style="padding:0 0 14px 0;font-size:13px;line-height:20px;">'
		+ link(site.url, esc(site.url.replace(/^https?:\/\//, '')), tekstlink + 'font-weight:bold;') + punt
		+ link(site.socials.instagram, 'Instagram', tekstlink) + punt + link(site.socials.linkedin, 'LinkedIn', tekstlink) + '</td></tr>\n'
		+ '<tr><td style="padding:0 0 14px 0;"><table ' + tabel + '><tr>\n'
		+ '<td style="padding:0;vertical-align:top;">' + link(site.url, img('logo', site.name)) + '</td>\n'
		+ '<td style="padding:0;vertical-align:top;"><table ' + tabel + '>\n' + labels + '\n</table></td>\n'
		+ '</tr></table></td></tr>\n'
		+ '<tr><td style="padding:0 0 12px 0;">' + link(site.url + '/' + KNOP.pad, img('knop', KNOP.tekst)) + '</td></tr>\n'
		+ '<tr><td style="padding:0;font-size:11px;line-height:16px;color:#6b7480;">' + esc(a.city) + '&nbsp;&nbsp;&middot;&nbsp;&nbsp;KvK ' + esc(site.kvk) + '</td></tr>\n'
		+ '</table>';
}

function tekstversie() {
	return [site.owner, site.name + ' · ' + pijlers.map((p) => p.label).join(' · '), site.url.replace(/^https?:\/\//, '')].join('\n');
}

// De pagina waarmee Jelger de handtekening kopieert (open in Chrome of Edge)
function pagina(maten) {
	return `<!DOCTYPE html>
<html lang="nl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>E-mailhandtekening ${esc(site.name)}</title>
<!-- Gemaakt door tools/handtekening.mjs: pas dat script aan, niet deze pagina. De plaatjes staan op
     ${site.url}/assets/handtekening/${VERSIE}/ en laden pas als de site is uitgerold. -->
<style>
	body { margin: 0; background: #eef2f2; color: #151920; font: 15px/1.5 system-ui, "Segoe UI", Arial, sans-serif; }
	main { max-width: 640px; margin: 40px auto; padding: 0 20px; }
	h1 { font-size: 22px; margin: 0 0 4px; }
	h2 { font-size: 16px; margin: 32px 0 8px; }
	p { margin: 0 0 12px; }
	.vak { background: #fff; border: 1px solid #d5dcdc; border-radius: 12px; padding: 28px; }
	.knoppen { display: flex; gap: 12px; align-items: center; flex-wrap: wrap; margin: 20px 0 0; }
	button { font: inherit; font-weight: 600; border: 0; border-radius: 8px; padding: 10px 18px; background: #080a0d; color: #f3fffd; cursor: pointer; }
	button:hover { background: #027a84; }
	button.licht { background: #fff; color: #151920; border: 1px solid #b4bcc4; }
	button.licht:hover { background: #f3fffd; }
	.status { color: #027a84; font-weight: 600; }
	ol { padding-left: 20px; margin: 0; }
	li { margin: 0 0 8px; }
	pre { background: #fff; border: 1px solid #d5dcdc; border-radius: 8px; padding: 14px 16px; font: 14px/1.5 Consolas, monospace; margin: 0; white-space: pre-wrap; }
	.klein { font-size: 13px; color: #5b6470; }
</style>
</head>
<body>
<main>
	<h1>E-mailhandtekening</h1>
	<p class="klein">Voor ${esc(site.email)}.</p>

	<div class="vak">
		<div id="handtekening">${handtekening(maten)}</div>
		<div class="knoppen">
			<button type="button" id="kopieer">Kopieer handtekening</button>
			<span class="status" id="status" role="status"></span>
		</div>
	</div>

	<h2>In Gmail zetten (op de computer)</h2>
	<ol>
		<li>Klik hierboven op <b>Kopieer handtekening</b>.</li>
		<li>Open Gmail, klik rechtsboven op het tandwiel en dan op <b>Alle instellingen bekijken</b>.</li>
		<li>Scrol op het tabblad <b>Algemeen</b> naar <b>Handtekening</b> en klik op <b>Nieuwe maken</b>. Noem hem <i>${esc(site.name)}</i>.</li>
		<li>Klik in het lege vak en plak met <b>Ctrl+V</b>.</li>
		<li>Kies hem onder <b>Standaardinstellingen handtekening</b> bij <i>Voor nieuwe e-mails</i> en bij <i>Bij antwoorden/doorsturen</i>.</li>
		<li>Wil je het streepje <i>--</i> boven de handtekening kwijt? Vink het vakje eronder aan: handtekening vóór geciteerde tekst invoegen en de regel "--" verwijderen.</li>
		<li>Scrol helemaal naar beneden en klik op <b>Wijzigingen opslaan</b>. Stuur jezelf een testmail.</li>
	</ol>
	<p class="klein" style="margin-top:12px">Lukt de knop niet? Sleep met de muis over de handtekening, druk Ctrl+C en plak die in Gmail.</p>

	<h2>Op je telefoon</h2>
	<p>De Gmail-app heeft een eigen handtekening, en die kan alleen tekst aan. Je vindt hem in de app bij Instellingen, onder je account. Plak daar deze versie:</p>
	<pre id="tekstversie">${esc(tekstversie())}</pre>
	<div class="knoppen">
		<button type="button" class="licht" id="kopieer-tekst">Kopieer tekstversie</button>
		<span class="status" id="status-tekst" role="status"></span>
	</div>
</main>
<script>
	// Kopieert de handtekening als opgemaakte tekst (met de inline stijlen en de plaatjes) én als platte tekst. Lukt de
	// moderne manier niet, dan selecteert hij de handtekening en kopieert die zoals Ctrl+C dat zou doen.
	function kopieer(el, alsHtml, statusEl) {
		var html = alsHtml ? el.innerHTML : null;
		var tekst = el.innerText;
		function gelukt() { statusEl.textContent = 'Gekopieerd. Plak hem nu in Gmail.'; }
		function oudeManier() {
			var r = document.createRange(); r.selectNodeContents(el);
			var s = window.getSelection(); s.removeAllRanges(); s.addRange(r);
			var ok = false;
			try { ok = document.execCommand('copy'); } catch (e) {}
			s.removeAllRanges();
			if (ok) gelukt(); else statusEl.textContent = 'Kopiëren lukte niet: selecteer hem met de muis en druk Ctrl+C.';
		}
		if (navigator.clipboard && window.ClipboardItem) {
			var data = { 'text/plain': new Blob([tekst], { type: 'text/plain' }) };
			if (html) data['text/html'] = new Blob([html], { type: 'text/html' });
			navigator.clipboard.write([new ClipboardItem(data)]).then(gelukt, oudeManier);
		} else oudeManier();
	}
	document.getElementById('kopieer').addEventListener('click', function () {
		kopieer(document.getElementById('handtekening'), true, document.getElementById('status'));
	});
	document.getElementById('kopieer-tekst').addEventListener('click', function () {
		kopieer(document.getElementById('tekstversie'), false, document.getElementById('status-tekst'));
	});
</script>
</body>
</html>
`;
}

const maten = await tekenStukken();
fs.writeFileSync(path.join(ROOT, 'docs/mails/handtekening.html'), pagina(maten));
console.log('✓ Plaatjes in assets/handtekening/' + VERSIE + '/: ' + Object.entries(maten).map(([n, m]) => n + ' ' + m.w + 'x' + m.h).join(', '));
console.log('✓ docs/mails/handtekening.html (de plaatjes laden pas na uitrollen)');
