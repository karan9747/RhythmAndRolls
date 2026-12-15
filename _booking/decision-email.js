import {parseGenres,gradient} from '../stage/palettes.js';

export const sender = 'info@rhythmnrails.com';
const venue = 'Rhythm & Rails';
const address = '4161 Helena Rd, Helena, AL 35080';
const logo = 'https://rhythmnrails.com/rhythm-rails-logo.png?v=rrhelena1';

function escapeHtml(value) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;').replaceAll("'", '&#39;');
}

function clock(time) {
  const hour = Number(time.slice(0, 2));
  return (hour % 12 || 12) + time.slice(2) + (hour < 12 ? ' AM' : ' PM');
}

// Inline colors and bgcolor keep the palette visible even without gradient support.
function themeFor(genre){
  const {chosen}=parseGenres(genre);
  const inks=chosen.map(g=>g[1]);
  const lights=chosen.map(g=>g[2]);
  const ink=inks[0] || '#123d31';
  const accent=lights.at(-1) || '#edc771';
  const blend=inks.length>1?'background-image:'+gradient(inks)+';':'';
  const tint=amount=>'#'+accent.slice(1).match(/../g).map(pair=>
    Math.round(255-(255-parseInt(pair,16))*amount).toString(16).padStart(2,'0')).join('');
  return {
    ink,accent,blend,
    button:inks.at(-1)||ink,
    paper:inks.length?tint(.24):'#ede9df',
    panel:inks.length?tint(.35):'#faf0d8',
    rule:inks.length?tint(.8):'#cab789',
    edge:inks.length?ink:'#d49c33',
    heading:inks.length?ink:'#173c30',
    stripes:(lights.length?lights:[accent]).map(color=>
      `<td height="5" bgcolor="${color}" style="height:5px;font-size:0;line-height:0">&nbsp;</td>`).join('')
  };
}

export function decisionEmail(row, status, token) {
  const proposed = status === 'suggested';
  const approved = status === 'approved';
  const pending = status === 'pending';
  const performer = JSON.parse(row.performer);
  const theme = themeFor(performer.genre);
  const artist = performer.artist.replace(/\s+/g, ' ').trim();
  const day = new Date(row.day + 'T12:00:00Z').toLocaleDateString('en-US', {
    weekday:'long', month:'long', day:'numeric', year:'numeric', timeZone:'UTC'
  });
  const time = clock(row.start) + ' – ' + clock(row.end) + ' Central Time';
  const subject = proposed ? 'Another performance time · '+day+' · '+venue : (pending ? 'Performance request received' : approved ? 'Your performance is approved'
    : 'Your performance request for') + (status==='declined'?' ':' · ') + day + ' · ' + venue;
  const title = proposed ? 'Would this time work for you?' : pending ? 'We’ve received your request' : approved ? 'You’re on the lineup!' : 'Thank you for reaching out';
  const intro = proposed ? 'We’d love to suggest a different slot for your performance. Your original request stays pending unless you accept the new time.' : pending
    ? 'Thanks for applying to play at Rhythm & Rails. Your request is pending approval. The date below is not yet reserved.'
    : approved
    ? 'We’ve approved your performance at Rhythm & Rails. We’re looking forward to hearing you play in Old Town Helena.'
    : 'Thanks for considering Rhythm & Rails. We’re unable to book you for the time below, so please feel free to release this date.';
  const followUp = proposed ? 'Review the new time below. The link lasts up to 14 days. Availability can change, and the venue must still approve your show. Please keep this link private.' : pending
    ? 'We’ll email you when the venue makes a decision. Please wait for approval before announcing the show.'
    : approved
    ? 'Please reply with your stage setup and sound needs so we can coordinate load-in and soundcheck.'
    : 'We’d love to hear from you again. Your details are filled in for you. Choose another opening and submit your request. This private link expires in 14 days. Please don’t forward it.';
  const action = proposed ? 'Review new time' : pending ? 'Contact the venue' : approved ? 'Share your stage setup' : 'Suggest another date';
  const label = proposed ? 'Suggested performance' : pending ? 'Pending approval' : approved ? 'Performance approved' : 'Request declined';
  // The fragment is never sent to GitHub Pages.
  const link = proposed ? 'https://rhythmnrails.com/stage/#proposal='+token : status==='declined'
    ? 'https://rhythmnrails.com/stage/#skip='+row.day+','+row.start+','+row.end+'&rebook='+token
    : 'mailto:' + sender + '?subject=' + encodeURIComponent('Re: ' + subject);
  const text = [title, 'Hi ' + artist + ',', intro, label + '\n' + day + '\n' + time + '\n' + address,
    followUp, proposed || status==='declined' ? action+'\n'+link : '', 'The Rhythm & Rails team\n' + sender].filter(Boolean).join('\n\n');
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escapeHtml(subject)}</title>
<style>@media(max-width:520px){.pad{padding:24px 20px!important}.title{font-size:31px!important}.when{font-size:20px!important}.brand{font-size:20px!important}}</style></head>
<body style="margin:0;background:${theme.paper};color:${performer.genre?'#29312f':'#173c30'};font:16px/1.55 Arial,sans-serif">
<div style="display:none;max-height:0;overflow:hidden">${label} · ${day} · ${time}</div>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center" style="padding:22px 10px">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background:#fffdf7;text-align:left">
<tr><td bgcolor="${theme.ink}" style="background-color:${theme.ink};${theme.blend}padding:24px 32px">
<table role="presentation" cellspacing="0" cellpadding="0"><tr><td><img width="52" height="52" style="display:block;border-radius:50%" alt="R&amp;R" src="${logo}"></td>
<td style="padding-left:14px;color:#fff"><strong class="brand" style="font:700 24px Georgia,serif">Rhythm &amp; Rails</strong><br>
<span style="color:${theme.accent};font:bold 10px Arial;letter-spacing:2px">OLD TOWN HELENA</span></td></tr></table></td></tr>
<tr><td><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="table-layout:fixed"><tr>${theme.stripes}</tr></table></td></tr>
<tr><td class="pad" style="padding:32px 36px;overflow-wrap:anywhere">
<div style="color:${pending?'#805817':approved?'#246348':'#92432c'};font:bold 12px Arial;letter-spacing:1.8px">${label.toUpperCase()}</div>
<h1 class="title" style="color:${theme.heading};font:700 37px/1.12 Georgia,serif;margin:10px 0 24px">${title}</h1>
<p style="margin:0 0 10px">Hi ${escapeHtml(artist)},</p>
<p style="margin:0 0 22px">${escapeHtml(intro)}</p>
<table role="presentation" cellspacing="0" cellpadding="0" width="100%" bgcolor="${theme.panel}" style="color:${theme.heading};border-left:4px solid ${theme.edge}">
<tr><td style="padding:18px 20px;border-bottom:1px dashed ${theme.rule}">
<strong class="when" style="font:700 23px Georgia,serif">${day}</strong><br>
<span style="font-weight:bold;line-height:1.8">${time}</span></td></tr>
<tr><td style="padding:12px 20px;font-size:14px">${address}</td></tr></table>
<p style="margin:22px 0 18px">${escapeHtml(followUp)}</p>
<table role="presentation" cellspacing="0" cellpadding="0"><tr><td bgcolor="${theme.button}" style="background-color:${theme.button};${theme.blend}border-radius:7px">
<a href="${escapeHtml(link)}" style="display:inline-block;color:#fff;text-decoration:none;font:bold 15px Arial;padding:15px 21px">${action} &nbsp;↗</a></td></tr></table>
<p style="margin:25px 0 0;color:${theme.heading};font:italic 18px Georgia,serif">The Rhythm &amp; Rails team</p></td></tr>
<tr><td style="border-top:1px solid ${theme.rule};padding:16px;text-align:center;font-size:14px"><a href="mailto:${sender}" style="color:${theme.ink}">${sender}</a></td></tr>
</table></td></tr></table></body></html>`;
  return {from:venue+' <'+sender+'>',reply_to:sender,to:[row.email],subject,text,html};
}
