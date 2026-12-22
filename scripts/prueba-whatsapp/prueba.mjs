// Prueba de la extensión contra un WhatsApp Web simulado (mock.html). No toca el WhatsApp real.
// Uso: node scripts/build-extension.mjs && node scripts/prueba-whatsapp/prueba.mjs dist-ext/extension <ok|enlace> <ficha 0|1> <malla 0|1>
// ok = el + (Nuevo chat) encuentra el número; enlace = no lo encuentra y se usa send?phone= en la misma pestaña.
import { createRequire } from 'node:module'; const { chromium } = createRequire(import.meta.url)('playwright');
import fs from 'node:fs';
const [ext, modo, ficha, malla] = process.argv.slice(2);
const mock = fs.readFileSync(new URL('./mock.html', import.meta.url),'utf8').replace("|| 'ok'", `|| '${modo}'`);
const ctx = await chromium.launchPersistentContext('', { ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}), headless: false, args: ['--headless=new', `--disable-extensions-except=${ext}`, `--load-extension=${ext}`, '--no-sandbox'] });
await ctx.route('https://web.whatsapp.com/**', r => r.fulfill({ contentType: 'text/html', body: mock }));
await ctx.route('https://santotomasgo.github.io/**', r => r.fulfill({ contentType: 'text/html', body: fs.readFileSync(new URL('./plataforma.html', import.meta.url),'utf8') }));
const wa = await ctx.newPage(); await wa.goto('https://web.whatsapp.com/');
const pl = await ctx.newPage(); await pl.goto('https://santotomasgo.github.io/AdmisionGo/');
await pl.waitForFunction(() => document.documentElement.dataset.admisionExt);
const texto = '¡Hola Eduardo! Te comparto la información de la carrera.\n\nSaludos.';
const r = await pl.evaluate(([t,f,m]) => enviar('56927690949', t, f, m), [texto, ficha==='1', malla==='1']);
console.log('respuesta:', JSON.stringify(r));
const p = ctx.pages().find(x => x.url().startsWith('https://web.whatsapp.com'));
const est = () => p.evaluate(() => ({ url: location.href, log: LOG, caption: document.querySelector('#caption')?.textContent, caja: document.querySelector('footer [contenteditable]')?.textContent, prev: document.querySelector('#prev')?.textContent?.slice(0,30) }));
console.log('antes de enviar:', JSON.stringify(await est()));
if (r.ok) {
  if (await p.$('#enviar')) await p.click('#enviar'); else await p.press('footer [contenteditable]', 'Enter');
  await p.waitForTimeout(3500);
  console.log('tras 1er envío:', JSON.stringify(await est()));
}
await ctx.close();
