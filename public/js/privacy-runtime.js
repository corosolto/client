/* A telemetria do jogo mantém a escolha padrão. A contagem de páginas exige consentimento gravado. */
(function () {
  if (window.__csPrivacy) return;
  const VERSION='corosolto-analytics-v1',KEY='cs_privacy',PAGE_KEY='cs_page_usage',PAGE_VERSION='corosolto-page-view-v1';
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
    try {
      const telemetry=JSON.parse(localStorage.getItem(KEY) || 'null');
      const page=JSON.parse(localStorage.getItem(PAGE_KEY) || 'null');
      return telemetry?.analytics!==false && page?.version===PAGE_VERSION && page.enabled===true;
    } catch { return false; }
  }
  function setPageUsage(enabled) {
    if(typeof enabled!=='boolean')throw new TypeError('privacy_invalid');
    if(enabled && refused())return false;
    localStorage.setItem(PAGE_KEY,JSON.stringify({version:PAGE_VERSION,enabled}));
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
  function clearOptionalStorage() {
    try { localStorage.removeItem('cs_acq');localStorage.removeItem('cs_ops_last');sessionStorage.removeItem('cs_session');sessionStorage.removeItem('cs_invite_landing'); } catch {}
  }
  function notify(value) { window.dispatchEvent(new CustomEvent('cs-privacy-change',{detail:value})); }
  function set(analytics) {
    if(typeof analytics!=='boolean')throw new TypeError('privacy_invalid');
    const value={version:VERSION,analytics,updatedAt:new Date().toISOString()};
    localStorage.setItem(KEY,JSON.stringify(value));
    if(!analytics){localStorage.removeItem(PAGE_KEY);clearOptionalStorage();}
    notify(value);
    return value;
  }
  if(refused())localStorage.removeItem(PAGE_KEY);
  if(!allowed())clearOptionalStorage();
  window.addEventListener('cs-privacy-change', enableUsage);
  window.addEventListener('storage',event=>{
    if(event.key!==KEY && event.key!==PAGE_KEY && event.key!==null)return;
    if((event.key===KEY && !localStorage.getItem(KEY)) || (event.key===null) || refused())localStorage.removeItem(PAGE_KEY);
    const value=choice() || {version:VERSION,analytics:true};
    if(!allowed())clearOptionalStorage();
    notify(value);
  });
  window.__csPrivacy={allowed,choice,set,pageAllowed,setPageUsage};
  enableUsage();
})();
