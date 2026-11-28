// FotoPlaner 1.27 — fp-3-zlecenia.js
window.FP_PARTS=(window.FP_PARTS||[]).concat({f:'fp-3-zlecenia.js',v:'1.27'});
// ══ ADD/EDIT MODAL ════════════════════════════════════════════════════════
let editingId=null,selCat=null,selStatus=null,selPkg=null;
let formTasks=[];                // [{id,label,done}] — pełna lista zadań w formularzu
let tasksDirty=false;            // true jeśli użytkownik ręcznie zmienił zadania

function tasksFromTemplate(tpl){return (tpl||DEFAULT_TASKS).map(t=>({id:t.id,label:t.label,done:false}));}

function openAddModal(defaultStatus){
  editingId=null;selCat=null;selPkg=null;tasksDirty=false;formDodatki=[];formDodatekEdit=null;
  selStatus=defaultStatus!==undefined&&defaultStatus!==null?defaultStatus:'';
  formTasks=tasksFromTemplate(CAT_TASKS.sesja);
  document.getElementById('modal-add-title').textContent='Nowe zlecenie';
  document.getElementById('f-name').value='';
  document.getElementById('f-date').value=selectedDate||todayISO();
  document.getElementById('f-deadline').value='';document.getElementById('f-deadline').dataset.touched='0';
  document.getElementById('f-sesja-narz').value='';
  document.getElementById('f-sesja-slub').value='';
  document.getElementById('f-sesja-narz-price').value='';
  selSesjaNarzPaid=false;
  document.getElementById('f-custom-cat').value='';
  document.getElementById('custom-cat-group').style.display='none';
  document.getElementById('f-price').value='';
  document.getElementById('f-deposit').value='';
  formPay={dep:false,rest:false};
  document.getElementById('f-dep-date').value='';document.getElementById('f-rest-date').value='';
  document.getElementById('f-sesja-narz-paid-date').value='';
  document.getElementById('f-pakiet').value='';
  document.getElementById('f-notes').value='';
  document.getElementById('btn-del').style.display='none';
  renderCatPicker();renderPkgPicker();renderStatusPicker();renderTaskForm();renderCatAddrFields();renderAddons();renderSesjeBlock();
  document.getElementById('modal-add').classList.add('open');
}

function openEditModal(id){
  closeDetail();
  const z=zlecenia.find(x=>x.id===id);if(!z)return;
  editingId=id;selCat=z.cat;selStatus=z.status!==undefined&&z.status!==null?z.status:'';tasksDirty=true;
  selPkg=z.pakietId||null;
  formDodatki=zDodatki(z).map(d=>({id:d.id||('d_'+uid()),name:d.name||'',price:d.price??null}));
  formDodatekEdit=null;
  formTasks=(z.tasks&&z.tasks.length?z.tasks:tasksFromTemplate(CAT_TASKS[z.cat])).map(t=>({id:t.id,label:t.label,done:!!t.done}));
  document.getElementById('modal-add-title').textContent='Edytuj zlecenie';
  document.getElementById('f-name').value=z.name;
  document.getElementById('f-date').value=z.date||'';
  document.getElementById('f-deadline').value=z.deadlineManual?(z.deliveryDeadline||''):(suggestedDeadline(z)||z.deliveryDeadline||'');
  document.getElementById('f-deadline').dataset.touched='0';
  document.getElementById('f-sesja-narz').value=z.sesjaNarz||'';
  document.getElementById('f-sesja-slub').value=z.sesjaSlub||'';
  document.getElementById('f-sesja-narz-price').value=z.sesjaNarzPrice||'';
  selSesjaNarzPaid=!!z.sesjaNarzPaid;
  document.getElementById('f-custom-cat').value=z.customCat||'';
  document.getElementById('custom-cat-group').style.display=z.cat==='inne'?'':'none';
  document.getElementById('f-price').value=z.price||'';
  document.getElementById('f-deposit').value=z.deposit||'';
  formPay={dep:zDepPaid(z),rest:!!z.paid};
  document.getElementById('f-dep-date').value=zDepPaid(z)?(z.depositDate||''):'';
  document.getElementById('f-rest-date').value=z.paid?(z.paidDate||''):'';
  document.getElementById('f-sesja-narz-paid-date').value=z.sesjaNarzPaid?(z.sesjaNarzPaidDate||''):'';
  document.getElementById('f-pakiet').value=z.pakiet||'';
  document.getElementById('f-notes').value=z.notes||'';
  document.getElementById('btn-del').style.display='';
  renderCatPicker();renderPkgPicker();renderStatusPicker();renderTaskForm();renderCatAddrFields(z.adresy||{});renderAddons();renderSesjeBlock();
  document.getElementById('modal-add').classList.add('open');
}

function closeAddModal(){document.getElementById('modal-add').classList.remove('open');}

function renderCatPicker(){
  document.getElementById('cat-picker').innerHTML=Object.entries(CATS).map(([k,v])=>
    `<button class="cat-btn ${selCat===k?'sel':''}" style="${selCat===k?'background:'+v.color+';border-color:'+v.color:''}" onclick="selectCat('${k}')">${v.icon} ${v.label}</button>`
  ).join('');
}

function selectCat(cat){
  const changed=selCat!==cat;
  selCat=cat;
  if(changed)selPkg=null;
  const ccg=document.getElementById('custom-cat-group');
  if(ccg)ccg.style.display=cat==='inne'?'':'none';
  renderSesjeBlock();
  // Auto-load tasks if not dirty (#12)
  if(!tasksDirty){
    formTasks=tasksFromTemplate(CAT_TASKS[cat]);
    document.getElementById('tasks-auto-note').textContent='— auto-zadania dla: '+CATS[cat].label;
  }
  // podpowiedzi dodatków zależą od kategorii — przerysuj listę
  renderCatPicker();renderPkgPicker();renderTaskForm();renderCatAddrFields();renderAddons();
}

// ── Dodatki poza pakietem (formularz) ──
// Wiersz ma dwa stany: podgląd (nazwa · kwota + ✏) i edycja (pola + ✓ + 🗑).
// Cenę podaje się przy dodawaniu, ale zawsze można ją później zmienić.
let formDodatki=[], formDodatekEdit=null;

function czytajDodatkiZFormularza(){
  document.querySelectorAll('#addon-list .addon-row-edit').forEach(r=>{
    const d=formDodatki.find(x=>x.id===r.dataset.id);if(!d)return;
    d.name=r.querySelector('.addon-name').value;
    d.price=Number(String(r.querySelector('.addon-price').value).replace(',','.'))||null;
    const t=formTasks.find(x=>x.id==='dod_'+d.id);
    if(t&&!t.done&&d.name.trim())t.label=czystaNazwa(d.name);
  });
}
function czystaNazwa(n){ return (n||'').replace(/^[^\p{L}\d]+/u,'').trim()||(n||'').trim(); }
function kwotaTxt(p){ return Number(p)?Number(p).toLocaleString('pl')+' zł':'<span style="color:var(--warn)">cena nieustalona</span>'; }

function renderAddons(){
  const box=document.getElementById('addon-list');if(!box)return;
  box.innerHTML=formDodatki.length?formDodatki.map(d=>{
    if(d.id===formDodatekEdit) return `
    <div class="addon-row-edit" data-id="${d.id}" style="display:flex;gap:6px;align-items:center;background:var(--surface2);border:1px solid var(--border2);border-radius:8px;padding:7px 10px;margin-bottom:6px">
      <input class="form-input addon-name" value="${esc(d.name||'')}" placeholder="Nazwa dodatku" style="flex:1;font-size:13px;padding:6px 8px" oninput="czytajDodatkiZFormularza();updateTotalNote()" />
      <input class="form-input addon-price" type="number" min="0" value="${d.price??''}" placeholder="kwota" style="width:100px;font-size:13px;padding:6px 8px" oninput="czytajDodatkiZFormularza();updateTotalNote()" />
      <span style="font-size:11px;color:var(--text3)">zł</span>
      <button class="btn-sm" style="padding:4px 9px;font-size:11px" title="Gotowe" onclick="zamknijEdycjeDodatku()">✓</button>
      <button class="task-del-btn" title="Usuń dodatek" onclick="usunDodatekZFormularza('${d.id}')">🗑</button>
    </div>`;
    return `
    <div style="display:flex;gap:8px;align-items:center;background:var(--surface2);border:1px solid var(--border);border-radius:8px;padding:8px 10px;margin-bottom:6px">
      <div style="flex:1;font-size:13px;min-width:0">${esc(d.name||'(bez nazwy)')}</div>
      <div style="font-size:13px;font-weight:600;color:var(--sesja);white-space:nowrap">${kwotaTxt(d.price)}</div>
      <button class="btn-ghost" style="font-size:11px;padding:3px 8px" title="Edytuj" onclick="edytujDodatekWFormularzu('${d.id}')">✏</button>
    </div>`;
  }).join('')
    :'<div style="font-size:12px;color:var(--text3);padding:2px 2px 4px">Brak dodatków. Kliknij podpowiedź poniżej albo „＋ Własny".</div>';

  const sug=document.getElementById('addon-suggest');
  if(sug){
    sug.innerHTML=addonSuggestions(selCat).map((n,i)=>
      `<button class="cat-btn" style="font-size:11px;padding:4px 9px" onclick="dodajDodatekZPodpowiedzi(${i})">${esc(n)}</button>`).join('')
      +`<button class="cat-btn" style="font-size:11px;padding:4px 9px" onclick="dodajWlasnyDodatek()">＋ Własny</button>`;
  }
  updateTotalNote();
}

function dodajDodatek(name,price){
  czytajDodatkiZFormularza();
  const d={id:'d_'+uid(),name,price:price||null};
  formDodatki.push(d);
  if(name&&!formTasks.some(t=>t.id==='dod_'+d.id))
    formTasks.push({id:'dod_'+d.id,label:czystaNazwa(name),done:false});
  tasksDirty=true;
  formDodatekEdit=null;
  renderAddons();renderTaskForm();
  return d;
}
function dodajDodatekZPodpowiedzi(i){
  const nazwa=addonSuggestions(selCat)[i];if(!nazwa)return;
  const cena=zapytajOCene(nazwa);
  if(cena===undefined)return;                    // Anuluj
  dodajDodatek(nazwa,cena);
}
function dodajWlasnyDodatek(){
  const d=dodajDodatek('',null);
  formDodatekEdit=d.id;renderAddons();
  setTimeout(()=>{const r=document.querySelectorAll('#addon-list .addon-name');r[r.length-1]?.focus();},30);
}
function edytujDodatekWFormularzu(id){ czytajDodatkiZFormularza(); formDodatekEdit=id; renderAddons(); }
function zamknijEdycjeDodatku(){ czytajDodatkiZFormularza(); formDodatekEdit=null; renderAddons(); }
function usunDodatekZFormularza(id){
  czytajDodatkiZFormularza();
  formDodatki=formDodatki.filter(d=>d.id!==id);
  const t=formTasks.find(x=>x.id==='dod_'+id);
  if(t&&!t.done)formTasks=formTasks.filter(x=>x.id!=='dod_'+id);
  formDodatekEdit=null;
  renderAddons();renderTaskForm();
}

function updateTotalNote(){
  const el=document.getElementById('total-note');if(!el)return;
  const p=Number(document.getElementById('f-price').value)||0;
  const dod=formDodatki.reduce((s,d)=>s+(Number(d.price)||0),0);
  const sn=(hasSessions(selCat)&&document.getElementById('f-sesja-narz').value)?(Number(document.getElementById('f-sesja-narz-price').value)||0):0;
  const czesci=[`${p.toLocaleString('pl')} zł (pakiet)`];
  formDodatki.filter(d=>Number(d.price)).forEach(d=>czesci.push(`${Number(d.price).toLocaleString('pl')} zł (${(d.name||'dodatek').trim()||'dodatek'})`));
  if(sn)czesci.push(`${sn.toLocaleString('pl')} zł (sesja narzeczeńska)`);
  el.textContent=czesci.length>1?`Razem: ${czesci.join(' + ')} = ${(p+dod+sn).toLocaleString('pl')} zł`:'';
  renderPayForm();
}

// ── Terminy sesji (tylko wesela) ──
let selSesjaNarzPaid=false;
function toggleSesjaNarzPaidForm(){
  selSesjaNarzPaid=!selSesjaNarzPaid;
  const d=document.getElementById('f-sesja-narz-paid-date');
  if(d)d.value=selSesjaNarzPaid?(d.value||todayISO()):'';
  renderSesjeBlock();
}
// Płatności w formularzu: zadatek (opłacony + data) i reszta (wyliczana, opłacona + data)
let formPay={dep:false,rest:false};
function togglePayForm(k){
  formPay[k]=!formPay[k];
  const d=document.getElementById(k==='dep'?'f-dep-date':'f-rest-date');
  if(d)d.value=formPay[k]?(d.value||todayISO()):'';
  renderPayForm();
}
function formTotals(){
  const p=Number(document.getElementById('f-price').value)||0;
  const dod=formDodatki.reduce((s,d)=>s+(Number(d.price)||0),0);
  const sn=(hasSessions(selCat)&&document.getElementById('f-sesja-narz').value)?(Number(document.getElementById('f-sesja-narz-price').value)||0):0;
  const dep=Number(document.getElementById('f-deposit').value)||0;
  return {tot:p+dod+sn,dep,sn,reszta:Math.max(0,p+dod+sn-dep-(selSesjaNarzPaid?sn:0))};
}
function renderPayForm(){
  const kwEl=document.getElementById('f-reszta-kw');if(!kwEl)return;
  const t=formTotals();
  kwEl.textContent=Math.round(t.reszta).toLocaleString('pl')+' zł';
  document.getElementById('f-dep-chkw').style.visibility=t.dep>0?'':'hidden';
  if(!(t.dep>0)&&formPay.dep){formPay.dep=false;document.getElementById('f-dep-date').value='';}
  document.getElementById('f-dep-chk').classList.toggle('on',formPay.dep);
  document.getElementById('f-dep-date').style.display=formPay.dep?'':'none';
  document.getElementById('f-rest-chk').classList.toggle('on',formPay.rest);
  document.getElementById('f-rest-date').style.display=formPay.rest?'':'none';
  const sd=document.getElementById('f-sesja-narz-paid-date');if(sd)sd.style.display=selSesjaNarzPaid?'':'none';
  const wpl=(formPay.dep?t.dep:0)+(selSesjaNarzPaid?t.sn:0)+(formPay.rest?t.reszta:0);
  const note=document.getElementById('f-pay-note');
  if(note)note.innerHTML=t.tot?`Wpłacono ${Math.round(wpl).toLocaleString('pl')} z ${Math.round(t.tot).toLocaleString('pl')} zł${t.tot-wpl>0.5?` · zostało <b style="color:var(--warn)">${Math.round(t.tot-wpl).toLocaleString('pl')} zł</b>`:' · <b style="color:#4ade80">rozliczone</b>'}${t.dep>0&&!formPay.dep?' · <span style="color:var(--warn)">zadatek nieopłacony</span>':''}`:'';
}
function renderSesjeBlock(){
  const b=document.getElementById('sesje-block');if(!b)return;
  b.style.display=hasSessions(selCat)?'':'none';
  const fin=document.getElementById('sesja-narz-fin');
  const maDate=!!document.getElementById('f-sesja-narz').value;
  fin.style.display=(hasSessions(selCat)&&maDate)?'':'none';
  document.getElementById('f-sesja-narz-paid-chk').classList.toggle('on',selSesjaNarzPaid);
  renderSesjeNote();updateTotalNote();renderPayForm();
}
function renderSesjeNote(){
  const el=document.getElementById('sesje-note');if(!el)return;
  const dateV=document.getElementById('f-date').value;
  const nar=document.getElementById('f-sesja-narz').value;
  const ses=document.getElementById('f-sesja-slub').value;
  const dni=editDaysFor(selCat||'wesele');
  const msgs=[];
  const kw=Number(document.getElementById('f-sesja-narz-price').value)||0;
  if(nar&&kw) msgs.push(`Sesja narzeczeńska: <b style="color:var(--text2)">${kw.toLocaleString('pl')} zł</b> — ${selSesjaNarzPaid?'<span style="color:#4ade80">opłacona</span>, wchodzi do wpłaconych':'nieopłacona, powiększa kwotę do zapłaty'}`);
  if(ses&&dateV&&ses<=dateV) msgs.push('<span style="color:var(--danger)">⚠ Sesja ślubna musi być po dacie ślubu.</span>');
  if(nar&&dateV&&nar>=dateV) msgs.push('<span style="color:var(--danger)">⚠ Sesja narzeczeńska musi być przed datą ślubu.</span>');
  const start=ses||dateV;
  if(start){
    const dl=addDaysISO(start,dni);
    const skad=ses?`od sesji ślubnej (${formatDate(ses)})`:'od daty ślubu';
    const wydl=(ses&&dateV&&ses>dateV)?` · o ${Math.round((new Date(ses)-new Date(dateV))/86400000)} dni dłużej niż od ślubu`:'';
    msgs.push(`Obróbka liczona ${skad}: <b style="color:var(--text2)">${formatDate(dl)}</b> (+${dni} dni)${wydl}`);
  }
  el.innerHTML=msgs.join('<br>');
}

// ── Wybór pakietu (#pakiety) ──
function renderPkgPicker(){
  const el=document.getElementById('pkg-picker');const note=document.getElementById('pkg-note');
  if(!el)return;
  const list=getPackages(selCat);
  if(!selCat){el.innerHTML='';note.textContent='— najpierw wybierz kategorię';return;}
  if(!list.length){el.innerHTML='';note.textContent='— brak pakietów dla: '+(CATS[selCat]?.label||selCat)+' (wpisz ręcznie)';return;}
  note.textContent='';
  el.innerHTML=list.map(p=>{
    const sel=selPkg===p.id;
    const col=CATS[selCat]?.color||'#888';
    return `<button class="cat-btn ${sel?'sel':''}" style="${sel?'background:'+col+';border-color:'+col:''}" onclick="selectPackage('${p.id}')">${esc(p.name)}</button>`;
  }).join('')+`<button class="cat-btn ${!selPkg?'sel':''}" onclick="clearPackage()" title="Bez pakietu z cennika">✎ Własny</button>`;
}

async function selectPackage(pkgId){
  const p=findPackage(selCat,pkgId);if(!p)return;
  const ta=document.getElementById('f-pakiet');
  const hadText=ta.value.trim().length>0;
  if(hadText&&selPkg!==pkgId&&!await uiConfirm('Nadpisać obecną zawartość pakietu treścią z cennika „'+p.name+'"?'))return;
  selPkg=pkgId;
  ta.value=packageToText(p);
  // zadania z pakietu — nadpisują listę, bo pakiet decyduje co klient dostaje
  const doneMap={};formTasks.forEach(t=>{if(t.done)doneMap[t.id]=true;});
  formTasks=(p.tasks||[]).map(t=>({id:t.id,label:t.label,done:!!doneMap[t.id]}));
  tasksDirty=false;
  document.getElementById('tasks-auto-note').textContent='— zadania z pakietu: '+p.name;
  renderPkgPicker();renderTaskForm();
}

function clearPackage(){
  selPkg=null;
  if(!tasksDirty){
    formTasks=tasksFromTemplate(CAT_TASKS[selCat]);
    document.getElementById('tasks-auto-note').textContent='— auto-zadania dla: '+(CATS[selCat]?.label||selCat);
  }
  renderPkgPicker();renderTaskForm();
}

function renderStatusPicker(){
  const allBtn=`<button class="status-btn ${selStatus===''?'sel':''}" onclick="selStatus='';renderStatusPicker();updateDeadlineVisibility()">📋 Wszystkie</button>`;
  document.getElementById('status-picker').innerHTML=allBtn+cols.map(c=>
    `<button class="status-btn ${selStatus===c.id?'sel':''}" onclick="selStatus='${c.id}';renderStatusPicker();updateDeadlineVisibility()">${c.icon} ${c.name}</button>`
  ).join('');
  updateDeadlineVisibility();
}
function updateDeadlineVisibility(){
  const row=document.getElementById('deadline-row');
  if(row)row.style.display=selStatus==='edycja_st'?'':'none';
}
function renderCatAddrFields(adresy){
  const fields=CAT_ADDR[selCat]||[];
  const el=document.getElementById('cat-addr-fields');
  if(!el)return;
  if(!fields.length){el.innerHTML='';return;}
  el.innerHTML=fields.map(f=>`<div class="form-group"><label class="form-label">${f.label}</label><input class="form-input cat-addr-input" data-addr-id="${f.id}" placeholder="${f.label}..." value="${esc((adresy||{})[f.id]||'')}" /></div>`).join('');
}
function readCatAddrFields(){
  const obj={};
  document.querySelectorAll('.cat-addr-input').forEach(el=>obj[el.dataset.addrId]=el.value.trim());
  return obj;
}

function renderTaskForm(){
  const el=document.getElementById('f-tasks');
  if(!formTasks.length){el.innerHTML='<div style="font-size:12px;color:var(--text3);padding:6px 2px">Brak zadań — dodaj poniżej.</div>';return;}
  el.innerHTML=formTasks.map(t=>`
    <div class="task-row">
      <div class="chk ${t.done?'on':''}" onclick="toggleFormTask('${t.id}')"></div>
      <div class="task-lbl ${t.done?'done':''}">${esc(t.label)}</div>
      <button class="task-del-btn" onclick="deleteFormTask('${t.id}')" title="Usuń zadanie">✕</button>
    </div>`).join('');
}

function toggleFormTask(id){
  const t=formTasks.find(x=>x.id===id);if(!t)return;
  t.done=!t.done;tasksDirty=true;renderTaskForm();
}

function deleteFormTask(id){
  formTasks=formTasks.filter(t=>t.id!==id);
  tasksDirty=true;
  renderTaskForm();
}

function addFormTask(){
  const inp=document.getElementById('f-new-task');
  const label=(inp.value||'').trim();
  if(!label)return;
  formTasks.push({id:'c_'+uid(),label,done:false});
  inp.value='';tasksDirty=true;renderTaskForm();
}

function saveZlecenie(){
  const name=document.getElementById('f-name').value.trim();
  if(!name){document.getElementById('f-name').focus();return;}
  const cat=selCat||'sesja';
  const tasks=formTasks.map(t=>({id:t.id,label:t.label,done:!!t.done}));
  const dateVal=document.getElementById('f-date').value;
  // Terminy sesji — tylko wesela. Narzeczeńska zawsze przed ślubem, ślubna zawsze po.
  const sesjaNarz=hasSessions(cat)?document.getElementById('f-sesja-narz').value:'';
  const sesjaSlub=hasSessions(cat)?document.getElementById('f-sesja-slub').value:'';
  if(sesjaSlub&&dateVal&&sesjaSlub<=dateVal){uiAlert('Sesja ślubna odbywa się PO dacie ślubu — popraw termin.');return;}
  if(sesjaNarz&&dateVal&&sesjaNarz>=dateVal){uiAlert('Sesja narzeczeńska odbywa się PRZED datą ślubu — popraw termin.');return;}

  const dni=EDIT_DAYS[cat]||30;
  const startVal=sesjaSlub||dateVal;        // dzień ostatnich zdjęć
  const sug=startVal?addDaysISO(startVal,dni):'';
  const fieldDeadline=document.getElementById('f-deadline').value;
  const prevZ=editingId?zlecenia.find(z=>z.id===editingId):null;
  // Pusty lub równy podpowiedzi = termin automatyczny (śledzi ustawienia).
  // Wpisany własny (różny od podpowiedzi) = ręczny i nienaruszalny.
  let deliveryDeadline='', deadlineManual=false;
  const dlField=document.getElementById('f-deadline');
  const dlVisible=selStatus==='edycja_st';
  const dlTyped=dlField.dataset.touched==='1';            // użytkownik sam zmienił termin
  if(!selStatus){
    deliveryDeadline=''; deadlineManual=false;            // impreza jeszcze przed nami — bez terminu obróbki
  } else if(dlVisible && fieldDeadline && fieldDeadline!==sug && (dlTyped||(prevZ&&prevZ.deadlineManual))){
    deliveryDeadline=fieldDeadline; deadlineManual=true;
  } else {
    deliveryDeadline=(selStatus==='edycja_st'||(prevZ&&prevZ.deliveryDeadline))?sug:'';
  }
  const sesjaNarzPrice=(sesjaNarz?(Math.max(0,Number(document.getElementById('f-sesja-narz-price').value)||0)||null):null);
  const obj={
    name,date:dateVal,cat,status:selStatus,
    deliveryDeadline,deadlineManual,sesjaNarz,sesjaSlub,
    sesjaNarzPrice,sesjaNarzPaid:!!(sesjaNarz&&sesjaNarzPrice&&selSesjaNarzPaid),
    sesjaNarzPaidDate:(sesjaNarz&&sesjaNarzPrice&&selSesjaNarzPaid)?(document.getElementById('f-sesja-narz-paid-date').value||''):'',
    customCat:document.getElementById('f-custom-cat').value.trim(),
    price:Math.max(0,Number(document.getElementById('f-price').value)||0)||null,
    deposit:Math.max(0,Number(document.getElementById('f-deposit').value)||0)||null,
    pakiet:document.getElementById('f-pakiet').value.trim(),
    pakietId:selPkg||null,
    dodatki:(czytajDodatkiZFormularza(),formDodatki
      .map(d=>({id:d.id,name:(d.name||'').trim(),price:Math.max(0,Number(d.price)||0)||null}))
      .filter(d=>d.name||d.price)),
    adresy:readCatAddrFields(),
    notes:document.getElementById('f-notes').value.trim(),tasks
  };
  // płatności
  {
    const prevZ2=editingId?zlecenia.find(z=>z.id===editingId):null;
    const dep=Number(obj.deposit)||0;
    obj.depositPaid=dep>0?!!formPay.dep:false;
    obj.depositDate=obj.depositPaid?(document.getElementById('f-dep-date').value||''):'';
    if(dep>0&&!(prevZ2&&Number(prevZ2.deposit)>0))obj.depositAddedAt=Date.now();
    obj.paid=!!formPay.rest;
    obj.paidDate=obj.paid?(document.getElementById('f-rest-date').value||''):'';
    if(!obj.paid){obj.paidAmount=null;obj.extraPays=[];}
    else if(!(prevZ2&&prevZ2.paid)){obj.paidAmount=zReszta({...(prevZ2||{}),...obj});obj.extraPays=[];}
  }
  if(editingId){
    const i=zlecenia.findIndex(z=>z.id===editingId);
    if(i>=0){
      const prevDate=zlecenia[i].date, prevName=zlecenia[i].name;
      const prevSes=SESSION_KINDS.map(k=>zlecenia[i][k.field]||'').join('|');
      zlecenia[i]={...zlecenia[i],...obj};
      // termin w Google Calendar musi nadążać za edycją zlecenia
      if(zlecenia[i].date&&(prevDate!==zlecenia[i].date||prevName!==zlecenia[i].name||!zlecenia[i].gcalEventId))
        gcalSyncZlecenie(zlecenia[i]);
      if(prevSes!==SESSION_KINDS.map(k=>zlecenia[i][k.field]||'').join('|')||prevName!==zlecenia[i].name)
        gcalSyncSessions(zlecenia[i]);
    }
  } else {
    const newZ={id:uid(),orderedItems:[],daySchedule:[],createdAt:Date.now(),...obj,updatedAt:Date.now()};
    zlecenia.push(newZ);
    if(newZ.date) gcalSyncZlecenie(newZ);
    gcalSyncSessions(newZ);
  }
  save();closeAddModal();renderAll();
}

async function finishZlecenie(id){
  const z=zlecenia.find(x=>x.id===id);if(!z)return;
  if(!await uiConfirm(`Zakończyć zlecenie „${z.name}"?\n\nKlient odebrał — karta zniknie z tablicy i trafi do 🗄 Archiwum (Zakończone).`))return;
  if(!await uiConfirm(`NA PEWNO zakończyć „${z.name}"?\n\nW razie pomyłki przywrócisz je z 🗄 Archiwum w górnej belce.`))return;
  z.status='zakonczone';z.archived=true;z.archivedAt=Date.now();
  save();closeDetail();renderAll();
  showDriveToast(`✅ Zakończono „${z.name}" — w Archiwum`);
  if(gdriveToken)gdriveSave();
}

async function restoreFromTrash(id){
  const t=trash.find(x=>x.id===id);if(!t||!t.z)return;
  const z=t.z;
  if(!await uiConfirm(`Przywrócić „${z.name}" na tablicę?${t.kind==='cancelled'?'\n\nAnulacja zostanie cofnięta — zlecenie znowu liczy się normalnie.':''}`))return;
  // nowe id: stare jest na liście skasowanych (synchronizacja), więc wracamy jako kopia
  const nz={...JSON.parse(JSON.stringify(z)),id:uid(),archived:false,updatedAt:Date.now()};
  const a=editArchive.find(x=>x.id===id);
  if(a){Object.assign(a,{cancelled:false,restoredAs:nz.id,archivedAt:Date.now()});saveEditArchive();}
  t.restoredAt=Date.now();saveTrash();updateTrashBtn();
  zlecenia.push(nz);
  save();renderAll();renderArchive();
  if(document.getElementById('view-dashboard')?.classList.contains('active'))renderDashboard();
  showDriveToast(`↩ Przywrócono „${z.name}"`);
  if(gdriveToken)gdriveSave();
}
async function purgeFromTrash(id){
  const t=trash.find(x=>x.id===id);if(!t)return;
  const n=t.z?.name||'to zlecenie';
  if(!await uiConfirm(`Usunąć „${n}" z kosza na stałe?`))return;
  if(!await uiConfirm(`NA PEWNO? „${n}" zniknie bezpowrotnie${t.kind==='cancelled'?' (zadatek nadal zostaje w przychodzie)':''}.`))return;
  t.purgedAt=Date.now();delete t.z;saveTrash();updateTrashBtn();renderArchive();
  if(gdriveToken)gdriveSave();
}

// Anulacja: klient odwołał, zadatek zostaje u fotografa → liczy się do przychodu, karta znika.
async function cancelZlecenie(id){
  const z=zlecenia.find(x=>x.id===id);if(!z)return;
  const kwota=zPaidAmount(z);
  const kw=Math.round(kwota).toLocaleString('pl')+' zł';
  if(!await uiConfirm(`Anulować zlecenie „${z.name}"?\n\nKarta zniknie z tablicy i z Planera.\nZadatek ${kw} zostaje i liczy się do przychodu ${(z.date||'').slice(0,4)}.`))return;
  if(!await uiConfirm(`NA PEWNO anulować „${z.name}"?\n\nKarta trafi do 🗄 Archiwum (górna belka) — stamtąd możesz ją przywrócić.`))return;
  archiveEditStats([z]);
  const map=new Map(editArchive.map(a=>[a.id,a]));
  const snap=map.get(z.id)||{id:z.id,name:z.name,cat:z.cat,customCat:z.customCat||'',date:z.date,startDate:z.date,editingFinished:''};
  map.set(z.id,{...snap,total:kwota,paid:kwota,pays:zPays(z).filter(p=>p.paid&&p.amount>0).map(p=>({k:p.k,amount:p.amount,date:p.date||''})),cancelled:true,cancelledAt:Date.now(),archivedAt:Date.now()});
  editArchive=[...map.values()];saveEditArchive();
  putInTrash(z,'cancelled');
  markDeleted([z.id]);
  zlecenia=zlecenia.filter(x=>x.id!==z.id);
  save();closeDetail();renderAll();
  if(document.getElementById('view-dashboard')?.classList.contains('active'))renderDashboard();
  showDriveToast(`⛔ Anulowano „${z.name}" — zadatek ${kw} w przychodzie, karta w Archiwum`);
  if(gdriveToken)gdriveSave();
}

async function deleteZlecenie(){
  if(!editingId)return;
  const _z=zlecenia.find(x=>x.id===editingId);
  const _n=(_z&&_z.name)?_z.name:'to zlecenie';
  if(!await uiConfirm(`Usunąć zlecenie „${_n}"?\n\nZniknie z tablicy, kalendarza i osi czasu.\nZadatek NIE będzie liczony do przychodu.\n(Jeśli klient odwołał i zadatek zostaje u Ciebie — otwórz kartę i użyj „⛔ Anuluj zlecenie".)`))return;
  if(!await uiConfirm(`NA PEWNO usunąć „${_n}"?\n\nKarta trafi do 🗄 Archiwum (górna belka) — stamtąd możesz ją przywrócić.`))return;
  const z=zlecenia.find(x=>x.id===editingId);
  if(z){ archiveEditStats([z]); putInTrash(z,'deleted'); }   // terminu w Google Calendar NIE kasujemy — zostaje jako zapis
  markDeleted([editingId]);
  zlecenia=zlecenia.filter(x=>x.id!==editingId);
  save();closeAddModal();renderAll();
  if(gdriveToken)gdriveSave();
}

// ══ DETAIL MODAL ══════════════════════════════════════════════════════════
let detailTab='info';

function openDetail(id){
  const z=zlecenia.find(x=>x.id===id);if(!z)return;
  detailTab='info';detailPkgEdit=false;detailDodatekEdit=null;
  renderDetailModal(id);
  document.getElementById('modal-detail').classList.add('open');
}

function renderDetailModal(id){
  const z=zlecenia.find(x=>x.id===id);if(!z)return;
  const cat=CATS[z.cat]||{};
  const done=(z.tasks||[]).filter(t=>t.done).length,total=(z.tasks||[]).length,pct=total?Math.round(done/total*100):0;
  const mapsUrl=z.location?`https://maps.google.com/?q=${encodeURIComponent(z.location)}`:null;
  let dlText='';
  if(z.status==='edycja_st'){
    if(z.editingFinished){
      const daysAgo=Math.round((new Date()-new Date(z.editingFinished))/(1000*60*60*24));
      const agoTxt=daysAgo===0?'dziś':daysAgo===1?'wczoraj':`${daysAgo} dni temu`;
      dlText=`🎬 Zakończenie edycji: <b style="color:#4ade80">${formatDate(z.editingFinished)}</b> <span style="color:var(--text3);font-size:11px">(${agoTxt})</span>`;
    } else if(z.deliveryDeadline){
      const dl=daysUntil(z.deliveryDeadline);
      dlText=`🎬 Zakończenie obróbki: <b style="color:${dl<0?'var(--danger)':dl<=7?'var(--warn)':'#4ade80'}">${formatDate(z.deliveryDeadline)}${dl<0?' (przekroczony '+Math.abs(dl)+'d)':dl===0?' (dziś!)':' (za '+dl+'d)'}</b>`;
    }
  }

  const statusChips=`<span class="s-chip ${!z.status||z.status===''?'active':''}" onclick="setStatus('${id}','')">📋 Wszystkie</span>`+cols.map(c=>`<span class="s-chip ${z.status===c.id?'active':''}" onclick="setStatus('${id}','${c.id}')">${c.icon} ${c.name}</span>`).join('');
  const tasksHtml=(z.tasks||[]).map(t=>`<div class="task-row"><div class="chk ${t.done?'on':''}" onclick="toggleTask('${id}','${t.id}')"></div><div class="task-lbl ${t.done?'done':''}">${esc(t.label)}</div><button class="task-del-btn" onclick="deleteDetailTask('${id}','${t.id}')" title="Usuń zadanie">✕</button></div>`).join('');
  const orderedHtml=renderOrderedItems(z);

  document.getElementById('modal-detail-body').innerHTML=`
    <div class="detail-stripe" style="background:${cat.color}"></div>
    <div class="modal-top">
      <span class="card-cat" style="background:${cat.dim};color:${cat.color}">${cat.icon||''} ${esc(getCatLabel(z))}</span>
      <div style="display:flex;gap:6px">
        <button class="btn-ghost" style="padding:5px 10px;font-size:12px" onclick="openEditModal('${id}')">✏️ Edytuj</button>
        <button class="modal-close" onclick="closeDetail()">✕</button>
      </div>
    </div>
    <div class="detail-name">${esc(z.name)}</div>
    <div class="detail-meta">
      ${z.date?`📅 ${formatDate(z.date)}<br>`:''}
      ${sessionEntries(z).map(sx=>{
        const head=`${sx.icon} ${sx.label[0].toUpperCase()+sx.label.slice(1)}: <b>${formatDate(sx.date)}</b>`;
        if(sx.kind!=='narz'||!sesjaNarzKwota(z))return head+'<br>';
        const op=sesjaNarzOplacona(z);
        return `${head} <span class="ses-pay ${op?'paid':''}" onclick="toggleSesjaNarzPaid('${z.id}')">${sesjaNarzKwota(z).toLocaleString('pl')} zł · ${op?'✓ opłacona':'○ nieopłacona'}</span><br>`;
      }).join('')}
      ${dlText?`${dlText}<br>`:''}
      ${zTotal(z)?(()=>{const p=zTotal(z),d=zPaidAmount(z),r=p-d;
        const czesci=[`pakiet ${(Number(z.price)||0).toLocaleString('pl')} zł`];
        zDodatki(z).filter(d=>Number(d.price)).forEach(d=>czesci.push(`${esc(d.name||'dodatek')} ${Number(d.price).toLocaleString('pl')} zł`));
        if(sesjaNarzKwota(z))czesci.push(`💍 sesja narzeczeńska ${sesjaNarzKwota(z).toLocaleString('pl')} zł`);
        const brk=czesci.length>1?`<div style="font-size:11px;color:var(--text3);margin-top:1px">↳ ${czesci.join(' + ')}</div>`:'';
        const bezCeny=zDodatki(z).filter(x=>!Number(x.price)).length;
        const nadplata=Math.max(0,d-p);
        const ostrz=[];
        if(bezCeny)ostrz.push(`⚠ ${bezCeny===1?'1 pozycja bez ceny':bezCeny+' pozycji bez ceny'} — nie wchodzi do sumy`);
        if(nadplata)ostrz.push(`⚠ Nadpłata: ${nadplata.toLocaleString('pl')} zł`);
        if(sesjaNarzOplacona(z)&&Number(z.deposit))ostrz.push('⚠ Sesja narzeczeńska liczy się osobno — sprawdź, czy zadatek już jej nie zawiera');
        const warn=ostrz.length?`<div style="font-size:11px;color:var(--warn);margin-top:2px">${ostrz.join('<br>')}</div>`:'';
        return `💰 ${p.toLocaleString('pl')} zł${brk}${warn}`;})():''}
    </div>
    ${zTotal(z)?renderPayBox(z):''}
    ${z.status&&z.status===lastColId()?`<button class="card-finish-order-btn" style="margin:0 0 10px" onclick="finishZlecenie('${id}')">✅ Zakończ zlecenie — klient odebrał</button>`:''}
    ${!z.status?`<button class="card-cancel-btn" style="margin:0 0 10px;font-size:11px;padding:5px 6px" onclick="cancelZlecenie('${id}')" title="Klient odwołał — zadatek zostaje w przychodzie">⛔ Anuluj zlecenie (zadatek zostaje)</button>`:''}
    ${z.status==='edycja_st'?`<div style="margin-bottom:10px;font-size:12px;display:flex;align-items:center;gap:6px;flex-wrap:wrap">
      ${z.editingFinished
        ?`<span style="color:#4ade80">✓ Zakończono edycję: <b>${formatDate(z.editingFinished)}</b></span>
           <button class="btn-ghost" style="font-size:11px;padding:2px 8px" onclick="unmarkEditingDoneDetail('${id}')">cofnij</button>`
        :`<span style="color:var(--text3)">Termin obróbki: <b style="color:var(--text)">${z.deliveryDeadline?formatDate(z.deliveryDeadline):'nie ustawiono'}</b>${z.deadlineManual?' <span style="font-size:10px;color:var(--warn)">(termin ręczny)</span>':(hasSessions(z.cat)&&z.sesjaSlub?' <span style="font-size:10px">(od sesji ślubnej)</span>':'')}</span>
           <button class="btn-ghost" style="font-size:11px;padding:2px 8px" onclick="editDeadlineDetail('${id}')">✏ Zmień</button>
           <button class="btn-ghost" style="font-size:11px;padding:2px 8px;color:var(--chrzest);border-color:#38bdf844" title="Przelicz z ustawień: ${suggestedDeadline(z)?formatDate(suggestedDeadline(z))+' ('+editDaysFor(z.cat)+' dni od '+formatDate(editStartDate(z))+')':'brak daty startu'}" onclick="resetDeadlineAuto('${id}')">🔄 Auto</button>
           <button class="btn-ghost" style="font-size:11px;padding:2px 8px;color:#4ade80;border-color:#4ade8044" onclick="markEditingDoneDetail('${id}')">✓ Zakończ</button>`
      }
    </div>`:''}

    <div class="detail-tabs">
      <button class="dtab ${detailTab==='info'?'active':''}" onclick="switchDetailTab('${id}','info')">Zadania</button>
      <button class="dtab ${detailTab==='ordered'?'active':''}" onclick="switchDetailTab('${id}','ordered')">📦 Zamówienia</button>
      ${hasSessions(z.cat)?`<button class="dtab ${detailTab==='sched'?'active':''}" onclick="switchDetailTab('${id}','sched')">🕐 Harmonogram</button>`:''}
    </div>

    <div class="dtab-panel ${detailTab==='info'?'active':''}">
      <div class="detail-sec">Status</div>
      <div class="status-chips">${statusChips}</div>
      ${renderDetailPackage(z)}
      ${renderDetailAddons(z)}
      ${(()=>{const fields=CAT_ADDR[z.cat]||[];const adr=z.adresy||{};const rows=fields.filter(f=>adr[f.id]).map(f=>`<div style="margin-bottom:4px"><span style="color:var(--text3);font-size:10px">${f.label}</span><br>${esc(adr[f.id])}</div>`).join('');return rows?`<div class="detail-sec">Adresy</div><div style="background:var(--surface2);border-radius:7px;padding:8px 10px;font-size:12px;color:var(--text2)">${rows}</div>`:'';})()}
      ${z.notes?`<div class="detail-sec">Notatki</div><div style="background:var(--surface2);border-radius:7px;padding:8px 10px;font-size:12px;color:var(--text2);white-space:pre-wrap;line-height:1.7">${esc(z.notes)}</div>`:''}
      ${total?`<div class="detail-sec">Zadania — ${done}/${total} (${pct}%)</div><div class="pbar-bg"><div class="pbar-fill" style="width:${pct}%;background:${cat.color}"></div></div>`:'<div class="detail-sec">Zadania</div>'}
      <div class="tasks-list">${tasksHtml}</div>
      <div style="display:flex;gap:6px;margin-top:8px">
        <input class="form-input" id="d-new-task-${id}" placeholder="Nowe zadanie..." style="flex:1;font-size:12px;padding:6px 8px" onkeydown="if(event.key==='Enter'){event.preventDefault();addDetailTask('${id}');}" />
        <button class="btn-sm" onclick="addDetailTask('${id}')">+ Dodaj</button>
      </div>
    </div>

    <div class="dtab-panel ${detailTab==='ordered'?'active':''}">
      ${orderedHtml}
    </div>
    ${hasSessions(z.cat)?`<div class="dtab-panel ${detailTab==='sched'?'active':''}">${renderDaySchedule(z)}</div>`:''}
    <div style="height:6px"></div>
  `;
}

function switchDetailTab(id,tab){detailTab=tab;renderDetailModal(id);}

// ── Pakiet na karcie klienta: podgląd + edycja lokalna (nie rusza szablonu) ──
let detailPkgEdit=false;

function renderDetailPackage(z){
  const id=z.id;
  if(detailPkgEdit){
    const opts=getPackages(z.cat);
    const pickers=opts.length?`<div class="cat-picker" style="margin-bottom:6px">${opts.map(p=>
      `<button class="cat-btn" onclick="applyPackageToDetail('${id}','${p.id}')" title="Wstaw zawartość z cennika">${esc(p.name)}</button>`).join('')}</div>`:'';
    return `<div class="detail-sec">Pakiet — edycja</div>
      ${pickers}
      <textarea class="form-textarea" id="d-pakiet-${id}" style="min-height:130px;font-size:12px">${esc(z.pakiet||'')}</textarea>
      <div style="display:flex;gap:6px;justify-content:flex-end;margin-top:6px">
        <button class="btn-ghost" style="font-size:11px;padding:4px 10px" onclick="detailPkgEdit=false;renderDetailModal('${id}')">Anuluj</button>
        <button class="btn-sm" onclick="saveDetailPackage('${id}')">✓ Zapisz</button>
      </div>`;
  }
  const lines=packageLines(z.pakiet);
  const body=lines.length
    ? `<div style="font-weight:600;color:var(--text);margin-bottom:4px">📋 ${esc(lines[0])}</div>`+
      lines.slice(1).map(l=>`<div style="display:flex;gap:6px"><span style="color:var(--text3)">–</span><span>${esc(l)}</span></div>`).join('')
    : `<span style="color:var(--text3)">Brak pakietu — kliknij „Edytuj", żeby wybrać z cennika lub wpisać własny.</span>`;
  return `<div class="detail-sec" style="display:flex;align-items:center;justify-content:space-between">
      <span>Pakiet</span>
      <button class="btn-ghost" style="font-size:11px;padding:2px 8px" onclick="detailPkgEdit=true;renderDetailModal('${id}')">✏ Edytuj</button>
    </div>
    <div style="background:var(--surface2);border-radius:7px;padding:8px 10px;font-size:12px;color:var(--text2);line-height:1.8">${body}</div>`;
}

// ── Dodatki na karcie klienta ──────────────────────────────────────────────
// Wygląda jak blok pakietu: lista pozycji z kwotami. Przy każdej ołówek,
// pod ołówkiem edycja nazwy i kwoty oraz kosz.
let detailDodatekEdit=null;

function renderDetailAddons(z){
  const id=z.id;
  const lista=zDodatki(z);
  const suma=zDodatkiSuma(z);
  const wiersze=lista.map(d=>{
    if(d.id===detailDodatekEdit) return `
      <div style="display:flex;gap:6px;align-items:center;margin-bottom:6px">
        <input class="form-input" id="dod-name-${d.id}" value="${esc(d.name||'')}" placeholder="Nazwa dodatku" style="flex:1;font-size:12px;padding:5px 8px" />
        <input class="form-input" id="dod-price-${d.id}" type="number" min="0" value="${d.price??''}" placeholder="kwota" style="width:92px;font-size:12px;padding:5px 8px" />
        <span style="font-size:11px;color:var(--text3)">zł</span>
        <button class="btn-sm" style="padding:3px 8px;font-size:11px" title="Zapisz" onclick="zapiszDodatek('${id}','${d.id}')">✓</button>
        <button class="task-del-btn" title="Usuń dodatek" onclick="usunDodatek('${id}','${d.id}')">🗑</button>
      </div>`;
    return `
      <div style="display:flex;gap:8px;align-items:center;margin-bottom:5px">
        <span style="color:var(--text3)">–</span>
        <span style="flex:1;min-width:0">${esc(d.name||'(bez nazwy)')}</span>
        <b style="color:var(--sesja);white-space:nowrap">${kwotaTxt(d.price)}</b>
        <button class="btn-ghost" style="font-size:10px;padding:2px 7px" title="Edytuj" onclick="edytujDodatek('${id}','${d.id}')">✏</button>
      </div>`;
  }).join('');
  // Zapisana karta: pokazujemy TYLKO wybrane dodatki z kwotą (bez listy podpowiedzi).
  // Listę do wyboru ma formularz edycji (renderAddons → #addon-suggest).
  if(!lista.length) return '';
  return `<div class="detail-sec" style="display:flex;align-items:center;justify-content:space-between">
      <span>Dodatki poza pakietem</span>
      ${suma?`<span style="font-size:11px;color:var(--sesja);font-weight:600">+ ${suma.toLocaleString('pl')} zł</span>`:''}
    </div>
    <div style="background:var(--surface2);border-radius:7px;padding:8px 10px;font-size:12px;color:var(--text2);line-height:1.7">
      ${wiersze}
    </div>`;
}

function edytujDodatek(zId,dId){ detailDodatekEdit=dId; renderDetailModal(zId); }
function zapiszDodatek(zId,dId){
  const z=zlecenia.find(x=>x.id===zId);if(!z)return;
  const d=zDodatki(z).find(x=>x.id===dId);if(!d)return;
  const n=document.getElementById('dod-name-'+dId), c=document.getElementById('dod-price-'+dId);
  if(n)d.name=(n.value||'').trim();
  if(c)d.price=Math.max(0,Number(String(c.value).replace(',','.'))||0)||null;
  const t=(z.tasks||[]).find(x=>x.id==='dod_'+dId);
  if(t&&!t.done&&d.name)t.label=czystaNazwa(d.name);
  detailDodatekEdit=null;
  save();renderDetailModal(zId);renderAll();
}
function usunDodatek(zId,dId){
  const z=zlecenia.find(x=>x.id===zId);if(!z)return;
  z.dodatki=zDodatki(z).filter(d=>d.id!==dId);
  const t=(z.tasks||[]).find(x=>x.id==='dod_'+dId);
  if(t&&!t.done)z.tasks=z.tasks.filter(x=>x.id!=='dod_'+dId);
  detailDodatekEdit=null;
  save();renderDetailModal(zId);renderAll();
}

async function applyPackageToDetail(zId,pkgId){
  const z=zlecenia.find(x=>x.id===zId);if(!z)return;
  const p=findPackage(z.cat,pkgId);if(!p)return;
  const ta=document.getElementById('d-pakiet-'+zId);
  if(ta&&ta.value.trim()&&!await uiConfirm('Nadpisać treść pakietu zawartością z cennika „'+p.name+'"?'))return;
  if(ta)ta.value=packageToText(p);
}

function saveDetailPackage(zId){
  const z=zlecenia.find(x=>x.id===zId);if(!z)return;
  const ta=document.getElementById('d-pakiet-'+zId);
  const txt=(ta?.value||'').trim();
  // dopasuj pakietId po nazwie (1. linia), żeby karta wiedziała z czego wyszła
  const firstLine=txt.split('\n')[0].trim().toLowerCase();
  const match=getPackages(z.cat).find(p=>p.name.trim().toLowerCase()===firstLine);
  z.pakiet=txt;
  z.pakietId=match?match.id:null;
  detailPkgEdit=false;
  save();renderDetailModal(zId);renderAll();
  showDriveToast('✅ Pakiet zapisany w zleceniu');
}

function addDetailTask(zId){
  const z=zlecenia.find(x=>x.id===zId);if(!z)return;
  const inp=document.getElementById('d-new-task-'+zId);
  const label=(inp?.value||'').trim();
  if(!label)return;
  if(!z.tasks)z.tasks=[];
  z.tasks.push({id:'c_'+uid(),label,done:false});
  save();renderDetailModal(zId);renderAll();
}

// ── Ordered Items (#14)
function renderOrderedItems(z){
  const items=(z.orderedItems||[]);
  const products=['Fotoksiążka','Album','Pendrive','Odbitki','USB'];
  let h=`<div class="detail-sec">Zamówione produkty</div>`;
  items.forEach(o=>{
    const recvCls=o.receivedDate?'yes':'no';
    h+=`<div class="order-item">
      <div class="order-name">${esc(o.name)}</div>
      <div class="order-dates">Zamówiono: ${o.orderedDate?formatDate(o.orderedDate):'—'}</div>
      <div class="order-recv ${recvCls}" onclick="toggleOrderReceived('${z.id}','${o.id}')">${o.receivedDate?'✓ Odebrano':'Oczekuje'}</div>
      <button class="order-del" onclick="deleteOrder('${z.id}','${o.id}')">✕</button>
    </div>`;
  });
  h+=`<div class="order-add-row">
    <select class="form-input" id="order-name-${z.id}" style="flex:.8;font-size:12px;padding:6px 8px">
      ${products.map(p=>`<option>${p}</option>`).join('')}
      <option value="__custom">Własna nazwa...</option>
    </select>
    <input class="form-input" id="order-date-${z.id}" type="date" style="flex:.6" value="${todayISO()}" />
    <button class="btn-sm" onclick="addOrderItem('${z.id}')">+ Dodaj</button>
  </div>`;
  return h;
}

function addOrderItem(zId){
  const z=zlecenia.find(x=>x.id===zId);if(!z)return;
  if(!z.orderedItems)z.orderedItems=[];
  const sel=document.getElementById('order-name-'+zId);
  const dateEl=document.getElementById('order-date-'+zId);
  let name=sel?.value||'Produkt';
  if(name==='__custom'){name=prompt('Podaj nazwę produktu:')||'Produkt';}
  z.orderedItems.push({id:uid(),name,orderedDate:dateEl?.value||'',receivedDate:null});
  save();renderDetailModal(zId);
}

function toggleOrderReceived(zId,oId){
  const z=zlecenia.find(x=>x.id===zId);if(!z)return;
  const o=(z.orderedItems||[]).find(x=>x.id===oId);if(!o)return;
  o.receivedDate=o.receivedDate?null:todayISO();
  save();renderDetailModal(zId);
}

function deleteOrder(zId,oId){
  const z=zlecenia.find(x=>x.id===zId);if(!z)return;
  z.orderedItems=(z.orderedItems||[]).filter(x=>x.id!==oId);
  save();renderDetailModal(zId);
}

// ── Wedding Day Schedule (#10)
function renderDaySchedule(z){
  const items=z.daySchedule||[];
  let h=`<div class="detail-sec">Harmonogram dnia ślubu</div>`;
  if(!items.length)h+=`<div style="color:var(--text3);font-size:12px;margin-bottom:8px">Brak harmonogramu. Dodaj punkty lub użyj szablonu.</div>`;
  else items.forEach(s=>{
    const t=s.time==='24:00'?'23:59':(s.time||'');
    h+=`<div class="sched-item"><input type="time" class="sched-time-in" value="${esc(t)}" onchange="updateSchedItem('${z.id}','${s.id}','time',this.value)" /><input class="sched-act-in" value="${esc(s.activity)}" placeholder="Opis punktu..." onchange="updateSchedItem('${z.id}','${s.id}','activity',this.value)" onkeydown="if(event.key==='Enter')this.blur()" /><button class="sched-del" title="Usuń punkt" onclick="deleteSchedItem('${z.id}','${s.id}')">✕</button></div>`;
  });
  h+=`<div class="sched-add-row">
    <input class="form-input" id="sched-time-${z.id}" type="time" style="flex:.3" value="10:00" />
    <input class="form-input" id="sched-act-${z.id}" placeholder="Opis punktu..." style="flex:1" />
    <button class="btn-sm" onclick="addSchedItem('${z.id}')">+ Dodaj</button>
  </div>
  <button class="btn-sm" style="margin-top:7px;width:100%;text-align:center" onclick="loadSchedTemplate('${z.id}')">📋 Załaduj szablon wesela</button>`;
  return h;
}

function addSchedItem(zId){
  const z=zlecenia.find(x=>x.id===zId);if(!z)return;
  if(!z.daySchedule)z.daySchedule=[];
  const time=document.getElementById('sched-time-'+zId)?.value||'';
  const act=document.getElementById('sched-act-'+zId)?.value.trim()||'';
  if(!act)return;
  z.daySchedule.push({id:uid(),time,activity:act});
  z.daySchedule.sort((a,b)=>a.time.localeCompare(b.time));
  save();renderDetailModal(zId);
}

// Edycja istniejącego punktu (szablon i własne) — godzina przesortowuje listę.
function updateSchedItem(zId,sId,field,val){
  const z=zlecenia.find(x=>x.id===zId);if(!z)return;
  const s=(z.daySchedule||[]).find(x=>x.id===sId);if(!s)return;
  if(field==='activity'){val=val.trim();if(!val){renderDetailModal(zId);return;}}
  s[field]=val;
  save();
  if(field==='time'){z.daySchedule.sort((a,b)=>(a.time||'').localeCompare(b.time||''));renderDetailModal(zId);}
}

function deleteSchedItem(zId,sId){
  const z=zlecenia.find(x=>x.id===zId);if(!z)return;
  z.daySchedule=(z.daySchedule||[]).filter(x=>x.id!==sId);
  save();renderDetailModal(zId);
}

async function loadSchedTemplate(zId){
  const z=zlecenia.find(x=>x.id===zId);if(!z)return;
  if(z.daySchedule?.length&&!await uiConfirm('Zastąpić obecny harmonogram szablonem?'))return;
  z.daySchedule=WEDDING_SCHEDULE_TEMPLATE.map(s=>({...s,id:uid()}));
  save();renderDetailModal(zId);
}

function toggleTask(zId,tId){
  const z=zlecenia.find(x=>x.id===zId);if(!z)return;
  const t=(z.tasks||[]).find(x=>x.id===tId);if(t)t.done=!t.done;
  save();renderDetailModal(zId);renderKanban();if(calView==='grid')renderDayStrip();else renderCalList();
}

function deleteDetailTask(zId,tId){
  const z=zlecenia.find(x=>x.id===zId);if(!z)return;
  z.tasks=(z.tasks||[]).filter(t=>t.id!==tId);
  save();renderDetailModal(zId);renderKanban();
}

function setStatus(zId,status){
  const z=zlecenia.find(x=>x.id===zId);if(!z)return;
  z.status=status;
  if(status==='edycja_st'&&editStartDate(z)&&!z.deliveryDeadline){
    z.deliveryDeadline=suggestedDeadline(z);
  }
  save();renderDetailModal(zId);renderKanban();
}

function closeDetail(){document.getElementById('modal-detail').classList.remove('open');}

// ══ SETTINGS ════════════════════════════════════════════════════════════════
function openSettings(){
  const container=document.getElementById('settings-edit-days');
  container.innerHTML='';
  const labels={};Object.entries(CATS).forEach(([k,v])=>labels[k]=v.icon+' '+v.label);
  Object.keys(labels).forEach(key=>{
    container.innerHTML+=`<label style="display:flex;flex-direction:column;gap:4px;font-size:13px"><span style="opacity:.8">${labels[key]}</span><div style="display:flex;align-items:center;gap:6px"><input type="number" id="sett-${key}" value="${EDIT_DAYS[key]||30}" min="1" max="365" style="width:70px;padding:6px 8px;background:var(--surface2);border:1px solid var(--border);border-radius:6px;color:var(--text);font-size:14px;text-align:center"><span style="opacity:.5;font-size:12px">dni</span></div></label>`;
  });
  pkgDraft=clonePackages(PACKAGES);
  addonDraft=JSON.parse(JSON.stringify(ADDONS));
  Object.keys(CATS).forEach(k=>{if(!Array.isArray(addonDraft[k]))addonDraft[k]=[];});
  pkgTab=pkgTab||'wesele';
  renderPkgCatTabs();renderPkgEditor();renderAddonEditor();
  document.getElementById('modal-settings').classList.add('open');
}
function closeSettings(){document.getElementById('modal-settings').classList.remove('open');}
function saveSettings(){
  const oldDays={...EDIT_DAYS};
  Object.keys(CATS).forEach(key=>{
    const el=document.getElementById('sett-'+key);if(!el)return;
    const v=parseInt(el.value,10);
    if(v>0)EDIT_DAYS[key]=v;
  });
  localStorage.setItem('foto_edit_days',JSON.stringify(EDIT_DAYS));
  // Przeliczenie WSTECZ: zmiana liczby dni obróbki aktualizuje terminy istniejących zleceń.
  // Obejmuje kategorie, których wartość zmieniono; pomija zlecenia z zakończoną obróbką.
  // Zapis ustawień odświeża wszystkie AUTOMATYCZNE terminy (ręcznych i zakończonych nie rusza).
  const n=refreshAllDeadlines();
  if(n){save();renderAll();}
  window._settDeadlineN=n;
  readPkgEditor();
  PACKAGES=clonePackages(pkgDraft);
  savePackages();
  readAddonEditor();
  ADDONS=JSON.parse(JSON.stringify(addonDraft));
  saveAddons();
  touchSettings();   // ustawienia pojadą na Drive i do eksportu
  closeSettings();
  // otwarty formularz / karta klienta mają od razu nową listę podpowiedzi
  if(document.getElementById('modal-add').classList.contains('open'))renderAddons();
  showDriveToast('✅ Zapisano'+(window._settDeadlineN?' · przeliczono terminy: '+window._settDeadlineN+' zleceń':''));
}

// ══ EDYTOR PAKIETÓW W USTAWIENIACH ═════════════════════════════════════════
let pkgDraft={}, pkgTab='wesele';

function renderPkgCatTabs(){
  document.getElementById('pkg-cat-tabs').innerHTML=Object.entries(CATS).map(([k,v])=>{
    const sel=pkgTab===k;const n=(pkgDraft[k]||[]).length;
    return `<button class="cat-btn ${sel?'sel':''}" style="${sel?'background:'+v.color+';border-color:'+v.color:''}" onclick="switchPkgTab('${k}')">${v.icon} ${v.label} <span style="opacity:.6">(${n})</span></button>`;
  }).join('');
}

function switchPkgTab(cat){readPkgEditor();readAddonEditor();pkgTab=cat;renderPkgCatTabs();renderPkgEditor();renderAddonEditor();}

// ── Edytor podpowiedzi dodatków (ta sama zakładka kategorii co pakiety) ──
let addonDraft={};
function renderAddonEditor(){
  const el=document.getElementById('addon-editor');if(!el)return;
  const lista=addonDraft[pkgTab]||[];
  const c=CATS[pkgTab]||{};
  el.innerHTML=`
    <label style="font-size:10px;color:var(--text3);text-transform:uppercase;letter-spacing:.5px">Dodatki dla: <span style="color:${c.color||'var(--text2)'}">${c.icon||''} ${esc(c.label||pkgTab)}</span></label>
    <textarea class="form-textarea" id="addon-draft-ta" style="min-height:120px;font-size:12px;margin-top:3px"
      placeholder="🎬 Teledysk&#10;📕 Fotoksiążka dla rodziców&#10;🖼 Odbitki / dodruki">${esc(lista.join('\n'))}</textarea>`;
}
function readAddonEditor(){
  const ta=document.getElementById('addon-draft-ta');if(!ta)return;
  addonDraft[pkgTab]=ta.value.split('\n').map(x=>x.trim()).filter(Boolean);
}
async function restoreDefaultAddons(){
  if(!await uiConfirm('Przywrócić domyślne dodatki dla kategorii „'+(CATS[pkgTab]?.label||pkgTab)+'"? Twoja lista dla tej kategorii przepadnie.'))return;
  addonDraft[pkgTab]=(ADDON_SUGGEST[pkgTab]||[]).slice();
  renderAddonEditor();
}

function renderPkgEditor(){
  const list=pkgDraft[pkgTab]||[];
  const el=document.getElementById('pkg-editor');
  if(!list.length){el.innerHTML='<div style="font-size:12px;color:var(--text3);padding:8px 2px">Brak pakietów w tej kategorii. Dodaj pakiet poniżej — albo zostaw pusto, wtedy w zleceniu wpiszesz zawartość ręcznie.</div>';return;}
  el.innerHTML=list.map((p,i)=>`
    <div style="background:var(--surface2);border:1px solid var(--border);border-radius:8px;padding:10px;margin-bottom:8px">
      <div style="display:flex;gap:6px;align-items:center;margin-bottom:8px">
        <input class="form-input pkg-f" data-i="${i}" data-f="name" value="${esc(p.name||'')}" placeholder="Nazwa pakietu" style="flex:1;font-size:13px;padding:6px 8px" />
        <button class="task-del-btn" onclick="deletePackageFromDraft(${i})" title="Usuń pakiet">✕</button>
      </div>
      <label style="font-size:10px;color:var(--text3);text-transform:uppercase;letter-spacing:.5px">Zawartość (1 pozycja = 1 linia)</label>
      <textarea class="form-textarea pkg-f" data-i="${i}" data-f="items" style="min-height:96px;font-size:12px;margin-top:3px">${esc((p.items||[]).join('\n'))}</textarea>
      <label style="font-size:10px;color:var(--text3);text-transform:uppercase;letter-spacing:.5px;display:block;margin-top:8px">Zadania do wykonania (1 na linię)</label>
      <textarea class="form-textarea pkg-f" data-i="${i}" data-f="tasks" style="min-height:96px;font-size:12px;margin-top:3px">${esc((p.tasks||[]).map(t=>t.label).join('\n'))}</textarea>
    </div>`).join('');
}

function readPkgEditor(){
  const list=pkgDraft[pkgTab];
  if(!list||!list.length)return;
  document.querySelectorAll('#pkg-editor .pkg-f').forEach(el=>{
    const p=list[+el.dataset.i];if(!p)return;
    const f=el.dataset.f;
    if(f==='name')p.name=el.value.trim()||'Pakiet';
    else if(f==='items')p.items=el.value.split('\n').map(s=>s.replace(/^[-–•]\s*/,'').trim()).filter(Boolean);
    else if(f==='tasks'){
      const old=p.tasks||[];
      p.tasks=el.value.split('\n').map(s=>s.trim()).filter(Boolean).map(label=>{
        const prev=old.find(t=>t.label===label);
        if(prev)return {id:prev.id,label};
        const known=Object.keys(TASK_LABELS).find(k=>TASK_LABELS[k]===label);
        return {id:known||('c_'+uid()),label};
      });
    }
  });
}

function addPackageToDraft(){
  readPkgEditor();
  if(!pkgDraft[pkgTab])pkgDraft[pkgTab]=[];
  pkgDraft[pkgTab].push({id:'p_'+uid(),name:'Nowy pakiet',items:[],tasks:T(['selekcja','obrobka'])});
  renderPkgCatTabs();renderPkgEditor();
}

async function deletePackageFromDraft(i){
  readPkgEditor();
  const p=(pkgDraft[pkgTab]||[])[i];
  if(!p||!await uiConfirm('Usunąć pakiet „'+p.name+'"? Zlecenia, które go już mają, zachowają swoją zawartość.'))return;
  pkgDraft[pkgTab].splice(i,1);
  renderPkgCatTabs();renderPkgEditor();
}

async function restoreDefaultPackages(){
  if(!await uiConfirm('Przywrócić domyślne pakiety z oferty dla kategorii „'+(CATS[pkgTab]?.label||pkgTab)+'"? Twoje zmiany w tej kategorii przepadną.'))return;
  pkgDraft[pkgTab]=clonePackages(PACKAGES_DEFAULTS[pkgTab]||[]);
  renderPkgCatTabs();renderPkgEditor();
}

// ══ QUICK ADD (#20) ════════════════════════════════════════════════════════





// Keyboard shortcut
document.addEventListener('keydown',e=>{
  const ae=document.activeElement;
  const typing=ae&&(['INPUT','TEXTAREA','SELECT'].includes(ae.tagName)||ae.isContentEditable);
  // „N" = nowe zlecenie tylko w Planerze/Timeline/Dashboardzie/Roku — nigdy w trakcie pisania ani w edytorze ofert/umów
  if(e.key==='n'&&!e.metaKey&&!e.ctrlKey&&!e.altKey&&!typing&&!['oferty','umowy'].includes(mainView)){
    e.preventDefault();openAddModal();
  }
  if(e.key==='Escape'){
    closeAddModal();closeDetail();closeMonthPicker();
  }
});

// ══ NOTIFICATIONS ══════════════════════════════════════════════════════════
function getUpcoming(days=7){
  // Porównujemy ciągi ISO (nie obiekty Date) — mieszanie UTC z czasem lokalnym
  // skracało okno o jeden dzień i gubiło termin dokładnie za `days` dni.
  const t=todayISO();
  const limit=addDaysISO(t,days);
  const wOknie=ds=>!!ds&&ds>=t&&ds<=limit;
  const results=[];
  visibleZ().forEach(z=>{
    if(wOknie(z.date))results.push({...z,_alertDate:z.date,_alertType:'sesja'});
    sessionEntries(z).forEach(sx=>{if(wOknie(sx.date))results.push({...z,name:sx.title,_alertDate:sx.date,_alertType:'sesjaDod',_sesIcon:sx.icon});});
    if(z.deliveryDeadline&&z.deliveryDeadline!==z.date&&wOknie(z.deliveryDeadline))results.push({...z,_alertDate:z.deliveryDeadline,_alertType:'dostawa'});
    // zadatek wpisany, ale nieopłacony od 7+ dni (liczymy od dodania zadatku/zlecenia)
    const od=z.depositAddedAt||z.createdAt;
    if((Number(z.deposit)||0)>0&&z.depositPaid===false&&od&&Date.now()-od>=7*864e5)
      results.push({...z,_alertDate:t,_alertType:'zadatek',_dni:Math.floor((Date.now()-od)/864e5)});
  });
  try{const yy=new Date().getFullYear(),hid=finTaxIn(yy).hidden||{};
    finAdvice(yy).H.filter(h=>h.lvl==='alert'&&!hid[h.id]).forEach(h=>results.push({id:'',name:h.t.replace(/<[^>]+>/g,''),cat:'inne',_alertDate:t,_alertType:'podatek'}));}catch(e){}
  return results.sort((a,b)=>a._alertDate.localeCompare(b._alertDate));
}
function updateNotifBadge(){const u=getUpcoming(7);const b=document.getElementById('notif-badge');if(u.length){b.textContent=u.length;b.style.display='';}else b.style.display='none';}
function toggleNotifDropdown(){const dd=document.getElementById('notif-dropdown');const open=dd.style.display!=='none';if(open){dd.style.display='none';return;}renderNotifList();dd.style.display='';}
function renderNotifList(){
  const upcoming=getUpcoming(14);
  const list=document.getElementById('notif-list');
  if(!upcoming.length){list.innerHTML='<div class="notif-empty">Brak terminów w ciągu 14 dni</div>';return;}
  list.innerHTML=upcoming.map(z=>{
    const diff=daysUntil(z._alertDate);
    const zad=z._alertType==='zadatek',pod=z._alertType==='podatek';
    if(pod)return `<div class="notif-item" onclick="setMainView('dashboard');toggleNotifDropdown()"><div class="notif-dot" style="background:#f87171"></div><div class="notif-info"><div class="notif-name">${esc(z.name)}</div><div class="notif-when">🧭 Finanse — zobacz Dashboard</div></div></div>`;
    const when=zad?`${z._dni} dni`:diff===0?'Dziś! 🔴':diff===1?'Jutro 🟠':`Za ${diff} dni`;
    const urgColor=zad?'#fbbf24':diff===0?'#ff4444':diff<=2?'#ff7a2f':'#4ade80';
    const typeLabel=zad?`💳 Zadatek nieopłacony (${Number(z.deposit).toLocaleString('pl')} zł)`:z._alertType==='dostawa'?'📦 Termin oddania':z._alertType==='sesjaDod'?`${z._sesIcon||'📸'} Sesja dodatkowa`:'📅 Sesja/ślub';
    return `<div class="notif-item" onclick="openDetail('${z.id}');toggleNotifDropdown()">
      <div class="notif-dot" style="background:${CATS[z.cat]?.color||'#888'}"></div>
      <div class="notif-info"><div class="notif-name">${esc(z.name)}</div><div class="notif-when">${typeLabel}</div></div>
      <div class="notif-urgency" style="background:${urgColor}20;color:${urgColor}">${when}</div>
    </div>`;
  }).join('');
}
async function requestNotifPermission(){
  if(!('Notification'in window)){uiAlert('Przeglądarka nie obsługuje powiadomień.');return;}
  const p=await Notification.requestPermission();
  if(p==='granted'){fireNotifications();uiAlert('Powiadomienia włączone!');}
  else uiAlert('Powiadomienia zablokowane w przeglądarce.');
}
function fireNotifications(){
  if(typeof Notification==='undefined'||Notification.permission!=='granted')return;
  const today=todayISO();
  let shown={}; try{ shown=JSON.parse(localStorage.getItem('foto_notif_shown')||'{}')||{}; }catch(e){ shown={}; }
  getUpcoming(3).forEach(z=>{
    const key=`${z.id}_${z._alertType}_${z._alertDate}_${today}`;
    if(shown[key])return;
    const diff=daysUntil(z._alertDate);
    const when=diff===0?'Dziś!':diff===1?'Jutro':`Za ${diff} dni`;
    if(z._alertType==='podatek'){new Notification('📷 FotoPlaner — finanse',{body:z.name,tag:'pod'+z.name+today});shown[key]=true;return;}
    const type=z._alertType==='dostawa'?'📦 Termin oddania':z._alertType==='sesjaDod'?'📸 Sesja dodatkowa':z._alertType==='zadatek'?'💳 Zadatek nieopłacony':'📅 Sesja';
    new Notification(`📷 ${z.name}`,{body:z._alertType==='zadatek'?`${type} od ${z._dni} dni (${Number(z.deposit).toLocaleString('pl')} zł)`:`${type} — ${when}`,tag:z.id+z._alertType+z._alertDate});
    shown[key]=true;
  });
  const swieze={};Object.keys(shown).forEach(k=>{if(k.endsWith('_'+today))swieze[k]=true;});
  localStorage.setItem('foto_notif_shown',JSON.stringify(swieze));
}

// ══ EXPORT / IMPORT ════════════════════════════════════════════════════════
function exportData(){
  const data={zlecenia,cols,todos,todosDeleted,editArchive,trash,offers,fin:finData,deleted:deletedIds,...settingsPayload(),exported:new Date().toISOString(),version:7};
  const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'});
  const url=URL.createObjectURL(blob);
  const a=document.createElement('a');a.href=url;a.download=`fotoplaner-${todayISO()}.json`;a.click();URL.revokeObjectURL(url);
}
async function importData(){
  const input=document.createElement('input');input.type='file';input.accept='.json';
  input.onchange=e=>{
    const file=e.target.files[0];if(!file)return;
    const reader=new FileReader();
    reader.onload=async ev=>{
      try{
        const data=JSON.parse(ev.target.result);
        if(!await uiConfirm(`Importować ${data.zlecenia?.length||0} zleceń? Obecne dane zostaną zastąpione.`))return;
        zlecenia=data.zlecenia||[];if(data.cols)cols=data.cols;
        markDeleted(data.deleted||[]);   // skasowane na drugim urządzeniu nie mają wracać
        deletedIds=deletedIds.filter(id=>!zlecenia.some(z=>z.id===id));localStorage.setItem('foto_deleted',JSON.stringify(deletedIds));
        if(Array.isArray(data.todos)){
          markTodoDeleted(data.todosDeleted||[]);
          todos=mergeTodosByNewest(todos,data.todos,new Set(todosDeleted)).list;
          localStorage.setItem('foto_todos',JSON.stringify(todos));
        }
        mergeEditArchive(data.editArchive||[]);mergeTrash(data.trash||[]);mergeOffers(data.offers||[]);mergeFin(data.fin);
        if(applySettings(data,true)) refreshAllDeadlines();   // ustawienia z kopii
        syncSignatures();
        save();saveCols();renderAll();
      }catch(e){uiAlert('Błąd: nieprawidłowy plik JSON.');}
    };
    reader.readAsText(file);
  };
  input.click();
}

// Close dropdowns on outside click
document.addEventListener('click',e=>{
  const wrap=document.getElementById('notif-wrap');
  if(!wrap.contains(e.target))document.getElementById('notif-dropdown').style.display='none';
  const dw=document.getElementById('drive-wrap');
  if(dw&&!dw.contains(e.target))hideDriveMenu();
});

function togglePaid(id){ payToggle(id,'reszta'); }
function togglePaidDetail(id){ payToggle(id,'reszta'); }
// Okienko wyboru daty z przyciskiem „Zapisz" — zamiast ukrytego <input>, który
// przy otwarciu kalendarza tracił fokus i sam się usuwał (picker znikał).
function pickDate(title,initial,onSave){
  document.querySelector('.dp-overlay')?.remove();
  const ov=document.createElement('div');ov.className='dp-overlay';
  ov.innerHTML=`<div class="dp-box"><div class="dp-title">${esc(title)}</div>
    <input type="date" class="form-input" value="${esc(initial||'')}" />
    <div class="dp-btns"><button class="btn-ghost" data-a="x">Anuluj</button><button class="btn-primary" data-a="ok">Zapisz</button></div></div>`;
  const inp=ov.querySelector('input');
  const close=()=>ov.remove();
  ov.querySelector('[data-a="x"]').onclick=close;
  ov.querySelector('[data-a="ok"]').onclick=()=>{if(!inp.value){inp.focus();return;}close();onSave(inp.value);};
  inp.addEventListener('keydown',e=>{if(e.key==='Enter')ov.querySelector('[data-a="ok"]').click();if(e.key==='Escape'){e.stopPropagation();close();}});
  document.body.appendChild(ov);
}
function markEditingDoneDetail(id){
  const z=zlecenia.find(x=>x.id===id);if(!z)return;
  pickDate('Data zakończenia obróbki',todayISO(),v=>{z.editingFinished=v;save();renderDetailModal(id);renderKanban();});
}
function unmarkEditingDoneDetail(id){
  const z=zlecenia.find(x=>x.id===id);if(!z)return;
  z.editingFinished='';
  save();renderDetailModal(id);renderKanban();
}
// Powrót z terminu ręcznego na automatyczny (przeliczenie z ustawień).
function resetDeadlineAuto(id){
  const z=zlecenia.find(x=>x.id===id);if(!z)return;
  const st=editStartDate(z);
  if(!st){uiAlert('Brak daty zlecenia — nie ma od czego liczyć terminu.');return;}
  z.deadlineManual=false;
  z.deliveryDeadline=addDaysISO(st,editDaysFor(z.cat));
  save();renderDetailModal(id);renderKanban();
  showDriveToast('🔄 Termin przeliczony: '+formatDate(z.deliveryDeadline)+' ('+editDaysFor(z.cat)+' dni od '+formatDate(st)+')');
}
function editDeadlineDetail(id){
  const z=zlecenia.find(x=>x.id===id);if(!z)return;
  pickDate('Termin obróbki',z.deliveryDeadline||todayISO(),v=>{z.deliveryDeadline=v;z.deadlineManual=true;save();renderDetailModal(id);renderKanban();});
}

function markEditingDone(id){
  const z=zlecenia.find(x=>x.id===id);if(!z)return;
  pickDate('Data zakończenia obróbki',todayISO(),v=>{z.editingFinished=v;save();renderKanban();});
}
// Sesja narzeczeńska rozliczana osobno — jeden klik zmienia stan opłacenia.
function toggleSesjaNarzPaid(id){
  const z=zlecenia.find(x=>x.id===id);if(!z||!sesjaNarzKwota(z))return;
  payToggle(id,'sesja');
}

function unmarkEditingDone(id){
  const z=zlecenia.find(x=>x.id===id);if(!z)return;
  z.editingFinished='';
  save();renderKanban();
}

function editDeadlineInline(id,el){
  const z=zlecenia.find(x=>x.id===id);if(!z)return;
  const input=document.createElement('input');
  input.type='date';input.value=z.deliveryDeadline||'';
  input.className='form-input';input.style.cssText='font-size:11px;padding:3px 6px;width:100%;margin-top:6px';
  el.replaceWith(input);input.focus();
  const save_=()=>{if(input.value){z.deliveryDeadline=input.value;z.deadlineManual=true;}save();renderKanban();};
  input.addEventListener('blur',save_);
  input.addEventListener('keydown',e=>{if(e.key==='Enter')input.blur();if(e.key==='Escape')renderKanban();});
}

