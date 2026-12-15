import { DurableObject } from 'cloudflare:workers';
import { buildPushPayload } from '@block65/webcrypto-web-push';

export class Inbox extends DurableObject {
  async fetch(request) {
    if (request.method === 'POST') {
      const message=new URL(request.url).pathname==='/schedule'?'schedule':'application';
      for (const socket of this.ctx.getWebSockets()) {
        try { socket.send(message); } catch { socket.close(); }
      }
      return new Response(null, {status:204});
    }
    const [client,server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);
    return new Response(null,{status:101, webSocket:client});
  }
  webSocketClose(socket, code) { socket.close(code===1000 ? 1000 : 1001); }
  webSocketError(socket) { socket.close(); }
}

export function inbox(env) {
  return env.INBOX.get(env.INBOX.idFromName('stage'));
}

export function validSubscription(sub) {
  if (!sub || typeof sub.endpoint !== 'string' || sub.endpoint.length>4096) return false;
  const url = URL.parse(sub.endpoint);
  if (!url || url.protocol!=='https:' || url.port || url.username || url.password) return false;
  const host=url.hostname;
  const providers=['fcm.googleapis.com','jmt17.google.com','updates.push.services.mozilla.com','web.push.apple.com'];
  return (providers.includes(host) || host.endsWith('.notify.windows.com') ||
    host.endsWith('.push.apple.com') || host.endsWith('.push.services.mozilla.com')) &&
    /^[A-Za-z0-9_-]{87}$/.test(sub.keys?.p256dh) && /^[A-Za-z0-9_-]{22}$/.test(sub.keys?.auth);
}

export async function send(env, row, id) {
  const subscription = JSON.parse(row.subscription);
  const payload = await buildPushPayload({data:String(id),options:{ttl:86400,urgency:'high'}},
    subscription, JSON.parse(env.PUSH_KEYS));
  const response = await fetch(subscription.endpoint,{...payload,redirect:'manual'});
  if ([404,410].includes(response.status)) {
    await env.DB.prepare('DELETE FROM devices WHERE subscription=?').bind(row.subscription).run();
  } else if (!response.ok) console.error('Push rejected',response.status);
  return response.status;
}

async function pushAll(env,id) {
  const rows = await env.DB.prepare(`SELECT subscription FROM devices
    JOIN admin_sessions ON session=token WHERE expires>unixepoch()`).all();
  const results=await Promise.allSettled(rows.results.map(row=>send(env,row,id)));
  if(results.some(result=>result.status==='rejected')) console.error('Device notification failed');
}
export async function notify(env,id) {
  await Promise.all([inbox(env).fetch('https://inbox/new',{method:'POST'}),pushAll(env,id)]);
}

// Isolated from the authenticated application stream. Only signals a public schedule change.
export function scheduleChannel(env){
  return env.INBOX.get(env.INBOX.idFromName('public-schedule'));
}
export function announceSchedule(env,ctx){
  ctx.waitUntil(scheduleChannel(env).fetch('https://inbox/schedule',{method:'POST'}));
}
