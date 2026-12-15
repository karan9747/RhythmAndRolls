// Dark inks for white type, pale highlights for the stage lights.
export const palettes = [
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

export function parseGenres(value=''){
  const names=new Set(),custom=[];
  for(const part of value.split(',').map(x=>x.trim()).filter(Boolean)){
    const match=palettes.find(([name])=>name.toLowerCase()===part.toLowerCase());
    if(match)names.add(match[0]);
    else custom.push(part);
  }
  if(custom.length)names.add('Other');
  return {chosen:palettes.filter(([name])=>names.has(name)),custom};
}

export function gradient(colors){
  return colors.length===1?colors[0]:'linear-gradient(110deg,'+colors.join(',')+')';
}
