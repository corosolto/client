/* A telemetria do jogo mantém a escolha padrão. A contagem de páginas exige consentimento gravado. */
(function () {
  if (window.__csPrivacy) return;
  const VERSION='corosolto-analytics-v1',KEY='cs_privacy',PAGE_KEY='cs_page_usage',PAGE_VERSION='corosolto-page-view-v1';
  let pageBlocked=false;
  function choice() {
    try {
      const value=JSON.parse(localStorage.getItem(KEY) || 'null');
      return [VERSION,'corosolto-analytics-v2'].includes(value?.version) && typeof value.analytics==='boolean'?value:null;
    } catch { return null; }
  }
  function allowed() { return choice()?.analytics!==false; }
  function refused() {
    try { return JSON.parse(localStorage.getItem(KEY) || 'null')?.analytics===false; } catch { return true; }
  }
  function pageAllowed() {
    if(pageBlocked)return false;
    try {
      const telemetry=JSON.parse(localStorage.getItem(KEY) || 'null');
      const page=JSON.parse(localStorage.getItem(PAGE_KEY) || 'null');
      return telemetry?.analytics!==false && page?.version===PAGE_VERSION && page.enabled===true;
    } catch { pageBlocked=true;return false; }
  }
  function setPageUsage(enabled) {
    if(typeof enabled!=='boolean')throw new TypeError('privacy_invalid');
    if(enabled && refused()){discardPageUsage();notify(choice());return false;}
    try {
      localStorage.setItem(PAGE_KEY,JSON.stringify({version:PAGE_VERSION,enabled}));
      const saved=JSON.parse(localStorage.getItem(PAGE_KEY) || 'null');
      if(saved?.version!==PAGE_VERSION || saved.enabled!==enabled)throw new Error('privacy_storage_unavailable');
    } catch(e) { pageBlocked=true;notify(choice());throw e; }
    pageBlocked=!enabled;
    notify(choice());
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
  function discardPageUsage() {
    pageBlocked=true;
    try { localStorage.removeItem(PAGE_KEY); } catch { try { localStorage.setItem(PAGE_KEY,JSON.stringify({version:PAGE_VERSION,enabled:false})); } catch {} }
  }
  function missingTelemetryChoice() { try { return !localStorage.getItem(KEY); } catch { return true; } }
  function clearOptionalStorage() {
    try { localStorage.removeItem('cs_acq');localStorage.removeItem('cs_ops_last');sessionStorage.removeItem('cs_session');sessionStorage.removeItem('cs_invite_landing'); } catch {}
  }
  function notify(value) { window.dispatchEvent(new CustomEvent('cs-privacy-change',{detail:value})); }
  function set(analytics) {
    if(typeof analytics!=='boolean')throw new TypeError('privacy_invalid');
    const value={version:VERSION,analytics,updatedAt:new Date().toISOString()};
    try {
      localStorage.setItem(KEY,JSON.stringify(value));
      const saved=JSON.parse(localStorage.getItem(KEY) || 'null');
      if(saved?.version!==VERSION || saved.analytics!==analytics)throw new Error('privacy_storage_unavailable');
    } catch(e) { pageBlocked=true;notify(choice());throw e; }
    if(!analytics){discardPageUsage();clearOptionalStorage();}
    notify(value);
    return value;
  }
  if(refused())discardPageUsage();
  if(!allowed())clearOptionalStorage();
  window.addEventListener('cs-privacy-change', enableUsage);
  window.addEventListener('storage',event=>{
    if(event.key!==KEY && event.key!==PAGE_KEY && event.key!==null)return;
    if(event.key===PAGE_KEY && typeof event.newValue==='string') {
      try {
        const current=localStorage.getItem(PAGE_KEY),page=JSON.parse(current || 'null');
        if(current===event.newValue && page?.version===PAGE_VERSION && page.enabled===true && !refused())pageBlocked=false;
      } catch { pageBlocked=true; }
    }
    if((event.key===KEY && missingTelemetryChoice()) || (event.key===null) || refused())discardPageUsage();
    const value=choice() || {version:VERSION,analytics:true};
    if(!allowed())clearOptionalStorage();
    notify(value);
  });
  window.__csPrivacy={allowed,choice,set,pageAllowed,setPageUsage};
  enableUsage();
})();
