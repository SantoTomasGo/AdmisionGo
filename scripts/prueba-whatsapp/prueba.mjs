// Prueba de la extensión contra un WhatsApp Web simulado con un editor tipo Lexical (mock.html).
// No toca el WhatsApp real. Uso: node scripts/build-extension.mjs && node scripts/prueba-whatsapp/prueba.mjs dist-ext/extension "borrador viejo"
// Revisa: borra el borrador anterior, manda la última orden (cierra la ficha anterior sin enviar) y el texto queda una sola vez.
import { createRequire } from 'node:module'; const { chromium } = createRequire(import.meta.url)('playwright');
import fs from 'node:fs';
const [ext, borrador] = process.argv.slice(2);
const mock = fs.readFileSync(new URL('./mock.html', import.meta.url),'utf8').replace("localStorage.borrador||''", JSON.stringify(borrador||''));
const plat = fs.readFileSync(new URL('./plataforma.html', import.meta.url),'utf8');
const ctx = await chromium.launchPersistentContext('', { ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}), headless: false, args: ['--headless=new', `--disable-extensions-except=${ext}`, `--load-extension=${ext}`, '--no-sandbox'] });
await ctx.route('https://web.whatsapp.com/**', r => r.fulfill({ contentType: 'text/html', body: mock }));
await ctx.route('https://santotomasgo.github.io/**', r => r.fulfill({ contentType: 'text/html', body: plat }));
const wa = await ctx.newPage(); await wa.goto('https://web.whatsapp.com/');
const pl = await ctx.newPage(); await pl.goto('https://santotomasgo.github.io/AdmisionGo/');
await pl.waitForFunction(() => document.documentElement.dataset.admisionExt);
const est = async () => { const p = ctx.pages().find(x => x.url().startsWith('https://web.whatsapp.com')); return p.evaluate(() => ({ log: LOG, caja: document.querySelector('footer [role=textbox]')?._modelo(), comentario: document.querySelector('[aria-label="Añade un comentario"]')?._modelo(), cap: document.querySelector('#admisiongo-whatsapp-flow-322 [data-current]')?.textContent })); };
const t1 = 'Hola Eduardo\nPrimera orden';
const t2 = 'Hola Eduardo\nSEGUNDA orden con *negrita*';
let r = await pl.evaluate(([t]) => enviar('56927690949', t, true, false), [t1]);
console.log('1ª orden (ficha):', r.motivo, JSON.stringify(await est()));
r = await pl.evaluate(([t]) => enviar('56927690949', t, false, false), [t2]);
console.log('2ª orden sin enviar la 1ª (solo texto):', r.motivo, JSON.stringify(await est()));
r = await pl.evaluate(([t]) => enviar('56927690949', t, true, false), [t1]);
console.log('3ª orden (ficha otra vez):', r.motivo, JSON.stringify(await est()));
const p = ctx.pages().find(x => x.url().startsWith('https://web.whatsapp.com'));
console.log('comentario visible:', await p.evaluate(() => [...document.querySelectorAll('[role=dialog] [contenteditable]')].map(e => e._modelo?.() ?? e.innerText)));
await p.click('#enviar'); await p.waitForTimeout(500);
console.log('tras pulsar Enviar:', JSON.stringify(await est()));
await ctx.close();
