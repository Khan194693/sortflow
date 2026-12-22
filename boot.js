'use strict';
function trouble(){
 const box=document.querySelector('#syncWarn');box.hidden=false;
 box.firstChild.textContent='Something went wrong. Export your work if possible, then reload. '
}
addEventListener('error',trouble);
addEventListener('unhandledrejection',trouble);
addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
if('serviceWorker' in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).catch(()=>{document.querySelector('#syncWarn').hidden=false;document.querySelector('#syncWarn').firstChild.textContent='Offline app unavailable. Check your connection. '});
SF.start().catch(trouble);
document.querySelector('#reloadSafe').addEventListener('click',()=>location.reload());

// Offer a deliberate repair without throwing away offline edits or credentials.
const repairLink=document.createElement('a');
repairLink.href='./recover.html';
repairLink.textContent='Repair offline app';
repairLink.style.cssText='color:inherit;text-decoration:underline;margin-inline:8px';
document.querySelector('#syncWarn').append(repairLink);
