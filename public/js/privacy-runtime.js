/* A telemetria do jogo mantém a escolha padrão. A contagem de páginas exige consentimento gravado. */
(function () {
  if (window.__csPrivacy) return;
  const VERSION='corosolto-analytics-v1',KEY='cs_privacy',PAGE_VERSION='corosolto-page-view-v1';
  let pageBlocked=false,localRefusal=false,localPageRefusal=false,knownRefusal=false;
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
  function setPageUsage(enabled) {
    if(typeof enabled!=='boolean')throw new TypeError('privacy_invalid');
    if(localRefusal){pageBlocked=true;notifyPage();return false;}
    if(!enabled)localPageRefusal=true;
    try {
      const record=readRecord();
      if(enabled && record?.analytics===false){pageBlocked=true;notifyPage();return false;}
      localStorage.setItem(KEY,JSON.stringify({...record,pageUsage:{version:PAGE_VERSION,enabled}}));
    } catch(e) { pageBlocked=true;notifyPage();throw e; }
    localPageRefusal=false;pageBlocked=!enabled;
    notifyPage();
    return enabled;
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
  function clearOptionalStorage() {
    try { localStorage.removeItem('cs_acq');localStorage.removeItem('cs_ops_last');sessionStorage.removeItem('cs_session');sessionStorage.removeItem('cs_invite_landing'); } catch {}
  }
  function notify(value) { window.dispatchEvent(new CustomEvent('cs-privacy-change',{detail:value})); }
  function notifyPage() { window.dispatchEvent(new CustomEvent('cs-page-usage-change',{detail:null})); }
  function set(analytics,options={}) {
    if(typeof analytics!=='boolean')throw new TypeError('privacy_invalid');
    if(analytics && localRefusal && options.explicit===false)return choice();
    const value={version:VERSION,analytics,updatedAt:new Date().toISOString()};
    if(!analytics){localRefusal=true;pageBlocked=true;clearOptionalStorage();notify(value);notifyPage();}
    try {
      const record=analytics?readRecord():null;
      if(analytics && record?.analytics!==false && record?.pageUsage)value.pageUsage=record.pageUsage;
      localStorage.setItem(KEY,JSON.stringify(value));
    } catch(e) { if(analytics){pageBlocked=true;notifyPage();}throw e; }
    localRefusal=false;knownRefusal=!analytics;
    if(!analytics)localPageRefusal=false;
    if(analytics)notify(value);
    return value;
  }
  if(!allowed())clearOptionalStorage();
  window.addEventListener('cs-page-usage-change', enableUsage);
  window.addEventListener('storage',event=>{
    if(event.key!==KEY && event.key!==null)return;
    try {
      const raw=localStorage.getItem(KEY),record=parseRecord(raw);
      if(event.key===KEY && raw===event.newValue) {
        if(!localRefusal && !localPageRefusal && record?.analytics!==false && record?.pageUsage?.version===PAGE_VERSION && record.pageUsage.enabled===true)pageBlocked=false;
        const before=telemetry(parseRecord(event.oldValue))?.analytics;
        const after=telemetry(record)?.analytics;
        if(before!==after)notify(choice() || {version:VERSION,analytics:true});
      }
    } catch { pageBlocked=true; }
    notifyPage();
  });
  function retainLocalChoice() {
    const previous={pageBlocked,localRefusal,localPageRefusal,knownRefusal};
    return ()=>{({pageBlocked,localRefusal,localPageRefusal,knownRefusal}=previous);notifyPage();};
  }
  window.__csPrivacy={allowed,choice,set,pageAllowed,setPageUsage,retainLocalChoice};
  enableUsage();
})();
