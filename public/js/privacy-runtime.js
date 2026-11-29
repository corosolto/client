/* A telemetria do jogo mantém a escolha padrão. A contagem de páginas exige consentimento gravado. */
(function () {
  if (window.__csPrivacy) return;
  const VERSION='corosolto-analytics-v1',KEY='cs_privacy',PAGE_KEY='cs_page_usage',PAGE_VERSION='corosolto-page-view-v1';
  let pageBlocked=false,localRefusal=false,knownRefusal=false;
  function choice() {
    if(localRefusal)return {version:VERSION,analytics:false};
    try {
      const value=JSON.parse(localStorage.getItem(KEY) || 'null');
      const valid=[VERSION,'corosolto-analytics-v2'].includes(value?.version) && typeof value.analytics==='boolean';
      knownRefusal=valid && value.analytics===false;
      return valid?value:null;
    } catch { return knownRefusal?{version:VERSION,analytics:false}:null; }
  }
  function allowed() { return choice()?.analytics!==false; }
  function refused() {
    try { return localRefusal || JSON.parse(localStorage.getItem(KEY) || 'null')?.analytics===false; } catch { return true; }
  }
  function storedRefusal() {
    try { return JSON.parse(localStorage.getItem(KEY) || 'null')?.analytics===false; } catch { return false; }
  }
  function pageAllowed() {
    if(pageBlocked || localRefusal)return false;
    try {
      const telemetry=JSON.parse(localStorage.getItem(KEY) || 'null');
      const page=JSON.parse(localStorage.getItem(PAGE_KEY) || 'null');
      return telemetry?.analytics!==false && page?.version===PAGE_VERSION && page.enabled===true;
    } catch { pageBlocked=true;return false; }
  }
  function setPageUsage(enabled) {
    if(typeof enabled!=='boolean')throw new TypeError('privacy_invalid');
    if(enabled && refused()){pageBlocked=true;notifyPage();return false;}
    try {
      localStorage.getItem(PAGE_KEY);
      localStorage.setItem(PAGE_KEY,JSON.stringify({version:PAGE_VERSION,enabled}));
    } catch(e) { pageBlocked=true;notifyPage();throw e; }
    pageBlocked=!enabled;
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
  function discardPageUsage() {
    pageBlocked=true;
    try { localStorage.removeItem(PAGE_KEY); } catch { try { localStorage.setItem(PAGE_KEY,JSON.stringify({version:PAGE_VERSION,enabled:false})); } catch {} }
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
    if(analytics && storedRefusal()){discardPageUsage();notifyPage();}
    if(!analytics){localRefusal=true;discardPageUsage();clearOptionalStorage();notify(value);notifyPage();}
    try {
      localStorage.setItem(KEY,JSON.stringify(value));
    } catch(e) { if(analytics){pageBlocked=true;notifyPage();}throw e; }
    localRefusal=false;knownRefusal=!analytics;
    if(analytics)notify(value);
    return value;
  }
  if(storedRefusal())discardPageUsage();
  if(!allowed())clearOptionalStorage();
  window.addEventListener('cs-page-usage-change', enableUsage);
  window.addEventListener('storage',event=>{
    if(event.key!==KEY && event.key!==PAGE_KEY && event.key!==null)return;
    if(event.key===PAGE_KEY && typeof event.newValue==='string') {
      try {
        const current=localStorage.getItem(PAGE_KEY),page=JSON.parse(current || 'null');
        if(current===event.newValue && page?.version===PAGE_VERSION && page.enabled===true && !refused())pageBlocked=false;
      } catch { pageBlocked=true; }
    }
    if(event.key===KEY) {
      try {
        const current=localStorage.getItem(KEY);
        if(current===event.newValue && (!current || JSON.parse(current)?.analytics===false))discardPageUsage();
      } catch { pageBlocked=true; }
    }
    if(event.key===null)pageBlocked=true;
    if(event.key!==PAGE_KEY) {
      const value=choice() || {version:VERSION,analytics:true};
      if(!allowed())clearOptionalStorage();
      notify(value);
    }
    notifyPage();
  });
  window.__csPrivacy={allowed,choice,set,pageAllowed,setPageUsage};
  enableUsage();
})();
