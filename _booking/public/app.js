const displayMode=matchMedia('(display-mode: standalone)');
const installed=()=>displayMode.matches || navigator.standalone===true;
let started=false, syncing=false, socket, registration;
let reconnectDelay=1000;

function showLogin(){
 $('app').hidden=true;
 $('gate').hidden=false;
 $('install').hidden=installed();
 $('login').hidden=!installed();
 if(started)location.reload();
}

window.addEventListener('beforeinstallprompt',event=>{
 event.preventDefault();
 $('installButton').hidden=false;
 $('installButton').onclick=async()=>{
  await event.prompt();
  $('installButton').hidden=true;
 };
});
window.addEventListener('appinstalled',()=>{
 $('instructions').textContent='Installed. Open Rails Admin to sign in.';
 $('installButton').hidden=true;
});
displayMode.addEventListener('change',()=>location.reload());
if(/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform==='MacIntel' && navigator.maxTouchPoints>1)){
 $('instructions').textContent='In Safari, tap Share → Add to Home Screen. Keep Open as Web App enabled, then tap Add.';
}else if(/Android/.test(navigator.userAgent)){
 $('instructions').textContent='Open this page in Chrome. Tap ⋮ → Add to Home screen → Install.';
}else if(/Macintosh/.test(navigator.userAgent)){
 $('instructions').textContent='In Safari, choose File → Add to Dock. In Chrome or Edge, use the install icon in the address bar.';
}
if('serviceWorker' in navigator){
 registration=navigator.serviceWorker.register('/sw.js').then(()=>navigator.serviceWorker.ready).catch(()=>null);
 navigator.serviceWorker.addEventListener('message',event=>{
  if(!started)return;
  if(event.data==='view-applications')$('alert').click();
  syncInbox();
 });
}
$('login').onsubmit=async event=>{
 event.preventDefault();
 if(!installed())return;
 const button=$('login').querySelector('button');
 button.disabled=true;
 try{
  await post('login',{username:$('username').value,password:$('password').value});
  $('login').reset();
  $('loginError').textContent='';
  await load();
 }catch(error){$('loginError').textContent=error.message;}
 finally{button.disabled=false;}
};
$('logout').onclick=async()=>{
 try{
  await post('logout',{});
  socket?.close();
  location.reload();
 }catch(error){$('message').textContent=error.message;}
};

async function syncInbox(){
 if(!started)return;
 if(syncing || busy){pendingUpdate=true;return;}
 syncing=true;
 pendingUpdate=false;
 try{
  const response=await fetch('/admin/inbox',{cache:'no-store'});
  if(response.status===401)return location.reload();
  if(!response.ok)throw new Error();
  const snapshot=await response.json();
  if($('message').textContent==='Reconnecting to applications…')$('message').textContent='';
  if(busy)pendingUpdate=true;
  else if(snapshot.revision!==data.revision && !document.querySelector('dialog[open]'))await load();
  else{
   data.today=snapshot.today;
   data.localTime=snapshot.localTime;
   binRows=snapshot.bin;
   updateApplications(snapshot.applications);
  }
 }catch{
  $('message').textContent='Reconnecting to applications…';
 }finally{
  syncing=false;
  if(pendingUpdate && !busy)syncInbox();
 }
}
function connect(){
 socket=new WebSocket('wss://'+location.host+'/admin/live');
 socket.onopen=()=>{
  reconnectDelay=1000;
  syncInbox();
 };
 socket.onmessage=syncInbox;
 socket.onclose=()=>{
  setTimeout(connect,reconnectDelay);
  reconnectDelay=Math.min(30000,reconnectDelay*2);
 };
}
async function setupPush(ask=false){
 const button=$('enable');
 const status=$('pushStatus');
 button.hidden=true;
 if(!registration || !('Notification' in window) || !('PushManager' in window)){
  status.textContent='Background notifications are unavailable on this device. Live updates are on while the app is open.';
  return;
 }
 try{
  const permission=ask?await Notification.requestPermission():Notification.permission;
  if(permission==='denied'){
   status.textContent='Allow notifications in device settings, then reopen Rails Admin.';
   return;
  }
  if(permission!=='granted'){
   status.textContent='Get new application alerts on this device.';
   button.hidden=false;
   return;
  }
  const worker=await registration;
  if(!worker)throw new Error();
  const sub=await worker.pushManager.getSubscription() || await worker.pushManager.subscribe({
   userVisibleOnly:true,applicationServerKey:data.pushKey
  });
  await post('device',sub.toJSON());
  status.textContent='Notifications enabled on this device';
  $('testPush').hidden=false;
 }catch(error){
  status.textContent=error.name==='AbortError'
    ? 'This browser could not reach its push service. Retry or install with Chrome, Edge or Safari.'
    : 'Could not enable notifications. Check device permissions and retry.';
  button.hidden=false;
 }
}
$('enable').onclick=()=>setupPush(true);
function startUpdates(){
 started=true;
 connect();
 setupPush();
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)syncInbox()});
 window.addEventListener('online',syncInbox);
 setInterval(()=>{if(!document.hidden)syncInbox()},30000);
}
if(installed()){
 $('install').hidden=true;
 load();
}

$('testPush').onclick=async()=>{
 $('testPush').disabled=true;
 try{
  await post('test',{});
  $('pushStatus').textContent='Test sent. Check your device notifications.';
 }catch(error){
  if(error.status===410){
   const worker=await registration;
   const sub=await worker?.pushManager.getSubscription();
   await sub?.unsubscribe().catch(()=>{});
   $('testPush').hidden=true;
  }
  $('pushStatus').textContent=error.message;
  $('enable').hidden=false;
 }finally{
  $('testPush').disabled=false;
 }
};
