/* Reality System — service worker v9.1
   Оболочка отдаётся из кэша мгновенно (stale-while-revalidate), свежая версия подтягивается в фоне. */
const CACHE='reality-system-v9.9.9-p41';
const SHELL=['./','./index.html','./timer.html','./manifest.webmanifest','./icon-192.png','./icon-512.png','./maskable-512.png','./apple-touch-icon.png','./compass/index.html','./compass/compass.css','./compass/data.js','./compass/match.js','./compass/ptg.js','./compass/app.js','./compass/insights.js','./compass/dashboard.js','./compass/m-constitution.js','./compass/m-decisions.js','./compass/m-lessons.js','./compass/m-price.js','./compass/m-people.js','./compass/m-recap.js','./neuro/index.html','./neuro/neuro.css','./neuro/model.js','./neuro/link.js','./neuro/app.js'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>Promise.all(SHELL.map(u=>c.add(new Request(u,{cache:'reload'})).catch(()=>{})))).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil((async()=>{
  for(const k of await caches.keys())if(k!==CACHE)await caches.delete(k);
  if(self.registration.navigationPreload)try{await self.registration.navigationPreload.disable()}catch(_){}
  await self.clients.claim()})())});
const sig=r=>r?(r.headers.get('etag')||r.headers.get('last-modified')||r.headers.get('content-length')||''):'';
async function swr(e){
  const r=e.request,c=await caches.open(CACHE);
  const hit=await c.match(r,{ignoreSearch:true});
  const net=fetch(r,{cache:'no-cache'}).then(async res=>{
    if(res&&res.ok){
      const changed=hit&&sig(hit)&&sig(res)&&sig(hit)!==sig(res);
      await c.put(r,res.clone());
      if(changed&&r.mode==='navigate'){(await self.clients.matchAll({type:'window'})).forEach(cl=>cl.postMessage({type:'rs-updated'}))}
    }
    return res}).catch(()=>null);
  e.waitUntil(net);
  if(hit)return hit;
  return (await net)||(await c.match('./index.html'))||Response.error();
}
self.addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url);
  if(r.method!=='GET'||u.origin!==location.origin)return; // GitHub API, внешние картинки — только из сети
  e.respondWith(swr(e))});
self.addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil(clients.matchAll({type:'window'}).then(l=>l.length?l[0].focus():clients.openWindow('./index.html')))});
