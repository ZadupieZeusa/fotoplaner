// FotoPlaner 1.27 — fp-4-sync.js
window.FP_PARTS=(window.FP_PARTS||[]).concat({f:'fp-4-sync.js',v:'1.27'});
// ══ GOOGLE DRIVE SYNC (#18) ════════════════════════════════════════════════
let gdriveToken=null,gdriveFileId=null,tokenClient=null,pendingDriveAction=null;
let tokenExpiresAt=0,tokenResolve=null,tokenRefreshInFlight=null,silentStart=false;
const HARDCODED_CLIENT_ID='298351769527-fdtj2ij6f6s657ju43i9aka4bipb68cs.apps.googleusercontent.com';
let GDRIVE_CLIENT_ID=HARDCODED_CLIENT_ID||localStorage.getItem('foto_gdrive_client_id');
const GDRIVE_SCOPE='https://www.googleapis.com/auth/drive.appdata https://www.googleapis.com/auth/calendar.events';
const GDRIVE_FNAME='fotoplaner-sync.json';
let autoSyncTimer=null;
// Lista usuniętych zleceń (tombstones) — żeby skasowane nie wracały przy scalaniu z Drive
let deletedIds=[];
try{deletedIds=JSON.parse(localStorage.getItem('foto_deleted')||'[]');}catch(e){deletedIds=[];}
function markDeleted(ids){deletedIds=[...new Set([...deletedIds,...ids])].slice(-5000);localStorage.setItem('foto_deleted',JSON.stringify(deletedIds));}

function toggleDriveMenu(){const m=document.getElementById('drive-menu');m.style.display=m.style.display==='none'?'':'none';}
function hideDriveMenu(){const m=document.getElementById('drive-menu');if(m)m.style.display='none';}

window.addEventListener('resize',()=>{clearTimeout(window._dbT);window._dbT=setTimeout(()=>{try{updateDriveBtn();}catch(e){}},150);});
function updateDriveBtn(){
  const btn=document.getElementById('drive-btn');if(!btn)return;
  // w trakcie cichego logowania przy starcie nie strasz użytkownika czerwonym „offline"
  const dirty=(typeof syncDirty!=='undefined')&&syncDirty&&!silentStart;
  const narrow=window.innerWidth<=1300;
  if(!navigator.onLine){ btn.textContent=narrow?'📴':(dirty?'📴 Offline ●':'📴 Offline'); btn.style.color='var(--warn)';btn.style.borderColor='var(--warn)';
    btn.title='Brak zasięgu — dane z tego urządzenia; zmiany wyślą się po powrocie sieci'; return; }
  btn.textContent=narrow
    ? (gdriveToken?(dirty?'☁ ●':'☁ ✓'):(dirty?'☁ ⚠':'☁ Połącz'))
    : (gdriveToken?(dirty?'☁ Drive ● …':'☁ Drive + 📅 ✓'):(dirty?'☁ Drive ● offline':'☁ Drive'));
  const col=gdriveToken?(dirty?'var(--urodziny)':'var(--sesja)'):(dirty?'var(--danger)':'');
  btn.style.color=col;
  btn.style.borderColor=col;
  btn.title=gdriveToken
    ? (dirty?'Są zmiany jeszcze niewysłane na Drive':'Połączono z Google Drive i Kalendarzem')
    : (dirty?'UWAGA: są niezapisane zmiany, brak połączenia z Drive — kliknij i zaloguj się':'Kliknij aby połączyć z Google Drive');
}

function showSyncStatus(){
  const last=localStorage.getItem('foto_last_sync');
  uiAlert(
    'STATUS SYNCHRONIZACJI\n\n'+
    'Połączenie z Google: '+(gdriveToken?'✅ aktywne':'❌ brak (dane tylko na tym urządzeniu)')+'\n'+
    'Niewysłane zmiany: '+(syncDirty?'⚠ TAK':'✅ nie')+'\n'+
    'Ostatni udany zapis na Drive: '+(last?new Date(Number(last)).toLocaleString('pl'):'nigdy')+'\n\n'+
    'Zleceń lokalnie: '+zlecenia.length+'\n'+
    'Zadań na liście: '+todos.length+'\n'+
    'Historia obróbki (archiwum): '+editArchive.length+' wpisów\n\n'+
    (syncDirty?'Kliknij „⬆ Zapisz na Drive" aby wysłać zmiany teraz.':'Wszystko wysłane.')
  );
}

function showDriveToast(msg,err=false){
  let t=document.getElementById('drive-toast');
  if(!t){t=document.createElement('div');t.id='drive-toast';
    t.style.cssText='position:fixed;bottom:80px;left:50%;transform:translateX(-50%);background:var(--surface);border:1px solid var(--border2);border-radius:9px;padding:9px 18px;font-size:13px;z-index:9999;transition:opacity .4s;white-space:nowrap;pointer-events:none';
    document.body.appendChild(t);}
  t.textContent=msg;t.style.borderColor=err?'var(--danger)':'var(--wesele)';t.style.opacity='1';
  clearTimeout(t._to);t._to=setTimeout(()=>t.style.opacity='0',3500);
}

// Urządzenie — żeby wiedzieć, kto zrobił ostatni zapis na Drive.
function deviceId(){
  let id=localStorage.getItem('foto_device_id');
  if(!id){id='dev_'+uid();localStorage.setItem('foto_device_id',id);}
  return id;
}
function deviceName(){
  const ua=navigator.userAgent||'';
  const ipad=/iPad/.test(ua)||(/Macintosh/.test(ua)&&navigator.maxTouchPoints>1);
  const dev=ipad?'iPad':/iPhone/.test(ua)?'iPhone':/Android/.test(ua)?'Android':/Macintosh/.test(ua)?'Mac':/Windows/.test(ua)?'Windows':'Komputer';
  const br=/CriOS|Chrome\//.test(ua)&&!/Edg/.test(ua)?'Chrome':/Edg/.test(ua)?'Edge':/Firefox|FxiOS/.test(ua)?'Firefox':/Safari/.test(ua)?'Safari':'';
  return dev+(br?' · '+br:'');
}
function googleHint(){ return localStorage.getItem('foto_google_email')||''; }
async function rememberGoogleAccount(){
  try{
    const r=await driveRequest('https://www.googleapis.com/drive/v3/about?fields=user(emailAddress)');
    const d=await r.json();
    const mail=d?.user?.emailAddress;
    if(mail&&mail!==googleHint()){localStorage.setItem('foto_google_email',mail);tokenClient=null;initGIS();}
  }catch(e){}
}
// Pasek-przypomnienie, gdy ciche logowanie nie przeszło (np. Safari blokuje okienko bez kliknięcia).
function showConnectBanner(show){
  let b=document.getElementById('gconnect-banner');
  if(!show){if(b)b.remove();return;}
  if(!navigator.onLine){ if(b)b.remove(); showOfflineBar(true); return; }   // bez zasięgu nie ma sensu „Połącz"
  if(b)return;
  b=document.createElement('div');b.id='gconnect-banner';
  b.style.cssText='position:fixed;top:calc(var(--top-gap) + 56px);left:50%;transform:translateX(-50%);z-index:9000;background:var(--surface);border:1px solid var(--urodziny);border-radius:10px;padding:8px 10px 8px 14px;display:flex;align-items:center;gap:10px;font-size:13px;box-shadow:0 6px 24px #0008;max-width:calc(100% - 24px)';
  const mail=googleHint();
  b.innerHTML=`<span>☁ Nie połączono z Google${mail?' ('+esc(mail)+')':''} — dane mogą być nieaktualne</span>
    <button class="btn-sm" style="background:var(--sesja);color:#0d0d0d;border:none;font-weight:800" onclick="showConnectBanner(false);gdriveConnect()">Połącz</button>
    <button class="btn-sm" style="border:none;background:none" onclick="showConnectBanner(false)" title="Ukryj">✕</button>`;
  document.body.appendChild(b);
}

function initGIS(){
  if(!window.google||!GDRIVE_CLIENT_ID)return;
  tokenClient=google.accounts.oauth2.initTokenClient({
    client_id:GDRIVE_CLIENT_ID,scope:GDRIVE_SCOPE,
    ...(googleHint()?{login_hint:googleHint()}:{}),
    callback:async(r)=>{
      const resolver=tokenResolve; tokenResolve=null;
      if(r.error){
        gdriveToken=null;updateDriveBtn();
        if(resolver){resolver(false);return;}
        if(!silentStart)showDriveToast('Błąd logowania: '+r.error,true);
        silentStart=false;
        return;
      }
      gdriveToken=r.access_token;
      // token GIS żyje ~1h; odświeżamy 2 min przed końcem, zanim poleci 401
      tokenExpiresAt=Date.now()+((Number(r.expires_in)||3600)-120)*1000;
      updateDriveBtn();showConnectBanner(false);
      if(!googleHint())setTimeout(rememberGoogleAccount,0);   // zapamiętaj konto → następnym razem bez wybierania
      if(resolver){resolver(true);return;}
      if(!silentStart)showDriveToast('✅ Połączono z Google Drive');
      silentStart=false;
      const action=pendingDriveAction;pendingDriveAction=null;
      if(action==='load') await gdriveLoad();
      else if(action==='save') await gdriveSave();
      else await gdriveAutoSync();
    }
  });
}

// Zapewnia ważny token — po cichu, bez okienka, jeśli użytkownik już się kiedyś zalogował.
async function ensureToken(){
  if(gdriveToken && (!tokenExpiresAt || Date.now()<tokenExpiresAt)) return true;
  if(tokenExpiresAt && Date.now()>=tokenExpiresAt) gdriveToken=null;
  if(gdriveToken) return true;
  if(!GDRIVE_CLIENT_ID) return false;
  if(tokenRefreshInFlight) return tokenRefreshInFlight;
  tokenRefreshInFlight=(async()=>{
    try{
      if(!tokenClient){ await loadGIS(); initGIS(); }
      if(!tokenClient) return false;
      return await new Promise(res=>{
        let settled=false;
        tokenResolve=(ok)=>{ if(settled)return; settled=true; res(ok); };
        setTimeout(()=>{ if(!settled){settled=true;tokenResolve=null;res(false);} },10000);
        try{ tokenClient.requestAccessToken({prompt:'',...(googleHint()?{login_hint:googleHint()}:{})}); }
        catch(e){ if(!settled){settled=true;tokenResolve=null;res(false);} }
      });
    }catch(e){ return false; }
    finally{ setTimeout(()=>{tokenRefreshInFlight=null;},0); }
  })();
  return tokenRefreshInFlight;
}

async function loadGIS(){
  return new Promise((res,rej)=>{
    if(window.google){res();return;}
    const s=document.createElement('script');
    s.src='https://accounts.google.com/gsi/client';
    s.onload=res;s.onerror=()=>{s.remove();rej(new Error('Brak połączenia z Google'));};
    document.head.appendChild(s);
  });
}

async function gdriveConnect(){
  if(location.protocol==='file:'){
    uiAlert('⚠ Synchronizacja Drive wymaga HTTPS.\n\nOpcje:\n1. GitHub Pages (bezpłatnie) — wgraj plik HTML, włącz Pages\n2. Lokalny serwer: python3 -m http.server 8000\n   potem otwórz: http://localhost:8000/fotograf-planer.html');
    return false;
  }
  if(!GDRIVE_CLIENT_ID){
    const id=prompt('Wklej Google OAuth Client ID:\n\nJak uzyskać (bezpłatnie):\n1. Wejdź na console.cloud.google.com\n2. Utwórz projekt\n3. APIs & Services → Credentials\n4. Create credentials → OAuth 2.0 Client ID\n5. App type: Web application\n6. Authorized origins: '+location.origin+'\n7. Skopiuj Client ID');
    if(!id)return false;
    GDRIVE_CLIENT_ID=id.trim();localStorage.setItem('foto_gdrive_client_id',GDRIVE_CLIENT_ID);
  }
  try{
    await loadGIS();initGIS();
    if(!tokenClient){showDriveToast('Błąd inicjalizacji GIS',true);return false;}
    tokenClient.requestAccessToken(googleHint()?{prompt:'',login_hint:googleHint()}:{});return true;
  }catch(e){showDriveToast('Błąd ładowania GIS: '+e.message,true);return false;}
}

async function driveRequest(url,opts={},allowRetry=true){
  if(!await ensureToken())throw new Error('Brak połączenia z kontem Google');
  const o={...opts,headers:{...(opts.headers||{}),Authorization:'Bearer '+gdriveToken}};
  const r=await fetch(url,o);
  if(r.status===401){
    gdriveToken=null;tokenExpiresAt=0;updateDriveBtn();
    if(allowRetry&&await ensureToken())return driveRequest(url,opts,false);
    throw new Error('Sesja Google wygasła — kliknij ☁ Drive i zaloguj się');
  }
  return r;
}

async function findDriveFile(){
  if(gdriveFileId)return gdriveFileId;
  const r=await driveRequest(`https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=name%3D%22${GDRIVE_FNAME}%22&fields=files(id,name)`);
  const d=await r.json();
  gdriveFileId=d.files?.[0]?.id||null;
  return gdriveFileId;
}

async function gdriveSave(){
  if(!gdriveToken){pendingDriveAction='save';const ok=await gdriveConnect();if(!ok||!gdriveToken)return;return;}
  // Zabezpieczenie: nie nadpisuj Drive pustą listą
  if(zlecenia.length===0){
    if(!await uiConfirm('Lokalnie nie ma żadnych zleceń.\nCzy na pewno chcesz nadpisać Drive pustymi danymi?'))return;
  }
  if(!navigator.onLine){ markDirty(); updateOnlineState(); return; }   // offline: zapis po powrocie sieci
  showDriveToast('☁ Zapisuję na Drive...');
  try{
    await findDriveFile();
    const savedAt=Date.now();
    const content=JSON.stringify({zlecenia,cols,deleted:deletedIds,todos,todosDeleted,editArchive,trash,fin:finData,...settingsPayload(),exported:new Date(savedAt).toISOString(),savedAt,savedBy:{id:deviceId(),name:deviceName()},version:7},null,2);
    const bnd='---fotoplaner---boundary---';
    const method=gdriveFileId?'PATCH':'POST';
    const metaObj=gdriveFileId?{name:GDRIVE_FNAME}:{name:GDRIVE_FNAME,parents:['appDataFolder']};
    const meta=JSON.stringify(metaObj);
    const body=`--${bnd}\r\nContent-Type: application/json\r\n\r\n${meta}\r\n--${bnd}\r\nContent-Type: application/json\r\n\r\n${content}\r\n--${bnd}--`;
    const url=gdriveFileId
      ?`https://www.googleapis.com/upload/drive/v3/files/${gdriveFileId}?uploadType=multipart`
      :'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart';
    const r=await driveRequest(url,{method,headers:{'Content-Type':'multipart/related; boundary='+bnd},body});
    const json=await r.json();
    if(json.id){
      gdriveFileId=json.id;
      localStorage.setItem('foto_last_sync',String(Date.now()));
      localStorage.setItem('foto_known_drive_at',String(savedAt));   // ta wersja na Drive jest nasza
      clearDirty();
      showDriveToast('☁ Zapisano na Drive! ('+new Date().toLocaleTimeString('pl')+')');
      if(ofDriveDirty()){clearTimeout(_ofDriveT);ofDriveSave();}
    }
    else throw new Error(json.error?.message||JSON.stringify(json));
  }catch(e){
    // zmiany zostają oznaczone jako niewysłane → zapis ponowi się przy starcie i przy kolejnej edycji
    markDirty();
    showDriveToast('Błąd zapisu: '+e.message,true);
  }
}

// Odzyskiwanie historii obróbki ze starszych wersji pliku na Drive.
// Nie rusza bieżących zleceń — wyciąga wyłącznie statystykę (data sesji + data
// zakończenia obróbki) zleceń, które zostały już usunięte lokalnie.
function absorbSnapshot(data){
  const before=editArchive.length;
  mergeEditArchive(data.editArchive||[]);
  archiveEditStats(data.zlecenia||[]);
  return editArchive.length-before;
}

async function gdriveRecoverHistory(){
  if(!await ensureToken()){showDriveToast('Najpierw zaloguj się do Drive.',true);return;}
  showDriveToast('⏪ Szukam starszych wersji pliku na Drive...');
  try{
    const fid=await findDriveFile();
    if(!fid){showDriveToast('Brak pliku na Drive.',true);return;}
    const r=await driveRequest(`https://www.googleapis.com/drive/v3/files/${fid}/revisions?fields=revisions(id,modifiedTime)&pageSize=1000`);
    const d=await r.json();
    const revs=(d.revisions||[]).slice().reverse();   // od najnowszej
    if(!revs.length){showDriveToast('Google Drive nie przechowuje starszych wersji tego pliku.',true);return;}
    const limit=Math.min(revs.length,40);
    let added=0,scanned=0;
    for(let i=0;i<limit;i++){
      showDriveToast(`⏪ Przeglądam wersję ${i+1}/${limit}...`);
      try{
        const rr=await driveRequest(`https://www.googleapis.com/drive/v3/files/${fid}/revisions/${revs[i].id}?alt=media`);
        const snap=await rr.json();
        scanned++;
        added+=absorbSnapshot(snap);
      }catch(e){}
    }
    renderAll();
    if(document.getElementById('view-timeline')?.classList.contains('active'))renderTimeline();
    if(added){
      markDirty();
      await gdriveSave();
      uiAlert(`Odzyskano ${added} zleceń do historii „Czas obróbki".\nPrzejrzano wersji pliku: ${scanned}.`);
    } else {
      uiAlert(`Przejrzano ${scanned} wersji pliku — nic nowego do odzyskania.\n\nJeśli usunięcie było dawno, Google mogło już skasować starsze wersje. Sprawdź jeszcze:\n• drugie urządzenie, które nie synchronizowało się po usunięciu,\n• plik fotoplaner-*.json z eksportu (folder Pobrane).`);
    }
  }catch(e){showDriveToast('Błąd odzyskiwania: '+e.message,true);}
}

async function gdriveLoad(){
  if(!gdriveToken){pendingDriveAction='load';const ok=await gdriveConnect();if(!ok||!gdriveToken)return;return;}
  showDriveToast('☁ Szukam pliku na Drive...');
  try{
    const fid=await findDriveFile();
    if(!fid){showDriveToast('Brak pliku na Drive — najpierw zapisz dane.');return;}
    const r=await driveRequest(`https://www.googleapis.com/drive/v3/files/${fid}?alt=media`);
    const data=await r.json();
    const driveZ=data.zlecenia||[];
    if(!driveZ.length){showDriveToast('Brak zleceń w pliku Drive.');return;}
    markDeleted(data.deleted||[]);
    const delSet=new Set(deletedIds);
    const localClean=zlecenia.filter(z=>!delSet.has(z.id));
    const {list,added,updated}=mergeByNewest(localClean,driveZ,delSet);
    const exportDate=data.exported?new Date(data.exported).toLocaleString('pl'):'nieznana data';
    const msg=`Drive: ${driveZ.length} zleceń (${exportDate})\nLokalnie: ${zlecenia.length} zleceń\n\nNowe do dodania: ${added}\nDo zaktualizowania: ${updated}\n\n„Scal" = najnowsza wersja każdego zlecenia wygrywa\n„Zastąp wszystko" = dane z Drive zamiast lokalnych`;
    const doMerge=await uiConfirm(msg,{ok:'Scal',cancel:'Zastąp wszystko'});
    if(doMerge){
      if(!added&&!updated){showDriveToast('Wszystko już aktualne.');return;}
      zlecenia=list;syncSignatures();
    } else {
      if(!await uiConfirm(`Zastąpić ${zlecenia.length} lokalnych zleceń → ${driveZ.length} z Drive?\nTej operacji nie można cofnąć.`))return;
      zlecenia=driveZ;syncSignatures();if(data.cols)cols=data.cols;saveCols();
      deletedIds=deletedIds.filter(id=>!driveZ.some(z=>z.id===id));localStorage.setItem('foto_deleted',JSON.stringify(deletedIds));
    }
    // lista zadań — zawsze scalamy (odhaczone zostają odhaczone dzięki tombstone'om)
    markTodoDeleted(data.todosDeleted||[]);
    todos=mergeTodosByNewest(todos,data.todos||[],new Set(todosDeleted)).list;
    localStorage.setItem('foto_todos',JSON.stringify(todos));
    mergeEditArchive(data.editArchive||[]);   // historia obróbki — zawsze suma zbiorów
    mergeTrash(data.trash||[]);mergeOffers(data.offers||[]);mergeFin(data.fin);
    if(applySettings(data,!doMerge)) refreshAllDeadlines();   // ustawienia: nowsze wygrywają
    migratePackageFormat();migrateDropRedundantTasks();migrateAddons();
    save();renderAll();
    showDriveToast(doMerge?`☁ Scalono! +${added} nowych, ${updated} zaktualizowanych.`:`☁ Wczytano z Drive! (${zlecenia.length} zleceń)`);
  }catch(e){showDriveToast('Błąd odczytu: '+e.message,true);}
}

// Cicha synchronizacja przy starcie: najpierw wczytaj i scal dane z Drive, dopiero potem zapisz.
// Naprawia błąd nadpisywania Drive starą lokalną kopią z innego urządzenia.
let lastAutoSync=0,autoSyncRunning=false;
async function gdriveAutoSync(opts={}){
  if(autoSyncRunning)return;
  if(!navigator.onLine){ updateOnlineState(); return; }
  if(!await ensureToken()){ if(!opts.quiet)showConnectBanner(true); return; }
  autoSyncRunning=true;lastAutoSync=Date.now();
  try{
    const fid=await findDriveFile();
    if(!fid){if(zlecenia.length>0)await gdriveSave();await ofDriveSync();backupDaily();return;}
    const r=await driveRequest(`https://www.googleapis.com/drive/v3/files/${fid}?alt=media`);
    const data=await r.json();
    const remoteAt=Number(data.savedAt||Date.parse(data.exported||'')||0);
    const knownAt=Number(localStorage.getItem('foto_known_drive_at')||0);
    const fromMe=data.savedBy?.id===deviceId();
    // Na Drive leży dokładnie ta wersja, którą to urządzenie zapisało/pobrało — nic do pobrania.
    if(remoteAt&&remoteAt===knownAt){
      if(syncDirty)await gdriveSave();
      else if(!opts.quiet)showDriveToast('✓ Dane aktualne'+(fromMe?' — ostatni zapis z tego urządzenia':''));
      await ofDriveSync();backupDaily();
      return;
    }
    const driveZ=data.zlecenia||[];
    markDeleted(data.deleted||[]);
    const delSet=new Set(deletedIds);
    const before=zlecenia.length;
    const localClean=zlecenia.filter(z=>!delSet.has(z.id));
    const removed=before-localClean.length;
    // czy lokalnie jest coś, czego Drive nie ma (nowsze/brakujące) → po scaleniu trzeba zapisać
    const driveMap={};driveZ.forEach(z=>driveMap[z.id]=z);
    const ahead=localClean.filter(z=>!driveMap[z.id]||(z.updatedAt||0)>(driveMap[z.id].updatedAt||0)).length;
    const {list,added,updated}=mergeByNewest(localClean,driveZ,delSet);
    zlecenia=list;
    migratePackageFormat();migrateDropRedundantTasks();migrateAddons();
    syncSignatures();
    localStorage.setItem('foto_v4',JSON.stringify(zlecenia));
    if(data.cols&&!localStorage.getItem('foto_cols')){cols=data.cols;saveCols();}
    markTodoDeleted(data.todosDeleted||[]);
    const tm=mergeTodosByNewest(todos,data.todos||[],new Set(todosDeleted));
    todos=tm.list;
    localStorage.setItem('foto_todos',JSON.stringify(todos));
    mergeEditArchive(data.editArchive||[]);
    const trashAhead=trash.some(t=>{const r=(data.trash||[]).find(x=>x.id===t.id);return !r||trashStamp(t)>trashStamp(r);});
    mergeTrash(data.trash||[]);
    const finM=mergeFin(data.fin);
    const offersAheadFlag=finM.ahead;            // (oferty mają własny plik — patrz ofDriveSync(); tu: finanse)               // oferty mają własny plik — patrz ofDriveSync()
    if(Array.isArray(data.offers)&&data.offers.length)mergeOffers(data.offers);   // stare wersje aplikacji
    const localSettingsNewer=Number(settingsAt||0)>Number(data.settingsAt||0);
    const ustZmienione=applySettings(data);
    if(ustZmienione) refreshAllDeadlines();
    localStorage.setItem('foto_known_drive_at',String(remoteAt));
    renderAll();
    if(zlecenia.length>0&&(syncDirty||ahead||trashAhead||offersAheadFlag||localSettingsNewer||(todos.length!==(data.todos||[]).length)))await gdriveSave();
    const kto=data.savedBy?.name&&!fromMe?` z: ${data.savedBy.name}`:'';
    const kiedy=remoteAt?' ('+new Date(remoteAt).toLocaleString('pl',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})+')':'';
    if(added||updated||removed||tm.added||ustZmienione||finM.changed)
      showDriveToast(`⬇ Pobrano zmiany${kto}${kiedy}:${added?' +'+added+' nowych':''}${updated?' '+updated+' zaktualizowanych':''}${removed?' '+removed+' usuniętych':''}${tm.added?' +'+tm.added+' zadań':''}${ustZmienione?' ustawienia':''}${finM.changed?' finanse':''}`);
    else if(!opts.quiet) showDriveToast('✓ Dane aktualne');
    const lastRec=Number(localStorage.getItem('foto_gcal_check')||0);
    if(Date.now()-lastRec>20*3600*1000){
      localStorage.setItem('foto_gcal_check',String(Date.now()));
      gcalReconcile(true);
    }
    await ofDriveSync();
    backupDaily();
  }catch(e){showDriveToast('Błąd synchronizacji: '+e.message,true);}
  finally{autoSyncRunning=false;}
}
// Powrót do aplikacji (np. iPad z tła) i co 5 minut — dociągnij zmiany z innego urządzenia.
document.addEventListener('visibilitychange',()=>{
  if(document.visibilityState==='visible'&&gdriveToken&&Date.now()-lastAutoSync>60000)gdriveAutoSync({quiet:true});
});
setInterval(()=>{ if(document.visibilityState==='visible'&&gdriveToken&&Date.now()-lastAutoSync>290000)gdriveAutoSync({quiet:true}); },60000);

function gdriveSetup(){
  const id=prompt('Obecny Client ID:\n'+(GDRIVE_CLIENT_ID||'brak')+'\n\nWklej nowy Client ID, wpisz RESET aby przywrócić domyślny (puste = zachowaj):');
  if(id===null)return;
  const v=id.trim();if(!v)return;
  if(v.toUpperCase()==='RESET'){GDRIVE_CLIENT_ID=HARDCODED_CLIENT_ID;localStorage.removeItem('foto_gdrive_client_id');}
  else{GDRIVE_CLIENT_ID=v;localStorage.setItem('foto_gdrive_client_id',GDRIVE_CLIENT_ID);}
  gdriveToken=null;gdriveFileId=null;tokenClient=null;updateDriveBtn();
  showDriveToast('Client ID zapisany. Kliknij Zapisz/Wczytaj aby się zalogować.');
}

function gdriveDisconnect(){
  gdriveToken=null;gdriveFileId=null;tokenClient=null;
  localStorage.removeItem('foto_google_email');   // następne połączenie pozwoli wybrać inne konto
  updateDriveBtn();showDriveToast('Odłączono od Google Drive');
}

// ══ GOOGLE CALENDAR SYNC ════════════════════════════════════════════════════
const GCAL_API='https://www.googleapis.com/calendar/v3/calendars/primary/events';

function gcalEventBody(z){
  const cat=CATS[z.cat]||{};
  // Sesja dodatkowa — osobne, samodzielne wydarzenie. Bez terminu oddania,
  // bez finansów; ma być czytelną pozycją w kalendarzu.
  if(z._session){
    const b={summary:`${z._sessionIcon||'📸'} ${z.name}`};
    if(z._sessionDesc)b.description=z._sessionDesc;
    if(z.id)b.extendedProperties={private:{fpid:z.id}};
    if(z.date){ b.start={date:z.date}; b.end={date:addDaysISO(z.date,1)}; }
    return b;
  }
  const label=getCatLabel(z);
  const desc=[
    z.secondShooter?`2. fotograf: ${z.secondShooter}`:'',
    z.location?`Lokalizacja: ${z.location}`:'',
    zTotal(z)?`Wynagrodzenie: ${zTotal(z).toLocaleString('pl')} zł`+(zDodatkiSuma(z)?` (pakiet ${(Number(z.price)||0).toLocaleString('pl')} + dodatki ${zDodatkiSuma(z).toLocaleString('pl')})`:''):'',
    z.deposit?`Zadatek: ${Number(z.deposit).toLocaleString('pl')} zł`:'',
    z.notes?`Notatki: ${z.notes}`:'',
    z.deliveryDeadline?`Termin oddania: ${z.deliveryDeadline}${z.deliveryTime?' o '+z.deliveryTime:''}`:'',
  ].filter(Boolean).join('\n');
  const body={
    summary:`${cat.icon||''} ${z.name} [${label}]`,
    description:desc||undefined,
  };
  // Znacznik własnościowy — po nim rozpoznajemy „nasze" wydarzenie nawet wtedy,
  // gdy urządzenie zgubiło gcalEventId. Klucz do walki z duplikatami.
  if(z.id)body.extendedProperties={private:{fpid:z.id}};
  // Wydarzenie całodniowe: end.date w Google Calendar jest WYŁĄCZNY (exclusive).
  // start==end dawało wydarzenie o zerowej długości — właśnie takie potrafią
  // znikać i wracać w widokach Google Calendar. Poprawnie: koniec = dzień później.
  if(z.date){
    body.start={date:z.date};
    body.end={date:addDaysISO(z.date,1)};
  }
  return body;
}

// bezpieczne dodawanie dni do 'YYYY-MM-DD' (bez pułapek stref czasowych)
function addDaysISO(ds,n){
  const [y,m,d]=ds.split('-').map(Number);
  const dt=new Date(Date.UTC(y,m-1,d));
  dt.setUTCDate(dt.getUTCDate()+n);
  return dt.toISOString().slice(0,10);
}

async function gcalRequest(url,method='GET',body=null,allowRetry=true){
  if(!await ensureToken())throw new Error('Brak połączenia z kontem Google');
  const opts={method,headers:{Authorization:'Bearer '+gdriveToken,'Content-Type':'application/json'}};
  if(body)opts.body=JSON.stringify(body);
  const r=await fetch(url,opts);
  if(r.status===401){
    gdriveToken=null;tokenExpiresAt=0;updateDriveBtn();
    if(allowRetry&&await ensureToken())return gcalRequest(url,method,body,false);
    throw new Error('Sesja Google wygasła');
  }
  return r;
}

async function gcalRetry(id){
  const z=zlecenia.find(x=>x.id===id);if(!z)return;
  showDriveToast('📅 Wysyłam termin do kalendarza...');
  const ok=await gcalSyncZlecenie(z);
  await gcalSyncSessions(z);
  showDriveToast(ok?'📅 Termin jest w Google Calendar!':'Nie udało się dodać terminu',!ok);
  save();renderKanban();
}

// ── OCHRONA PRZED DUPLIKATAMI ──────────────────────────────────────────────
// Deterministyczne ID wydarzenia liczone ze zlecenia. Dwa urządzenia policzą
// to samo ID, więc drugie dostanie od Google 409 (już istnieje) zamiast
// stworzyć bliźniaka. Google wymaga alfabetu base32hex: 0-9 oraz a-v.
function gcalDetId(z){
  const enc=Array.from(String(z.id||'')).map(c=>c.charCodeAt(0).toString(32).padStart(2,'0')).join('');
  return ('fp'+enc).padEnd(8,'0').slice(0,1024);   // Google wymaga min. 5 znaków
}
const gcalInFlight=new Set();   // blokada: jedno zlecenie = jedna operacja naraz

// ── Sesje jako osobne wydarzenia ───────────────────────────────────────────
// Proxy udaje zlecenie (własne id = „<id>::narz" / „<id>::slub"), więc cała
// machineria antyduplikatowa — fpid, deterministyczne ID, reconcile — działa
// bez zmian. gcalEventId zapisuje się przez setter wprost do zlecenia.
function sessionProxy(z,cfg){
  const p={
    id:z.id+'::'+cfg.key,
    date:z[cfg.field]||'',
    name:`${z.name} — ${cfg.label}`,
    cat:z.cat,
    _session:true,
    _sessionIcon:cfg.icon,
    _ownerId:z.id,
    _sessionDesc:(cfg.key==='narz'&&sesjaNarzKwota(z))
      ? `Kwota: ${sesjaNarzKwota(z).toLocaleString('pl')} zł (${sesjaNarzOplacona(z)?'opłacona':'nieopłacona'})`
      : undefined,
  };
  Object.defineProperty(p,'gcalEventId',{
    get(){ return z[cfg.ev]||null; },
    set(v){ z[cfg.ev]=v||null; },
    enumerable:true,configurable:true
  });
  return p;
}
function sessionProxies(z){ return hasSessions(z.cat)?SESSION_KINDS.map(k=>sessionProxy(z,k)):[]; }

// Dosyła / aktualizuje / kasuje wydarzenia sesji po edycji zlecenia.
async function gcalSyncSessions(z){
  if(!z)return;
  for(const k of SESSION_KINDS){
    const has=hasSessions(z.cat)&&z[k.field];
    const px=sessionProxy(z,k);
    if(has){ await gcalSyncZlecenie(px); }
    // Wyczyszczona data sesji nie kasuje wydarzenia — zostaje w kalendarzu.
    // ID trzymamy dalej, żeby ponowne wpisanie daty zaktualizowało to samo wydarzenie.
  }
}

function gcalEventMatches(ev,z,want){
  if(!ev||ev.status==='cancelled')return false;
  const fpid=ev.extendedProperties?.private?.fpid;
  if(fpid)return fpid===z.id;                    // znacznik rozstrzyga
  if(ev.id===z.gcalEventId||ev.id===gcalDetId(z))return true;
  // stare wydarzenia bez znacznika: ta sama data i dokładnie ten sam tytuł
  return !!ev.start?.date && ev.start.date===z.date && ev.summary===want.summary;
}

// Szuka wszystkich wydarzeń należących do zlecenia (żeby nie tworzyć kolejnego).
async function gcalFindAll(z,want){
  const out=[],seen=new Set();
  const push=e=>{if(e&&!seen.has(e.id)&&gcalEventMatches(e,z,want)){seen.add(e.id);out.push(e);}};
  try{
    const r=await gcalRequest(`${GCAL_API}?privateExtendedProperty=${encodeURIComponent('fpid='+z.id)}&showDeleted=false&maxResults=50`);
    if(r.ok)(await r.json()).items?.forEach(push);
  }catch(e){}
  if(z.date){
    try{
      const r2=await gcalRequest(`${GCAL_API}?timeMin=${z.date}T00:00:00Z&timeMax=${addDaysISO(z.date,2)}T00:00:00Z&showDeleted=false&maxResults=100`);
      if(r2.ok)(await r2.json()).items?.forEach(push);
    }catch(e){}
  }
  return out;
}

// Tworzy LUB aktualizuje wydarzenie. Nigdy nie duplikuje; skasowane przywraca.
async function gcalSyncZlecenie(z){
  if(!z||!z.date)return false;
  if(gcalInFlight.has(z.id))return false;
  if(!await ensureToken())return false;
  gcalInFlight.add(z.id);
  try{
    const want=gcalEventBody(z);
    // 1. znamy ID → zwykła aktualizacja
    if(z.gcalEventId){
      const r=await gcalRequest(`${GCAL_API}/${encodeURIComponent(z.gcalEventId)}`,'PATCH',{...want,status:'confirmed'});
      if(r.ok)return true;
      if(r.status===404||r.status===410||r.status===403){ z.gcalEventId=null; }
      else return false;
    }
    // 2. nie znamy ID → NAJPIERW sprawdź, czy wydarzenie już tam nie jest
    //    (np. utworzone przez drugie urządzenie). Bez tego powstawał duplikat.
    const found=await gcalFindAll(z,want);
    if(found.length){
      const keep=found.find(e=>e.id===z.gcalEventId)||found.find(e=>e.id===gcalDetId(z))||found[0];
      for(const e of found){ if(e.id!==keep.id){ try{await gcalRequest(`${GCAL_API}/${encodeURIComponent(e.id)}`,'DELETE');}catch(err){} } }
      z.gcalEventId=keep.id;
      await gcalRequest(`${GCAL_API}/${encodeURIComponent(keep.id)}`,'PATCH',{...want,status:'confirmed'});
      save();                       // ID musi trafić na Drive, inaczej drugie urządzenie znów zgadnie źle
      return true;
    }
    // 3. tworzymy z deterministycznym ID — wyścig dwóch urządzeń kończy się 409, nie duplikatem
    const detId=gcalDetId(z);
    const r2=await gcalRequest(GCAL_API,'POST',{...want,id:detId});
    if(r2.status===409){
      z.gcalEventId=detId;
      await gcalRequest(`${GCAL_API}/${detId}`,'PATCH',{...want,status:'confirmed'});
      save();return true;
    }
    if(r2.ok){
      const json=await r2.json();
      if(json.id){ z.gcalEventId=json.id; save(); return true; }
    }
    // awaryjnie: gdyby Google odrzucił nasze ID, twórz bez niego
    const r3=await gcalRequest(GCAL_API,'POST',want);
    const j3=await r3.json();
    if(j3.id){ z.gcalEventId=j3.id; save(); return true; }
    return false;
  }catch(e){ console.warn('gcalSync error:',e.message); return false; }
  finally{ gcalInFlight.delete(z.id); }
}
// zgodność wstecz

// ZASADA: FotoPlaner nigdy nie kasuje terminów z Google Calendar. Wydarzenie raz
// wpisane zostaje — także po usunięciu zlecenia z aplikacji. Kasujemy wyłącznie
// własne DUPLIKATY (druga kopia tego samego terminu), co robią gcalSyncZlecenie
// i gcalReconcile. Funkcja zostawiona pusta celowo, żeby nikt jej nie przywrócił
// przez przypadek.

// Przegląd wszystkich terminów naraz: brakujące dodaje, zmienione poprawia,
// skasowane przywraca, DUPLIKATY kasuje. Jedno listowanie kalendarza na całość.
async function gcalReconcile(silent){
  if(!await ensureToken()){ if(!silent)showDriveToast('Najpierw połącz się z Google',true); return; }
  const from=new Date(); from.setDate(from.getDate()-30);
  const fromISO=toISODate(from);
  const list=[
    ...zlecenia.filter(z=>z.date&&z.date>=fromISO),
    ...zlecenia.flatMap(z=>sessionProxies(z).filter(px=>px.date&&px.date>=fromISO)),
  ].sort((a,b)=>a.date.localeCompare(b.date));
  if(!list.length){ if(!silent)showDriveToast('Brak terminów do sprawdzenia.'); return; }
  if(!silent)showDriveToast('📅 Sprawdzam '+list.length+' terminów...');

  // 1. pobierz wszystkie wydarzenia z okna czasowego (z paginacją)
  const maxISO=addDaysISO(list[list.length-1].date,2);
  const events=[];
  try{
    let page='';
    for(let i=0;i<20;i++){
      const r=await gcalRequest(`${GCAL_API}?timeMin=${fromISO}T00:00:00Z&timeMax=${maxISO}T00:00:00Z&showDeleted=false&maxResults=2500${page?'&pageToken='+page:''}`);
      if(!r.ok)break;
      const d=await r.json();
      (d.items||[]).forEach(e=>events.push(e));
      if(!d.nextPageToken)break;
      page=d.nextPageToken;
    }
  }catch(e){ if(!silent)showDriveToast('Nie udało się pobrać kalendarza: '+e.message,true); return; }

  // 2. dopasuj wydarzenia do zleceń; jedno wydarzenie może należeć tylko do jednego
  const claimed=new Set();
  let fixed=0,dups=0,created=0,failed=0;
  for(const z of list){
    try{
      const want=gcalEventBody(z);
      const mine=events.filter(e=>!claimed.has(e.id)&&gcalEventMatches(e,z,want));
      mine.forEach(e=>claimed.add(e.id));
      if(mine.length){
        const keep=mine.find(e=>e.id===z.gcalEventId)||mine.find(e=>e.id===gcalDetId(z))||mine[0];
        for(const e of mine){
          if(e.id===keep.id)continue;
          try{ await gcalRequest(`${GCAL_API}/${encodeURIComponent(e.id)}`,'DELETE'); dups++; }catch(err){ failed++; }
        }
        const bad = keep.start?.date!==want.start.date
                 || keep.end?.date!==want.end.date
                 || keep.summary!==want.summary
                 || keep.extendedProperties?.private?.fpid!==z.id;
        if(bad){ await gcalRequest(`${GCAL_API}/${encodeURIComponent(keep.id)}`,'PATCH',{...want,status:'confirmed'}); fixed++; }
        if(z.gcalEventId!==keep.id){ z.gcalEventId=keep.id; fixed++; }
        continue;
      }
      // brak wydarzenia → utwórz (deterministyczne ID chroni przed wyścigiem)
      const detId=gcalDetId(z);
      const r2=await gcalRequest(GCAL_API,'POST',{...want,id:detId});
      if(r2.status===409){
        await gcalRequest(`${GCAL_API}/${detId}`,'PATCH',{...want,status:'confirmed'});
        z.gcalEventId=detId; created++;
      } else if(r2.ok){
        const j2=await r2.json();
        if(j2.id){ z.gcalEventId=j2.id; created++; } else failed++;
      } else failed++;
    }catch(e){ failed++; break; }
  }
  if(fixed||created||dups)save();
  const summary=`📅 Sprawdzono ${list.length}`+
    (created?`, dodano ${created}`:'')+
    (fixed?`, poprawiono ${fixed}`:'')+
    (dups?`, usunięto ${dups} duplikat(ów)`:'')+
    (failed?`, błędów ${failed}`:'')+'.';
  if(!silent)showDriveToast(summary,failed>0);
  else if(created||dups)showDriveToast(summary);
}

// ══ PWA — MANIFEST + INSTALL PROMPT (#19) ══════════════════════════════════
let deferredInstallPrompt=null;

function initPWA(){
  // Inline manifest via Blob URL (works on HTTPS / localhost)
  const manifest={
    name:'FotoPlaner',short_name:'FotoPlaner',
    description:'Planer dla fotografa — kalendarz, kanban, finanse',
    start_url:location.pathname||'./','display':'standalone',
    background_color:'#0d0d0d',theme_color:'#e84393',
    icons:[{
      src:'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="20" fill="%23e84393"/><text y=".9em" font-size="75" text-anchor="middle" x="50">📷</text></svg>',
      sizes:'512x512',type:'image/svg+xml',purpose:'any maskable'
    }]
  };
  const blob=new Blob([JSON.stringify(manifest)],{type:'application/manifest+json'});
  const link=document.createElement('link');link.rel='manifest';link.href=URL.createObjectURL(blob);
  document.head.appendChild(link);

  // Catch install prompt
  window.addEventListener('beforeinstallprompt',e=>{
    e.preventDefault();deferredInstallPrompt=e;
    const btn=document.getElementById('install-btn');if(btn)btn.style.display='';
  });
  window.addEventListener('appinstalled',()=>{
    deferredInstallPrompt=null;
    const btn=document.getElementById('install-btn');if(btn)btn.style.display='none';
    showDriveToast('✅ Aplikacja zainstalowana!');
  });

  // Service Worker (works on HTTPS/localhost, not file://)
  if('serviceWorker' in navigator && location.protocol!=='file:'){
    const sw=`const C='fp-v2';
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.add(new Request(self.location.href)))));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==C).map(k=>caches.delete(k))))));
self.addEventListener('fetch',e=>e.respondWith(fetch(e.request).catch(()=>caches.match(e.request))));`;
    const swBlob=new Blob([sw],{type:'text/javascript'});
    const swUrl=URL.createObjectURL(swBlob);
    // Note: Blob-URL SW scope is limited — for full offline support host on HTTPS
    navigator.serviceWorker.register(swUrl,{scope:'./'}).catch(()=>{});
  }
}

async function installPWA(){
  if(!deferredInstallPrompt){
    if(location.protocol==='file:')
      uiAlert('📱 Instalacja jako PWA\n\nWymaga HTTPS. Wgraj plik na GitHub Pages:\n1. github.com → nowe repozytorium\n2. Wgraj fotograf-planer.html\n3. Settings → Pages → Deploy from branch\n4. Otwórz stronę w Chrome/Edge → Zainstaluj');
    else
      showDriveToast('Przeglądarka nie pokazała przycisku instalacji — spróbuj w Chrome/Edge');
    return;
  }
  const r=await deferredInstallPrompt.prompt();
  if(r.outcome==='accepted')deferredInstallPrompt=null;
}

// ══ LOCK SCREEN ═══════════════════════════════════════════════════════════
(function initLock(){
  // Hasło NIE jest zapisane w kodzie (repozytorium jest publiczne). Każde urządzenie
  // ustawia je przy pierwszym otwarciu; trzyma tylko skrót (SHA-256 z solą).
  const LS_AUTH='foto_auth', LS_HASH='foto_pwd_hash', LS_SALT='foto_pwd_salt';
  async function hashPwd(v,salt){
    try{ const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(salt+'|'+v)); return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join(''); }
    catch(e){ let h=5381;const t=salt+'|'+v;for(let i=0;i<t.length;i++)h=((h<<5)+h)^t.charCodeAt(i);return 'd'+(h>>>0).toString(36); }
  }
  const screen=document.getElementById('lock-screen');
  if(localStorage.getItem(LS_AUTH)==='1'){ screen.classList.add('hidden'); return; }
  const stored=localStorage.getItem(LS_HASH);
  const setup=!stored;
  document.getElementById('lock-title').textContent=setup?'Ustaw hasło':'Odblokuj aplikację';
  document.getElementById('lock-sub').textContent=setup
    ?'Pierwsze uruchomienie na tym urządzeniu.\nWymyśl hasło (min. 4 znaki) i wpisz je dwa razy.'
    :'Wpisz hasło aby otworzyć FotoPlaner.\nNa tym urządzeniu nie będziesz pytany ponownie.';
  let first=null;
  setTimeout(()=>document.getElementById('lock-pwd').focus(),100);
  window.lockSubmit=async function(){
    const el=document.getElementById('lock-pwd'), err=document.getElementById('lock-err'), val=el.value;
    if(!val){err.textContent='Wpisz hasło';el.focus();return;}
    if(setup){
      if(first===null){ if(val.length<4){err.textContent='Min. 4 znaki';return;} first=val;el.value='';err.textContent='Wpisz hasło jeszcze raz';el.focus();return; }
      if(val!==first){first=null;el.value='';err.textContent='Hasła różne — zacznij od nowa';el.focus();return;}
      const salt=Math.random().toString(36).slice(2);
      localStorage.setItem(LS_SALT,salt);localStorage.setItem(LS_HASH,await hashPwd(val,salt));localStorage.setItem(LS_AUTH,'1');
      screen.classList.add('hidden');return;
    }
    if(await hashPwd(val,localStorage.getItem(LS_SALT)||'')===stored){ localStorage.setItem(LS_AUTH,'1'); screen.classList.add('hidden'); }
    else { err.textContent='Nieprawidłowe hasło';el.value='';el.focus(); }
  };
})();
// Zmiana hasła / blokada tego urządzenia (⚙ → menu Drive)
function lockDeviceNow(){
  uiConfirm('Zablokować aplikację na tym urządzeniu?\n\nPrzy następnym otwarciu trzeba będzie wpisać hasło. Jeśli wybierzesz „Nowe hasło", ustawisz je od nowa.',{ok:'Zablokuj',cancel:'Anuluj',extra:'Nowe hasło'}).then(r=>{
    if(r===false)return;
    localStorage.removeItem('foto_auth');
    if(r==='extra'){localStorage.removeItem('foto_pwd_hash');localStorage.removeItem('foto_pwd_salt');}
    location.reload();
  });
}

