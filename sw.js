const CACHE='balenzo-darts-v7.10.16';const FILES=['./','./index.html','./style.css','./app.js','./auth.js','./push-config.js','./notifications.js','./manifest.json','./tablet.html','./tablet.css','./tablet.js','./tablet-manifest.json','./hero.jpg','./logo.png','./clubpagina.jpg','./icon-192.png','./icon-512.png','./apple-touch-icon.png','./admin.html','./admin.js','./admin.css'];self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting())));self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('balenzo-darts-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));self.addEventListener('fetch',e=>{if(e.request.method==='GET'&&new URL(e.request.url).origin===self.location.origin)e.respondWith(fetch(e.request).then(r=>{if(r.ok){const copy=r.clone();caches.open(CACHE).then(c=>c.put(e.request,copy));}return r;}).catch(()=>caches.match(e.request).then(r=>r||Response.error())))});
self.addEventListener('push',event=>{
 let payload={};
 try{payload=event.data?event.data.json():{};}catch{payload={body:event.data?.text?.()||''};}
 const route=typeof payload.route==='string'&&/^#[a-zA-Z0-9/_-]*$/.test(payload.route)?payload.route:'#home';
 const title=String(payload.title||'Bal Enzo Darts').slice(0,120);
 const options={
  body:String(payload.body||'Er is een nieuwe update in Bal Enzo Darts.').slice(0,500),
  icon:'./icon-192.png',badge:'./icon-192.png',
  tag:String(payload.tag||'bal-enzo-darts').slice(0,120),
  data:{route}
 };
 event.waitUntil(self.registration.showNotification(title,options));
});
self.addEventListener('notificationclick',event=>{
 event.notification.close();
 const route=typeof event.notification.data?.route==='string'&&/^#[a-zA-Z0-9/_-]*$/.test(event.notification.data.route)?event.notification.data.route:'#home';
 event.waitUntil((async()=>{
  const target=new URL(self.registration.scope);target.hash=route.slice(1);
  const scopePath=new URL(self.registration.scope).pathname;
  const windows=await self.clients.matchAll({type:'window',includeUncontrolled:true});
  const client=windows.find(c=>{try{const u=new URL(c.url);return u.origin===target.origin&&u.pathname.startsWith(scopePath);}catch{return false;}});
  if(client){try{await client.navigate(target.href);}catch{}return client.focus();}
  return self.clients.openWindow(target.href);
 })());
});
