const CACHE_PREFIX='soroban-garden-v',CACHE_NAME='soroban-garden-v1';
const SHELL=['./','./index.html','./styles.css','./app.js','./tap-zoom-guard.js','./cg-back.css','./cg-update.js','./js/rod-logic.js','./assets/painted-room.webp','./assets/wooden-frame.webp'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE_NAME).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith(CACHE_PREFIX)&&k!==CACHE_NAME).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{if(e.request.method!=='GET')return;e.respondWith(caches.match(e.request).then(hit=>hit||fetch(e.request).then(r=>{const copy=r.clone();caches.open(CACHE_NAME).then(c=>c.put(e.request,copy));return r;}).catch(()=>caches.match('./index.html'))));});
