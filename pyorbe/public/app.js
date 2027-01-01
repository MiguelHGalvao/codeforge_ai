import { MODES, composerState } from './ui-state.js';
const $ = id => document.getElementById(id);
const storage = { get(key) { try { return localStorage.getItem(key); } catch { return null; } }, set(key, value) { try { localStorage.setItem(key, value); } catch {} }, remove(key) { try { localStorage.removeItem(key); } catch {} } };
const errors = { verification_failed:'Não foi possível verificar sua solicitação. Tente novamente.', verification_unavailable:'A verificação está temporariamente indisponível.', visitor_limit:'Limite diário deste acesso atingido. Volte amanhã (UTC).', daily_limit:'O limite diário do PyOrbe foi atingido. Volte amanhã (UTC).', provider_limit:'O provedor está temporariamente no limite. Tente mais tarde.', provider_unavailable:'O assistente está temporariamente indisponível.', quota_unavailable:'Controle de acesso indisponível. Tente mais tarde.', not_configured:'O serviço ainda não foi configurado.', invalid_payload:'Mensagem inválida ou muito longa.', empty_response:'O modelo não retornou uma resposta. Tente novamente.' };
let history = [], mode='general', config=null, busy=false, configFailed=false;
let funding='shared', personalKey='';
const PRIVACY_VERSION='2027-01-01';
let privacyAcknowledged=false;
try{privacyAcknowledged=sessionStorage.getItem('pyorbe-privacy')===PRIVACY_VERSION;}catch{}
const privacyNotice=$('privacy-notice');privacyNotice.hidden=privacyAcknowledged;
$('privacy-continue').addEventListener('click',()=>{privacyAcknowledged=true;try{sessionStorage.setItem('pyorbe-privacy',PRIVACY_VERSION);}catch{}privacyNotice.hidden=true;update();$('message').focus();});
const fundingControl=$('funding'), keyInput=$('provider-key');
Object.assign(errors,{invalid_personal_key:'Chave Groq inválida ou sem autorização. Confira sua chave.',shared_unavailable:'A chave compartilhada está indisponível. Você pode usar sua própria chave Groq.',personal_rate_limit:'Muitas solicitações em pouco tempo. Aguarde um minuto e tente novamente.',launch_review_pending:'A aplicação está em homologação. O acesso à IA ainda não foi liberado.',privacy_notice_required:'Leia o aviso de privacidade antes de enviar.'});
const accessState = () => composerState({config,failed:configFailed,privacyAcknowledged,privacyVersion:PRIVACY_VERSION,funding,personalKey});
function accessReady(){return accessState().ready;}
function updateFunding(){
  $('personal-settings').hidden=funding!=='personal';
  $('funding-info').textContent=funding==='personal'?'Sem consumir a cota compartilhada; aplicam-se os limites da Groq e a proteção contra abuso.':`Cota compartilhada: ${config?.sharedDailyLimit ?? '—'} solicitações por dia (UTC).`;
  $('key-status').textContent=personalKey?'Chave carregada nesta sessão.':'Chave não configurada.';
  $('remove-key').hidden=!personalKey;
  $('manage-keys').hidden=!config?.personalAvailable || config.legalReviewPending;
  fundingControl.disabled=busy;keyInput.disabled=busy||!config?.personalAvailable||!privacyAcknowledged;$('apply-key').disabled=keyInput.disabled;$('remove-key').disabled=busy;
}
fundingControl.addEventListener('change',()=>{if(busy)return;funding=fundingControl.value;if(funding==='shared'){personalKey='';keyInput.value='';}notice();update();});
$('apply-key').addEventListener('click',()=>{if(busy||!privacyAcknowledged||!config?.personalAvailable)return;const key=keyInput.value.trim();if(!/^[A-Za-z0-9_-]{20,256}$/.test(key)){notice(errors.invalid_personal_key);return;}personalKey=key;keyInput.value='';notice();update();});
$('remove-key').addEventListener('click',()=>{personalKey='';keyInput.value='';notice();update();});
const save = $('save'); save.checked = storage.get('pyorbe-save') === 'yes';
if (save.checked) {
  try { const data=JSON.parse(storage.get('pyorbe-history') || '[]'); if(Array.isArray(data) && data.every((m,i)=>m?.role===(i%2?'assistant':'user') && typeof m.content==='string') && data.length%2===0) history=data.slice(-40); } catch {}
}
function persist(){ if(save.checked) storage.set('pyorbe-history', JSON.stringify(history.slice(-40))); else storage.remove('pyorbe-history'); }
save.addEventListener('change',()=>{storage.set('pyorbe-save',save.checked?'yes':'no');persist();});
const theme=storage.get('pyorbe-theme'); if(theme==='light'||theme==='dark') document.documentElement.dataset.theme=theme;
function updateThemeLabel(){ $('theme-label').textContent=document.documentElement.dataset.theme==='light'?'Tema escuro':'Tema claro'; }
updateThemeLabel();
$('clear-local').addEventListener('click',()=>{if(busy)return;if(!confirm('Apagar o histórico, a chave da sessão e as preferências locais do PyOrbe?'))return;history=[];personalKey='';funding='shared';fundingControl.value='shared';keyInput.value='';$('message').value='';save.checked=false;for(const name of ['pyorbe-save','pyorbe-history','pyorbe-theme'])storage.remove(name);try{sessionStorage.removeItem('pyorbe-privacy');}catch{}privacyAcknowledged=false;privacyNotice.hidden=false;delete document.documentElement.dataset.theme;updateThemeLabel();render();notice('Dados locais do PyOrbe apagados.');update();});
window.addEventListener('pagehide',()=>{personalKey='';keyInput.value='';});window.addEventListener('pageshow',()=>update());
$('theme').addEventListener('click',()=>{const next=document.documentElement.dataset.theme==='light'?'dark':'light';document.documentElement.dataset.theme=next;storage.set('pyorbe-theme',next);updateThemeLabel();});
const mobile=matchMedia('(max-width: 760px)');
const sidebar=$('sidebar'), main=$('main-content'), backdrop=$('drawer-backdrop'), opener=$('open-drawer');
function drawer(open, restoreFocus=true){
  const active=open&&mobile.matches;
  sidebar.dataset.open=String(active);
  sidebar.inert=mobile.matches&&!active;
  main.inert=active;
  backdrop.hidden=!active;
  opener.setAttribute('aria-expanded',String(active));
  if(active){sidebar.setAttribute('role','dialog');sidebar.setAttribute('aria-modal','true');$('close-drawer').focus();}
  else{sidebar.removeAttribute('role');sidebar.removeAttribute('aria-modal');if(restoreFocus&&mobile.matches)opener.focus();}
}
opener.addEventListener('click',()=>drawer(true));
$('close-drawer').addEventListener('click',()=>drawer(false));
backdrop.addEventListener('click',()=>drawer(false));
mobile.addEventListener('change',()=>drawer(false,false));
document.addEventListener('keydown',e=>{
  if(sidebar.dataset.open!=='true')return;
  if(e.key==='Escape'){e.preventDefault();drawer(false);return;}
  if(e.key!=='Tab')return;
  const items=[...sidebar.querySelectorAll('a[href],button,input,select')].filter(x=>!x.disabled&&x.getClientRects().length);
  if(!items.length)return;
  if(e.shiftKey&&document.activeElement===items[0]){e.preventDefault();items.at(-1).focus();}
  else if(!e.shiftKey&&document.activeElement===items.at(-1)){e.preventDefault();items[0].focus();}
});
drawer(false,false);

function setMode(next){
  if(!Object.hasOwn(MODES,next))return;
  mode=next; const data=MODES[mode];
  $('mode-label').textContent=data.label;
  $('mode-description').textContent=data.description;
  $('welcome-title').textContent=data.title;
  $('welcome-description').textContent=data.intro;
  document.querySelectorAll('[data-mode]').forEach(b=>{const active=b.dataset.mode===mode;b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active));});
  document.querySelectorAll('[data-suggestion]').forEach((b,i)=>{
    const [icon,title,detail,prompt,target]=data.suggestions[i];
    b.querySelector('.suggestion-icon').textContent=icon;
    b.querySelector('strong').textContent=title;
    b.querySelector('.suggestion-detail').textContent=detail;
    b.dataset.suggestion=prompt;b.dataset.targetMode=target;
  });
  update();
}
document.querySelectorAll('[data-mode]').forEach(b=>b.addEventListener('click',()=>{if(!busy)setMode(b.dataset.mode);}));
document.querySelectorAll('[data-suggestion]').forEach(b=>b.addEventListener('click',()=>{if(!busy&&accessReady()){$('message').value=b.dataset.suggestion;const target=b.dataset.targetMode;if(target)setMode(target);update();$('message').focus();}}));
function notice(text=''){ $('notice').textContent=text;$('notice').hidden=!text; }
function resizeComposer(){const field=$('message');field.style.height='auto';const max=mobile.matches?115:160;field.style.height=Math.min(max,Math.max(31,field.scrollHeight))+'px';}
function update(){
  const field=$('message'), state=accessState(), v=field.value;
  $('count').textContent=v.length+' / 8000';
  $('send').disabled=busy||!state.ready||!v.trim();
  field.disabled=!state.ready;field.readOnly=busy;field.placeholder=state.ready?MODES[mode].placeholder:state.placeholder;
  $('composer').dataset.locked=String(!state.ready);
  $('access-banner').hidden=state.ready;
  $('access-message').textContent=state.text;
  $('new').disabled=busy;$('mobile-new').disabled=busy;$('clear-local').disabled=busy;
  document.querySelectorAll('[data-mode]').forEach(b=>b.disabled=busy);
  document.querySelectorAll('[data-suggestion]').forEach(b=>b.disabled=busy||!state.ready);
  $('footer-disclosure').textContent=config?.legalReviewPending?'Prévia sem envio à Groq.':config?.ready?'IA pode errar. Respostas geradas pela Groq. Não envie dados sensíveis.':'Não envie dados sensíveis.';
  $('privacy-summary').textContent=config?.legalReviewPending?'Nesta homologação, nenhuma mensagem ou chave é enviada à Groq. A Cloudflare processa dados de conexão; o histórico local é opcional.':config?.ready?'Mensagens são enviadas à Groq para gerar respostas; a Cloudflare processa sinais de segurança e o PyOrbe mantém contadores pseudonimizados. O histórico local é opcional. Não envie dados pessoais, senhas ou chaves.':'Não envie dados pessoais, documentos, senhas ou chaves em mensagens. O histórico local é opcional.';
  const badge=$('status');
  badge.textContent=configFailed?'Indisponível':!config?'Conectando':config.legalReviewPending?'Homologação':config.ready?'Disponível':'Indisponível';
  badge.dataset.state=configFailed?'offline':!config?'loading':config.legalReviewPending?'qa':config.ready?'ready':'offline';
  resizeComposer();updateFunding();
}
function append(role, content, pending=false){
  const item=document.createElement('article');item.className=`message ${role}`;
  const label=document.createElement('span');label.className='message-label';label.textContent=role==='user'?'Você':'PyOrbe';item.append(label);
  const body=document.createElement('div');body.className='message-body';
  if(role==='user'||pending) body.textContent=content;
  else for(const [i,part] of content.split(/```/).entries()){
    if(i%2===0){const t=document.createElement('span');t.textContent=part;body.append(t);continue;}
    const line=part.indexOf('\n');const lang=line<0?'':part.slice(0,line).trim();const code=line<0?part:part.slice(line+1);const wrap=document.createElement('div');wrap.className='code-wrap';const head=document.createElement('div');head.className='code-head';const name=document.createElement('span');name.textContent=/^[\w+-]{1,25}$/.test(lang)?lang:'Código';const copy=document.createElement('button');copy.type='button';copy.textContent='Copiar';copy.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(code);copy.textContent='Copiado!';}catch{copy.textContent='Não copiado';}});head.append(name,copy);const pre=document.createElement('pre');const c=document.createElement('code');c.textContent=code;pre.append(c);wrap.append(head,pre);body.append(wrap);
  }
  item.append(body);$('thread').append(item);
}
function render(){document.querySelectorAll('.message').forEach(e=>e.remove());$('welcome').hidden=history.length>0;for(const m of history)append(m.role,m.content);}
function context(message){let total=message.length;const selected=[];for(let i=history.length-2;i>=0&&selected.length<8;i-=2){const pair=history.slice(i,i+2).map(m=>({role:m.role,content:m.content.slice(0,8000)}));const n=pair.reduce((s,m)=>s+m.content.length,0);if(total+n>18000)break;total+=n;selected.unshift(...pair);}return selected;}
async function token(){
  // Do not load the third-party challenge until the visitor requests a response.
  if(!window.turnstile&&!document.getElementById('turnstile-script')){const script=document.createElement('script');script.id='turnstile-script';script.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';script.async=true;script.addEventListener('error',()=>script.remove());document.head.append(script);}
  for(let i=0;i<100&&!window.turnstile;i++)await new Promise(r=>setTimeout(r,100));
  if(!window.turnstile)throw new Error('verification_unavailable');
  return new Promise((resolve,reject)=>{
    let widget;let done=false;let timeout;
    function finish(err,value){if(done)return;done=true;clearTimeout(timeout);if(widget!==undefined)window.turnstile.remove(widget);if(err)reject(new Error(err));else resolve(value);}
    timeout=setTimeout(()=>finish('verification_unavailable'),90000);
    try{widget=window.turnstile.render('#turnstile',{sitekey:config.siteKey,action:'chat',execution:'execute',appearance:'interaction-only',callback:t=>finish(null,t),'error-callback':()=>{finish('verification_failed');return true;},'expired-callback':()=>finish('verification_failed')});window.turnstile.execute(widget);}catch{finish('verification_unavailable');}
  });
}
$('message').addEventListener('input',update);
$('message').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();$('composer').requestSubmit();}});
function newConversation(){if(busy)return;history=[];persist();$('message').value='';notice();render();update();$('thread').scrollTop=0;if(accessReady())$('message').focus();}
$('new').addEventListener('click',newConversation);
$('mobile-new').addEventListener('click',newConversation);
$('composer').addEventListener('submit',async e=>{
  e.preventDefault();const message=$('message').value.trim();if(!message||busy||!accessReady())return;
  if(personalKey&&message.includes(personalKey)){notice('Não coloque sua chave de API na conversa. Remova-a da mensagem.');return;}
  busy=true;notice();update();$('welcome').hidden=true;append('user',message);append('assistant','Preparando resposta…',true);$('thread').lastElementChild?.scrollIntoView({block:'nearest'});
  try{const proof=await token();const requestHeaders={'Content-Type':'application/json','X-PyOrbe-Privacy-Version':PRIVACY_VERSION};if(funding==='personal')requestHeaders['X-PyOrbe-Provider-Key']=personalKey;const response=await fetch('/api/chat',{method:'POST',headers:requestHeaders,body:JSON.stringify({message,history:context(message),token:proof,mode,funding}),signal:AbortSignal.timeout(45000),redirect:'error'});const data=await response.json();if(!response.ok||typeof data.answer!=='string')throw new Error(data.error||'provider_unavailable');history.push({role:'user',content:message},{role:'assistant',content:data.answer});history=history.slice(-40);persist();$('message').value='';if(data.truncated)notice('Resposta interrompida pelo limite de tamanho. Você pode pedir para continuar.');}catch(err){notice(errors[err.message]||'Não foi possível enviar. Sua mensagem foi preservada; tente novamente.');}finally{busy=false;render();update();$('thread').lastElementChild?.scrollIntoView({block:'nearest'});$('message').focus();}
});
render();setMode('general');
try{const r=await fetch('/api/config',{cache:'no-store'});if(!r.ok)throw Error();config=await r.json();}catch{configFailed=true;}update();
