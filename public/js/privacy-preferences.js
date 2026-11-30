import './privacy-runtime.js';
export const analyticsAllowed=()=>window.__csPrivacy.allowed();
export const privacyChoice=()=>window.__csPrivacy.choice();
export const setPrivacyChoice=value=>window.__csPrivacy.set(value);
export function mountPrivacyChoice(container,{onChange=()=>{},pageUsage=false,onPageChange=()=>{},onPageError=()=>{}}={}) {
  const label=document.createElement('label');label.className='account-consent';
  const check=document.createElement('input');check.type='checkbox';check.name='analytics';check.checked=analyticsAllowed();
  label.append(check,document.createTextNode('Medir uso e desempenho do jogo com um identificador anônimo deste navegador (sem IP, sem e-mail). Vem ligado; desmarque para parar a qualquer momento.'));
  const note=document.createElement('p');note.className='social-muted';note.textContent='Sessão, segurança, preferências e progresso usam armazenamento necessário para jogar e manter a conta.';
  check.onchange=async()=>{check.disabled=true;try{await onChange(check.checked);}catch{check.checked=analyticsAllowed();}finally{check.disabled=false;}};
  window.addEventListener('cs-privacy-change',()=>{if(!check.disabled)check.checked=analyticsAllowed();});
  container.append(label,note);if(pageUsage)mountPageUsageChoice(container,{onChange:onPageChange,onError:onPageError});return check;
}

function mountPageUsageChoice(container,{onChange=()=>{},onError=()=>{}}={}) {
  const label=document.createElement('label');label.className='account-consent';
  const check=document.createElement('input');check.type='checkbox';check.name='page-usage';check.checked=window.__csPrivacy.pageAllowed();
  label.append(check,document.createTextNode('Permitir contagem opcional de visualizações de página neste navegador. Desmarque para revogar.'));
  check.onchange=async()=>{check.disabled=true;try{const saved=await window.__csPrivacy.setPageUsage(check.checked);if(saved===null)return;check.checked=saved;onChange(check.checked);}catch{check.checked=window.__csPrivacy.pageAllowed();onError();}finally{check.disabled=false;}};
  window.addEventListener('cs-page-usage-change',()=>{check.checked=window.__csPrivacy.pageAllowed();});
  container.append(label);return check;
}
