// FotoPlaner — service worker (praca offline). Wersja 1.22
// Pliki aplikacji: najpierw sieć (żeby od razu dostać nowe wersje), przy braku
// zasięgu lub słabym sygnale (3 s) — kopia z pamięci. Biblioteki i czcionki:
// z pamięci, a w tle odświeżane. Google (logowanie, Dysk, Kalendarz) — zawsze sieć.
const VER='1.22';
const APP_CACHE='fotoplaner-app-'+VER;
const LIB_CACHE='fotoplaner-lib';
const APP_FILES=['./', 'fotograf-planer.html', 'fp-style.css', 'fp-1-dane.js', 'fp-2-widoki.js', 'fp-3-zlecenia.js', 'fp-4-sync.js', 'fp-5-oferty.js', 'fp-6-start.js', 'fp-1-dane.js?v=1.22', 'fp-2-widoki.js?v=1.22', 'fp-3-zlecenia.js?v=1.22', 'fp-4-sync.js?v=1.22', 'fp-5-oferty.js?v=1.22', 'fp-6-start.js?v=1.22', 'fp-style.css?v=1.22'];
const LIBS=[
  'https://cdnjs.cloudflare.com/ajax/libs/Chart.js/4.4.0/chart.umd.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js',
  'https://fonts.googleapis.com/css2?family=Open+Sans:ital,wght@0,400;0,600;0,700;0,800;1,400&family=Montserrat:wght@400;700;800&family=Tenor+Sans&display=swap'
];
self.addEventListener('install',e=>{
  e.waitUntil((async()=>{
    const c=await caches.open(APP_CACHE);
    await Promise.all(APP_FILES.map(u=>c.add(new Request(u,{cache:'reload'})).catch(()=>{})));
    const l=await caches.open(LIB_CACHE);
    await Promise.all(LIBS.map(async u=>{
      try{
        if(await l.match(u))return;
        const r=await fetch(u,{mode:'cors'});if(!r.ok)return;
        await l.put(u,r.clone());
        if(u.includes('fonts.googleapis.com')){      // pobierz też pliki czcionek z arkusza
          const css=await r.text();
          const urls=[...css.matchAll(/url\((https:[^)]+)\)/g)].map(m=>m[1]);
          await Promise.all(urls.map(f=>fetch(f,{mode:'cors'}).then(x=>x.ok&&l.put(f,x)).catch(()=>{})));
        }
      }catch(err){}
    }));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate',e=>{
  e.waitUntil((async()=>{
    for(const k of await caches.keys()) if(k.startsWith('fotoplaner-app-')&&k!==APP_CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});
function isGoogleApi(u){ return /(^|\.)googleapis\.com$/.test(u.hostname)&&!u.hostname.startsWith('fonts.') || /accounts\.google\.com|google\.com$/.test(u.hostname); }
self.addEventListener('fetch',e=>{
  const req=e.request; if(req.method!=='GET')return;
  const u=new URL(req.url);
  if(u.origin===self.location.origin){ e.respondWith(appFile(req)); return; }
  if(u.hostname==='cdnjs.cloudflare.com'||u.hostname==='fonts.googleapis.com'||u.hostname==='fonts.gstatic.com'){ e.respondWith(lib(req)); return; }
  // Google API/logowanie i wszystko inne — bez udziału service workera
});
async function appFile(req){
  const c=await caches.open(APP_CACHE);
  try{
    const net=await Promise.race([fetch(req),new Promise((_,rej)=>setTimeout(()=>rej(new Error('timeout')),3000))]);
    if(net&&net.ok){ c.put(req,net.clone()).catch(()=>{}); return net; }
    throw new Error('http '+(net&&net.status));
  }catch(err){
    const hit=await c.match(req,{ignoreSearch:true})||await caches.match(req,{ignoreSearch:true});
    if(hit)return hit;
    if(req.mode==='navigate'){ const app=await c.match('fotograf-planer.html',{ignoreSearch:true}); if(app)return app; }
    return new Response('Offline — brak kopii tego pliku',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}});
  }
}
async function lib(req){
  const l=await caches.open(LIB_CACHE);
  const hit=await l.match(req,{ignoreVary:true});
  const refresh=fetch(req).then(r=>{ if(r&&(r.ok||r.type==='opaque'))l.put(req,r.clone()); return r; }).catch(()=>null);
  return hit||await refresh||new Response('',{status:504});
}
