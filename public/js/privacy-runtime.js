/* A telemetria do jogo mantém a escolha padrão. A contagem de páginas exige consentimento gravado. */
(function () {
  if (window.__csPrivacy) return;
  const VERSION='corosolto-analytics-v1',KEY='cs_privacy',PAGE_VERSION='corosolto-page-view-v1';
  let pageBlocked=false,localRefusal=false,localPageRefusal=false,knownRefusal=false,invalidatePage=false,telemetryRevision=0,pageRevision=0;
  function parseRecord(raw) {
    try { const value=JSON.parse(raw || 'null');return value && typeof value==='object' && !Array.isArray(value)?value:null; } catch { return null; }
  }
  function readRecord() { return parseRecord(localStorage.getItem(KEY)); }
  function telemetry(value) {
    return [VERSION,'corosolto-analytics-v2'].includes(value?.version) && typeof value.analytics==='boolean'?value:null;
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
      const record=readRecord(),page=record?.pageUsage;
      return record?.analytics!==false && page?.version===PAGE_VERSION && page.enabled===true;
    } catch { pageBlocked=true;return false; }
  }
  function withLock(callback) {
    let timer;
    try {
      if(!navigator.locks?.request)return Promise.reject(new Error('privacy_lock_unavailable'));
      const controller=new AbortController();let expired=false;
      const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>{expired=true;controller.abort();reject(new Error('privacy_lock_timeout'));},2000);});
      const request=navigator.locks.request('cs-privacy-choice',{signal:controller.signal},()=>{
        if(expired)return null;
        clearTimeout(timer);
        return callback();
      });
      return Promise.race([request,timeout]).finally(()=>clearTimeout(timer));
    } catch(e) { clearTimeout(timer);return Promise.reject(e); }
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
  enableUsage();
})();
