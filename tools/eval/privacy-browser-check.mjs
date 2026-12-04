import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { usageScript } from '../../src/lib/usage-script.mjs';

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ serviceWorkers: 'block', viewport:{width:1200,height:800} });
const events = [], entryCalls = [];
let rejectGuestOnce=false;
const mutant = process.env.PRIVACY_BROWSER_MUTANT;
let deferScript = false, releaseScript, mutationApplied=false;
let holdDelivery = false;
const heldDeliveries = [];
const root = new URL('../../public/', import.meta.url);
const origin = 'https://corosolto.com.br';
const legacyHtml = '<!doctype html><title>Legacy storage writer</title>';
const html = `<!doctype html><html><head><link rel="stylesheet" href="/social.css"><script src="/js/privacy-runtime.js"></script></head><body><div id="entry"></div><div id="settings"></div><script type="module">
import {mountAccountEntry,mountProfilePreferences} from '/js/account-entry.js';
mountAccountEntry(document.querySelector('#entry'),{auth:{authenticated:false},config:{providers:['google'],email:true},onGuest:()=>{window.guest=true;}});
await mountProfilePreferences(document.querySelector('#settings'),{auth:{authenticated:false}});window.ready=true;
</script></body></html>`;
await context.route('**/*', async route => {
  const request = route.request();
  const url = new URL(request.url());
  if (url.origin !== 'https://corosolto.com.br') return route.abort();
  if (url.pathname === '/legacy') return route.fulfill({status:200,contentType:'text/html',body:legacyHtml});
  if (url.pathname === '/') return route.fulfill({status:200,contentType:'text/html',body:html});
  if (url.pathname === '/social.css') return route.fulfill({status:200,contentType:'text/css',body:readFileSync(new URL('social.css',root),'utf8')});
  if (url.pathname === '/api/usage-script.js') {
    events.push({path:url.pathname});
    if (deferScript) await new Promise(resolve => { releaseScript=resolve; });
    return route.fulfill({status:200,contentType:'application/javascript',body:usageScript}).catch(()=>{});
  }
  if (url.pathname === '/api/usage-event') {
    events.push({path:url.pathname,headers:request.headers(),body:request.postData()});
    if (holdDelivery) await new Promise(resolve => heldDeliveries.push(resolve));
    return route.fulfill({status:204,body:''}).catch(()=>{});
  }
  if (url.pathname==='/api/social-auth' && request.method()==='POST') {
    const body=request.postDataJSON();entryCalls.push(body);
    if(rejectGuestOnce && body.guest){rejectGuestOnce=false;return route.fulfill({status:400,contentType:'application/json',body:'{"error":"guest_invalid"}'});}
    if(body.action==='privacy')return route.fulfill({status:200,contentType:'application/json',body:'{"ok":true}'});
    return route.fulfill({status:400,contentType:'application/json',body:'{"error":"fixture"}'});
  }
  if (url.pathname.startsWith('/api/')) return route.fulfill({status:400,contentType:'application/json',body:'{}'});
  if (/^\/js\/[a-z-]+\.js$/.test(url.pathname)) {
    let body;
    try { body=readFileSync(new URL('.'+url.pathname,root),'utf8'); } catch { return route.fulfill({status:404,body:''}); }
    const mutations={
      'storage-report':['Não foi possível salvar a escolha neste navegador.','Escolha salva neste navegador.'],
      'legacy-writer':["const raw=localStorage.getItem(KEY);","const saved=localStorage.getItem(KEY);const raw=saved===null?null:localStorage.getItem(LEGACY_KEY) ?? saved;"],
      remigrate:["if(localStorage.getItem(KEY)===null)migrationSeed=legacySeed();","migrationSeed=legacySeed();"],
      'extra-read':['else reconcileLegacy();','else {reconcileLegacy();reconcileLegacy();}'],
      'entry-blocked':['newsletterDraft=consent.checked;onGuest();','newsletterDraft=consent.checked;if(window.__csPrivacy.allowed())onGuest();'],
      'weak-ignored':['legacyAt<currentAt)return;','!legacyAt || legacyAt<currentAt)return;'],
      'future-own-tab':['refusal=analytics?aheadRefusal(record,clickedAt) || standingRefusal(value):null','refusal=null'],
      'v2-only':['aheadRefusal(record,clickedAt) || standingRefusal(value)','standingRefusal(value)'],
      'screen-stays-on':['finally{check.checked=analyticsAllowed();','finally{'],
      'trust-future-accept':["return at[0]!=='+' && at<=new Date().toISOString()?at:'';",'return at;'],
      'extra-cutover-read':['migrationSeed=legacySeed();else reconcileLegacy();',"{migrationSeed=legacySeed();if(migrationSeed.analytics)sessionStorage.setItem('grant-seed','1');}else{reconcileLegacy();if(sessionStorage.getItem('grant-seed'))reconcileLegacy();}"],
      'old-accept-cancels':['if(standing?.analytics!==false && refusedAt','if(latest?.analytics!==true && standing?.analytics!==false && refusedAt'],
      'tie-grant':['legacyAt<currentAt)return;','legacyAt<=currentAt)return;'],
      'undated-applied':["new Date(at).toISOString()===at?at:''","new Date(at).toISOString()===at?at:'2099-01-01T00:00:00.000Z'"],
      'invalid-applied':["try { return typeof at==='string' && new Date(at).toISOString()===at?at:''; } catch { return ''; }","return typeof at==='string'?at:'';"],
      'stale-migration':["if(localStorage.getItem(KEY)===null){\n        const current=legacySeed();","if(true){\n        const current=legacySeed();"],
      'stale-legacy-seed':['const current=legacySeed();','const current=migrationSeed;'],
      'entry-passive-grant':["...(typeof choice?.analytics==='boolean'?{analytics:choice.analytics}:{})","...{analytics:window.__csPrivacy.allowed()}"],
      'superseded-profile':['if(!saved)return;try{if(current?.authenticated)','try{if(current?.authenticated)'],
      guest:["newsletterDraft=consent.checked;onGuest();","window.__csPrivacy.setPageUsage(true);newsletterDraft=consent.checked;onGuest();"],
      login:['const payload=()=>{','const payload=()=>{window.__csPrivacy.setPageUsage(true);'],
      hydration:['if(pageUsage)mountPageUsageChoice(container,{onChange:onPageChange,onError:onPageError});','if(pageUsage){window.__csPrivacy.setPageUsage(true);mountPageUsageChoice(container,{onChange:onPageChange,onError:onPageError});}'],
      default:["check.name='page-usage';check.checked=window.__csPrivacy.pageAllowed();","check.name='page-usage';check.checked=true;"],
    };
    if (mutations[mutant] && body.includes(mutations[mutant][0])) {body=body.replace(...mutations[mutant]);mutationApplied=true;}
    return route.fulfill({status:200,contentType:'application/javascript',body});
  }
  return route.fulfill({status:404,body:''});
});

async function checkCutover() {
  const pages = [];
  try {
    const legacy = await context.newPage();
    pages.push(legacy);
    await legacy.goto(origin+'/legacy');
    const legacyWrite = analytics => legacy.evaluate(value => {
      localStorage.setItem('cs_privacy', JSON.stringify({version:'corosolto-analytics-v1',analytics:value}));
    }, analytics);
    const openNew = async () => {
      const page = await context.newPage();
      pages.push(page);
      await page.addInitScript(() => {
        Object.defineProperty(navigator,'locks',{value:undefined});
        window.legacyReads=0;
        const getItem=Storage.prototype.getItem;
        Storage.prototype.getItem=function(key){
          if(key==='cs_privacy')window.legacyReads++;
          return getItem.call(this,key);
        };
      });
      await page.goto(origin, {waitUntil:'domcontentloaded'});
      await page.waitForFunction(() => window.ready);
      return page;
    };
    const stored = page => page.evaluate(() => localStorage.getItem('cs_privacy_v2'));
    const consent = (page, value) => page.evaluate(value => window.__csPrivacy.set(value), value);
    const pageConsent = (page, value) => page.evaluate(value => window.__csPrivacy.setPageUsage(value), value);
    const effective = page => page.evaluate(() => [window.__csPrivacy.allowed(),window.__csPrivacy.pageAllowed()]);

    await legacyWrite(false);
    const first = await openNew();
    assert.deepEqual(await effective(first), [false,false], 'First load must honor the legacy refusal immediately');
    await first.waitForFunction(() => localStorage.getItem('cs_privacy_v2')!==null, null, {timeout:3000});
    const refusal = await stored(first);
    assert.equal(JSON.parse(refusal).analytics,false,'The first load must persist the migrated refusal under the new key');
    await legacyWrite(true);
    await first.reload();
    assert.deepEqual(await effective(first), [false,false], 'A legacy grant cannot revive consent after reload');
    assert.equal(await stored(first),refusal,'A second load must keep the original migration bytes');
    assert.equal(await first.evaluate(()=>window.legacyReads),1,'A second load must only reconcile the legacy record');
    console.log('PASS one-time v1 migration and legacy write isolation across reload');

    await consent(first,true);
    const accepted = await stored(first);
    await legacyWrite(false);
    const second = await openNew();
    assert.equal(await stored(second),accepted,'A second document must keep the explicit v2 choice');
    assert.deepEqual(await effective(second),[true,false]);
    const start = events.length;
    await first.evaluate(() => window.holdPrivacyLock());
    await first.evaluate(() => {window.refusal=window.__csPrivacy.set(false);});
    await second.evaluate(() => {window.pageGrant=window.__csPrivacy.setPageUsage(true);});
    await legacyWrite(true);
    await first.evaluate(() => window.unlock());
    await first.evaluate(() => window.refusal);
    await second.evaluate(() => window.pageGrant);
    for (const page of [first,second]) {
      await page.reload();
      assert.deepEqual(await effective(page), [false,false], 'Both new documents must preserve refusal on reload');
      assert.equal(JSON.parse(await stored(page)).analytics,false);
    }
    assert(!events.slice(start).some(e=>e.path==='/api/usage-event'),'Mixed-version race must emit zero page views');
    assert.equal(await legacy.evaluate(()=>JSON.parse(localStorage.getItem('cs_privacy')).analytics),true,'The legacy writer must really issue its stale grant');
    console.log('PASS two new tabs, direct legacy writer, reload and zero page views');

    await first.evaluate(() => window.holdPrivacyLock());
    await legacy.evaluate(() => localStorage.removeItem('cs_privacy_v2'));
    await second.evaluate(() => {window.refusal=window.__csPrivacy.set(false);});
    const booting = await openNew();
    assert.equal(await stored(booting),null,'First boot must wait for the storage lock');
    await first.evaluate(() => window.unlock());
    await second.evaluate(() => window.refusal);
    await booting.evaluate(async()=>{await window.holdPrivacyLock();window.unlock();});
    await booting.reload();
    assert.deepEqual(await effective(booting),[false,false],'A concurrent first boot must not overwrite v2 refusal');
    console.log('PASS first boot racing a new-tab refusal');

    await first.evaluate(() => window.holdPrivacyLock());
    await legacy.evaluate(() => localStorage.removeItem('cs_privacy_v2'));
    await legacyWrite(true);
    const waiting = await openNew();
    assert.equal(await stored(waiting),null,'No record may commit before the migration lock is released');
    await legacyWrite(false);
    await first.evaluate(() => window.unlock());
    await waiting.waitForFunction(() => localStorage.getItem('cs_privacy_v2')!==null,null,{timeout:3000});
    assert.equal(JSON.parse(await stored(waiting)).analytics,false,'A refusal written before migration commits must win');
    assert.deepEqual(await effective(waiting),[false,false]);
    await legacyWrite(true);
    await waiting.reload();
    assert.deepEqual(await effective(waiting),[false,false],'A legacy grant after migration cannot erase the refusal');
    assert.equal(await waiting.evaluate(()=>window.legacyReads),1,'The cutover must only reconcile the legacy record after completion');
    console.log('PASS legacy refusal before the first v2 commit survives migration and reload');

    await first.evaluate(() => window.holdPrivacyLock());
    await legacy.evaluate(() => {
      localStorage.removeItem('cs_privacy_v2');
      localStorage.setItem('cs_privacy',JSON.stringify({version:'corosolto-analytics-v1',analytics:true,updatedAt:'2026-12-01T12:00:00.000Z'}));
    });
    const dated = await openNew();
    assert.equal(await stored(dated),null,'The dated migration must wait for the lock');
    await legacyWrite(false);
    await first.evaluate(() => window.unlock());
    await dated.waitForFunction(() => localStorage.getItem('cs_privacy_v2')!==null,null,{timeout:3000});
    await dated.evaluate(async () => { await window.holdPrivacyLock();window.unlock(); });
    assert.equal(JSON.parse(await stored(dated)).analytics,false,'Migration itself must re-read the refusal when no other save can apply it');
    assert.deepEqual(await effective(dated),[false,false],'The refusal read by the migration must take effect');

    await legacy.evaluate(()=>{
      localStorage.removeItem('cs_privacy');
      localStorage.removeItem('cs_privacy_v2');
    });
    const blank=await openNew();
    await blank.waitForFunction(()=>localStorage.getItem('cs_privacy_v2')==='{}',null,{timeout:3000});
    await legacyWrite(false);
    await blank.reload();
    assert.deepEqual(await effective(blank),[false,false],'An empty v2 record holds no valid acceptance, so the refusal must win');
    await blank.waitForFunction(()=>JSON.parse(localStorage.getItem('cs_privacy_v2')).analytics===false,null,{timeout:3000});
    await blank.evaluate(async()=>{await window.holdPrivacyLock();window.unlock();});
    await legacy.evaluate(()=>{
      localStorage.removeItem('cs_privacy');
      localStorage.removeItem('cs_privacy_v2');
    });
  } finally { await Promise.all(pages.map(page=>page.close())); }
}

async function checkWithdrawOnce() {
  const page = await context.newPage();
  try {
    await page.addInitScript(() => {
      const fetch = window.fetch.bind(window);
      window.deliveries = [];
      window.fetch = (url, options) => {
        if (url !== '/api/usage-event') return fetch(url,options);
        const request={signal:options.signal};
        const finish=new Promise(resolve => {request.finish=resolve;});
        window.deliveries.push(request);
        return fetch(url,options).catch(async error=>{
          await finish;
          throw error;
        });
      };
    });
    await page.goto(origin, {waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>window.ready);
    const toggle = enabled => page.evaluate(enabled=>window.__csPrivacy.setPageUsage(enabled),enabled);
    holdDelivery=true;
    await Promise.all([
      page.waitForRequest(req=>req.url()===origin+'/api/usage-event',{timeout:3000}),
      toggle(true),
    ]);
    await toggle(false);
    assert.equal(await page.evaluate(()=>window.deliveries[0].signal.aborted),true);
    await toggle(true);
    assert.equal(await page.evaluate(()=>window.deliveries.length),1,'Reconsent must not retry a page view in the same document');
    await page.evaluate(async () => {
      window.deliveries[0].finish();
      await new Promise(resolve=>setTimeout(resolve,0));
    });
    await toggle(false);
    await toggle(true);
    assert.equal(await page.evaluate(()=>window.deliveries.length),1,'Settling a withdrawn request must not allow another attempt');
    console.log('PASS withdrawal aborts the POST and reconsent keeps one attempt per document');
  } finally {
    holdDelivery=false;
    for (const release of heldDeliveries.splice(0)) release();
    await page.evaluate(()=>{
      localStorage.removeItem('cs_privacy');
      localStorage.removeItem('cs_privacy_v2');
    });
    await page.close();
    events.length=0;
  }
}

async function checkReconciliation() {
  const pages = [];
  try {
    const open = async path => {
      const page = await context.newPage();
      pages.push(page);
      await page.goto(origin+path, {waitUntil:'domcontentloaded'});
      if (path==='/') await page.waitForFunction(() => window.ready);
      return page;
    };
    const writer = await open('/legacy');
    const at = '2026-12-01T12:00:00.000Z', later = '2026-12-02T12:00:00.000Z';
    const write = (key, value) => writer.evaluate(([key,value]) => localStorage.setItem(key,JSON.stringify(value)), [key,value]);
    const accept = () => write('cs_privacy_v2', {version:'corosolto-analytics-v2',analytics:true,updatedAt:at,pageUsage:{version:'corosolto-page-view-v1',enabled:true}});
    const refuse = updatedAt => write('cs_privacy', {version:'corosolto-analytics-v1',analytics:false,...(updatedAt?{updatedAt}:{})});
    const reset = () => writer.evaluate(() => { localStorage.removeItem('cs_privacy');localStorage.removeItem('cs_privacy_v2'); });
    const effective = page => page.evaluate(() => [window.__csPrivacy.allowed(),window.__csPrivacy.pageAllowed()]);
    const off = page => page.waitForFunction(() => !window.__csPrivacy.allowed() && !window.__csPrivacy.pageAllowed(), null, {timeout:3000});
    const saved = page => page.waitForFunction(() => JSON.parse(localStorage.getItem('cs_privacy_v2'))?.analytics===false, null, {timeout:3000});

    await reset();await accept();
    const tab = await open('/');
    assert.deepEqual(await effective(tab), [true,true]);
    await tab.evaluate(() => { window.seen=0;window.addEventListener('storage',event=>{if(event.key==='cs_privacy')window.seen++;}); });
    await refuse(null);
    await tab.waitForFunction(() => window.seen===1, null, {timeout:3000});
    assert.deepEqual(await effective(tab), [true,true], 'An undated record must be ignored in an open tab');
    await tab.reload();
    assert.deepEqual(await effective(tab), [true,true], 'An undated record must be ignored on boot');
    await refuse('not-a-date');
    await tab.reload();
    assert.deepEqual(await effective(tab), [true,true], 'An invalid date must be ignored on boot');
    await refuse(at);
    await off(tab).catch(() => assert.fail('A same-time refusal must win in an open tab'));
    await saved(tab);
    await tab.reload();
    assert.deepEqual(await effective(tab), [false,false], 'A refusal must survive a reload');
    await tab.evaluate(async () => { await window.__csPrivacy.set(true);await window.__csPrivacy.setPageUsage(true); });
    await tab.reload();
    assert.deepEqual(await effective(tab), [true,true], 'A newer acceptance must survive a reload');
    await tab.close();

    await reset();await accept();await refuse(at);
    const tieClosed = await open('/');
    assert.deepEqual(await effective(tieClosed), [false,false], 'A same-time refusal must win with no tab open');
    await saved(tieClosed);await tieClosed.close();
    await reset();await accept();await refuse(later);
    const closed = await open('/');
    assert.deepEqual(await effective(closed), [false,false], 'A dated refusal must win with no tab open');
    await saved(closed);await closed.close();

    const ahead = '2099-01-01T00:00:00.000Z';
    for (const start of ['accepted','refused']) {
      await reset();await accept();
      const own = await open('/'), another = await open('/');
      const errors = [];
      own.on('pageerror',error => errors.push(error.message));
      if (start==='refused') { await refuse(ahead);for (const page of [own,another]) await off(page);await saved(own); }
      await own.evaluate(async () => {
        const box=document.createElement('div');box.id='fixture-future';document.body.append(box);
        const m=await import('/js/account-entry.js');
        await m.mountProfilePreferences(box,{auth:{authenticated:true}});
      });
      if (start==='accepted') await own.evaluate(() => window.holdPrivacyLock());
      const calls = entryCalls.length;
      await own.evaluate(() => { const check=document.querySelector('#fixture-future [name=analytics]');check.checked=true;window.attempt=check.onchange(); });
      if (start==='accepted') { await refuse(ahead);await off(another);await own.evaluate(() => window.unlock()); }
      await own.evaluate(() => window.attempt);
      for (const page of [own,another]) await off(page).catch(() => assert.fail('A refusal dated in the future must win in every tab'));
      await saved(own);
      assert.equal(await own.evaluate(() => document.querySelector('#fixture-future [name=analytics]').checked),false,'The screen must show measurement off');
      assert(!/Permissão salva/.test(await own.locator('#fixture-future').textContent()),'The screen must not say measurement is on');
      assert(!entryCalls.slice(calls).some(body => body.analytics===true),'No accepted choice may reach the account');
      assert.equal(await own.evaluate(() => window.__csPrivacy.setPageUsage(true)),false,'Page views must not turn on');
      const entryCheck = own.locator('#entry [name="analytics"]');
      await entryCheck.evaluate(async check => { check.checked=true;await check.onchange(); });
      assert.equal(await entryCheck.isChecked(),false,'The entry screen must show measurement off');
      const beforeLogin = entryCalls.length;
      await own.locator('[data-provider="google"]').first().click();
      for (let i=0;i<100 && entryCalls.length===beforeLogin;i++) await new Promise(resolve => setTimeout(resolve,10));
      assert.equal(entryCalls[beforeLogin]?.analytics,false,'Login must still start and carry the refusal');
      await own.getByRole('button',{name:'CONTINUAR COMO CONVIDADO'}).click();
      await own.waitForFunction(() => window.guest,null,{timeout:3000});
      assert.deepEqual(errors,[],'A refused acceptance must not leave a loose error');
      await own.reload();
      assert.deepEqual(await effective(own),[false,false],'The refusal must survive a reload');
      await own.close();await another.close();
    }
    await reset();await write('cs_privacy_v2',{version:'corosolto-analytics-v2',analytics:false,updatedAt:ahead});
    const onlyV2 = await open('/'), otherV2 = await open('/');
    for (const page of [onlyV2,otherV2]) {
      assert.equal(await page.evaluate(() => window.__csPrivacy.set(true).then(() => 'accepted',error => error.message)),'privacy_refused','A saved refusal dated in the future must win without the old record');
      assert.equal(await page.evaluate(() => window.__csPrivacy.setPageUsage(true)),false,'Page views must not turn on over a saved refusal');
      await page.reload();
      assert.deepEqual(await effective(page),[false,false],'The saved refusal must survive a reload');
    }
    await onlyV2.close();await otherV2.close();
    await reset();await write('cs_privacy_v2',{version:'corosolto-analytics-v2',analytics:true,updatedAt:ahead});await refuse(at);
    const wrongClock = await open('/');
    assert.deepEqual(await effective(wrongClock),[false,false],'A refusal must win over an acceptance dated in the future');
    await saved(wrongClock);
    await wrongClock.evaluate(() => window.__csPrivacy.set(true));await wrongClock.reload();
    assert.deepEqual(await effective(wrongClock),[true,false],'A new acceptance must survive a reload');
    await wrongClock.close();

    for (const updatedAt of [null,'not-a-date']) for (const current of [{},{version:'corosolto-analytics-v2',analytics:true},{version:'corosolto-analytics-v2',analytics:true,updatedAt:'not-a-date'}]) {
      await reset();await write('cs_privacy_v2',current);
      const one = await open('/'), two = await open('/');
      await refuse(updatedAt);
      for (const page of [one,two]) await off(page).catch(() => assert.fail('Without a valid acceptance the refusal must win in both tabs'));
      await saved(one);
      assert.equal(await one.evaluate(() => 'updatedAt' in JSON.parse(localStorage.getItem('cs_privacy_v2'))),false,'A refusal without a valid date must not gain one');
      await one.reload();
      assert.deepEqual(await effective(one),[false,false],'The refusal must survive a reload');
      await one.evaluate(() => window.__csPrivacy.set(true));
      await one.reload();
      assert.deepEqual(await effective(one),[true,false],'A later acceptance must survive a reload');
      await two.waitForFunction(() => window.__csPrivacy.allowed(),null,{timeout:3000});
      await one.close();await two.close();
    }

    for (const current of [null,{}]) for (const updatedAt of [later,'2099-01-01T00:00:00.000Z','not-a-date',null]) {
      await reset();await (current?write('cs_privacy_v2',current):accept());await refuse(updatedAt);
      await writer.evaluate(() => { localStorage.setItem('awpbr_token','fixture-auth');localStorage.setItem('cs_anon','fixture-id');localStorage.setItem('awpbr_settings','{}'); });
      const player = await open('/');
      await player.evaluate(() => { document.cookie='fixture-session=1; path=/';sessionStorage.setItem('fixture-game','1'); });
      await player.reload();await player.waitForFunction(() => window.ready);
      await player.getByRole('button',{name:'CONTINUAR COMO CONVIDADO'}).click();
      await player.waitForFunction(() => window.guest,null,{timeout:3000}).catch(() => assert.fail('A refusal must not block entering the game'));
      assert.deepEqual(await player.evaluate(() => [localStorage.getItem('awpbr_token'),localStorage.getItem('cs_anon'),localStorage.getItem('awpbr_settings'),sessionStorage.getItem('fixture-game'),document.cookie]),['fixture-auth','fixture-id','{}','1','fixture-session=1'],'A refusal must not end the session or clear local progress');
      await player.close();
    }
    await writer.evaluate(() => { for (const key of ['awpbr_token','cs_anon','awpbr_settings']) localStorage.removeItem(key);document.cookie='fixture-session=; path=/; max-age=0'; });

    await reset();await accept();
    const waiting = await open('/'), other = await open('/');
    await other.evaluate(() => window.holdPrivacyLock());
    await refuse(later);
    await off(waiting);
    await waiting.evaluate(() => {
      const setItem = Storage.prototype.setItem;
      Storage.prototype.setItem = function(key,value) { if (key==='cs_privacy_v2') throw new DOMException('blocked','SecurityError');return setItem.call(this,key,value); };
      window.failed = window.__csPrivacy.set(false).then(() => null,error => error.name);
    });
    await other.evaluate(() => window.unlock());
    assert.equal(await waiting.evaluate(() => window.failed),'SecurityError','The fixture save must fail');
    assert.deepEqual(await effective(waiting), [false,false], 'A failed refusal save must stay effective after the lock wait');
    await saved(other);
    assert.deepEqual(await effective(other), [false,false], 'The other tab must also honor the refusal');
    await waiting.close();

    await reset();await accept();await other.reload();await other.waitForFunction(() => window.ready);
    const overtaken = await open('/');
    assert.deepEqual(await effective(overtaken), [true,true]);
    await other.evaluate(() => window.holdPrivacyLock());
    await refuse(later);
    await off(overtaken);await off(other);
    await write('cs_privacy', {version:'corosolto-analytics-v1',analytics:true,updatedAt:'2026-12-02T12:00:05.000Z'});
    await other.evaluate(() => window.unlock());
    await other.evaluate(async () => { await window.holdPrivacyLock();window.unlock(); });
    assert.equal(await overtaken.evaluate(() => JSON.parse(localStorage.getItem('cs_privacy_v2')).analytics),false,'An older-tab acceptance must not cancel a refusal being saved');
    assert.deepEqual(await effective(overtaken), [false,false], 'A refusal being saved must stay effective');
    await reset();
    console.log('PASS dated, same-time and undated records with two tabs and a failed save');
  } finally { await Promise.all(pages.map(page => page.close())); events.length=0; }
}

await context.addInitScript(() => {
  window.holdPrivacyLock = () => new Promise((resolve,reject) => {
    const open = indexedDB.open('cs-privacy-choice',1);
    open.onupgradeneeded = () => open.result.createObjectStore('lock');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const transaction = db.transaction('lock','readwrite');
      transaction.oncomplete = () => db.close();
      let held = true;
      const keepAlive = () => {
        if (held) transaction.objectStore('lock').get(0).onsuccess = keepAlive;
      };
      transaction.objectStore('lock').get(0).onsuccess = () => {
        window.unlock = () => { held = false; };
        keepAlive();
        resolve();
      };
    };
  });
});
async function checkBrowser() {
  if (!mutant) await checkWithdrawOnce();
  const first = await context.newPage();
  await first.addInitScript(() => localStorage.setItem('cs_privacy_v2', JSON.stringify({version:'corosolto-analytics-v1',analytics:true})));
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
  await first.waitForFunction(()=>window.__csPrivacy.allowed());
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
  await first.waitForFunction(()=>!document.querySelector('#settings [name="page-usage"]').disabled);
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
  await second.evaluate(async()=>{await window.__csPrivacy.set(true);await window.__csPrivacy.setPageUsage(true);});
  await first.waitForFunction(()=>window.__csPrivacy.pageAllowed());
  assert.equal(await second.evaluate(()=>window.__csPrivacy.pageAllowed()),true,'Later consent in another tab must persist');
  await first.evaluate(async()=>{window.__originalStorageSetItem=Storage.prototype.setItem;Storage.prototype.setItem=function(key,value){if(key==='cs_privacy_v2')throw new DOMException('blocked','SecurityError');return window.__originalStorageSetItem.call(this,key,value);};try{await window.__csPrivacy.set(false);}catch{}});
  await second.evaluate(async()=>{await window.__csPrivacy.set(true);await window.__csPrivacy.setPageUsage(true);});
  await first.waitForTimeout(200);
  assert.equal(await first.evaluate(()=>window.__csPrivacy.allowed()),false,'Unsaved local refusal stays effective');
  assert.equal(await second.evaluate(()=>window.__csPrivacy.pageAllowed()),true,'Unsaved refusal must not delete another tab consent');
  await first.evaluate(async()=>{Storage.prototype.setItem=window.__originalStorageSetItem;await window.__csPrivacy.set(true);await window.__csPrivacy.setPageUsage(false);localStorage.removeItem('cs_privacy_v2');});
  await second.evaluate(()=>window.__csPrivacy.setPageUsage(true));
  await first.evaluate(()=>window.dispatchEvent(new StorageEvent('storage',{key:'cs_privacy_v2',oldValue:'old',newValue:null})));
  assert.equal(await second.evaluate(()=>window.__csPrivacy.pageAllowed()),true,'Delayed removal must not erase newer consent');
  await second.evaluate(() => localStorage.setItem('cs_privacy_v2', JSON.stringify({version:'corosolto-analytics-v2',analytics:false})));
  const refused=await context.newPage();
  await refused.goto('https://corosolto.com.br/',{waitUntil:'domcontentloaded'});
  await refused.waitForFunction(()=>window.ready);
  assert.equal(await refused.locator('#entry [name="analytics"]').isChecked(),false,'v2 refusal must remain unchecked in account entry');
  await refused.getByRole('button',{name:'CONTINUAR COMO CONVIDADO'}).click();
  await refused.waitForFunction(()=>window.guest);
  assert.equal(await refused.evaluate(()=>JSON.parse(localStorage.getItem('cs_privacy_v2')).analytics),false,'Guest entry must preserve refusal');
  assert.equal(await refused.evaluate(()=>window.__csPrivacy.pageAllowed()),false,'Guest entry must not enable page views');
  await refused.locator('[data-provider="google"]').first().click();
  assert.equal(await refused.evaluate(()=>JSON.parse(localStorage.getItem('cs_privacy_v2')).analytics),false,'Login must preserve refusal');
  assert.equal(await refused.evaluate(()=>window.__csPrivacy.pageAllowed()),false,'Login must not enable page views');
  assert.equal(events.filter(e=>e.path==='/api/usage-event').length,2);
  await first.evaluate(async()=>{await window.__csPrivacy.set(true);await window.__csPrivacy.setPageUsage(true);});
  await first.evaluate(()=>window.holdPrivacyLock());
  await first.evaluate(()=>{window.firstJob=window.__csPrivacy.setPageUsage(true);});
  await second.evaluate(()=>{window.secondJob=window.__csPrivacy.set(false);});
  await first.evaluate(()=>window.unlock());
  await first.evaluate(()=>window.firstJob);await second.evaluate(()=>window.secondJob);
  assert.equal(await first.evaluate(()=>JSON.parse(localStorage.getItem('cs_privacy_v2')).analytics),false,'Concurrent page opt-in cannot overwrite telemetry refusal');
  await first.evaluate(async()=>{await window.__csPrivacy.set(true);await window.__csPrivacy.setPageUsage(true);});
  await first.evaluate(()=>window.holdPrivacyLock());
  await first.evaluate(()=>{window.firstJob=window.__csPrivacy.set(true);});
  await second.evaluate(()=>{window.secondJob=window.__csPrivacy.setPageUsage(false);});
  await first.evaluate(()=>window.unlock());
  await first.evaluate(()=>window.firstJob);await second.evaluate(()=>window.secondJob);
  assert.equal(await first.evaluate(()=>JSON.parse(localStorage.getItem('cs_privacy_v2')).pageUsage?.enabled),false,'Concurrent telemetry opt-in cannot overwrite page refusal');
  const noLocks=await context.newPage();
  await noLocks.addInitScript(()=>Object.defineProperty(navigator,'locks',{configurable:true,value:undefined}));
  await noLocks.goto('https://corosolto.com.br/',{waitUntil:'domcontentloaded'});await noLocks.waitForFunction(()=>window.ready);
  await noLocks.getByRole('button',{name:'CONTINUAR COMO CONVIDADO'}).click();await noLocks.waitForFunction(()=>window.guest);
  await noLocks.evaluate(()=>window.__csPrivacy.set(false));
  await noLocks.reload();
  assert.equal(await noLocks.evaluate(()=>window.__csPrivacy.allowed()),false,'Refusal must survive reload without Web Locks');
  const blocked=await context.newPage();
  await blocked.addInitScript(() => Object.defineProperty(window,'localStorage',{configurable:true,get(){throw new DOMException('Storage unavailable','SecurityError');}}));
  await blocked.goto('https://corosolto.com.br/',{waitUntil:'domcontentloaded'});
  await blocked.waitForFunction(()=>window.ready);
  assert.equal(await blocked.locator('#settings [name="page-usage"]').isChecked(),false,'Blocked storage must leave the control unchecked');
  assert.equal(await blocked.evaluate(()=>window.__csPrivacy.allowed()),true,'Blocked storage must preserve the telemetry fallback');
  assert.equal(await blocked.evaluate(()=>window.__csPrivacy.pageAllowed()),false,'Blocked storage must prevent page tracking');
  await blocked.locator('#entry input[type=email]').fill('fixture@example.invalid');
  for(const control of [blocked.locator('[data-provider=google]').first(),blocked.getByRole('button',{name:'RECEBER LINK DE ENTRADA ▸'})]){
    const before=entryCalls.length;await control.click();for(let i=0;i<100 && entryCalls.length===before;i++)await new Promise(resolve=>setTimeout(resolve,10));
    assert(entryCalls.length>before && !Object.hasOwn(entryCalls.at(-1),'analytics'),'Blocked storage must not block entry or grant account consent');
  }
  await blocked.getByRole('button',{name:'CONTINUAR COMO CONVIDADO'}).click();await blocked.waitForFunction(()=>window.guest);
  assert.equal(events.filter(e=>e.path==='/api/usage-event').length,2);
  const entry=await context.newPage();await entry.goto('https://corosolto.com.br/',{waitUntil:'domcontentloaded'});await entry.waitForFunction(()=>window.ready);
  const social=entry.locator('[data-provider="google"]').first();
  const email=entry.locator('#entry input[type="email"]');await email.fill('fixture@example.invalid');
  const emailButton=entry.getByRole('button',{name:'RECEBER LINK DE ENTRADA ▸'});
  for(const selected of [null,false,true]) {
    await entry.evaluate(value=>{if(value===null)localStorage.removeItem('cs_privacy_v2');else localStorage.setItem('cs_privacy_v2',JSON.stringify({version:'corosolto-analytics-v1',analytics:value}));},selected);
    for(const control of [social,emailButton]) {
      const before=entryCalls.length;await control.click();await entry.waitForFunction(()=>!document.querySelector('#entry [data-provider="google"]').disabled);
      for(let i=0;i<100 && entryCalls.length===before;i++)await new Promise(resolve=>setTimeout(resolve,10));
      assert(entryCalls.length>before,'The intercepted entry request must be sent');
      const body=entryCalls.at(-1);
      if(selected===null)assert(!Object.hasOwn(body,'analytics'),'Unknown choice must be omitted from entry');
      else assert.equal(body.analytics,selected,'Entry must carry the effective explicit choice');
    }
  }
  await entry.evaluate(()=>{localStorage.setItem('cs_anon','fixture-id');localStorage.setItem('awpbr_token','fixture-token');localStorage.removeItem('cs_privacy_v2');});
  rejectGuestOnce=true;const retryStart=entryCalls.length;await social.click();
  for(let i=0;i<100 && entryCalls.length<retryStart+2;i++)await new Promise(resolve=>setTimeout(resolve,10));
  assert.equal(entryCalls.length,retryStart+2,'guest_invalid must retry once');
  assert(entryCalls[retryStart].guest && !entryCalls[retryStart+1].guest,'Retry must remove the rejected guest proof');
  assert(!Object.hasOwn(entryCalls[retryStart+1],'analytics'),'Retry must preserve unknown consent');
  await entry.evaluate(()=>localStorage.removeItem('cs_privacy_v2'));
  await entry.evaluate(()=>window.holdPrivacyLock());
  await entry.evaluate(()=>{window.pendingGrant=window.__csPrivacy.set(true);window.guest=false;});
  await entry.getByRole('button',{name:'CONTINUAR COMO CONVIDADO'}).click();await entry.waitForFunction(()=>window.guest);
  assert.equal(await entry.evaluate(()=>localStorage.getItem('cs_privacy_v2')),null,'Guest entry must not wait for or write the held lock');
  for(const control of [social,emailButton]) {
    const before=entryCalls.length;await control.click();
    for(let i=0;i<100 && entryCalls.length===before;i++)await new Promise(resolve=>setTimeout(resolve,10));
    assert(entryCalls.length>before,'Entry must not wait for the held consent lock');
    assert(!Object.hasOwn(entryCalls.at(-1),'analytics'),'Pending grant must remain unknown in entry');
  }
  await entry.evaluate(()=>window.unlock());await entry.evaluate(()=>window.pendingGrant);
  await entry.evaluate(async()=>{await window.__csPrivacy.set(false);const d=document.createElement('div');d.id='fixture-profile';document.body.append(d);const m=await import('/js/account-entry.js');await m.mountProfilePreferences(d,{auth:{authenticated:true}});});
  await entry.evaluate(()=>window.holdPrivacyLock());
  const profileStart=entryCalls.length;
  await entry.evaluate(()=>{const c=document.querySelector('#fixture-profile [name=analytics]');c.checked=true;window.oldChange=c.onchange();c.checked=false;window.newChange=c.onchange();});
  await entry.evaluate(()=>window.unlock());await entry.evaluate(()=>Promise.all([window.oldChange,window.newChange]));
  const profileCalls=entryCalls.slice(profileStart).filter(body=>body.action==='privacy');
  assert.equal(profileCalls.length,1,'The latest explicit refusal must reach account privacy');
  assert(profileCalls.every(body=>body.analytics===false),'A superseded grant must never reach account privacy');
  await entry.evaluate(()=>window.holdPrivacyLock());
  const timeoutStart=entryCalls.length;
  const beforeTimeout=await entry.evaluate(()=>localStorage.getItem('cs_privacy_v2'));
  await entry.evaluate(()=>{window.nativeTimer=window.setTimeout;window.setTimeout=(fn,ms)=>{if(ms===2000){window.fireTimeout=fn;return 424242;}return window.nativeTimer(fn,ms);};const c=document.querySelector('#fixture-profile [name=analytics]');c.checked=true;window.timeoutChange=c.onchange();window.fireTimeout();});
  await entry.evaluate(()=>window.timeoutChange);await entry.evaluate(()=>window.unlock());
  await entry.evaluate(async()=>{await window.holdPrivacyLock();window.unlock();});
  await entry.evaluate(()=>{window.setTimeout=window.nativeTimer;});
  assert.equal(await entry.evaluate(()=>localStorage.getItem('cs_privacy_v2')),beforeTimeout,'Timed-out UI choice must not commit later');
  assert(!entryCalls.slice(timeoutStart).some(body=>body.action==='privacy'),'Timed-out UI choice must not update account privacy');
  for(const accepted of [false,true]){
    await second.evaluate(async value=>{await window.__csPrivacy.set(value);if(value)await window.__csPrivacy.setPageUsage(true);},accepted);
    await entry.evaluate(()=>{window.guest=false;});
    await entry.getByRole('button',{name:'CONTINUAR COMO CONVIDADO'}).click();await entry.waitForFunction(()=>window.guest);
    assert.equal(await entry.evaluate(()=>JSON.parse(localStorage.getItem('cs_privacy_v2')).analytics),accepted,'Guest entry must preserve the latest other-tab choice');
    if(accepted)assert.equal(await entry.evaluate(()=>JSON.parse(localStorage.getItem('cs_privacy_v2')).pageUsage?.enabled),true,'Guest entry must preserve page consent');
    const before=entryCalls.length;await social.click();for(let i=0;i<100 && entryCalls.length===before;i++)await new Promise(resolve=>setTimeout(resolve,10));
    assert.equal(entryCalls.at(-1).analytics,accepted,'Social entry must use the latest other-tab choice');
  }
  await entry.evaluate(()=>window.holdPrivacyLock());
  await entry.evaluate(()=>{window.refusal=window.__csPrivacy.set(false);window.acceptance=window.__csPrivacy.set(true);});
  await entry.evaluate(()=>window.unlock());await entry.evaluate(()=>Promise.all([window.refusal,window.acceptance]));
  assert.equal(await second.evaluate(()=>window.__csPrivacy.pageAllowed()),false,'A newer telemetry acceptance must not revive revoked page consent');
  await entry.evaluate(async()=>{localStorage.removeItem('cs_privacy_v2');const original=Storage.prototype.setItem;Storage.prototype.setItem=function(key,value){if(key==='cs_privacy_v2')throw new DOMException('blocked','SecurityError');return original.call(this,key,value);};try{await window.__csPrivacy.set(true);}catch{}Storage.prototype.setItem=original;});
  for(const control of [social,emailButton]){
    const before=entryCalls.length;await control.click();for(let i=0;i<100 && entryCalls.length===before;i++)await new Promise(resolve=>setTimeout(resolve,10));
    assert(entryCalls.length>before && !Object.hasOwn(entryCalls.at(-1),'analytics'),'Failed grant must remain unknown in entry');
  }
  const missing=await context.newPage();
  await missing.addInitScript(()=>{Object.defineProperty(navigator,'locks',{configurable:true,value:undefined});localStorage.removeItem('cs_privacy_v2');});
  await missing.goto('https://corosolto.com.br/',{waitUntil:'domcontentloaded'});await missing.waitForFunction(()=>window.ready);
  await missing.locator('#entry input[type=email]').fill('fixture@example.invalid');
  for(const control of [missing.locator('[data-provider=google]').first(),missing.getByRole('button',{name:'RECEBER LINK DE ENTRADA ▸'})]){
    const before=entryCalls.length;await control.click();for(let i=0;i<100 && entryCalls.length===before;i++)await new Promise(resolve=>setTimeout(resolve,10));
    assert(entryCalls.length>before && !Object.hasOwn(entryCalls.at(-1),'analytics'),'Missing locks must not grant account consent');
  }
  console.log('PASS isolated headless consent, guest, login, withdrawal and late load');
}

try {
  if (!mutant || process.env.PRIVACY_BROWSER_CASE==='cutover') await checkCutover();
  if (process.env.PRIVACY_BROWSER_CASE==='reconcile' || !mutant) await checkReconciliation();
  if (!['cutover','reconcile'].includes(process.env.PRIVACY_BROWSER_CASE)) await checkBrowser();
  if(mutant)assert(mutationApplied,'The browser mutation must apply');
} finally { await context.close(); await browser.close(); }
