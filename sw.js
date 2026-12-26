const C='kiro-v11',F=['./','index.html','style.css','app.js','sync.js','manifest.json','icon-192.png','icon-512.png'];
self.oninstall=e=>e.waitUntil(caches.open(C).then(c=>c.addAll(F)));
// network first so updates arrive; cache when offline
self.onfetch=e=>{if(e.request.method!='GET'||!e.request.url.startsWith(location.origin))return;
e.respondWith(fetch(e.request).then(r=>{if(r.ok){const k=r.clone();caches.open(C).then(c=>c.put(e.request,k))}return r}).catch(()=>caches.match(e.request,{ignoreSearch:true})))};
self.onnotificationclick=e=>{e.notification.close();e.waitUntil(clients.openWindow('./'))};
