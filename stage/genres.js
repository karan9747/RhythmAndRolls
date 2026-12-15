import {palettes,parseGenres,gradient} from './palettes.js';

const form = document.getElementById('act');
const list = document.getElementById('genres');
const extra = document.getElementById('customGenre');
const root = document.documentElement;
const buttons = palettes.map(([name,ink],index)=>{
  const button=document.createElement('button');
  button.type='button';
  button.textContent=name;
  button.style.setProperty('--chip',ink);
  button.setAttribute('aria-pressed','false');
  button.addEventListener('click',()=>{
    button.setAttribute('aria-pressed',String(button.getAttribute('aria-pressed')!=='true'));
    updateGenres();
    if(index===palettes.length-1 && !extra.disabled)extra.focus({preventScroll:true});
  });
  list.append(button);
  return button;
});
const selectedGenres=()=>palettes.filter((_,i)=>buttons[i].getAttribute('aria-pressed')==='true');
const meter=document.getElementById('meter');
for(const height of [4,8,14,9,19,12,6,13,21,15,7,13,17,9,5,11,15,8,4]){
  const bar=document.createElement('i');
  bar.style.height=height+'px';
  meter.append(bar);
}
function saveGenres(){
  form.elements.genre.value=selectedGenres().map(([label])=>label==='Other'?extra.value.trim()||'Other':label).join(', ');
}
function updateGenres(){
  const chosen=selectedGenres();
  const custom=chosen.includes(palettes.at(-1));
  extra.disabled=extra.parentElement.hidden=!custom;
  saveGenres();
  const colors=chosen.map(g=>g[1]);
  const lights=chosen.map(g=>g[2]);
  const vars=root.style;
  if(colors.length){
    vars.setProperty('--pine',colors[0]);
    vars.setProperty('--gold',lights.at(-1));
    vars.setProperty('--show',gradient(colors));
    vars.setProperty('--wash',gradient(lights));
    vars.setProperty('--paper','color-mix(in srgb, '+lights.at(-1)+' 19%, white)');
  }else{
    for(const key of ['--pine','--gold','--show','--wash','--paper'])vars.removeProperty(key);
  }
  root.classList.toggle('themed',!!colors.length);
  Array.from(meter.children).forEach((bar,i)=>{
    bar.style.backgroundColor=colors[Math.floor(i*colors.length/meter.children.length)]||'';
  });
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
    meter.getAnimations({subtree:true}).forEach(a=>a.cancel());
    Array.from(meter.children).forEach((bar,i)=>bar.animate(
      [{transform:'scaleY(.35)'},{transform:'scaleY(1.22)'},{transform:'scaleY(1)'}],
      {duration:350,delay:i*13}));
  }
}
extra.addEventListener('input',saveGenres);
export function restoreGenres(value){
  const {chosen,custom}=parseGenres(value);
  extra.value=custom.join(', ');
  buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(chosen.includes(palettes[i]))));
  updateGenres();
}
form.addEventListener('reset',()=>restoreGenres());
