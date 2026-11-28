// FotoPlaner 1.28 — fp-6-start.js
window.FP_PARTS=(window.FP_PARTS||[]).concat({f:'fp-6-start.js',v:'1.28'});
// ══ OKNA (zamiast systemowych alert/confirm) ═══════════════════════════════════
// Systemowe okienka na iPadzie/telefonie wyglądają topornie i potrafią się schować
// za aplikacją z ekranu początkowego. Te są w stylu aplikacji i działają wszędzie.
function _uiBox(msg,buttons){
  return new Promise(res=>{
    const ov=document.createElement('div');ov.className='ui-dlg-ov';
    ov.innerHTML=`<div class="ui-dlg" role="dialog" aria-modal="true"><div class="ui-dlg-msg"></div><div class="ui-dlg-btns"></div></div>`;
    ov.querySelector('.ui-dlg-msg').textContent=String(msg);
    const bx=ov.querySelector('.ui-dlg-btns');
    const done=v=>{ov.remove();document.removeEventListener('keydown',kd,true);res(v);};
    buttons.forEach(b=>{const el=document.createElement('button');el.className=b.primary?'btn-primary':'btn-ghost';el.textContent=b.label;el.onclick=()=>done(b.value);bx.appendChild(el);});
    const kd=e=>{ if(e.key==='Escape'){e.stopPropagation();e.preventDefault();done(buttons.find(b=>b.esc)?.value??false);}
                  else if(e.key==='Enter'){e.stopPropagation();e.preventDefault();done(buttons.find(b=>b.primary)?.value??true);} };
    document.addEventListener('keydown',kd,true);
    document.body.appendChild(ov);
    setTimeout(()=>ov.querySelector('.btn-primary')?.focus(),30);
  });
}
function uiConfirm(msg,o={}){
  const btns=[{label:o.cancel||'Anuluj',value:false,esc:true}];
  if(o.extra)btns.push({label:o.extra,value:'extra'});
  btns.push({label:o.ok||'OK',value:true,primary:true});
  return _uiBox(msg,btns);
}
function uiAlert(msg){ return _uiBox(msg,[{label:'OK',value:true,primary:true,esc:true}]); }

// ══ KOPIE ZAPASOWE NA DYSKU ════════════════════════════════════════════════════
// Raz dziennie pełna kopia (zlecenia, zadania, archiwum, oferty, umowy, ustawienia)
// jako osobny plik w ukrytym folderze aplikacji. Trzymamy 14 ostatnich.
const BACKUP_PREFIX='fotoplaner-backup-', BACKUP_KEEP=14;
function backupPayload(){
  return {zlecenia,cols,deleted:deletedIds,todos,todosDeleted,editArchive,trash,offers,fin:finData,...settingsPayload(),
    exported:new Date().toISOString(),savedBy:{id:deviceId(),name:deviceName()},backup:true,version:7};
}
async function listBackups(){
  const q=encodeURIComponent(`name contains '${BACKUP_PREFIX}'`);
  const r=await driveRequest(`https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=${q}&fields=files(id,name,size,modifiedTime)&pageSize=100`);
  const d=await r.json();
  return (d.files||[]).filter(f=>f.name.startsWith(BACKUP_PREFIX)).sort((a,b)=>b.name.localeCompare(a.name));
}
async function backupNow(suffix){
  const stamp=suffix?todayISO()+'-'+new Date().toTimeString().slice(0,5).replace(':','')+'-'+suffix:todayISO();
  return driveUploadJson(null,BACKUP_PREFIX+stamp+'.json',JSON.stringify(backupPayload()));
}
let _backupRunning=false;
async function backupDaily(){
  if(!gdriveToken||!navigator.onLine||_backupRunning)return;
  const day=todayISO();
  if(localStorage.getItem('foto_backup_day')===day)return;
  if(!zlecenia.length)return;
  _backupRunning=true;
  try{
    let list=await listBackups();
    if(!list.some(f=>f.name===BACKUP_PREFIX+day+'.json')){ await backupNow(); list=await listBackups(); }
    for(const f of list.slice(BACKUP_KEEP)){ try{await driveRequest(`https://www.googleapis.com/drive/v3/files/${f.id}`,{method:'DELETE'});}catch(e){} }
    localStorage.setItem('foto_backup_day',day);
  }catch(e){ console.warn('backup',e); }
  finally{_backupRunning=false;}
}
async function openBackups(){
  if(!navigator.onLine){uiAlert('Kopie zapasowe są na Dysku Google — potrzebny jest zasięg.');return;}
  if(!await ensureToken()){showConnectBanner(true);return;}
  let box=document.getElementById('modal-backups');
  if(!box){box=document.createElement('div');box.className='modal-overlay';box.id='modal-backups';
    box.innerHTML='<div class="modal" style="max-width:520px" id="modal-backups-body"></div>';document.body.appendChild(box);}
  const body=document.getElementById('modal-backups-body');
  body.innerHTML='<div class="modal-top"><div class="modal-title">🗂 Kopie zapasowe</div><button class="modal-close" onclick="document.getElementById(\'modal-backups\').classList.remove(\'open\')">✕</button></div><div class="of-hint">Wczytuję listę z Dysku…</div>';
  box.classList.add('open');
  try{
    const list=await listBackups();
    const row=f=>{
      const nm=f.name.slice(BACKUP_PREFIX.length).replace('.json','');
      const [y,m,d]=nm.slice(0,10).split('-');const extra=nm.slice(10).replace(/^-/,'');
      const kb=Math.round((+f.size||0)/1024);
      return `<div style="display:flex;align-items:center;gap:10px;background:var(--surface2);border-radius:8px;padding:8px 10px;margin-bottom:6px">
        <div style="flex:1"><div style="font-size:13px;font-weight:600">${d}.${m}.${y}${extra?` <span style="font-size:11px;color:var(--text3)">${esc(extra.replace(/^(\d\d)(\d\d)-/,'$1:$2 · ').replace('przed-przywroceniem','przed przywróceniem'))}</span>`:''}</div>
          <div style="font-size:11px;color:var(--text3)">${kb} KB</div></div>
        <button class="btn-ghost" style="font-size:11px;padding:4px 10px" onclick="restoreBackup('${f.id}','${d}.${m}.${y}')">↩ Przywróć</button></div>`;
    };
    body.innerHTML=`<div class="modal-top"><div class="modal-title">🗂 Kopie zapasowe</div><button class="modal-close" onclick="document.getElementById('modal-backups').classList.remove('open')">✕</button></div>
      <div class="of-hint" style="margin-bottom:10px">Aplikacja sama robi kopię raz dziennie (14 ostatnich dni). Przywrócenie zastępuje obecne dane stanem z wybranego dnia — przed tym robi kopię bieżącego stanu, więc zawsze można wrócić.</div>
      <div style="margin-bottom:10px"><button class="btn-ghost" style="font-size:12px;padding:6px 10px" onclick="backupManual()">＋ Zrób kopię teraz</button></div>
      ${list.length?list.map(row).join(''):'<div class="of-hint">Brak kopii — pierwsza powstanie automatycznie przy najbliższej synchronizacji.</div>'}`;
  }catch(e){ body.insertAdjacentHTML('beforeend',`<div style="color:var(--danger);font-size:12px">Błąd: ${esc(e.message)}</div>`); }
}
async function backupManual(){
  try{ showDriveToast('🗂 Robię kopię…'); await backupNow('reczna'); showDriveToast('✅ Kopia zapisana na Dysku'); openBackups(); }
  catch(e){ showDriveToast('Błąd kopii: '+e.message,true); }
}
async function restoreBackup(id,label){
  if(!await uiConfirm(`Przywrócić dane z kopii z ${label}?\n\nZlecenia, zadania, oferty i umowy wrócą do stanu z tego dnia.`))return;
  if(!await uiConfirm('NA PEWNO? Bieżący stan zostanie najpierw zapisany jako osobna kopia — w razie pomyłki przywrócisz go tak samo.'))return;
  try{
    showDriveToast('🗂 Zapisuję kopię bieżącego stanu…');
    await backupNow('przed-przywroceniem');
    const r=await driveRequest(`https://www.googleapis.com/drive/v3/files/${id}?alt=media`);
    const data=await r.json();
    if(!Array.isArray(data.zlecenia))throw new Error('Nieprawidłowy plik kopii');
    const now=Date.now();
    // przywrócone zlecenia muszą „wygrać" na innych urządzeniach: świeży znacznik czasu,
    // a te, które w międzyczasie skasowano (tombstone), wracają pod nowym id
    const del=new Set(deletedIds);
    zlecenia=data.zlecenia.map(z=>({...z,id:del.has(z.id)?uid():z.id,updatedAt:now}));
    if(data.cols){cols=data.cols;saveCols();}
    todos=(data.todos||[]).map(t=>({...t,updatedAt:now}));localStorage.setItem('foto_todos',JSON.stringify(todos));
    mergeEditArchive(data.editArchive||[]);mergeTrash(data.trash||[]);
    if(Array.isArray(data.offers)){
      const keep=new Set(data.offers.map(o=>o.id));
      offers.forEach(o=>{ if(!keep.has(o.id)&&!o.deleted){o.deleted=true;o.updatedAt=now;} });
      data.offers.forEach(o=>{ const x={...o,updatedAt:now}; const i=offers.findIndex(y=>y.id===o.id); if(i>=0)offers[i]=x; else offers.push(x); });
      saveOffersNow();
    }
    if(data.fin&&typeof data.fin==='object'){   // finanse z kopii: świeży znacznik, żeby wygrały na innych urządzeniach
      for(const sec of ['kpir','tax'])for(const y in (data.fin[sec]||{}))finData[sec][y]={...data.fin[sec][y],updatedAt:now};
      saveFin(false);
    }
    if(applySettings(data,true)) refreshAllDeadlines();
    syncSignatures();save();renderAll();
    if(document.getElementById('view-oferty')?.classList.contains('active'))renderOffers();
    await gdriveSave();await ofDriveSave();
    document.getElementById('modal-backups')?.classList.remove('open');
    showDriveToast(`✅ Przywrócono dane z ${label}`);
  }catch(e){ showDriveToast('Błąd przywracania: '+e.message,true); }
}

// ══ TRYB OFFLINE ═══════════════════════════════════════════════════════════════
// Aplikacja działa w pełni bez zasięgu: dane są w pamięci urządzenia, a pliki
// aplikacji (i biblioteki, czcionki, zdjęcia ofert) trzyma service worker (sw.js).
// Zmiany zrobione offline są oznaczone jako niewysłane i lecą na Dysk po powrocie sieci.
function showOfflineBar(show){
  let b=document.getElementById('offline-bar');
  if(!show){ if(b)b.remove(); return; }
  if(b)return;
  b=document.createElement('div');b.id='offline-bar';
  b.style.cssText='position:fixed;left:50%;bottom:14px;transform:translateX(-50%);z-index:9000;background:#2a2410;border:1px solid var(--warn);color:#ffd88a;border-radius:10px;padding:8px 14px;font-size:12.5px;box-shadow:0 6px 24px #0008;max-width:calc(100% - 24px);text-align:center;pointer-events:none';
  b.textContent='📴 Tryb offline — pracujesz na danych z tego urządzenia. Zmiany wyślą się na Dysk po powrocie zasięgu.';
  document.body.appendChild(b);
}
function registerSW(){
  if(!('serviceWorker' in navigator))return;
  if(!(location.protocol==='https:'||location.hostname==='localhost'||location.hostname==='127.0.0.1'))return;
  navigator.serviceWorker.register('sw.js').then(reg=>{
    // nowa wersja aplikacji pobrana w tle → przy następnym otwarciu startuje już nowa
    reg.addEventListener('updatefound',()=>{
      const w=reg.installing;if(!w)return;
      w.addEventListener('statechange',()=>{ if(w.state==='installed'&&navigator.serviceWorker.controller)
        showDriveToast('⬆ Pobrano nową wersję aplikacji — zamknij i otwórz ją ponownie'); });
    });
  }).catch(e=>console.warn('SW:',e&&e.message));
}
// Cache zdjęć z Dysku (oferty/umowy) — żeby były widoczne i eksportowalne offline
const OF_IMG_CACHE='fotoplaner-zdjecia';
async function ofImgCacheGet(id){
  try{ if(!('caches' in window))return null; const c=await caches.open(OF_IMG_CACHE); const r=await c.match('img/'+id); return r?await r.blob():null; }catch(e){return null;}
}
async function ofImgCachePut(id,blob){
  try{ if(!('caches' in window))return; const c=await caches.open(OF_IMG_CACHE); await c.put('img/'+id,new Response(blob,{headers:{'Content-Type':blob.type||'image/jpeg'}})); }catch(e){}
}
function updateOnlineState(){
  if(navigator.onLine){ showOfflineBar(false); }
  else { showOfflineBar(true); showConnectBanner(false); }
  updateDriveBtn();
}
window.addEventListener('offline',updateOnlineState);
window.addEventListener('online',()=>{
  updateOnlineState();
  // sieć wróciła: połącz się (jeśli trzeba) i zsynchronizuj — najpierw pobierz, potem wyślij
  setTimeout(()=>{
    if(gdriveToken&&Date.now()<tokenExpiresAt) gdriveAutoSync({quiet:true});
    else driveStartup();
  },1500);
});

// ══ INIT ═══════════════════════════════════════════════════════════════════
loadData();
const _rn=refreshAllDeadlines();   // wyrównaj „zamrożone" terminy do aktualnych ustawień
if(_rn) save();
archiveEditStats(zlecenia);   // domknij historię obróbki dla danych sprzed tej wersji
syncSignatures();   // punkt odniesienia dla wykrywania zmian w tej sesji
initCal();
initPWA();
updateDriveBtn();updateTrashBtn();
if(typeof Notification!=='undefined'&&Notification.permission==='granted')fireNotifications();
// Auto-reconnect Drive silently (no popup) if user already authorized before
registerSW();
function driveStartup(){
  if(!GDRIVE_CLIENT_ID)return;
  if(!navigator.onLine){ updateOnlineState(); return; }   // offline: nie próbuj logować, działaj lokalnie
  silentStart=true;
  loadGIS().then(()=>{
    initGIS();
    if(tokenClient)tokenClient.requestAccessToken({prompt:'',...(googleHint()?{login_hint:googleHint()}:{})});
    // ciche logowanie nie przeszło → przypomnienie z przyciskiem „Połącz" (kliknięcie = okienko nie jest blokowane)
    setTimeout(()=>{
      silentStart=false;
      updateDriveBtn();
      if(!gdriveToken)showConnectBanner(true);
    },6000);
  }).catch(()=>{silentStart=false;showConnectBanner(true);});
}
driveStartup();
if(!navigator.onLine)updateOnlineState();
