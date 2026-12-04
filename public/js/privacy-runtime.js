/* A telemetria do jogo mantém a escolha padrão. A contagem de páginas exige consentimento gravado. */
(function () {
  if (window.__csPrivacy) return;
  const VERSION='corosolto-analytics-v2',KEY='cs_privacy_v2',LEGACY_KEY='cs_privacy',PAGE_VERSION='corosolto-page-view-v1';
  let pageBlocked=false,localRefusal=false,localPageRefusal=false,knownRefusal=false,invalidatePage=false,telemetryRevision=0,pageRevision=0,ownRefusal=null,lastOwnAt='';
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
  function dateOf(record) {
    const at=record?.updatedAt;
    try { return typeof at==='string' && new Date(at).toISOString()===at?at:''; } catch { return ''; }
  }
  function refusalAt(record) {
    const at=dateOf(record);
    return at[0]==='+'?'9999-12-31T23:59:59.999Z':at;
  }
  // Com o relógio em dúvida vale o lado que não mede: aceite com data à frente do relógio não conta.
  function acceptedAt(record) {
    const at=dateOf(record);
    return at[0]!=='+' && at<=new Date().toISOString()?at:'';
  }
  function standingRefusal(accepted) {
    const legacy=telemetry(parseRecord(localStorage.getItem(LEGACY_KEY)));
    if(legacy?.analytics!==false)return null;
    const at=refusalAt(legacy);
    if(at<acceptedAt(accepted))return null;
    return {version:VERSION,analytics:false,...(at?{updatedAt:at}:{})};
  }
  // No empate a recusa vence, salvo a que o jogador fez nesta aba: o aceite seguinte é dele.
  function aheadRefusal(saved,clickedAt='') {
    const now=new Date().toISOString(),limit=clickedAt && clickedAt<now?clickedAt:now;
    for(const refusal of [telemetry(saved),ownRefusal]){
      const at=refusal?.analytics===false?refusalAt(refusal):'';
      if(at>limit || (clickedAt && at===limit && at!==lastOwnAt))return refusal;
    }
    return null;
  }
  function noteRefusal(refusal) {
    if(refusalAt(refusal)>refusalAt(ownRefusal))ownRefusal=refusal;
  }
  function keepLaterDate(refusal) {
    const standing=telemetry(parseRecord(localStorage.getItem(KEY))),at=refusalAt(refusal);
    if(at<=new Date().toISOString() || (standing?.analytics===false && refusalAt(standing)>=at))return;
    localStorage.setItem(KEY,JSON.stringify({version:VERSION,analytics:false,updatedAt:at}));
  }
  function keepRefusal(refusal) {
    localRefusal=true;knownRefusal=true;pageBlocked=true;
    clearOptionalStorage();notify(refusal);notifyPage();
    if(telemetry(parseRecord(localStorage.getItem(KEY)))?.analytics!==false)localStorage.setItem(KEY,JSON.stringify(refusal));
    keepLaterDate(refusal);
    localRefusal=false;
  }
  function setPageUsage(enabled) {
    if(typeof enabled!=='boolean')return Promise.reject(new TypeError('privacy_invalid'));
    const revision=++pageRevision,clickedAt=new Date().toISOString();
    if(!enabled){localPageRefusal=true;pageBlocked=true;notifyPage();}
    const telemetryAt=telemetryRevision;
    return withLock(()=>{
      if(revision!==pageRevision || (enabled && telemetryAt!==telemetryRevision))return null;
      if(localRefusal){pageBlocked=true;notifyPage();return false;}
      const record=readRecord();
      if(enabled && record?.analytics===false){pageBlocked=true;notifyPage();return false;}
      const refusal=enabled?aheadRefusal(record,clickedAt) || standingRefusal(telemetry(record)):null;
      if(refusal){keepRefusal(refusal);return false;}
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
    const value={version:VERSION,analytics,updatedAt:new Date().toISOString()},clickedAt=value.updatedAt;
    if(!analytics){noteRefusal(value);lastOwnAt=value.updatedAt;pageRevision++;invalidatePage=true;localRefusal=true;pageBlocked=true;clearOptionalStorage();notify(value);notifyPage();}
    return withLock(()=>{
      if(revision!==telemetryRevision)return null;
      const record=analytics?readRecord():null;
      const refusal=analytics?aheadRefusal(record,clickedAt) || standingRefusal(value):null;
      if(refusal){keepRefusal(refusal);throw new Error('privacy_refused');}
      if(analytics && !invalidatePage && record?.analytics!==false && record?.pageUsage)value.pageUsage=record.pageUsage;
      // Recusar de novo não encurta uma recusa com data à frente do relógio.
      if(!analytics)try{const ahead=aheadRefusal(readRecord());if(ahead)value.updatedAt=refusalAt(ahead);}catch{}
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
  function reconcileLegacy() {
    let legacy,current;
    try { legacy=telemetry(parseRecord(localStorage.getItem(LEGACY_KEY)));current=telemetry(parseRecord(localStorage.getItem(KEY))); } catch { pageBlocked=true;return; }
    // Empate vale para a recusa. Sem data válida ela só cede a um aceite com data válida.
    const legacyAt=refusalAt(legacy),currentAt=acceptedAt(current);
    if(legacy?.analytics===false && current?.analytics===false && legacyAt>new Date().toISOString() && legacyAt>refusalAt(current)){
      const refusal={version:VERSION,analytics:false,updatedAt:legacyAt};
      noteRefusal(refusal);
      withLock(()=>keepLaterDate(refusal)).catch(()=>{});
      return;
    }
    if(legacy?.analytics!==false || current?.analytics===false || legacyAt<currentAt)return;
    telemetryRevision++;pageRevision++;localRefusal=true;pageBlocked=true;knownRefusal=true;
    const value={version:VERSION,analytics:false,...(legacyAt?{updatedAt:legacyAt}:{})};
    clearOptionalStorage();notify(value);
    const telemetryAt=telemetryRevision,pageAt=pageRevision;
    // A gravação espera o cadeado e relê o v2: a recusa vista só cede a uma escolha mais nova gravada nele.
    withLock(()=>{
      const latest=telemetry(parseRecord(localStorage.getItem(LEGACY_KEY))),standing=telemetry(parseRecord(localStorage.getItem(KEY)));
      const standingAt=acceptedAt(standing),latestAt=latest?.analytics===false?refusalAt(latest):'';
      const refusedAt=latestAt>legacyAt?latestAt:legacyAt;
      if(standing?.analytics!==false && refusedAt>=standingAt){
        localStorage.setItem(KEY,JSON.stringify({version:VERSION,analytics:false,...(refusedAt?{updatedAt:refusedAt}:{})}));
        return true;
      }
      return false;
    }).then(committed=>{
      if(telemetryAt===telemetryRevision)localRefusal=false;
      if(committed)return;
      try {
        const standing=parseRecord(localStorage.getItem(KEY));
        if(telemetryAt===telemetryRevision)knownRefusal=telemetry(standing)?.analytics===false;
        if(pageAt===pageRevision && !localPageRefusal && standing?.analytics!==false && standing?.pageUsage?.version===PAGE_VERSION && standing.pageUsage.enabled===true)pageBlocked=false;
      } catch {}
      notifyPage();
    }).catch(()=>{});
  }
  try { if(localStorage.getItem(KEY)===null)migrationSeed=legacySeed();else reconcileLegacy(); } catch {}
  if(!allowed())clearOptionalStorage();
  window.addEventListener('cs-page-usage-change', enableUsage);
  window.addEventListener('storage',event=>{
    if(event.key===LEGACY_KEY){
      reconcileLegacy();
      if(!allowed())clearSessionStorage();
      notifyPage();
      return;
    }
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
