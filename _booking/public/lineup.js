// Shared renderer for the venue homepage and authenticated poster designer.
(()=>{
'use strict';

// Dark inks for white type, pale highlights for the stage lights.
const palettes = [
  ['Country','#834016','#ffd08a'], ['Rock','#96252d','#ffad95'],
  ['Blues','#174989','#9edaff'], ['Jazz','#523285','#d9bcff'],
  ['Folk','#466332','#d4ed9c'], ['Americana','#90422e','#ffc49b'],
  ['Soul','#882851','#ffbbd1'], ['R&B','#762e83','#eab3ff'],
  ['Pop','#a11860','#ffb0df'], ['Indie','#116561','#90eee2'],
  ['Acoustic','#735126','#f2d598'], ['Bluegrass','#1a593e','#a5e8bd'],
  ['Funk','#914008','#ffd265'], ['Hip-Hop','#453c76','#c5baff'],
  ['Electronic','#24489c','#85efff'], ['Reggae','#366124','#ebef84'],
  ['Latin','#9c293e','#ffaf80'], ['Metal','#303747','#c5d2ec'],
  ['Other','#345964','#ade0eb']
];

function parseGenres(value=''){
  const names=new Set(),custom=[];
  for(const part of value.split(',').map(x=>x.trim()).filter(Boolean)){
    const match=palettes.find(([name])=>name.toLowerCase()===part.toLowerCase());
    if(match)names.add(match[0]);
    else custom.push(part);
  }
  if(custom.length)names.add('Other');
  return {chosen:palettes.filter(([name])=>names.has(name)),custom};
}


function clock(t){const [h,m]=t.split(':');return (+h%12||12)+(m==='00'?'':':'+m)+(+h<12?' AM':' PM')}
function date(day,opts){return new Date(day+'T12:00').toLocaleDateString('en-US',opts)}

const designs=['Riverlights','Sunburst','Mixtape','Skyline','On air','Soundwave','Keys','Eclipse','Backstage','Railway','Acoustic','Disco','Martini','Marquee','Headphones','Summit','Boombox','Snare','Voltage','Balloon','Jukebox','Desert','Lantern','Brass','Beacon'];
// Each row supplies the two inks, highlight and shadow used by every design.
const themes=[
 ['Original'],
 ['Golden hour','#ac3e22','#e7722f','#ffdc81','#321328'],
 ['After dark','#242548','#653ba3','#d1bcff','#070919'],
 ['Sea glass','#15585e','#298978','#b7efd0','#071e28'],
 ['Rosewood','#72233e','#b73956','#ffb9a2','#240c21'],
 ['Blue note','#133896','#087bbc','#9aeaff','#040e32'],
 ['Olive grove','#3e501a','#819335','#efeda0','#151e0d'],
 ['Neon pop','#672075','#e22c83','#75fff2','#220635'],
 ['Bourbon','#663619','#b66829','#ffd39f','#20120e'],
 ['Silver mist','#374151','#899dac','#e2edf3','#10141e'],
 ['Canyon','#863b35','#c96537','#9ff2df','#2f1320'],
 ['Lagoon','#064163','#04a9ae','#ffe698','#06172d'],
 ['Lavender','#563685','#ac74bf','#ffdaef','#211532'],
 ['Hot rod','#8b151d','#ed372b','#fff3b4','#1b090b'],
 ['Pine forest','#124430','#428050','#ffd788','#071910'],
 ['Peacock','#083c4a','#603ea0','#76f5cb','#0a1228'],
 ['Honey','#694413','#d99409','#fff09d','#241906'],
 ['Black cherry','#5b1233','#b2165a','#ffb4dc','#170714'],
 ['Frost','#23485c','#7ab9cc','#dbffff','#081927'],
 ['Lime light','#293b2a','#55a851','#d4ff64','#0b140e'],
 ['Sunset','#622357','#f36947','#ffd585','#240e35'],
 ['Denim','#293e6c','#507ba8','#ffcd99','#0d172e'],
 ['Copper patina','#1a4847','#b3643c','#ffe2b8','#102320'],
 ['Disco','#442592','#155dd6','#ffbdfa','#100b33'],
 ['Ink and gold','#29262a','#8e7045','#ffdf87','#09090a']
];
const colors=themes.map(t=>t[0]);
function palette(i,performer){
 if(i!==0)return themes[i].slice(1);
 const {chosen}=parseGenres(performer.genre||'');
 if(!chosen.length)return ['#123d31','#7d203b','#f5d17d','#10191a'];
 return [chosen[0][1],chosen.at(-1)[1],chosen.at(-1)[2],'#100f28'];
}
function art(which,p,id){
 const [ink,second,light,dark]=p,cream='#fff0cc';
 const series=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');

 let seed=17;
 const random=()=>((seed=seed*16807%2147483647)/2147483647);
 const tree=(x,y,h)=>`<path transform="translate(${x} ${y}) scale(${h/100})" d="M0 -100L-12 -64L-6 -68L-19 -39L-10 -44L-26 -10L-2 -17V0H2V-17L26 -10L10 -44L19 -39L6 -68L12 -64Z"/>`;
 const star=(x,y,r)=>`<path fill="${cream}" transform="translate(${x} ${y}) scale(${r/10})" d="M0 -12Q1 -1 9 0Q1 1 0 12Q-1 1 -9 0Q-1 -1 0 -12"/>`;

 let body='';
 const dot=(x,y,r,f)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${f}"/>`;
 const path=(d,f)=>`<path d="${d}" fill="${f}"/>`;
 const rays=series(32,i=>`<path transform="rotate(${i*11.25} 300 210)" d="M300 210l-22 -450h44Z" fill="${light}" opacity=".23"/>`);
 const disc=dot(300,210,179,dark)+series(27,i=>`<circle cx="300" cy="210" r="${70+4*i}" fill="none" stroke="${light}" stroke-opacity="${i%5===0?.6:.21}"/>`)+dot(300,210,66,light)+dot(300,210,9,dark);
 const stars=series(64,i=>dot(random()*600,random()*340,random()*1.6,cream))+star(145,92,13)+star(494,151,12)+star(397,54,9);
 const sun='url(#sun)';
 if(which===0)body='<g transform="translate(-20 -200)">'+` ${series(80,i=>'<circle cx="'+(20+random()*600)+'" cy="'+(260+random()*170)+'" r="'+(.4+random()*1.65)+'" fill="'+cream+'" opacity=".67"/>')}
 ${star(110,332,13)+star(527,300,8)+star(558,384,14)+star(173,281,6)}
 <circle cx="320" cy="427" r="162" stroke="${light}" stroke-width="1.5" fill="none"/>
 <circle cx="320" cy="427" r="153" fill="${dark}"/>
 ${series(19,i=>'<circle cx="320" cy="427" r="'+(78+i*3.9)+'" fill="none" stroke="'+light+'" opacity="'+(i%5===0?.62:.23)+'"/>')}
 <circle cx="320" cy="427" r="73" fill="url(#sun)"/><circle cx="320" cy="427" r="10" fill="${dark}"/>
 <path d="M0 420L85 383L146 434L188 405L270 464L364 442L426 397L467 416L520 373L640 429V600H0Z" fill="${light}"/>
 <path d="M0 422L85 383L58 415L98 408L146 434L185 419L245 461L356 455L423 413L454 431L519 373L502 410L526 402L640 441V585H0Z" fill="url(#sky)"/>
 <path d="M0 420Q140 443 265 530L377 530Q484 442 640 418V650H0Z" fill="${dark}"/>
 <path d="M139 508Q297 482 500 507L431 557H201Z" fill="url(#sky)"/><path d="M298 494C493 517 184 529 354 553S415 600 325 626H129C231 596 455 591 298 562S437 518 298 494" fill="url(#sun)"/>
 <g fill="${dark}">${series(44,i=>{const x=random()*165;return tree(i%2?x:640-x,472+x*.25,30+random()*110*(1-x/180))})}
 <path d="M0 468H640V481H0Z"/>${series(7,i=>'<path d="M'+(i*96-13)+' 480v59h10v-18a38 35 0 0 1 76 0v18h10v-59Z"/>')}</g>
 <path stroke="${cream}" stroke-width="2" d="M0 469H640"/>
 <path stroke="${dark}" stroke-width="2" d="M0 461H640${series(61,i=>'M'+(i*11)+' 461v7')}"/>
`+'</g>';
 if(which===1)body=rays+disc+star(137,123,22)+star(450,323,30)+star(490,270,11);
 if(which===2)body=stars+`<g transform="rotate(-12 300 210)">
 <rect x="84" y="73" width="432" height="274" rx="23" fill="${dark}" stroke="${light}" stroke-width="6"/>
 <rect x="103" y="96" width="394" height="183" rx="13" fill="${cream}"/>
 ${[light,second,ink].map((f,i)=>`<rect x="103" y="${160+i*32}" width="394" height="32" fill="${f}"/>`).join('')}
 <path d="M128 140H472M140 312H460" stroke="${dark}" stroke-width="2"/>
 <rect x="174" y="163" width="252" height="82" rx="41" fill="${dark}"/>
 ${[218,382].map(x=>dot(x,204,29,cream)+dot(x,204,18,dark)+dot(x,204,9,ink)).join('')}
 <rect x="270" y="183" width="60" height="43" rx="5" fill="${second}"/>
 <path d="M159 346L183 297H417L441 346Z" fill="${ink}"/>${dot(218,324,10,dark)+dot(382,324,10,dark)}</g>`;
 if(which===3)body=stars+dot(306,192,143,sun)+series(23,i=>{
 const x=i*28,h=60+Math.round(random()*162);
 return `<rect x="${x}" y="${395-h}" width="29" height="${h+30}" fill="${dark}"/>`+series(Math.floor(h/15),j=>random()>.6?path('M'+(x+5)+' '+(405-h+j*15)+'h6v4h-6Z',light):'');
 })+path('M0 349H600V420H0Z',ink)+series(88,i=>path('M'+(300+(random()-.55)*284)+' '+(350+random()*70)+'h'+random()*38+'v2h-9Z',light));
 if(which===4)body=rays+`<g transform="rotate(12 300 210)"><path d="M300 280V480M176 176V200a124 124 0 0 0 248 0V176" stroke="${dark}" stroke-width="23" fill="none"/>
 <rect x="214" y="39" width="172" height="242" rx="80" fill="${cream}" stroke="${dark}" stroke-width="11"/>
 ${series(7,i=>`<path stroke="${dark}" stroke-width="12" stroke-linecap="round" d="M228 ${105+i*19}h52m40 0h52"/>`)}${dot(300,244,14,ink)}</g>`+star(463,104,19)+star(127,260,12);
 if(which===5)body=stars+series(45,i=>`<path d="M-10 ${80+i*5} C135 ${530-i*9} 205 ${i*6-190} 316 ${i*6+70} S530 ${415-i*10} 620 ${135+i*5}" stroke="${i%6===0?cream:light}" fill="none" stroke-width="2"/>`);
 if(which===6)body=stars+`<g transform="translate(-3 0) rotate(-27 300 210)">`+series(12,i=>`<rect x="${i*61-65}" y="56" width="60" height="305" rx="7" fill="${cream}" stroke="${dark}" stroke-width="4"/>`)+series(12,i=>[2,6].includes(i%7)?'':`<rect x="${i*61-23}" y="56" width="36" height="178" rx="5" fill="${dark}"/>`)+'</g>';
 if(which===7)body=stars+dot(290,209,153,sun)+dot(336,168,139,dark)+series(5,i=>`<ellipse cx="312" cy="211" rx="${245+14*i}" ry="${40+10*i}" transform="rotate(-24 312 211)" stroke="${light}" fill="none" stroke-width="2"/>`)+star(378,130,26)+star(202,331,13);
 if(which===8)body=`<image href="https://rhythmnrails.com/stage/band.jpg" width="600" height="420" preserveAspectRatio="xMidYMid slice" style="filter:grayscale(1);mix-blend-mode:luminosity;opacity:.8"/><rect width="600" height="420" fill="${ink}" opacity=".2"/>`;
 if(which===9)body=stars+dot(305,193,105,sun)+path('M0 141L120 208L181 158L300 235L457 142L560 198L600 120V420H0Z',second)+path('M0 187L300 239L600 176V420H0Z',dark)+series(26,i=>tree(i%2?i*8:600-i*8,248,50+random()*125))+series(12,i=>path('M'+(298-1.52*i*i)+' '+(240+1.55*i*i)+'h'+(4+3.04*i*i)+'v'+(1+i*.8)+'h-'+(4+3.04*i*i)+'Z',ink))+path('M296 239L136 420H174L300 239L426 420H464L304 239Z',light);
 const stroke=(d,c,w)=>`<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
 const box=(x,y,w,h,r,c)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}"/>`;
 const ring=(x,y,r,c,w)=>`<circle cx="${x}" cy="${y}" r="${r}" stroke="${c}" stroke-width="${w}" fill="none"/>`;
 const hills=path('M0 305Q135 182 320 316Q474 223 600 291V420H0Z',ink)+path('M0 300Q135 400 321 318T600 306V420H0Z',dark);
 if(which===10)body=rays+`<g transform="translate(300 210) scale(.84) rotate(-34) translate(-300 -210)">`+
 path('M305 210C315 125 256 113 219 131C155 150 161 91 84 110C-9 132 -9 288 84 310C161 329 155 270 219 289C256 307 315 295 305 210',sun)+
 dot(211,210,50,dark)+ring(211,210,56,ink,3)+box(80,173,20,74,5,dark)+box(244,190,257,40,2,dark)+
 series(17,i=>stroke('M'+(254+i*14)+' 191v38',second,2))+path('M493 191L582 176V244L493 229Z',dark)+
 series(3,i=>dot(513+i*25,179,7,cream)+dot(513+i*25,241,7,cream))+series(6,i=>stroke('M90 '+(198+5*i)+'H565',cream,1.4))+'</g>'+star(120,130,24)+star(443,305,16);
 if(which===11){
  body=stars+stroke('M300 0V74',cream,4)+dot(300,224,160,dark);
  for(let j=-8;j<8;j++)for(let i=-10;i<10;i++){
   const pt=(x,y)=>[300+156*Math.sin(x*Math.PI/20)*Math.cos(y*Math.PI/16),224+156*Math.sin(y*Math.PI/16)].join(',');
   body+=path('M'+[pt(i,j),pt(i+.9,j),pt(i+.9,j+.87),pt(i,j+.87)].join('L')+'Z',[second,light,cream,ink,dark][Math.floor(random()*5)]);
  }
  body+=star(209,156,49)+star(412,263,30)+star(126,318,16);
 }
 if(which===12)body=stars+dot(300,207,167,second)+dot(300,207,148,ink)+
 path('M141 118H459L300 258Z',light)+path('M173 144H427L300 255Z',sun)+
 stroke('M141 118H459L300 258L141 118M300 258V343M229 349H371',cream,9)+
 stroke('M405 43L283 199',dark,6)+dot(337,130,26,dark)+dot(332,123,10,light)+dot(309,167,23,ink)+star(183,85,22)+star(449,193,12);
 if(which===13)body=rays+`<g transform="rotate(-8 300 210)">`+
 box(84,88,432,250,24,dark)+box(96,100,408,226,17,second)+box(111,120,378,186,7,dark)+
 series(14,i=>dot(120+i*27.6,110,6,cream)+dot(120+i*27.6,315,6,cream))+
 series(7,i=>dot(104,136+i*25,5,light)+dot(496,136+i*25,5,light))+
 '<text x="300" y="273" text-anchor="middle" font-family="Oswald" font-weight="700" font-size="158" fill="'+cream+'">LIVE</text></g>'+star(115,88,30)+star(484,310,36);
 if(which===14)body=stars+dot(300,205,186,second)+
 stroke('M143 227V190A157 157 0 0 1 457 190V227',dark,34)+stroke('M143 227V190A157 157 0 0 1 457 190V227',light,12)+
 series(2,i=>`<g transform="translate(${i?600:0} 0) scale(${i?-1:1} 1)">`+box(107,203,87,114,40,cream)+box(157,175,55,168,22,dark)+box(169,190,9,135,4,ink)+'</g>')+
 series(9,i=>{const h=[24,65,108,45,148,100,32,72,22][i];return box(232+i*16,232-h/2,9,h,5,light)});
 if(which===15)body=stars+dot(319,180,123,sun)+series(4,i=>path('M0 '+(155+i*45)+series(13,j=>'L'+j*50+' '+(105+i*59+random()*84))+'V420H0Z',[light,second,ink,dark][i]))+
 series(24,i=>tree(i*27,434,18+random()*85)).replaceAll('<path','<path fill="'+dark+'"')+stroke('M206 99q15 -6 25 7q9 -14 27 -14M402 65q14 -5 21 5q11 -12 24 -10',dark,4);
 if(which===16)body=stars+stroke('M181 132V61H417V132',dark,20)+box(62,103,476,255,21,dark)+box(74,115,452,231,12,light)+box(89,129,422,46,5,ink)+
 series(49,i=>box(98+i*8.4,135,2,i%4?11:25,0,cream))+box(355,130,4,43,0,cream)+
 [171,429].map(x=>dot(x,258,77,dark)+ring(x,258,62,second,6)+ring(x,258,50,ink,4)+dot(x,258,26,sun)).join('')+
 box(260,205,80,78,8,dark)+box(270,215,60,35,4,ink)+dot(285,233,8,cream)+dot(315,233,8,cream)+series(4,i=>box(261+i*21,301,16,20,2,dark))+star(519,84,23);
 if(which===17)body=rays+stroke('M129 24L403 206M471 24L190 206',dark,18)+stroke('M129 24L403 206M471 24L190 206',cream,8)+
 box(122,181,356,147,8,second)+series(6,i=>stroke('M'+(125+i*58)+' 189l29 135 29 -135',light,5))+
 '<ellipse cx="300" cy="182" rx="179" ry="37" fill="'+cream+'" stroke="'+dark+'" stroke-width="12"/>'+box(120,321,360,16,6,dark)+
 star(304,99,17)+star(379,110,8);
 if(which===18)body=stars+series(9,i=>ring(300,211,43+i*20,i%2?light:second,4))+
 `<g transform="translate(15 8)">`+path('M311 25H418L310 174H416L191 409L263 233H178Z',dark)+'</g>'+path('M311 25H418L310 174H416L191 409L263 233H178Z',cream)+star(117,166,28)+star(464,311,21);
 if(which===19)body=stars+dot(201,209,79,sun)+hills+stroke('M299 239L309 288M381 239L371 288',cream,3)+
 series(5,i=>{const r=[124,94,62,34,13][i];return path('M340 33C'+(340-r*1.43)+' 38 '+(340-r*1.22)+' 174 '+(340-r*.28)+' 250H'+(340+r*.28)+'C'+(340+r*1.22)+' 174 '+(340+r*1.43)+' 38 340 33Z',[cream,second,light,ink,cream][i])})+
 box(305,283,70,36,5,dark)+box(302,281,76,8,2,light);
 if(which===20)body=stars+stroke('M154 326V182a146 146 0 0 1 292 0V326',dark,48)+
 stroke('M154 326V182a146 146 0 0 1 292 0V326',cream,24)+stroke('M154 326V182a146 146 0 0 1 292 0V326',light,13)+
 dot(300,184,111,dark)+ring(300,184,92,second,8)+dot(300,184,50,light)+dot(300,184,11,dark)+box(124,191,352,188,15,dark)+
 box(137,205,326,47,8,light)+series(15,i=>box(151+i*20,214,17,29,2,ink))+series(19,i=>box(151+i*16,270,9,87,4,second))+star(152,130,24);
 if(which===21)body=stars+dot(328,180,135,sun)+hills+stroke('M206 366V90M205 249Q131 249 131 193V152M208 199Q267 199 267 145V129',dark,32)+stroke('M467 345V191M467 290Q515 290 515 241V213M465 245Q423 245 423 216',dark,22)+star(102,106,14);
 if(which===22)body=stars+dot(300,230,155,second)+ring(300,130,92,dark,10)+box(216,145,168,176,52,sun)+
 stroke('M225 143L375 314M375 143L225 314',dark,7)+path('M205 146L266 90H334L395 146ZM198 363L226 310H374L402 363Z',dark)+
 box(258,77,84,22,5,dark)+box(190,357,220,15,6,cream)+star(300,226,41)+star(449,119,20);
 if(which===23)body=rays+`<g transform="rotate(-18 300 210)">`+
 stroke('M68 185H373Q435 185 435 245T373 305H195Q141 305 141 257T195 209H404',dark,38)+
 stroke('M68 185H373Q435 185 435 245T373 305H195Q141 305 141 257T195 209H404',light,23)+
 series(3,i=>box(212+i*44,118,27,162,4,cream)+box(207+i*44,105,37,10,4,dark))+
 path('M340 191Q467 172 509 67V339Q463 219 340 221Z',sun)+box(501,60,20,285,10,cream)+box(55,158,19,54,6,cream)+'</g>';
 if(which===24)body=stars+path('M331 115L0 30V212Z',light)+dot(459,94,46,cream)+path('M325 130H388L421 365H292Z',cream)+
 path('M318 179L395 160L402 207L312 231ZM306 279L408 251L415 298L299 331Z',second)+
 box(310,120,95,19,4,dark)+box(323,77,67,45,2,light)+path('M306 77L357 32L408 77Z',dark)+
 path('M0 369L136 354L202 369L320 331L390 322L520 363L600 351V420H0Z',dark)+series(3,i=>stroke('M0 '+(375+i*20)+'q50 -20 100 0t100 0t100 0t100 0t100 0t100 0',light,3));
 return `<svg aria-hidden="true" viewBox="0 0 600 420" preserveAspectRatio="xMidYMid slice"><defs>
 <linearGradient id="sun${id}" x2="0" y2="1"><stop stop-color="${cream}"/><stop offset=".55" stop-color="${light}"/><stop offset="1" stop-color="${second}"/></linearGradient>
 <linearGradient id="sky${id}" x2="1" y2=".4"><stop stop-color="${ink}"/><stop offset="1" stop-color="${second}"/></linearGradient></defs>
 <rect width="600" height="420" fill="url(#sky${id})"/>${body.replaceAll('#sun)','#sun'+id+')').replaceAll('#sky)','#sky'+id+')')}</svg>`
}

const style=`
*{box-sizing:border-box}
:host([hidden]){display:none}:host{display:block;font:16px/1.45 Arial,sans-serif;text-align:left}
.banner{isolation:isolate;position:relative;overflow:hidden;container-type:inline-size}
#compose{border-radius:14px}
.bill{position:relative;color:#fff2d5;background:linear-gradient(110deg,var(--d) 2%,var(--a) 69%,var(--b));height:39cqw;overflow:hidden;isolation:isolate;display:flex;align-items:center}
.bill:after{content:'';position:absolute;inset:0;background-image:url("data:image/svg+xml,%3Csvg viewBox='0 0 155 155' width='155' height='155' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='f'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.68' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Cpath fill='%23fff' filter='url(%23f)' d='M0 0h155v155H0z'/%3E%3C/svg%3E");mix-blend-mode:overlay;opacity:.36;pointer-events:none}
.art{position:absolute;width:55%;height:100%;right:0;bottom:0;z-index:-1;mask-image:linear-gradient(90deg,transparent,#000 26%)}
.art svg{width:100%;height:100%;display:block}
.words{width:62%;padding-left:5.6%;position:relative}
.over,.genres,.address,.timing{display:flex;align-items:center}
.over,.genres,.address{text-transform:uppercase;font-weight:700;letter-spacing:.19em}
.over{font-size:1.06cqw;color:var(--c);gap:1cqw}
.over:before{content:'';height:2px;width:3.6cqw;background:currentColor}
.name{font:700 8.1cqw/1.12 Oswald;letter-spacing:-.045em;white-space:nowrap;text-transform:uppercase;transform-origin:left center;margin:1.25cqw 0 1.8cqw;width:max-content}
.genres{font-size:1.15cqw;color:var(--c)}
.timing{gap:1.6cqw;width:max-content;border-block:1px solid #fff6;padding:.96cqw 0;margin:2.75cqw 0 1.5cqw;font:700 2cqw/1.3 Oswald;text-transform:uppercase}
.timing em{font-style:normal;font-size:1.4cqw;color:var(--c)}
.address{font-size:.98cqw;letter-spacing:.15em}
@media(prefers-reduced-motion:no-preference){
.bill{animation:fade .55s both}.words{animation:slide .55s both}
@keyframes fade{from{opacity:.3}}@keyframes slide{from{opacity:.1;translate:0 14px}}}
@container(max-width:690px){
.bill{height:117cqw;align-items:start;text-align:center}
.words{grid-template-columns:minmax(0,1fr);padding:7cqw 0 0;width:100%;display:grid;justify-items:center}
.art{width:100%;height:69cqw;mask-image:linear-gradient(transparent,#000 15%)}
.over{font-size:2.5cqw}.over:before{display:none}.name{font-size:14cqw;transform-origin:center;margin:1.6cqw 0 2cqw}
.genres{font-size:2.5cqw}.timing{font-size:4.15cqw;gap:3cqw;padding:1.4cqw 0;margin:3.4cqw 0 2cqw}.timing em{font-size:3cqw}.address{font-size:2.05cqw}
}
.genres{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:88%}
.name{overflow-wrap:anywhere}
.swipe{touch-action:pan-y pinch-zoom;user-select:none;cursor:grab}
.swipe:active{cursor:grabbing}
.moving,.moving .words{animation:none}
.outgoing{position:absolute;inset:0;pointer-events:none}
.browse .pause{font-size:15px}
.browse{display:flex;gap:16px;align-items:center;justify-content:center;background:#102e28;color:#fff;padding:6px;font-size:14px}
.browse button{cursor:pointer;color:#f5d17d;background:none;border:1px solid #ffffff55;border-radius:50%;width:40px;height:40px;font-size:20px}
`;
function mount(host){
 const root=host.attachShadow({mode:'open'});
 root.innerHTML=`<style>${style}</style><div class="banner" aria-live="polite" aria-atomic="true"></div>`;
 const banner=root.querySelector('.banner');
 function fit(){
  const title=root.querySelector('.name');
  const w=banner.clientWidth;
  if(!title||!w)return;
  const ratio=(w>690?.452:.92)*w;
  title.removeAttribute('style');
  if(title.offsetWidth>ratio*1.65){
    title.style.fontSize=(w>690?4:7)+'cqw';
    title.style.whiteSpace='normal';
    title.style.width=ratio+'px';
    title.style.display='-webkit-box';
    title.style.webkitLineClamp='2';
    title.style.webkitBoxOrient='vertical';
    title.style.overflow='hidden';
  }else title.style.transform='scaleX('+Math.min(1,ratio/title.offsetWidth)+')';
 }
 const observer=new ResizeObserver(fit);
 observer.observe(banner);
 document.fonts.addEventListener('loadingdone',fit);
 // Both posters are visible mid-slide, so their SVG gradient IDs must differ.
 let sequence=0;
 return function draw(show){
  if(!show){banner.replaceChildren();return}
  const {day,start,end,genre,artist,design,color}=show;
  const p=palette(color,show);
  const [a,b,c,d]=p;
  // Only internal artwork and palette constants are markup. Applicant values stay text.
  banner.innerHTML=`<div class="bill" style="--a:${a};--b:${b};--c:${c};--d:${d}">
    <div class="art">${art(design,p,'stage'+(++sequence))}</div>
    <div class="words"><div class="over">Live at Rhythm &amp; Rails</div>
    <div class="name"></div><div class="genres"></div>
    <div class="timing"><span></span><em>✦</em><span></span></div>
    <div class="address">4161 Helena Rd　•　Helena, AL</div></div></div>`;
  banner.querySelector('.name').textContent=artist;
  banner.querySelector('.genres').textContent=(genre||'Live music').split(/,\s*/).join('　✦　');
  const when=banner.querySelectorAll('.timing span');
  when[0].textContent=show.isToday?'Today':date(day,{weekday:'short',month:'short',day:'numeric',year:'numeric'});
  when[1].textContent=clock(start)+' – '+clock(end)+' CT';
  fit();
 };
}
function homepage(host,sharing){
 const draw=mount(host);
 const banner=host.shadowRoot.querySelector('.banner');
 const nav=document.createElement('div');
 nav.className='browse';
 nav.innerHTML='<button aria-label="Previous performance">←</button><span></span><button aria-label="Next performance">→</button><button class="pause"></button>';
 const [previous,next,pause]=nav.querySelectorAll('button');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 let list=[],index=0,timer,gesture,paused=reduced.matches;
 let sheet,share;
 function updateShare(){
   if(!share)return;
   share.disabled=!list.length || !!banner.querySelector('.outgoing');
   share.setAttribute('aria-label','Share '+(list[index]?.artist||'performance'));
 }
 // Keep the carousel usable even if the optional sharing module fails to load.
 sharing?.then(({homepageSharing})=>{
   sheet=homepageSharing(host.shadowRoot,()=>list[index],clock);
   share=host.shadowRoot.getElementById('share');
   share.addEventListener('click',schedule);
   sheet.addEventListener('close',schedule);
   updateShare();
 }).catch(error=>console.warn('Sharing unavailable',error));
 function schedule(){
   clearTimeout(timer);
   const auto=list.length>1 && !paused && !sheet?.open;
   banner.setAttribute('aria-live',auto?'off':'polite');
   pause.textContent=paused?'▶':'Ⅱ';
   pause.setAttribute('aria-label',paused?'Play announcements':'Pause announcements');
   if(auto && !document.hidden && !gesture)timer=setTimeout(()=>move(1),6000);
 }
 function select(i,direction=0){
   const outgoing=direction && !reduced.matches && banner.firstElementChild;
   index=list.length?(i+list.length)%list.length:0;
   draw(list[index]);
   nav.querySelector('span').textContent='Live music · '+(index+1)+' of '+list.length;
   if(outgoing){
     const incoming=banner.firstElementChild;
     incoming.classList.add('moving');
     outgoing.classList.add('moving','outgoing');
     outgoing.setAttribute('aria-hidden','true');
     banner.append(outgoing);
     const options={duration:480,easing:'cubic-bezier(.22,.72,.24,1)',fill:'both'};
     const shift=n=>'translateX('+n*100+'%)';
     incoming.animate([{transform:shift(direction)},{transform:shift(0)}],options);
     const leaving=outgoing.animate([{transform:shift(0)},{transform:shift(-direction)}],options);
     leaving.onfinish=()=>{outgoing.remove();updateShare()};
   }
   updateShare();
   schedule();
 }
 function move(direction){
   if(list.length>1 && !sheet?.open)select(index+direction,direction);
 }
 previous.onclick=()=>move(-1);
 next.onclick=()=>move(1);
 pause.onclick=()=>{paused=!paused;schedule()};
 reduced.addEventListener('change',()=>{paused=reduced.matches;schedule()});
 document.addEventListener('visibilitychange',()=>{gesture=null;schedule()});
 banner.onpointerdown=e=>{
   if(list.length<2 || e.button!==0 || !e.isPrimary)return;
   gesture={id:e.pointerId,x:e.clientX,y:e.clientY};
   banner.setPointerCapture(e.pointerId);
   clearTimeout(timer);
 };
 banner.onpointerup=e=>{
   if(gesture?.id!==e.pointerId)return;
   const dx=e.clientX-gesture.x,dy=e.clientY-gesture.y;
   gesture=null;
   if(Math.abs(dx)>=40 && Math.abs(dx)>Math.abs(dy)*1.3)move(dx<0?1:-1);
   else schedule();
 };
 banner.onlostpointercapture=banner.onpointercancel=e=>{
   if(gesture?.id===e.pointerId){gesture=null;schedule()}
 };
 return shows=>{
   if(JSON.stringify(shows)===JSON.stringify(list))return;
   const current=list[index];
   const sameFirst=JSON.stringify(list[0])===JSON.stringify(shows[0]);
   // Never substitute a different poster during a share, even on a live feed update.
   const pinned=sheet?.open ? shows.findIndex(s=>JSON.stringify(s)===JSON.stringify(current)) : -1;
   if(sheet?.open && pinned<0)sheet.close();
   list=shows;
   gesture=null;
   banner.classList.toggle('swipe',list.length>1);
   if(list.length>1)host.shadowRoot.append(nav);
   else nav.remove();
   host.hidden=!list.length;
   select(pinned>=0?pinned:sameFirst?Math.max(0,list.findIndex(s=>s.day===current?.day)):0);
 };
}
window.venuePosters={designs,colors,art,palette,mount,homepage};
window.dispatchEvent(new Event('posters-ready'));
})();
