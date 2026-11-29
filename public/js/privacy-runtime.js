/* A telemetria do jogo mantém a escolha padrão. A contagem de páginas exige consentimento gravado. */
(function () {
  if (window.__csPrivacy) return;
  const VERSION='corosolto-analytics-v1',KEY='cs_privacy';
  function choice() {
    try {
      const value=JSON.parse(localStorage.getItem(KEY) || 'null');
      return value?.version===VERSION && typeof value.analytics==='boolean'?value:null;
    } catch { return null; }
  }
  function allowed() { return choice()?.analytics!==false; }
  let usageScript;
  function enableUsage() {
    if (usageScript || choice()?.analytics !== true) return;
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
    if(!analytics)clearOptionalStorage();
    notify(value);
    return value;
  }
  if(!allowed())clearOptionalStorage();
  window.addEventListener('cs-privacy-change', enableUsage);
  window.addEventListener('storage',event=>{
    if(event.key!==KEY && event.key!==null)return;
    const value=choice() || {version:VERSION,analytics:true};
    if(!allowed())clearOptionalStorage();
    notify(value);
  });
  window.__csPrivacy={allowed,choice,set};
  enableUsage();
})();
