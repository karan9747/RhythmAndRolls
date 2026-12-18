// Draw the public show data locally. No screenshot service or saved file required.
async function image(src){
 const img=new Image();
 img.src=src;
 await img.decode();
 return img;
}

async function poster(show,story,time){
 const {art,palette}=window.venuePosters;
 const colors=palette(show.color,show);
 const [ink,second,accent,dark]=colors,cream='#fff2d9';
 const canvas=typeof OffscreenCanvas!=='undefined' && OffscreenCanvas.prototype.convertToBlob
  ? new OffscreenCanvas(1,1) : document.createElement('canvas');
 const w=canvas.width=story?1080:1200,h=canvas.height=story?1920:630;
 const base=story?1640:526;
 const ctx=canvas.getContext('2d');
 const x=story?0:475,y=story?690:0;
 let svg=art(show.design,colors,'export').replace('<svg ',`<svg xmlns="http://www.w3.org/2000/svg" width="${w-x}" height="${base-y}" `);
 // SVG images can't fetch the embedded stage photo when rasterized.
 if(show.design===8){
  const response=await fetch('/stage/band.jpg');
  if(!response.ok)throw Error('Stage photo unavailable');
  const blob=await response.blob();
  const photo=await new Promise((resolve,reject)=>{
   const reader=new FileReader();
   reader.onload=()=>resolve(reader.result);
   reader.onerror=reject;
   reader.readAsDataURL(blob);
  });
  svg=svg.replace('https://rhythmnrails.com/stage/band.jpg',photo);
 }
 const [scene,logo]=await Promise.all([
  image('data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)),
  image('/rhythm-rails-logo.png'),
  document.fonts.load('700 48px Oswald').catch(()=>{})
 ]);
 const bg=ctx.createLinearGradient(0,0,story?0:w,base);
 bg.addColorStop(0,dark);bg.addColorStop(.65,ink);bg.addColorStop(1,second);
 ctx.drawImage(scene,x,y,w-x,base-y);
 ctx.save();
 ctx.globalCompositeOperation='destination-out';
 const veil=ctx.createLinearGradient(x,y,story?x:x+240,story?y+260:y);
 veil.addColorStop(0,'black');veil.addColorStop(1,'transparent');
 ctx.fillStyle=veil;ctx.fillRect(x,y,w-x,base-y);
 ctx.globalCompositeOperation='destination-over';
 ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);
 ctx.restore();
 ctx.textBaseline='middle';
 function text(value,left,top,font,max,color=cream,center=false){
  ctx.textAlign=center?'center':'left';ctx.font=font;ctx.fillStyle=color;
  ctx.fillText(value,left,top,max);
 }
 const lx=story?205:55,ly=story?96:55,r=story?41:23;
 ctx.save();ctx.beginPath();ctx.arc(lx+r,ly+r,r,0,Math.PI*2);ctx.clip();
 ctx.drawImage(logo,lx,ly,r*2,r*2);ctx.restore();
 text('LIVE AT RHYTHM & RAILS',lx+2*r+18,ly+r,story?'bold 38px Arial':'bold 21px Arial',story?610:405,accent);
 const words=show.artist.trim().split(/\s+/),last=words.pop();
 const left=story?w/2:54,max=story?965:560;
 text(words.join(' '),left,story?335:192,story?'italic 145px Georgia':'italic 78px Georgia',max,cream,story);
 text(last.toUpperCase(),left,story?(words.length?545:455):(words.length?305:255),story?'700 220px Oswald, sans-serif':'700 137px Oswald, sans-serif',max,cream,story);
 text(show.genre.toUpperCase().split(/,\s*/).join('  ✦  '),left,story?750:444,story?'bold 33px Arial':'bold 19px Arial',max,accent,story);
 ctx.fillStyle=cream;ctx.fillRect(0,base,w,h-base);
 const day=new Date(show.day+'T12:00');
 const date=day.toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'});
 const weekday=day.toLocaleDateString('en-US',{weekday:'long'});
 const details=[[weekday,date],[ 'Central time',time(show.start)+' – '+time(show.end)],['Old Town Helena','4161 Helena Rd, Helena, AL']];
 details.forEach(([label,value],i)=>{
  const col=story?[65,560,540][i]:[55,410,780][i];
  const top=base+(story?54:32);
  if(story && i===2){
   text(value,col,base+211,'bold 38px Arial',975,dark,true);
   return;
  }
  text(label.toUpperCase(),col,top,story?'bold 25px Arial':'bold 16px Arial',365,ink);
  text(value,col,top+(story?65:35),story?'700 48px Oswald, sans-serif':i===2?'bold 23px Arial':'700 29px Oswald, sans-serif',story?460:i===2?385:325,dark);
 });
 const blob=canvas.convertToBlob ? await canvas.convertToBlob() : await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
 if(!blob)throw Error('Poster unavailable');
 const name=show.artist.replace(/[^\p{L}\p{N} _-]/gu,'').slice(0,70);
 return new File([blob],name+' '+show.day+(story?' Story':'')+'.png',{type:'image/png'});
}

export function setupSharing(currentShow,time,root=document){
 const $=id=>root.getElementById(id);
 const sheet=$('sheet'),tabs=[...$('options').children],area=$('sample');
 const send=$('sendImage'),statusLine=$('shareStatus');
 const cache=new Map();
 let selectedFile,version=0,url;
 function reset(){
  version++;
  selectedFile=null;
  send.disabled=true;
  area.replaceChildren();
  if(url)URL.revokeObjectURL(url);
  url=null;
 }
 async function view(i){
  reset();
  const request=version,s=currentShow(),format=tabs[i].dataset.format,story=format==='story';
  tabs.forEach((t,j)=>t.setAttribute('aria-pressed',i===j));
  area.className=format;
  statusLine.textContent='Preparing image…';
  try{
   if(!cache.has(story))cache.set(story,poster(s,story,time));
   const file=await cache.get(story);
   if(request!==version||!sheet.open)return;
   selectedFile=file;
   const picture=new Image();
   picture.alt=s.artist+' live at Rhythm & Rails';
   picture.src=url=URL.createObjectURL(file);
   if(story)area.append(picture);
   else{
    const card=document.createElement('article'),caption=document.createElement('div');
    caption.className='caption';
    const domain=document.createElement('small'),name=document.createElement('b');
    domain.textContent='rhythmnrails.com';
    name.textContent=s.artist+' at Rhythm & Rails';
    const date=new Date(s.day+'T12:00').toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric'});
    caption.append(domain,name,date+' · '+time(s.start)+' – '+time(s.end)+' CT · Helena, AL');
    card.append(picture,caption);area.append(card);
   }
  const native=!!navigator.share && !!navigator.canShare?.({files:[file]});
  send.querySelector('span').textContent=native?'Share image':'Copy image';
  send.dataset.mode=native?'share':'copy';
  send.disabled=!native && !(window.ClipboardItem && navigator.clipboard?.write);
  statusLine.textContent=native?'Choose an app and recipient in your share menu.':send.disabled?'Use your browser’s image menu to copy this poster.':'This browser can copy the image for you to paste into a chat or post.';
 }catch(error){
  cache.delete(story);
  if(request===version)statusLine.textContent='Couldn’t prepare this image. Try reopening the preview.';
 }
}
send.onclick=async()=>{
 const file=selectedFile,request=version;
 if(!file || send.disabled)return;
 send.disabled=true;
 try{
  if(send.dataset.mode==='share'){
   await navigator.share({files:[file]});
  }else{
   await navigator.clipboard.write([new ClipboardItem({'image/png':file})]);
   if(request===version)statusLine.textContent='Image copied. Paste it into your chat or post.';
  }
 }catch(error){
  if(request===version && error.name!=='AbortError')statusLine.textContent='Couldn’t share the image. Try copying it from the image menu.';
 }finally{
  if(request===version)send.disabled=false;
 }
};
tabs.forEach((b,i)=>b.onclick=()=>view(i));
$('share').onclick=()=>{sheet.showModal();view(0)};
$('dismiss').onclick=()=>sheet.close();
sheet.onclick=e=>{if(e.target===sheet)sheet.close()};
sheet.onclose=()=>{cache.clear();reset()};
return sheet;
}

export function homepageSharing(root,currentShow,time){
 const template=document.createElement('template');
 template.innerHTML=`<link rel="stylesheet" href="/events/share.css?v=2">
 <style>
 :host{--cream:#fff2d9}
 #sheet,#sheet *,#share{box-sizing:border-box}
 :where(#sheet button,#share){background:none;font:inherit;border:none;color:inherit;cursor:pointer;padding:0}
 #sheet button svg,#share svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
 #share{position:absolute;top:22px;right:3vw;padding:12px 19px;box-shadow:0 4px 15px #12081444}
 #share:disabled{pointer-events:none}
 #sheet{font:15px Arial;border:1px solid #fff3;border-radius:24px;color:var(--cream);max-height:92dvh}
 #sheet::backdrop{background:#05020dcc;backdrop-filter:blur(8px)}
 #sheet .top{display:flex;align-items:center}
 #sheet img{user-select:auto;-webkit-touch-callout:default}
 @media(max-width:690px){#share{top:auto;bottom:4vw;right:4vw;padding:11px 15px;font-size:13px}
 .banner.swipe ~ #share{bottom:calc(52px + 4vw)}}
 @media(prefers-reduced-motion:no-preference){
 #sheet[open]{animation:enter .25s ease-out}
 @keyframes enter{from{opacity:0;transform:translateY(16px)}}}
 </style>
 <button id="share" aria-haspopup="dialog"><svg viewBox="0 0 24 24"><path d="M12 15V2m-5 5 5-5 5 5M6 10H4v11h16V10h-2"/></svg>Share</button><dialog id="sheet" aria-labelledby="shareTitle">
<div class="top"><h2 id="shareTitle">Share this show</h2><button id="dismiss" aria-label="Close">×</button></div>
<div id="options"><button data-format="story">Story</button><button data-format="message">Message</button><button data-format="social">Social post</button></div>
<div id="sample"></div>
<button id="sendImage" disabled><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V2m-5 5 5-5 5 5M6 10H4v11h16V10h-2"/></svg><span>Share image</span></button>
<p id="shareStatus" role="status"></p>
</dialog>`;
 root.append(template.content);
 return setupSharing(currentShow,time,root);
}
