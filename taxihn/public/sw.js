// Only an offline fallback is cached. Never cache authenticated HTML or private APIs.
self.addEventListener('install',event=>{event.waitUntil(caches.open('taxihn-offline-v1').then(c=>c.add('/offline.html')));self.skipWaiting();});
self.addEventListener('activate',event=>{event.waitUntil(self.clients.claim());});
self.addEventListener('fetch',event=>{if(event.request.mode==='navigate')event.respondWith(fetch(event.request).catch(()=>caches.match('/offline.html')));});
