import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { usageScript } from '../../src/lib/usage-script.mjs';

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ serviceWorkers: 'block', viewport:{width:1200,height:800} });
const events = [];
const mutant = process.env.PRIVACY_BROWSER_MUTANT;
let deferScript = false, releaseScript;
const root = new URL('../../public/', import.meta.url);
const html = `<!doctype html><html><head><link rel="stylesheet" href="/social.css"><script src="/js/privacy-runtime.js"></script></head><body><div id="entry"></div><div id="settings"></div><script type="module">
import {mountAccountEntry,mountProfilePreferences} from '/js/account-entry.js';
mountAccountEntry(document.querySelector('#entry'),{auth:{authenticated:false},config:{providers:['google']},onGuest:()=>{window.guest=true;}});
await mountProfilePreferences(document.querySelector('#settings'),{auth:{authenticated:false}});window.ready=true;
</script></body></html>`;
await context.route('**/*', async route => {
  const request = route.request();
  const url = new URL(request.url());
  if (url.origin !== 'https://corosolto.com.br') return route.abort();
  if (url.pathname === '/') return route.fulfill({status:200,contentType:'text/html',body:html});
  if (url.pathname === '/social.css') return route.fulfill({status:200,contentType:'text/css',body:readFileSync(new URL('social.css',root),'utf8')});
  if (url.pathname === '/api/usage-script.js') {
    events.push({path:url.pathname});
    if (deferScript) await new Promise(resolve => { releaseScript=resolve; });
    return route.fulfill({status:200,contentType:'application/javascript',body:usageScript}).catch(()=>{});
  }
  if (url.pathname === '/api/usage-event') {
    events.push({path:url.pathname,headers:request.headers(),body:request.postData()});
    return route.fulfill({status:204,body:''}).catch(()=>{});
  }
  if (url.pathname.startsWith('/api/')) return route.fulfill({status:400,contentType:'application/json',body:'{}'});
  if (/^\/js\/[a-z-]+\.js$/.test(url.pathname)) {
    let body;
    try { body=readFileSync(new URL('.'+url.pathname,root),'utf8'); } catch { return route.fulfill({status:404,body:''}); }
    const mutations={
      'storage-report':['Não foi possível salvar a escolha neste navegador.','Escolha salva neste navegador.'],
      guest:["setPrivacyChoice(analytics.checked,{explicit:false});newsletterDraft=consent.checked;onGuest();","setPrivacyChoice(analytics.checked,{explicit:false});window.__csPrivacy.setPageUsage(true);newsletterDraft=consent.checked;onGuest();"],
      login:['const payload=()=>{setPrivacyChoice(analytics.checked,{explicit:false});','const payload=()=>{setPrivacyChoice(analytics.checked,{explicit:false});window.__csPrivacy.setPageUsage(true);'],
      hydration:['if(pageUsage)mountPageUsageChoice(container,{onChange:onPageChange,onError:onPageError});','if(pageUsage){window.__csPrivacy.setPageUsage(true);mountPageUsageChoice(container,{onChange:onPageChange,onError:onPageError});}'],
      default:["check.name='page-usage';check.checked=window.__csPrivacy.pageAllowed();","check.name='page-usage';check.checked=true;"],
    };
    if (mutations[mutant] && body.includes(mutations[mutant][0])) body=body.replace(...mutations[mutant]);
    return route.fulfill({status:200,contentType:'application/javascript',body});
  }
  return route.fulfill({status:404,body:''});
});
try {
  const first = await context.newPage();
  await first.addInitScript(() => localStorage.setItem('cs_privacy', JSON.stringify({version:'corosolto-analytics-v1',analytics:true})));
  await first.goto('https://corosolto.com.br/', {waitUntil:'domcontentloaded'});
  await first.waitForFunction(() => window.ready);
  const pageChoice = first.getByRole('checkbox',{name:/Permitir contagem opcional de visualizações de página/});
  assert.equal(await pageChoice.isChecked(),false, 'Page-view control must start unchecked');
  await first.evaluate(() => {
    window.__originalStorageSetItem=Storage.prototype.setItem;
    Storage.prototype.setItem=function(){throw new DOMException('Storage unavailable','SecurityError');};
  });
  const telemetryChoice=first.locator('#settings [name="analytics"]');
  await telemetryChoice.click();
  await first.waitForTimeout(100);
  assert.match(await first.locator('#settings [role="status"]').first().textContent(), /somente nesta aba/, 'A failed refusal must disclose its local scope');
  assert.equal(await telemetryChoice.isChecked(),false,'A failed refusal must remain effective locally');
  await first.evaluate(() => { Storage.prototype.setItem=window.__originalStorageSetItem; });
  await telemetryChoice.check();
  await first.evaluate(() => { document.querySelector('#settings [role="status"]').textContent='';Storage.prototype.setItem=function(){throw new DOMException('Storage unavailable','SecurityError');}; });
  await pageChoice.click();
  await first.waitForTimeout(100);
  assert.equal(await pageChoice.isChecked(),false,'A failed page-choice write must stay unchecked');
  assert.match(await first.locator('#settings [role="status"]').first().textContent(), /Não foi possível salvar/, 'A failed page-choice write must be reported');
  await first.evaluate(() => { Storage.prototype.setItem=window.__originalStorageSetItem; });

  if (process.env.PRIVACY_SCREENSHOT) await first.locator('#settings').screenshot({path:process.env.PRIVACY_SCREENSHOT});
  await first.getByRole('button',{name:'CONTINUAR COMO CONVIDADO'}).click();
  await first.waitForFunction(() => window.guest);
  assert.equal(events.length,0,'Guest entry must not grant page views');
  await first.locator('[data-provider="google"]').first().click();
  await first.waitForTimeout(100);
  assert.equal(events.length,0,'Starting login must not grant page views');
  await first.evaluate(()=>{window.telemetryEvents=0;window.addEventListener('cs-privacy-change',()=>window.telemetryEvents++);});
  await pageChoice.check();
  assert.equal(await first.evaluate(()=>window.telemetryEvents),0,'Page opt-in must not notify telemetry');
  await first.waitForFunction(() => window.__csPrivacy.pageAllowed());
  await first.waitForTimeout(100);
  assert.equal(events.filter(e=>e.path==='/api/usage-event').length,1,'Explicit choice must send one page view');
  const event=events.find(e=>e.path==='/api/usage-event');
  assert(!event.headers.cookie && !event.headers.referer, 'Page view must omit cookies and referrer');
  assert.equal(event.body,'{"event":"page_view"}');
  deferScript=true;
  const second=await context.newPage();
  await second.goto('https://corosolto.com.br/',{waitUntil:'domcontentloaded'});
  await second.waitForFunction(() => window.ready);
  await first.waitForFunction(() => document.querySelector('[name="page-usage"]')?.checked);
  assert(releaseScript,'Second document must have a pending script');
  await second.evaluate(()=>{window.telemetryEvents=0;window.addEventListener('cs-privacy-change',()=>window.telemetryEvents++);});
  await pageChoice.uncheck();
  releaseScript();
  await first.waitForTimeout(200);
  assert.equal(events.filter(e=>e.path==='/api/usage-event').length,1,'Late loading after cross-tab withdrawal must not send');
  assert.equal(await second.evaluate(()=>window.__csPrivacy.pageAllowed()),false);
  assert.equal(await first.evaluate(()=>window.telemetryEvents),0,'Page withdrawal must not notify telemetry');
  assert.equal(await second.evaluate(()=>window.telemetryEvents),0,'Cross-tab page withdrawal must not notify telemetry');
  await telemetryChoice.uncheck();
  await telemetryChoice.check();
  assert.equal(await first.evaluate(()=>window.__csPrivacy.pageAllowed()),false,'Telemetry reconsent must not grant page views');
  await pageChoice.check();
  await second.waitForFunction(()=>window.__csPrivacy.pageAllowed());
  await first.waitForTimeout(100);
  assert.equal(events.filter(e=>e.path==='/api/usage-event').length,2,'A new explicit page choice must propagate across tabs');
  await pageChoice.uncheck();
  await first.evaluate(()=>window.__csPrivacy.set(false));
  await second.evaluate(()=>{window.__csPrivacy.set(true,{explicit:true});window.__csPrivacy.setPageUsage(true);});
  await first.waitForFunction(()=>window.__csPrivacy.pageAllowed());
  assert.equal(await second.evaluate(()=>window.__csPrivacy.pageAllowed()),true,'Later consent in another tab must persist');
  await first.evaluate(()=>{window.__originalStorageSetItem=Storage.prototype.setItem;Storage.prototype.setItem=function(key,value){if(key==='cs_privacy')throw new DOMException('blocked','SecurityError');return window.__originalStorageSetItem.call(this,key,value);};try{window.__csPrivacy.set(false);}catch{}});
  await second.evaluate(()=>{window.__csPrivacy.set(true,{explicit:true});window.__csPrivacy.setPageUsage(true);});
  await first.waitForTimeout(200);
  assert.equal(await first.evaluate(()=>window.__csPrivacy.allowed()),false,'Unsaved local refusal stays effective');
  assert.equal(await second.evaluate(()=>window.__csPrivacy.pageAllowed()),true,'Unsaved refusal must not delete another tab consent');
  await first.evaluate(()=>{Storage.prototype.setItem=window.__originalStorageSetItem;window.__csPrivacy.set(true,{explicit:true});window.__csPrivacy.setPageUsage(false);localStorage.removeItem('cs_privacy');});
  await second.evaluate(()=>window.__csPrivacy.setPageUsage(true));
  await first.evaluate(()=>window.dispatchEvent(new StorageEvent('storage',{key:'cs_privacy',oldValue:'old',newValue:null})));
  assert.equal(await second.evaluate(()=>window.__csPrivacy.pageAllowed()),true,'Delayed removal must not erase newer consent');
  await second.evaluate(() => localStorage.setItem('cs_privacy', JSON.stringify({version:'corosolto-analytics-v2',analytics:false})));
  const refused=await context.newPage();
  await refused.goto('https://corosolto.com.br/',{waitUntil:'domcontentloaded'});
  await refused.waitForFunction(()=>window.ready);
  assert.equal(await refused.locator('#entry [name="analytics"]').isChecked(),false,'v2 refusal must remain unchecked in account entry');
  await refused.getByRole('button',{name:'CONTINUAR COMO CONVIDADO'}).click();
  await refused.waitForFunction(()=>window.guest);
  assert.equal(await refused.evaluate(()=>JSON.parse(localStorage.getItem('cs_privacy')).analytics),false,'Guest entry must preserve refusal');
  assert.equal(await refused.evaluate(()=>window.__csPrivacy.pageAllowed()),false,'Guest entry must not enable page views');
  await refused.locator('[data-provider="google"]').first().click();
  assert.equal(await refused.evaluate(()=>JSON.parse(localStorage.getItem('cs_privacy')).analytics),false,'Login must preserve refusal');
  assert.equal(await refused.evaluate(()=>window.__csPrivacy.pageAllowed()),false,'Login must not enable page views');
  assert.equal(events.filter(e=>e.path==='/api/usage-event').length,2);
  const blocked=await context.newPage();
  await blocked.addInitScript(() => Object.defineProperty(window,'localStorage',{configurable:true,get(){throw new DOMException('Storage unavailable','SecurityError');}}));
  await blocked.goto('https://corosolto.com.br/',{waitUntil:'domcontentloaded'});
  await blocked.waitForFunction(()=>window.ready);
  assert.equal(await blocked.locator('#settings [name="page-usage"]').isChecked(),false,'Blocked storage must leave the control unchecked');
  assert.equal(await blocked.evaluate(()=>window.__csPrivacy.allowed()),true,'Blocked storage must preserve the telemetry fallback');
  assert.equal(await blocked.evaluate(()=>window.__csPrivacy.pageAllowed()),false,'Blocked storage must prevent page tracking');
  assert.equal(events.filter(e=>e.path==='/api/usage-event').length,2);
  console.log('PASS isolated headless consent, guest, login, withdrawal and late load');
} finally { await context.close(); await browser.close(); }
