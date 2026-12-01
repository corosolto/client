/* A telemetria do jogo mantém a escolha padrão. A contagem de páginas exige consentimento gravado. */
(function () {
  if (window.__csPrivacy) return;
  const VERSION='corosolto-analytics-v2',KEY='cs_privacy_v2',LEGACY_KEY='cs_privacy',PAGE_VERSION='corosolto-page-view-v1';
  let pageBlocked=false,localRefusal=false,localPageRefusal=false,knownRefusal=false,invalidatePage=false,telemetryRevision=0,pageRevision=0;
  let migrationSeed;
  function parseRecord(raw) {
    try { const value=JSON.parse(raw || 'null');return value && typeof value==='object' && !Array.isArray(value)?value:null; } catch { return null; }
  }
  function readRecord() {
    const raw=localStorage.getItem(KEY);
    if(raw===null)return migrationSeed || null;
    migrationSeed=undefined;
    return parseRecord(raw);
  }
  function telemetry(value) {
    return ['corosolto-analytics-v1',VERSION].includes(value?.version) && typeof value.analytics==='boolean'?value:null;
  }
  function legacySeed() {
    const record=parseRecord(localStorage.getItem(LEGACY_KEY));
    const seed=telemetry(record)?{version:VERSION,analytics:record.analytics}: {};
    if(typeof record?.updatedAt==='string' && 'analytics' in seed)seed.updatedAt=record.updatedAt;
    if(record?.analytics!==false && record?.pageUsage?.version===PAGE_VERSION && typeof record.pageUsage.enabled==='boolean'){
      seed.pageUsage={version:PAGE_VERSION,enabled:record.pageUsage.enabled};
    }
    return seed;
  }
  function choice() {
    if(localRefusal)return {version:VERSION,analytics:false};
    try {
      const value=telemetry(readRecord());
      knownRefusal=value?.analytics===false;
      return value;
    } catch { return knownRefusal?{version:VERSION,analytics:false}:null; }
  }
  function allowed() { return choice()?.analytics!==false; }
  function pageAllowed() {
    if(pageBlocked || localRefusal || localPageRefusal)return false;
    try {
      const record=parseRecord(localStorage.getItem(KEY)),page=record?.pageUsage;
      return record?.analytics!==false && page?.version===PAGE_VERSION && page.enabled===true;
    } catch { pageBlocked=true;return false; }
  }
  function withLock(callback) {
    return new Promise((resolve,reject)=>{
      let db,transaction,finished=false;
      const timer=setTimeout(()=>fail(new Error('privacy_lock_timeout')),2000);
      function finish() {
        finished=true;
        clearTimeout(timer);
        db?.close();
      }
      function fail(error) {
        if(finished)return;
        finish();
        try { transaction?.abort(); } catch {}
        reject(error);
      }
      try {
        const open=indexedDB.open('cs-privacy-choice',1);
        open.onupgradeneeded=()=>{
          if(finished)open.transaction.abort();
          else open.result.createObjectStore('lock');
        };
        open.onblocked=()=>fail(new Error('privacy_lock_blocked'));
        open.onerror=()=>fail(open.error);
        open.onsuccess=()=>{
          db=open.result;
          if(finished){db.close();return;}
          try {
            transaction=db.transaction('lock','readwrite');
            transaction.onabort=()=>fail(transaction.error || new Error('privacy_lock_aborted'));
            const request=transaction.objectStore('lock').get(0);
            // O callback roda com a transação ativa. A gravação no localStorage é o commit.
            request.onsuccess=()=>{
              if(finished)return;
              try {
                const result=callback();
                finish();
                resolve(result);
              } catch(error) { fail(error); }
            };
          } catch(error) { fail(error); }
        };
      } catch(error) { fail(error); }
    });
  }
  function setPageUsage(enabled) {
    if(typeof enabled!=='boolean')return Promise.reject(new TypeError('privacy_invalid'));
    const revision=++pageRevision;
    if(!enabled){localPageRefusal=true;pageBlocked=true;notifyPage();}
    const telemetryAt=telemetryRevision;
    return withLock(()=>{
      if(revision!==pageRevision || (enabled && telemetryAt!==telemetryRevision))return null;
      if(localRefusal){pageBlocked=true;notifyPage();return false;}
      const record=readRecord();
      if(enabled && record?.analytics===false){pageBlocked=true;notifyPage();return false;}
      localStorage.setItem(KEY,JSON.stringify({...record,pageUsage:{version:PAGE_VERSION,enabled}}));
      if(revision===pageRevision){localPageRefusal=false;pageBlocked=!enabled;notifyPage();}
      return enabled;
    }).then(result=>revision===pageRevision && (!enabled || telemetryAt===telemetryRevision)?result:null).catch(e=>{if(revision!==pageRevision || (enabled && telemetryAt!==telemetryRevision))return null;pageBlocked=true;notifyPage();throw e;});
  }
  let usageScript;
  function enableUsage() {
    if (usageScript || !pageAllowed() || location.protocol !== 'https:' || location.port || !['corosolto.com.br','www.corosolto.com.br'].includes(location.hostname)) return;
    const script = document.createElement('script');
    usageScript = script;
    script.src = '/api/usage-script.js';
    script.referrerPolicy = 'no-referrer';
    script.onerror = () => { usageScript = null; };
    document.head.appendChild(script);
  }
  function clearSessionStorage() {
    try { sessionStorage.removeItem('cs_session');sessionStorage.removeItem('cs_invite_landing'); } catch {}
  }
  function clearOptionalStorage() {
    try { localStorage.removeItem('cs_acq');localStorage.removeItem('cs_ops_last'); } catch {}
    clearSessionStorage();
  }
  function notify(value) { window.dispatchEvent(new CustomEvent('cs-privacy-change',{detail:value})); }
  function notifyPage() { window.dispatchEvent(new CustomEvent('cs-page-usage-change',{detail:null})); }
  function set(analytics) {
    if(typeof analytics!=='boolean')return Promise.reject(new TypeError('privacy_invalid'));
    const revision=++telemetryRevision;
    const value={version:VERSION,analytics,updatedAt:new Date().toISOString()};
    if(!analytics){pageRevision++;invalidatePage=true;localRefusal=true;pageBlocked=true;clearOptionalStorage();notify(value);notifyPage();}
    return withLock(()=>{
      if(revision!==telemetryRevision)return null;
      const record=analytics?readRecord():null;
      if(analytics && !invalidatePage && record?.analytics!==false && record?.pageUsage)value.pageUsage=record.pageUsage;
      localStorage.setItem(KEY,JSON.stringify(value));
      knownRefusal=!analytics;
      if(revision===telemetryRevision){
        localRefusal=false;invalidatePage=false;
        if(!analytics)localPageRefusal=false;
        if(analytics)notify(value);
      }
      return value;
    }).then(result=>revision===telemetryRevision?result:null).catch(e=>{if(revision!==telemetryRevision)return null;if(analytics){pageBlocked=true;notifyPage();}throw e;});
  }
  try { if(localStorage.getItem(KEY)===null)migrationSeed=legacySeed(); } catch {}
  if(!allowed())clearOptionalStorage();
  window.addEventListener('cs-page-usage-change', enableUsage);
  window.addEventListener('storage',event=>{
    if(event.key!==KEY && event.key!==null)return;
    try {
      const raw=localStorage.getItem(KEY),record=parseRecord(raw);
      if(telemetry(record)?.analytics===false){knownRefusal=true;clearSessionStorage();}
      if(event.key===KEY && raw===event.newValue) {
        if(!localRefusal && !localPageRefusal && record?.analytics!==false && record?.pageUsage?.version===PAGE_VERSION && record.pageUsage.enabled===true)pageBlocked=false;
        const before=telemetry(parseRecord(event.oldValue))?.analytics;
        const after=telemetry(record)?.analytics;
        if(before!==after)notify(choice() || {version:VERSION,analytics:true});
      }
    } catch { pageBlocked=true; }
    if(!allowed())clearSessionStorage();
    notifyPage();
  });
  window.__csPrivacy={allowed,choice,set,pageAllowed,setPageUsage};
  if(migrationSeed) {
    const seed=migrationSeed;
    void withLock(()=>{
      if(localStorage.getItem(KEY)===null){
        const current=legacySeed();
        const record=current.analytics===false?current:seed;
        if(record.analytics!==false && current.pageUsage?.enabled===false)record.pageUsage=current.pageUsage;
        const lateRefusal=record.analytics===false && seed.analytics!==false && !localRefusal;
        migrationSeed=record;
        try { localStorage.setItem(KEY,JSON.stringify(record)); }
        finally {
          if(lateRefusal){
            knownRefusal=true;
            clearOptionalStorage();
            notify(record);
          }
        }
      }
      migrationSeed=undefined;
      notifyPage();
    }).catch(()=>{});
  }
  enableUsage();
})();
