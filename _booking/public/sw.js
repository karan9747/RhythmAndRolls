self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));

self.addEventListener('push', event => {
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type:'window', includeUncontrolled:true });
    const test=event.data?.text()==='test';
    if(!test)for (const client of windows) client.postMessage('application');
    const moved=event.data?.text().startsWith('moved-');
    await self.registration.showNotification(moved?'Artist accepted a new time':test?'Rails Admin · Test notification':'New stage application', {
      body:moved?'Review the updated request for approval.':test?'Booking alerts are working on this device.':'Open Rhythm & Rails to review the request.',
      icon:'/icon-192.png?v=rrhelena1',
      tag:'application-' + (event.data?.text() || Date.now())
    });
  })());
});
self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type:'window', includeUncontrolled:true });
    const app = windows.find(client => new URL(client.url).pathname === '/admin');
    if (app) {
      app.postMessage('view-applications');
      return app.focus();
    }
    return self.clients.openWindow('/admin');
  })());
});
