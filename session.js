'use strict';
const SF=(()=>{
const root=document.querySelector('#entry'),ls=(()=>{try{return window.localStorage}catch{return null}})(),api=window.cloud,enc=new TextEncoder(),uid=()=>crypto.randomUUID();
const get=k=>JSON.parse(ls.getItem(k)||'null'),put=(k,v)=>ls.setItem(k,JSON.stringify(v)),profileKey=email=>'sf4.profile.'+email;
async function digest(password,salt){
 const key=await crypto.subtle.importKey('raw',enc.encode(password),'PBKDF2',false,['deriveBits']);
 return btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',salt:enc.encode(salt),iterations:600000,hash:'SHA-256'},key,256))))
}
const device={
 async login(email,password){const r=get(profileKey(email));if(!r||r.hash!==await digest(password,r.salt))throw Error('Check your email and password on this device.');return {email,id:r.id}},
 async signup(email,password){let salt=uid(),code=uid(),r={email,id:uid(),salt,hash:await digest(password,salt),recovery:await digest(code,salt)};if(get(profileKey(email)))throw Error('This device already has that profile. Log in instead.');put(profileKey(email),r);return {id:r.id,email,code}},
 async reset(email,code,password){let r=get(profileKey(email));if(!r||await digest(code,r.salt)!==r.recovery)throw Error('The recovery key or email is incorrect.');let next=uid();r.salt=uid();r.hash=await digest(password,r.salt);r.recovery=await digest(next,r.salt);put(profileKey(email),r);return {id:r.id,email,code:next}}
};
let install,active=null,leaving=false;
const btn=(a,t,c='btn')=>'<button type="button" class="'+c+'" data-gate="'+a+'">'+t+'</button>';
const installUI=()=>'<div class="installUI">'+btn('install','Install App','btn installBtn')+'<small>iPhone · Open in Safari<br>Tap Share → Add to Home Screen</small></div>';
addEventListener('beforeinstallprompt',e=>{e.preventDefault();install=e;document.body.classList.add('canInstall')});
addEventListener('appinstalled',()=>{install=null;document.body.classList.remove('canInstall')});
const legal=()=>'<div class="legal">'+btn('terms','Terms & refunds','link')+btn('privacy','Privacy','link')+'</div>';
async function showKey(code){
 const d=document.querySelector('#policy');
 if(typeof d.showModal!=='function'){prompt('Save this recovery key',code);return}
 d.innerHTML='<h2 id="policyTitle">Save your device recovery key</h2><p>This key is the only way to reset your device password. Keep a copy outside this browser.</p><label class="field">Recovery key<input readonly></label><div class="actions"><button type="button" class="btn" id="copyKey">Copy key</button><button type="button" class="btn primary" id="savedKey">I saved my key</button></div><p role="status"></p>';
 const input=d.querySelector('input');input.value=code;
 d.querySelector('#copyKey').onclick=async()=>{try{await navigator.clipboard.writeText(code);d.querySelector('[role=status]').textContent='Copied.'}catch{input.select();d.querySelector('[role=status]').textContent='Copy the selected key manually.'}};
 d.oncancel=e=>e.preventDefault();
 await new Promise(ok=>{d.querySelector('#savedKey').onclick=()=>{d.oncancel=null;d.close();d.replaceChildren();ok()};d.showModal()})
}
function info(kind){
 const d=document.querySelector('#policy');d.innerHTML='<h2 id="policyTitle">'+(kind==='terms'?'Terms of use':'Privacy')+'</h2><p>'+(kind==='terms'?`Use SortFlow to plan projects you are authorized to manage. Check figures, provider availability and shared materials before relying on them. You control what you import, export and share.</p>
<h3>Pro cloud backups</h3><p>Where available, Pro costs US$9.99 per month. Review the total and currency at checkout before subscribing. Your subscription renews automatically every month until canceled. The free workspace does not require a subscription.</p>
<p>Pro includes five manual project backups, up to 3 MB each including images. Saving over a slot replaces its contents. Keep your own export of important files.</p>
<h3>Cancel renewal</h3><p>Go to Account → Pro cloud backups → Manage billing, open Stripe and confirm cancellation before the next renewal. Access continues until the end of the paid period. You can still download and delete existing backups after Pro ends while your account remains open.</p>
<h3>Seven-day refund</h3><p>Request a full refund within seven days of your first Pro payment in Account → Pro cloud backups → Request first-payment refund. Keep the confirmation time. Requests are reviewed manually. This voluntary offer covers the first payment only. Your statutory rights, including any longer withdrawal periods, remain unaffected.</p>
<p>Canceling renewal does not request a refund. A refund request does not stop renewal. Complete both steps if you want both. Export your work and resolve outstanding billing requests before deleting your account.`:'Demo records stay in memory until you leave. '+(api?'Account records and email are processed by the configured Supabase project. Project data is also cached in this browser.':'Device profiles and records stay in this browser. No email is sent. Anyone with access to this browser’s storage can inspect unencrypted data.')+' Images stay on this device unless you save a Pro backup, which uploads the project and images to Supabase. Stripe processes billing and receives your email when you start checkout. If you request a refund, SortFlow records the request time against your billing account for review. Exchange-rate refresh sends a public rate request. Opening a venue search shares the query with that site. Exports may contain private records. Deletion does not erase previously downloaded copies or other devices’ offline caches.')+'</p><p>Planning and organization only. SortFlow is not certified accounting or legal software.</p>'+btn('dismiss','Close');d.showModal();d.scrollTop=0
}
async function connect(user,demo){
 if(!window.launchWorkspace){
  root.inert=true;root.setAttribute('aria-busy','true');
  try{await new Promise((ok,no)=>{const script=document.createElement('script');script.src='./workspace.js';script.onload=()=>window.launchWorkspace?ok():no(Error('Reload to open SortFlow.'));script.onerror=()=>no(Error('Reconnect to finish loading the workspace.'));document.head.append(script)})}
  finally{root.inert=false;root.removeAttribute('aria-busy')}
 }
 if(!demo&&!ls)throw Error('Allow browser storage to use an account.');
 const mediaID=(api?'cloud.'+new URL(window.CLOUD_CONFIG.url).origin+'.':'local.')+user.id;
 const key='sf4.'+mediaID;
 // Keep the last serialized snapshot so a delayed network response cannot
 // clobber edits made by a different tab while this one was waiting.
 let baseline=demo?null:ls.getItem(key),snap=JSON.parse(baseline||'null'),conflict=false,halt=false,timer,flight,changed=0,stale=false,failed=false;
 function validate(record){
  if(!record.data||typeof record.data!=='object'||Array.isArray(record.data)||!Number.isSafeInteger(record.version)||record.version<0)throw Error('Invalid saved account. Keep your browser data for recovery.');
  if(record.data['sortflow.work.v1']!=null&&!Array.isArray(JSON.parse(record.data['sortflow.work.v1'])?.projects))throw Error('Workspace damaged. Keep your browser data for recovery.');
 }
 function sameData(a,b){
  // Supabase JSONB may reorder workspace keys. Values are serialized strings.
  return !!a&&!!b&&Object.keys(a).length===Object.keys(b).length&&Object.keys(a).every(k=>Object.hasOwn(b,k)&&a[k]===b[k])
 }
 function cache(record){
  if(demo)return;
  const raw=JSON.stringify(record);
  if(stale||halt||ls.getItem(key)!==baseline){
   stale=true;document.querySelector('#syncWarn').hidden=false;
   throw Error('Workspace changed in another tab. Reload before editing.');
  }
  ls.setItem(key,raw);baseline=raw
 }
 if(api&&!demo){
  try{const server=await api.load();
   if(ls.getItem(key)!==baseline){baseline=ls.getItem(key);snap=JSON.parse(baseline||'null')}
   if(snap?.pending&&!sameData(server.data,snap.data)){conflict=server.version!==snap.version}
   else if(server.data){
    const incoming={data:server.data,version:server.version,pending:false};
    validate(incoming);
    // A newer save may have completed during load.
    if(!snap||snap.version<=server.version){cache(incoming);snap=incoming}
   }
   else if(snap?.version)throw Error('Cloud workspace unavailable. Please sign in again.')
  }catch(e){if(!snap||(e.code!=='OFFLINE'&&!(e.status>=500)))throw e}
 }
 if(snap)validate(snap);
 if(!demo&&!api)sessionStorage.setItem('sf4.current',JSON.stringify(user));
 snap??={data:{},version:0,pending:false};
 const remote=!!api&&!demo;
 const status=()=>demo?'Temporary demo':stale?'Another tab changed this account. Reload before editing.':conflict?'Sync conflict · Open Account':failed?'Device save failed · Export a copy':!remote?'Saved on this device':snap.pending?'Saved locally · sync pending':'Cloud synced';
 function paint(){document.querySelectorAll('[data-sync]').forEach(x=>x.textContent=status());document.body.classList?.toggle('syncConflict',conflict)}
 function persist(){if(stale||halt)throw Error('Reopen this account.');try{cache(snap);failed=false}catch(e){failed=true;throw e}finally{paint()}}
 async function sync(){
  if(!remote||!snap.pending||flight||halt||stale||conflict||!navigator.onLine)return flight;
  if(ls.getItem(key)!==baseline){stale=true;paint();document.querySelector('#syncWarn').hidden=false;return}
  const n=changed;
  flight=(async()=>{try{let version=await api.save(structuredClone(snap.data),snap.version);if(halt||stale)return;
    snap.version=version;snap.pending=n!==changed;persist()
   }catch(e){if(e.code==='AUTH'){halt=true;active.closing=true;document.body.replaceChildren();location.reload();return}if(e.code==='CONFLICT'){
    conflict=true;
    // A previous save may have committed even if the response was lost.
    try{
     const server=await api.load();
     if(!halt&&!stale&&sameData(server.data,snap.data)){
      validate(server);snap.version=server.version;snap.pending=false;persist();conflict=false
     }
    }catch{/* Leave the conflict visible until the owner can reconcile it. */}
   }paint()}
   finally{
    flight=null;
    // The usual debounce may already have fired during a slow request.
    // Upload newer edits promptly, while backing off on unchanged failures.
    if(!halt&&!stale&&snap.pending&&!conflict){clearTimeout(timer);timer=setTimeout(sync,n===changed?15000:850)}
   }
  })();return flight
 }
 const store={getItem:k=>snap.data[k]??null,setItem(k,v){
  if(halt||stale)throw Error('Account closed');
  if(snap.data[k]===v&&!failed)return;
  snap.data[k]=v;changed++;snap.pending=remote;
  // A full device cache must not suppress the cloud save. Keep surfacing
  // the local write failure so the user knows offline storage is unavailable.
  try{persist()}finally{if(remote&&!stale&&!halt){clearTimeout(timer);timer=setTimeout(sync,850)}}
 }};
 async function resolve(useLocal){
  if(!remote||!conflict||halt||stale)return;
  const n=changed,server=await api.load();
  if(!conflict||n!==changed||halt||stale||ls.getItem(key)!==baseline)throw Error('Workspace changed. Check your edits and try again.');
  if(!server.data)throw Error('Cloud copy unavailable. Export your local changes first.');
  validate(server);
  if(!confirm(useLocal?'Replace the cloud copy with this device’s changes?':'Replace this device’s changes with the cloud copy?'))return;
  if(!useLocal){cache({data:server.data,version:server.version,pending:false});halt=true;active.closing=true;location.reload();return}
  snap.version=server.version;persist();conflict=false;paint();await sync()
 }
 async function exit(remove=false,password=''){
  if(leaving)return;
   if(demo&&!confirm('Start with an empty account? All demo edits will be discarded. Cancel to save a project backup first.'))return;
  leaving=true;
  try{
   if(remove&&!api)await device.login(user.email,password);
   if(!demo&&!remove)await sync();
   if(flight)await flight;
   if(!remove&&(snap.pending||conflict||failed||active.isDirty?.())&&!confirm('Some edits may only be on this device. Export a copy before leaving. Exit anyway?'))return;
   if(!demo&&api){if(remove)await api.remove(password);else await api.logout()}
   active.closing=true;halt=true;clearTimeout(timer);if(!demo)sessionStorage.removeItem('sf4.current');
   if(remove){ls.removeItem(key);if(!api)ls.removeItem(profileKey(user.email));await active.wipe?.()}
   snap.data={};document.body.replaceChildren();location.replace(location.pathname+(demo?'#signup':'#login'));location.reload()
  }finally{leaving=false}
 }
 active={user,demo,mediaID,store,exit,status,sync,resolve,
  async requireSynced(){
   if(!remote)throw Error('Sign in to your cloud account first.');
   if(flight)await flight;
   await sync();
   if(halt||stale||failed||conflict||snap.pending||active.isDirty?.())throw Error('Wait for cloud sync or resolve the conflict in Account before continuing.');
  },conflict:()=>conflict,remote,installUI,legal,device,failed:()=>failed};
 if(!demo){
  addEventListener('online',sync);addEventListener('visibilitychange',()=>{if(document.hidden)sync()});
  addEventListener('storage',e=>{if(remote&&e.key==='sortflow.auth.v1:'+new URL(window.CLOUD_CONFIG.url).origin){
    if(!e.newValue||JSON.parse(e.newValue).user?.id!==user.id||JSON.parse(e.oldValue||'null')?.tag!==JSON.parse(e.newValue).tag){halt=true;active.closing=true;document.body.replaceChildren();location.reload()}return
   }
   if(e.key===key||e.key===profileKey(user.email)||e.key===null){
   if(!e.newValue||e.key!==key){halt=true;sessionStorage.removeItem('sf4.current');location.reload();return}
   stale=true;paint();document.querySelector('#syncWarn').hidden=false
  }});
 }
 root.innerHTML='';root.hidden=true;document.querySelector('#shell').hidden=false;
 try{window.launchWorkspace(active);paint()}catch(e){document.querySelector('#syncWarn').hidden=false;document.querySelector('#syncWarn').firstChild.textContent='Workspace could not open. Keep your data and reload. ';throw e}if(remote)sync()
}
const auth=api||device;
function screen(mode='home',msg='',email=''){
 root.inert=false;const home=mode==='home',signup=mode==='signup',forgot=mode==='forgot',reset=mode==='reset';
 const field=(label,type,name,attr='')=>'<label class="field">'+label+'<input required type="'+type+'" name="'+name+'" '+attr+'></label>';
 const intro=home?'<div class="intro"><span class="overline">EVENT PLANNING &amp; TEAM OPERATIONS</span><h1>From first idea<br>to <em>showtime.</em></h1><p>Plan budgets, equipment, people and schedules in one workspace. Organize notes, lock paid exchange rates, generate call sheets and present the plan to your client.</p><div class="gateButtons">'+btn('demo','Try Interactive Demo','btn primary')+btn('login','Log In / Create Free Account')+'</div><small>Explore a temporary workspace. No sign-up needed.</small></div>':
 '<form class="authCard" id="auth" data-mode="'+mode+'"><h1>'+({signup:'Create your account',login:'Welcome back',forgot:'Forgot password?',reset:'Reset password'})[mode]+'</h1><p>'+(api?'Use your email to access your cloud workspace.':'Device account · stored only in this browser. Use a unique password on a trusted device.')+'</p>'+field('Email','email','email','autocomplete="email"')+(reset&&!api?.hasRecoveryLink?.()?field(api?'Email recovery code':'Saved recovery key','text','code','autocomplete="one-time-code"'):'')+(!forgot?field(signup||reset?'Password · 12+ characters':'Password','password','password','minlength="12" maxlength="160" autocomplete="'+(mode==='login'?'current':'new')+'-password"'):'')+'<div role="alert" id="gateMessage"></div><button class="btn primary">'+({login:'Log In',signup:'Create Free Account',forgot:api?'Send recovery email':'Use recovery key',reset:'Save password'})[mode]+'</button>'+ (mode==='login'?btn('signup','Create Free Account','link')+btn('forgot','Forgot password?','link'):btn('login','Back to login','link'))+'</form>';
 root.innerHTML='<div class="portal"><div class="gateTop">'+btn('home','<img width="34" height="34" alt="" src="./icon-192.png"> SortFlow','gateBrand')+btn('theme',document.documentElement.classList.contains('dark')?'Light mode':'Dark mode','btn')+'</div><div class="gateGrid">'+intro+'<div class="gateArt" aria-hidden="true"><div class="mock"><small>AURORA SUMMIT &nbsp; / &nbsp; DEMO</small><h2>Run of show</h2>'+[['08:30','Registration & coffee','Foyer'],['09:30','Welcome keynote','Main stage'],['10:30','Design panel','Main stage'],['12:00','Networking lunch','Terrace']].map(([time,title,area])=>'<div class="mockrow"><b>'+time+'</b><span>'+title+'<small>'+area+'</small></span></div>').join('')+'</div></div></div><div class="gateBottom">'+installUI()+legal()+'</div><small>Planning & organization only · Not certified accounting or legal software.</small></div>';
 if(!home){root.querySelector('[name=email]').value=email;root.querySelector('#gateMessage').textContent=msg;root.querySelector('input').focus()}
}
document.addEventListener('click',async ev=>{
 let a=ev.target.closest('[data-gate]')?.dataset.gate;if(!a)return;
 try{
 if(a==='dismiss')return document.querySelector('#policy').close();
 if(a==='terms'||a==='privacy')return info(a);
 if(a==='install'){if(install){await install.prompt();install=null;document.body.classList.remove('canInstall')}return}
 if(active)return;
 if(a==='demo')return await connect({id:'demo',email:''},true);
 if(a==='theme'){document.documentElement.classList.toggle('dark');ev.target.textContent=document.documentElement.classList.contains('dark')?'Light mode':'Dark mode';return}
 screen(a)
 }catch(e){alert(e.message)}
});
root.addEventListener('submit',async e=>{
 e.preventDefault();e.stopPropagation();const form=e.target,d=Object.fromEntries(new FormData(form)),email=d.email.trim().toLowerCase(),mode=form.dataset.mode;
 if(!ls||(!api&&(window.CLOUD_CONFIG?.url||window.CLOUD_CONFIG?.publishableKey))||!crypto.subtle){form.querySelector('#gateMessage').textContent='Accounts require HTTPS, browser storage and valid configuration.';return}
 root.inert=true;
 try{
 if(mode==='forgot'){if(api)await api.forgot(email);return screen('reset',api?'Check your email and open the recovery link. If your email contains a code, enter it here.':'Enter the key you saved when creating this device account.',email)}
 if(mode==='reset'&&api?.hasRecoveryLink?.()){await api.resetLink(email,d.password);return screen('login','Password updated. Sign in with your new password.',email)}
 let u=mode==='signup'?await auth.signup(email,d.password):mode==='reset'?await auth.reset(email,d.code.trim(),d.password):await auth.login(email,d.password);
 if(!u)return screen('login','Confirm your email, then sign in.',email);
 if(u.code){await showKey(u.code);delete u.code}
 await connect(u,false)
 }catch(err){root.inert=false;form.querySelector('#gateMessage').textContent=/not authorized|email address not authorized|sending confirmation|sending recovery|email rate limit/i.test(err.message)?'Email delivery is unavailable. Try again later or explore the demo from the home page.':err.message}finally{root.inert=false}
});
async function start(){
 try{
 if(!ls){screen();return}
 if(!api&&(window.CLOUD_CONFIG?.url||window.CLOUD_CONFIG?.publishableKey))throw Error('Check cloud configuration before continuing.');
 if(!crypto.subtle)throw Error('Use HTTPS or localhost for secure account features.');
 if(api?.recoveryLink){const email=await api.recoveryLink();if(email)return screen('reset','Choose a new password for your account.',email)}
 let u=api?await api.resume():JSON.parse(sessionStorage.getItem('sf4.current')||'null');
 if(u&&(api||get(profileKey(u.email))?.id===u.id))return await connect(u,false);
 screen(['#signup','#login'].includes(location.hash)?location.hash.slice(1):'home')
 }catch(e){screen('login',e.message)}
}
return {start}
})();
