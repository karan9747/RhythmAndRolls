import {parseGenres,gradient} from './palettes.js';
import {restoreGenres} from './genres.js?v=shared1';

const $ = id => document.getElementById(id);
const api='https://rr-stage-preview.krk9747.workers.dev';
let today, month, selected, slots, lastMonth;
const key = d => [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const format = (d,opts) => d.toLocaleDateString('en-US',opts);
const mins = time => Number(time.slice(0,2))*60 + Number(time.slice(3));
function clock(time){
 const hour = Number(time.slice(0,2));
 return (hour%12 || 12)+time.slice(2)+(hour<12?' AM':' PM');
}
let needsChoice=false;
const picker=$('replacementSlot');
function slotLabel(day,range){
 const date=format(new Date(day+'T12:00'),{weekday:'short',month:'short',day:'numeric',year:'numeric'});
 return date+' · '+range.map(clock).join(' – ');
}
function refreshPicker(){
 const prior=picker.value;
 picker.replaceChildren(new Option('Select a date and time',''));
 for(const [day,range] of Object.entries(slots)){
  picker.add(new Option(slotLabel(day,range),[day,...range].join(',')));
 }
 picker.value=prior;
 if(!picker.value)picker.selectedIndex=0;
 picker.disabled=picker.length===1;
 $('useSlot').disabled=!picker.value;
 $('replacementStatus').textContent=picker.disabled?'No openings right now. New times will appear here automatically.':
  prior && !picker.value?'That opening just changed. Please choose another.':'';
}
function showPicker(){
 refreshPicker();
 if(!$('replacement').open)$('replacement').showModal();
}
picker.onchange=()=>{
 $('useSlot').disabled=!picker.value;
 $('replacementStatus').textContent=picker.value?picker.selectedOptions[0].textContent:'';
};
$('later').onclick=()=>$('replacement').close();
$('chooseAgain').onclick=showPicker;
$('useSlot').onclick=()=>{
 const day=picker.value.split(',')[0];
 if(!slots[day] || [day,...slots[day]].join(',')!==picker.value)return refreshPicker();
 $('replacement').close();
 month=new Date(day.slice(0,7)+'-01T00:00');
 $('error').textContent='';
 render(day);
};
function announceOpening(day){
 const button=$('newOpening');
 button.hidden=!day;
 if(!day)return;
 button.textContent='New opening · '+slotLabel(day,slots[day])+' CT →';
 button.onclick=()=>{
  month=new Date(day.slice(0,7)+'-01T00:00');
  render(day);
  button.hidden=true;
  selected?.focus({preventScroll:true});
 };
}
let booked={}, cooling={}, snapshot='', serverOffset=0, releaseTimer, clockTimer;
function countdown(){
 for(const node of $('dates').querySelectorAll('[data-until]')){
   const seconds=Math.ceil((Number(node.dataset.until)-performance.now()-serverOffset)/1000);
   node.textContent=seconds>0?'Reopens in '+Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0'):'Checking availability…';
 }
}
function syncHolds(data){
 clearTimeout(releaseTimer);
 clearInterval(clockTimer);
 const holds=Object.values(data.cooling||{});
 if(!holds.length)return;
 serverOffset=data.serverTime-performance.now();
 clockTimer=setInterval(countdown,250);
 const delay=Math.min(...holds.map(h=>h.until))-data.serverTime;
 // A restore or closure may supersede the hold. Only the server can reopen it.
 releaseTimer=setTimeout(()=>loadSlots(true),Math.max(50,delay+20));
}
// Refresh at the venue's start and end minute, even between normal schedule checks.
let boundaryTimer;
function syncPerformance(data){
 clearTimeout(boundaryTimer);
 const show=data.booked?.[data.today];
 if(!show || !data.localTime || !Number.isFinite(data.serverTime))return;
 const boundary=show.range[show.live?1:0];
 const delay=(mins(boundary)-mins(data.localTime))*60000-data.serverTime%60000;
 if(delay>0 && delay<=60000)boundaryTimer=setTimeout(()=>loadSlots(true),delay+50);
}
function showPerformance(d,show,changed){
 const tile=document.createElement('article');
 tile.className='slot booked'+(changed?' changed':'');
 tile.dataset.date=key(d);
 tile.innerHTML='<span class="date"><small></small><b></b></span><span class="info"><strong class="artist"></strong><span class="time"></span><span class="music"></span></span>';
 tile.querySelector('small').textContent=format(d,{month:'short'}).toUpperCase();
 tile.querySelector('b').textContent=d.getDate();
 if(key(d)===key(today)){
   const stamp=tile.querySelector('.date');
   stamp.classList.add('today');
   stamp.textContent=show.todayLabel || 'Today';
 }
 tile.querySelector('.time').textContent=format(d,{weekday:'long'})+' · '+show.range.map(clock).join(' – ');
 const title=tile.querySelector('.artist'), music=tile.querySelector('.music');
 if(show.until){
   tile.classList.add('cooling');
   title.textContent='Temporarily held';
   music.dataset.until=show.until;
 }else{
   const {chosen}=parseGenres(show.genre||'');
   tile.style.background=chosen.length?gradient(chosen.map(g=>g[1])):'#123d31';
   tile.style.setProperty('--light',chosen.at(-1)?.[2]||'#f5d17d');
   title.textContent=show.artist;
   music.textContent=(show.genre||'').split(/,\s*/).join(' · ');
   tile.insertAdjacentHTML('beforeend','<span class="badge"><svg aria-hidden="true" width="11" height="13" viewBox="0 0 14 16" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="2" y="7" width="10" height="8" rx="2"/><path d="M4 7V5a3 3 0 0 1 6 0v2"/></svg>BOOKED</span><span aria-hidden="true" class="wave"></span>');
   if(show.live){
     const badge=tile.querySelector('.badge');
     badge.classList.add('live');
     badge.textContent='LIVE NOW';
     badge.setAttribute('role','status');
   }
   for(const height of [6,12,8,23,14,35,25,16,42,67,34,45,25,56,73,40,19,32,55,78,40,60,29,12]){
     const bar=document.createElement('i');
     bar.style.height=height+'%';
     tile.lastElementChild.append(bar);
   }
 }
 $('dates').append(tile);
}
function render(preferred,requireChoice=needsChoice && !preferred,changed=null){
 const scroll=$('dates').scrollTop;
 const focused=document.activeElement?.dataset.date;
 $('month').textContent = format(month,{month:'long',year:'numeric'});
 $('prev').disabled = month <= today;
 $('next').disabled = month >= lastMonth;
 $('dates').replaceChildren();
 selected = null;
 for(let d=new Date(month);d.getMonth()===month.getMonth();d.setDate(d.getDate()+1)){
   const day=key(d);
   const show=booked[day]||cooling[day];
   if(show && d>=today){
     showPerformance(d,show,changed?.has(day));
     continue;
   }
   const slot = slots[day];
   if(!slot || d<today) continue;
   const [start,end] = slot;
   const duration = (mins(end)-mins(start)+1440)%1440;
   const hours = Math.floor(duration/60);
   const length = [hours && hours+' hr',duration%60 && duration%60+' min'].filter(Boolean).join(' ');
   const time = clock(start)+' – '+clock(end);
   const label = format(d,{weekday:'long',month:'short',day:'numeric'})+' · '+time+' CT';
   const button = document.createElement('button');
   button.className = changed?.has(day)?'slot changed':'slot';
   button.dataset.date = key(d);
   button.innerHTML = '<span class="date"><small>'+format(d,{month:'short'}).toUpperCase()+'</small><b>'+d.getDate()+'</b></span><span>'+format(d,{weekday:'long'})+'<span class="time">'+time+' · '+length+'</span></span><span class="radio"></span>';
   button.setAttribute('aria-pressed','false');
   button.onclick = () => {
     selected?.setAttribute('aria-pressed','false');
     selected = button;
     needsChoice=false;
     $('chooseAgain').hidden=true;
     $('submit').disabled=false;
     $('scheduleNotice').hidden=true;
     button.setAttribute('aria-pressed','true');
     $('choice').textContent = label;
   };
   $('dates').append(button);
 }
 countdown();
 const options=Array.from($('dates').querySelectorAll('button.slot'));
 const initial=options.find(b=>b.dataset.date===preferred)||options[0];
 if(!$('dates').childElementCount)$('dates').textContent='No openings this month. Try another month.';
 $('dates').scrollTop=changed?scroll:0;
 if(changed && focused)options.find(b=>b.dataset.date===focused)?.focus({preventScroll:true});
 $('submit').disabled = !initial || requireChoice;
 if(requireChoice){
   $('choice').textContent='Choose an available time.';
   $('scheduleNotice').textContent='Your selected time is no longer available. Please choose another opening. Your details are saved on this page.';
   $('scheduleNotice').hidden=false;

   return;
 }
 if(initial){ initial.click(); if(!changed && preferred)$('dates').scrollTop=initial.offsetTop-$('dates').firstElementChild.offsetTop; }
 else { $('choice').textContent='Choose an available date.'; }
}
$('prev').onclick=()=>{month.setMonth(month.getMonth()-1);render()};
$('next').onclick=()=>{month.setMonth(month.getMonth()+1);render()};
for(const id of ['solo','band']) $(id).onclick=()=>{
 $('size').hidden=$('size').querySelector('input').disabled=id==='solo';
 for(const type of ['solo','band']) $(type).setAttribute('aria-pressed',type===id);
};
const excluded=new Set();
const params=new URLSearchParams(location.hash.slice(1));
const skip=params.get('skip');
let token=params.get('rebook');
async function restoreRequest(){
  if(!token)return;
  history.replaceState(null,'',location.pathname+location.search);
  const notice=$('returning');
  notice.hidden=false;
  notice.textContent='Loading your previous request…';
  $('act').inert=true;
  try {
    const response=await fetch(api+'/rebook',{
      method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({token}),cache:'no-store',signal:AbortSignal.timeout(10000)
    });
    if(!response.ok)throw new Error();
    const {artist,excluded:previous}=await response.json();
    excluded.add(previous.join(','));
    $(artist.size>1?'band':'solo').click();
    restoreGenres(artist.genre);
    for(const name of ['artist','fee','email','phone','video','notes','size']){
      if(name==='size' && artist.size===1)continue;
      $('act').elements.namedItem(name).value=artist[name]??'';
    }
    notice.textContent='We filled in your previous details. Choose another opening, review your details and submit.';
  }catch{
    token=null;
    notice.textContent='Unable to load your details. Reopen the original email link or fill in the form below.';
  }finally{
    $('act').inert=false;
  }
}
if(skip)excluded.add(skip);
let scheduleRequest=0;
async function loadSlots(background=false) {
  if(background && document.querySelector('main').inert)return;
  const request=++scheduleRequest;
  try {
    const response=await fetch(api+'/schedule',{cache:'no-store',signal:AbortSignal.timeout(8000)});
    if(!response.ok) throw new Error();
    const data=await response.json();
    if(request!==scheduleRequest || (background && document.querySelector('main').inert))return;
    const previous=slots;
    const chosen=selected?.dataset.date;
    const duplicate=chosen && String(previous[chosen])===String(data.slots[chosen]) && excluded.has([chosen,...previous[chosen]].join(','));
    slots=data.slots;
    for(const [day,slot] of Object.entries(slots)){
      if(excluded.has([day,...slot].join(',')))delete slots[day];
    }
    syncHolds(data);
    syncPerformance(data);
    const next=JSON.stringify([data.today,slots,data.booked,data.cooling]);
    if(background && next===snapshot)return;
    snapshot=next;
    const before={...previous,...booked,...cooling};
    booked=data.booked||{};
    cooling=data.cooling||{};
    const after={...slots,...booked,...cooling};
    const changed=background && previous ? new Set(Object.keys(after).filter(day=>
      JSON.stringify(before[day])!==JSON.stringify(after[day]))) : null;
    if(skip && /^\d{4}-\d\d-\d\d,\d\d:\d\d,\d\d:\d\d$/.test(skip)){
      $('returning').hidden=false;
    }
    const ended=chosen && (chosen<data.today || (chosen===data.today && data.localTime>=previous[chosen][1]));
    today=new Date(data.today+'T00:00');
    const first=Object.keys(after).sort()[0] || data.today;
    if(!background || !month || key(month).slice(0,7)<data.today.slice(0,7))month=new Date(first.slice(0,7)+'-01T00:00');
    lastMonth=new Date(today);
    lastMonth.setDate(lastMonth.getDate()+366);
    lastMonth.setDate(1);
    const lost=chosen && String(previous[chosen])!==String(slots[chosen]);
    const added=previous && Object.keys(slots).find(day=>String(previous[day])!==String(slots[day]));
    announceOpening(added);
    if(lost){
      needsChoice=true;
      $('chooseAgain').hidden=false;
      $('removedTime').textContent=ended?'The scheduled time for this performance has ended.':booked[chosen]?'Another performance was just confirmed for this time.':duplicate?'This time is unavailable for this application.':'The venue admin removed your selected time.';
      $('lostSlot').textContent=slotLabel(chosen,previous[chosen]).replace(' · ','\n')+' CT';
    }
    render(chosen,needsChoice,changed);
    if(lost && !document.querySelector('dialog[open]'))showPicker();
    else if($('replacement').open)refreshPicker();
    if(!Object.keys(after).length) {
      $('dates').textContent='No dates are available right now. Please check back later.';
      $('next').disabled=true;
    }
  } catch {
    if(request!==scheduleRequest || (background && slots))return;
    $('dates').textContent='Dates could not load. Please refresh or email the venue.';
    $('submit').disabled=true;
  }
}
$('act').onsubmit=async event=>{
  event.preventDefault();
  if(!selected || $('submit').disabled)return;
  const form=event.currentTarget;
  const day=selected.dataset.date;
  const [start,end]=slots[day];
  const fields=Object.fromEntries(new FormData(form));
  const label=$('choice').textContent;
  $('error').textContent='';
  $('submit').disabled=true;
  document.querySelector('main').inert=true;
  try{
    const response=await fetch(api+'/apply',{
      method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({...fields,token,size:Number(fields.size||1),day,start,end})
    });
    const result=await response.json();
    if(!response.ok){
      $('error').textContent=result.error;
      if(response.status===410){
        token=null;
        $('error').textContent='Your link expired or was already used. Check your inbox before submitting a new request.';
      }
      if(response.status===409){
        excluded.add([day,start,end].join(','));
        await loadSlots();
      }
      return;
    }
    $('summary').textContent=fields.artist+' · '+label;
    $('receipt').textContent=result.mail==='sent'
      ? 'We sent a confirmation to '+fields.email+'. Your request is pending approval.'
      : 'Your request is saved and pending approval. We couldn’t confirm the email. Please don’t submit it again.';
    token=null;
    $('returning').hidden=true;
    form.reset();
    $('solo').click();
    $('done').showModal();
  } catch {
    $('error').textContent='We could not confirm your request. Please check your connection or contact the venue.';
  } finally {
    document.querySelector('main').inert=false;
    $('submit').disabled=!selected;
  }
};

document.querySelector('.close').onclick=()=>$('done').close();
restoreRequest().then(()=>loadSlots()).then(async()=>{
 try{
  const {watchSchedule}=await import('/hours.js?v=live2');
  watchSchedule(()=>loadSlots(true),4000);
 }catch{
  setInterval(()=>{if(!document.hidden)loadSlots(true)},4000);
 }
});

// A preview never changes a request. Only the artist's explicit confirmation does.
async function reviewProposal(token){
 history.replaceState(null,'',location.pathname+location.search);
 const dialog=document.createElement('dialog');
 dialog.setAttribute('aria-labelledby','reviewTitle');
 dialog.innerHTML='<div class="row"><h3 id="reviewTitle">Suggested performance</h3><button class="close" aria-label="Close">×</button></div><p role="status">Checking availability…</p><p><button class="primary" disabled>Accept new time</button></p>';
 document.body.append(dialog);
 const message=dialog.querySelector('p');
 const action=dialog.querySelector('.primary');
 const close=dialog.querySelector('.close');
 close.onclick=()=>dialog.close();
 dialog.showModal();
 async function request(accept){
  action.disabled=true;
  close.disabled=accept;
  dialog.oncancel=event=>{if(accept)event.preventDefault()};
  try{
   const response=await fetch(api+'/proposal',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({token,accept}),cache:'no-store',signal:AbortSignal.timeout(20000)});
   if(response.status===410){
    message.textContent='This suggestion has expired, was used or is no longer available. Contact info@rhythmnrails.com for help.';
    action.remove();
    return;
   }
   if(!response.ok)throw new Error();
   const result=await response.json();
   if(accept){
    message.textContent='Your request has moved to the new time and is pending venue approval. Please wait for approval before announcing your show.';
    action.remove();
   }else{
    const date=format(new Date(result.day+'T12:00'),{dateStyle:'full'});
    message.textContent=date+' · '+clock(result.start)+' – '+clock(result.end)+' Central Time. Accepting moves your current request to this opening. Venue approval is still required.';
    action.disabled=false;
    action.onclick=()=>request(true);
   }
  }catch{
   message.textContent=accept?'We couldn’t confirm the change. Check your email or contact the venue before applying again.':'Couldn’t load this suggestion. Please reopen your email link.';
   action.remove();
  }finally{
   close.disabled=false;
   dialog.oncancel=null;
  }
 }
 await request(false);
}
if(params.has('proposal'))reviewProposal(params.get('proposal'));
