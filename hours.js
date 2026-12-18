// The public channel carries invalidations only. Always read the authoritative schedule.
export function watchSchedule(refresh,backupMs=60000){
  let socket, retry, pending=false, running=false;
  async function sync(){
    if(document.hidden)return;
    if(running){pending=true;return}
    running=true;
    try{await refresh()}catch{}finally{
      running=false;
      if(pending){pending=false;sync()}
    }
  }
  function connect(){
    if(document.hidden || socket)return;
    clearTimeout(retry);
    let channel;
    try{channel=new WebSocket('wss://rr-stage-preview.krk9747.workers.dev/schedule/live')}catch{return}
    socket=channel;
    channel.onopen=sync;
    channel.onmessage=event=>{if(event.data==='schedule')sync()};
    channel.onclose=()=>{
      if(socket!==channel)return;
      socket=null;
      retry=setTimeout(connect,10000);
    };
  }
  function resume(){sync();connect()}
  function pause(){
    clearTimeout(retry);
    socket?.close();
    socket=null;
  }
  document.addEventListener('visibilitychange',()=>document.hidden?pause():resume());
  window.addEventListener('pagehide',pause);
  window.addEventListener('pageshow',event=>{if(event.persisted)resume()});
  window.addEventListener('online',resume);
  window.addEventListener('focus',sync);
  // A socket can look connected after a missed notification.
  setInterval(sync,backupMs);
  if(backupMs>5000)setInterval(()=>{if(socket?.readyState!==1)sync()},5000);
  connect();
}
const feature=document.createElement('section');
feature.id='announcements';
feature.setAttribute('aria-label','Announced performances');
feature.style.cssText='position:relative;z-index:3';
feature.hidden=true;
let loading=false;
let renderPosters, currentPosters=[],requestId=0;
function showLineup(){
  if(!currentPosters.length && !renderPosters)return;
  if(!window.venuePosters){
    if(loading)return;
    loading=true;
    const script=document.createElement('script');
    script.src='https://rr-stage-preview.krk9747.workers.dev/lineup.js?v=3';
    script.onerror=()=>{loading=false;script.remove()};
    document.head.append(script);
    return;
  }
  if(!feature.isConnected)document.querySelector('main#top')?.prepend(feature);
  renderPosters??=window.venuePosters.homepage(feature,import('/events/share.js?v=2'));
  renderPosters(currentPosters);
}
window.addEventListener('posters-ready',showLineup);
async function updateHours(){
  const request=++requestId;
  const response=await fetch('https://rr-stage-preview.krk9747.workers.dev/schedule',{cache:'no-store',signal:AbortSignal.timeout(8000)});
  if(!response.ok)return;
  const {hours,today,posters=[]}=await response.json();
  if(request!==requestId)return;
  currentPosters=posters;
  showLineup();
  const container=document.getElementById('venue-hours');
  const clock=t=>new Date('2000-01-01T'+t).toLocaleTimeString('en-US',{
    hour:'numeric',minute:t.endsWith(':00')?undefined:'2-digit'
  });
  const format=range=>range?range.map(clock).join(' – '):'Closed';
  const groups=[];
  for(const day of [1,2,3,4,5,6,0]){
    const label=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'][day];
    const value=format(hours[day]);
    const previous=groups.at(-1);
    if(previous?.value===value)previous.last=label;
    else groups.push({first:label,value});
  }
  const fragment=document.createDocumentFragment();
  function line(label,value){
    const item=document.createElement('div');
    item.textContent=label+' · '+value;
    fragment.append(item);
  }
  for(const {first,last,value} of groups)line(last?first+' – '+last:first,value);
  const special=Object.keys(hours).filter(day=>day.length===10 && day>=today).sort();
  if(special.length){
    const title=document.createElement('b');
    title.textContent='Holiday & special hours';
    fragment.append(title);
    for(const day of special)line(new Date(day+'T12:00').toLocaleDateString('en-US',{dateStyle:'medium'}),format(hours[day]));
  }
  container.replaceChildren(fragment);
}
if(document.getElementById('venue-hours')){
  updateHours().catch(()=>{});
  watchSchedule(updateHours,30000);
}
