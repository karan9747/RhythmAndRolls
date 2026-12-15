async function updateHours(){
  const response=await fetch('https://rr-stage-preview.krk9747.workers.dev/schedule');
  if(!response.ok)return;
  const {hours,today}=await response.json();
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
updateHours().catch(()=>{});
