// FotoPlaner 1.20 — fp-2-widoki.js
window.FP_PARTS=(window.FP_PARTS||[]).concat({f:'fp-2-widoki.js',v:'1.20'});
// ══ MAIN VIEW SWITCHING ════════════════════════════════════════════════════
let mainView = 'planer';
function setMainView(v) {
  mainView = v;
  document.querySelectorAll('.main-view').forEach(el=>el.classList.remove('active'));
  document.querySelectorAll('.mnav').forEach(el=>el.classList.remove('active'));
  document.getElementById('view-'+(v==='umowy'?'oferty':v)).classList.add('active');
  document.querySelectorAll('.mnav')[['planer','timeline','dashboard','rok','oferty','umowy'].indexOf(v)].classList.add('active');
  document.getElementById('month-nav-area').style.display = v==='planer' ? '' : 'none';
  document.getElementById('cal-view-toggle').style.display = v==='planer' ? '' : 'none';
  if(v==='timeline') renderTimeline();
  if(v==='dashboard') renderDashboard();
  if(v==='rok') renderYear();
  if(v==='oferty'||v==='umowy') ofSetMode(v==='umowy'?'umowa':'oferta');
  const fab=document.querySelector('.qa-fab');if(fab)fab.style.display=(v==='oferty'||v==='umowy')?'none':'';
}

// ══ CALENDAR ═══════════════════════════════════════════════════════════════
let calYear, calMonth, selectedDate, calView='grid', mpYear;

function initCal() {
  const now=new Date();
  calYear=now.getFullYear(); calMonth=now.getMonth(); mpYear=calYear;
  selectedDate=toISODate(now);
  renderAll();
}

function shiftMonth(d) {
  calMonth+=d; if(calMonth<0){calMonth=11;calYear--;} if(calMonth>11){calMonth=0;calYear++;}
  renderAll();
}

function setCalView(v) {
  calView=v;
  document.getElementById('cal-grid-view').style.display=v==='grid'?'':'none';
  document.getElementById('cal-list-view').style.display=v==='list'?'':'none';
  document.getElementById('cal-day-strip').style.display=v==='grid'?'':'none';
  document.getElementById('tb-grid').classList.toggle('active',v==='grid');
  document.getElementById('tb-list').classList.toggle('active',v==='list');
  renderAll();
}

function fixMobileKanban(){
  if(window.innerWidth>680)return;
  const cols=document.getElementById('kanban-columns');
  if(!cols)return;
  const topbar=document.querySelector('.topbar');
  const cal=document.querySelector('.cal-panel');
  const toolbar=document.querySelector('.kanban-toolbar');
  const h=window.innerHeight-(topbar?topbar.offsetHeight:50)-(cal?cal.offsetHeight:240)-(toolbar?toolbar.offsetHeight:44);
  cols.style.height=Math.max(h,200)+'px';
  cols.style.overflowX='auto';
  cols.style.overflowY='auto';
  cols.style.touchAction='pan-x pan-y';
}
function renderAll() {
  document.getElementById('month-label').textContent=MONTHS_PL[calMonth]+' '+calYear;
  if(calView==='grid'){renderCalGrid();renderDayStrip();} else renderCalList();
  renderKanban(); updateNotifBadge(); renderTodos();
  setTimeout(fixMobileKanban,50);
}
window.addEventListener('resize',fixMobileKanban);

// Pozycje kalendarza dla dnia: zlecenia + osobne terminy sesji.
function calItemsForDate(ds){
  const out=[];
  visibleZ().forEach(z=>{
    if(z.date===ds) out.push({z,kind:null,name:z.name,icon:CATS[z.cat]?.icon||''});
    sessionEntries(z).forEach(sx=>{ if(sx.date===ds) out.push({z,kind:sx.kind,name:sx.title,icon:sx.icon}); });
  });
  return out;
}
// Wszystkie pozycje w danym miesiącu ('YYYY-MM'), chronologicznie.
function calItemsForMonth(prefix){
  const out=[];
  visibleZ().forEach(z=>{
    if(z.date&&z.date.startsWith(prefix)) out.push({z,kind:null,date:z.date,name:z.name,icon:CATS[z.cat]?.icon||''});
    sessionEntries(z).forEach(sx=>{ if(sx.date.startsWith(prefix)) out.push({z,kind:sx.kind,date:sx.date,name:sx.title,icon:sx.icon}); });
  });
  return out.sort((a,b)=>a.date.localeCompare(b.date));
}

function renderCalGrid() {
  const dowEl=document.getElementById('cal-dows');
  if(!dowEl.children.length) DAYS_SHORT.forEach(d=>{const e=document.createElement('div');e.className='cal-dow';e.textContent=d;dowEl.appendChild(e);});
  const grid=document.getElementById('cal-days'); grid.innerHTML='';
  const today=todayISO();
  const firstDow=(new Date(calYear,calMonth,1).getDay()+6)%7;
  const dim=new Date(calYear,calMonth+1,0).getDate();
  for(let i=0;i<firstDow;i++){const e=document.createElement('div');e.className='cal-day empty';grid.appendChild(e);}
  for(let d=1;d<=dim;d++){
    const ds=`${calYear}-${String(calMonth+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
    const el=document.createElement('div');el.className='cal-day';
    if(ds===today)el.classList.add('today');
    if(ds===selectedDate)el.classList.add('selected');
    const num=document.createElement('div');num.className='day-num';num.textContent=d;el.appendChild(num);
    const dayItems=calItemsForDate(ds);
    if(dayItems.length){
      const dots=document.createElement('div');dots.className='day-dots';
      dayItems.slice(0,3).forEach(it=>{
        const dot=document.createElement('div');dot.className='day-dot';
        const c=CATS[it.z.cat]?.color||'#888';
        // sesja dodatkowa = kółko obrysowane, żeby odróżnić ją od samego zlecenia
        if(it.kind){ dot.style.background='transparent'; dot.style.border='2px solid '+c; }
        else dot.style.background=c;
        dots.appendChild(dot);
      });
      el.appendChild(dots);
    }
    // Terminy oddania celowo NIE trafiają do kalendarza — kalendarz pokazuje
    // wyłącznie terminy sesji. Postęp i deadline'y obróbki są w Timeline.
    el.onclick=()=>{selectedDate=ds;renderCalGrid();renderDayStrip();};
    grid.appendChild(el);
  }
}

function renderDayStrip() {
  const strip=document.getElementById('cal-day-strip');
  const monthPrefix=`${calYear}-${String(calMonth+1).padStart(2,'0')}`;
  const dzis=todayISO();
  const monthItems=calItemsForMonth(monthPrefix).filter(it=>it.date>=dzis);   // tylko nadchodzące
  let h=`<div class="strip-label">Nadchodzące · ${MONTHS_PL[calMonth]} ${calYear}</div>`;
  if(!monthItems.length) h+=`<div class="strip-empty">Brak nadchodzących terminów w tym miesiącu</div>`;
  else monthItems.forEach(it=>{
    const z=it.z, cat=CATS[z.cat]||{};
    const done=(z.tasks||[]).filter(t=>t.done).length,total=(z.tasks||[]).length;
    const d=it.date.split('-')[2];
    const dow=['Nd','Pn','Wt','Śr','Cz','Pt','So'][new Date(it.date).getDay()];
    const badge=it.kind?`${it.icon}`:`${cat.icon||''} ${total?done+'/'+total:''}`;
    h+=`<div class="strip-item" onclick="openDetail('${z.id}')" style="border-left-color:${cat.color}${it.kind?';opacity:.9':''}">
      <div class="strip-dot" style="${it.kind?`background:transparent;border:2px solid ${cat.color}`:`background:${cat.color}`}"></div>
      <div style="flex:1;min-width:0">
        <div class="strip-name">${esc(it.name)}</div>
        <div style="font-size:10px;color:var(--text3)">${dow} ${Number(d)} ${MONTHS_SHORT[calMonth]}</div>
      </div>
      <div class="strip-badge" style="background:${cat.dim};color:${cat.color}">${badge}</div>
    </div>`;
  });
  strip.innerHTML=h;
}

function renderCalList() {
  const el=document.getElementById('cal-list-view');
  const dim=new Date(calYear,calMonth+1,0).getDate();
  let h='';
  for(let d=1;d<=dim;d++){
    const ds=`${calYear}-${String(calMonth+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
    const dayItems=calItemsForDate(ds); if(!dayItems.length) continue;
    const dow=['Nd','Pn','Wt','Śr','Cz','Pt','So'][new Date(ds).getDay()];
    h+=`<div class="cal-list-day-header">${dow}, ${d} ${MONTHS_SHORT[calMonth]}</div>`;
    dayItems.forEach(it=>{
      const z=it.z, cat=CATS[z.cat]||{};
      const done=(z.tasks||[]).filter(t=>t.done).length,total=(z.tasks||[]).length;
      h+=`<div class="cal-list-item" onclick="openDetail('${z.id}')">
        <div class="cal-list-dot" style="${it.kind?`background:transparent;border:2px solid ${cat.color}`:`background:${cat.color}`}"></div>
        <div class="cal-list-name">${esc(it.name)}</div>
        <div class="cal-list-meta">${it.kind?it.icon:(cat.icon||'')+' '+(total?done+'/'+total+' zad.':'')}</div>
      </div>`;
    });
  }
  if(!h) h=`<div style="text-align:center;color:var(--text3);padding:40px;font-size:13px">Brak zleceń w ${MONTHS_PL[calMonth]}</div>`;
  el.innerHTML=h;
}

// ══ MONTH PICKER ═══════════════════════════════════════════════════════════
function toggleMonthPicker(){const p=document.getElementById('month-popup');if(p.classList.contains('open')){closeMonthPicker();return;}mpYear=calYear;renderMp();p.classList.add('open');}
function closeMonthPicker(){document.getElementById('month-popup').classList.remove('open');}
function mpShiftYear(d){mpYear+=d;renderMp();}
function renderMp(){
  document.getElementById('mp-year-label').textContent=mpYear;
  const g=document.getElementById('mp-months');g.innerHTML='';
  MONTHS_SHORT.forEach((m,i)=>{
    const btn=document.createElement('button');btn.className='mp-month-btn';btn.textContent=m;
    if(mpYear===calYear&&i===calMonth)btn.classList.add('cur');
    btn.onclick=()=>{calYear=mpYear;calMonth=i;closeMonthPicker();renderAll();};
    g.appendChild(btn);
  });
}

// ══ KANBAN ═════════════════════════════════════════════════════════════════
let draggingId=null;

// Kolumny „Zakończone" już nie ma — zakończone zlecenia idą prosto do 🗄 Archiwum.
// Działa też na danych z Drive/importu ze starszych wersji.
function migrateNoZakonczone(){
  let ch=false;
  if(cols.some(c=>c.id==='zakonczone')){cols=cols.filter(c=>c.id!=='zakonczone');saveCols();}
  const t=Date.now();
  zlecenia.forEach(z=>{if(z.status==='zakonczone'&&!z.archived){z.archived=true;z.archivedAt=t;ch=true;}});
  if(ch)save();
}
function lastColId(){ return cols.length?cols[cols.length-1].id:''; }

function renderKanban(){
  migrateNoZakonczone();
  const c=document.getElementById('kanban-columns');c.innerHTML='';
  const arch=zlecenia.length-visibleZ().length;
  document.getElementById('kanban-count').textContent=visibleZ().length+' zleceń'+(arch?` · ${arch} w archiwum`:'');
  renderAllEventsCol(c);
  cols.forEach(col=>renderStatusCol(c,col));
  const btn=document.createElement('div');btn.className='add-col-card';
  btn.innerHTML='＋<br><span style="font-size:10px">Dodaj kolumnę</span>';
  btn.onclick=addColumn;c.appendChild(btn);
}

function renderAllEventsCol(container){
  // Pokazuje tylko zlecenia bez przypisanej kolumny (inbox)
  const inbox=visibleZ().filter(z=>!z.status||z.status==='').sort((a,b)=>(a.date||'9999').localeCompare(b.date||'9999'));
  const col=document.createElement('div');col.className='kanban-col all-events-col';col.dataset.status='';
  const header=document.createElement('div');header.className='col-header';
  header.innerHTML=`<span class="col-icon">📋</span><span class="col-name">Wszystkie zlecenia</span><span class="col-badge">${inbox.length}</span>`;
  col.appendChild(header);
  const cardsEl=document.createElement('div');cardsEl.className='col-cards';cardsEl.id='col-';
  if(!inbox.length){cardsEl.innerHTML='<div class="ae-empty">Brak nowych zleceń<br><small>Kliknij + Dodaj</small></div>';}
  else {
    let lastYear=null;
    inbox.forEach(z=>{
      const yr=z.date?z.date.slice(0,4):null;
      if(yr && yr!==lastYear){
        const sep=document.createElement('div');sep.className='year-sep';
        sep.innerHTML=`<div class="year-sep-line"></div><div class="year-sep-badge">${yr}</div><div class="year-sep-line"></div>`;
        cardsEl.appendChild(sep);
        lastYear=yr;
      }
      cardsEl.appendChild(makeCard(z));
    });
  }
  col.appendChild(cardsEl);
  // Drop target: wróć do inboxu (status='')
  col.addEventListener('dragover',e=>{e.preventDefault();col.classList.add('drag-over');});
  col.addEventListener('dragleave',()=>col.classList.remove('drag-over'));
  col.addEventListener('drop',e=>{e.preventDefault();col.classList.remove('drag-over');if(draggingId){const z=zlecenia.find(x=>x.id===draggingId);if(z){z.status='';save();renderKanban();renderDayStrip();}}});
  container.appendChild(col);
}

function renderStatusCol(container,col){
  let cards=visibleZ().filter(z=>z.status===col.id);
  // Kolumna "W edycji" sortowana po terminie oddania (najwcześniejszy na górze)
  if(col.id==='edycja_st'){
    cards=[...cards].sort((a,b)=>(a.deliveryDeadline||'9999').localeCompare(b.deliveryDeadline||'9999'));
  }
  const colEl=document.createElement('div');colEl.className='kanban-col';colEl.dataset.status=col.id;
  const header=document.createElement('div');header.className='col-header';
  const iconEl=document.createElement('span');iconEl.className='col-icon';iconEl.textContent=col.icon;
  const nameEl=document.createElement('span');nameEl.className='col-name-editable';nameEl.title='2× klik = zmień nazwę';nameEl.textContent=col.name;
  nameEl.ondblclick=()=>startRenameCol(col.id,nameEl);
  const badge=document.createElement('span');badge.className='col-badge';badge.textContent=cards.length;
  const delBtn=document.createElement('button');delBtn.className='col-del-btn';delBtn.textContent='✕';delBtn.title='Usuń';delBtn.onclick=()=>deleteCol(col.id);
  header.appendChild(iconEl);header.appendChild(nameEl);header.appendChild(badge);
  if(col.id==='zakonczone'){
    const arcBtn=document.createElement('button');arcBtn.className='col-del-btn';
    const n=zlecenia.filter(z=>z.archived).length;
    arcBtn.textContent='🗄';arcBtn.title=`Archiwum zleceń (${n})`;arcBtn.style.marginRight='2px';
    arcBtn.onclick=e=>{e.stopPropagation();openArchive();};header.appendChild(arcBtn);
    const clrBtn=document.createElement('button');clrBtn.className='col-del-btn';
    clrBtn.textContent='📥';clrBtn.title='Schowaj zakończone do archiwum';clrBtn.style.marginRight='2px';
    clrBtn.onclick=e=>{e.stopPropagation();clearZakonczone();};header.appendChild(clrBtn);
  }
  header.appendChild(delBtn);colEl.appendChild(header);
  const cardsEl=document.createElement('div');cardsEl.className='col-cards';cardsEl.id='col-'+col.id;
  cards.forEach(z=>cardsEl.appendChild(makeCard(z)));colEl.appendChild(cardsEl);
  const addBtn=document.createElement('button');addBtn.className='col-add-btn';addBtn.textContent='+ Dodaj';addBtn.onclick=()=>openAddModal(col.id);colEl.appendChild(addBtn);
  colEl.addEventListener('dragover',e=>{e.preventDefault();colEl.classList.add('drag-over');});
  colEl.addEventListener('dragleave',()=>colEl.classList.remove('drag-over'));
  colEl.addEventListener('drop',e=>{e.preventDefault();colEl.classList.remove('drag-over');if(draggingId){const z=zlecenia.find(x=>x.id===draggingId);if(z){z.status=col.id;if(col.id==='edycja_st'&&editStartDate(z)&&!z.deliveryDeadline){z.deliveryDeadline=suggestedDeadline(z);}save();renderKanban();renderDayStrip();}}});
  container.appendChild(colEl);
}

function makeCard(z){
  const cat=CATS[z.cat]||{};
  const done=(z.tasks||[]).filter(t=>t.done).length,total=(z.tasks||[]).length;
  const pct=total?Math.round(done/total*100):0;
  const [,m,d]=(z.date||'').split('-');
  const dateLabel=z.date?`${Number(d)} ${MONTHS_SHORT[Number(m)-1]}`:'';

  // Delivery deadline badge (#11) — ukryj jeśli obróbka zakończona
  let ddHtml='';
  // pokazuj tylko po imprezie, gdy zlecenie jest już w pracy; w kolumnie „W edycji" termin ma własny wiersz
  if(z.deliveryDeadline && !z.editingFinished && z.status && z.status!=='edycja_st' && !(z.date&&z.date>todayISO())){
    const diff=daysUntil(z.deliveryDeadline);
    const cls=diff<0?'overdue':diff<=7?'warn':'ok';
    const txt=diff<0?`Przekroczony (${Math.abs(diff)}d)`:diff===0?'Dziś!':diff<=7?`Za ${diff} dni`:`${formatDate(z.deliveryDeadline)}`;
    ddHtml=`<div class="card-deadline ${cls}">🎬 Obróbka: ${txt}</div>`;
  }

  // Finance badge (#2)
  let finHtml='';
  if(zTotal(z)){
    const price=zTotal(z),dep=zPaidAmount(z),rem=price-dep;
    if(z.paid) finHtml=`<div class="card-finance">✓ Opłacone ${price.toLocaleString('pl')} zł</div>`;
    else if(dep>0&&rem>0) finHtml=`<div class="card-finance partial">💳 Pozostało: ${rem.toLocaleString('pl')} zł</div>`;
    else if(dep>0&&rem<=0) finHtml=`<div class="card-finance">✓ Opłacone ${price.toLocaleString('pl')} zł</div>`;
    else finHtml=`<div class="card-finance partial">💰 ${price.toLocaleString('pl')} zł · brak zadatku</div>`;
  }

  const dotHtml=(z.tasks||[]).map(t=>`<div class="card-dot ${t.done?'done':''}" style="${t.done?'background:'+cat.color:''}"></div>`).join('');
  const card=document.createElement('div');card.className='kanban-card';card.draggable=true;card.dataset.id=z.id;
  card.style.borderLeftColor=cat.color||'#555';
  const calRetryBtn=gdriveToken&&z.date?`<button class="card-cal-retry" onclick="event.stopPropagation();gcalRetry('${z.id}')" title="Ponów dodanie do Google Calendar">📅 Ponów termin</button>`:'';
  const paidBtn=z.status?`<button class="card-paid-btn ${z.paid?'paid':''}" onclick="event.stopPropagation();togglePaid('${z.id}')">${z.paid?'✓ Zapłacone':'○ Oznacz jako zapłacone'}</button>`:'';
  // Termin zakończenia obróbki — tylko w kolumnie "W edycji"
  let editDoneBtn='';
  if(z.status==='edycja_st'){
    if(z.editingFinished){
      editDoneBtn=`<div class="card-edit-deadline done">✓ Obróbka zakończona: <b>${formatDate(z.editingFinished)}</b> <span style="font-size:9px;opacity:.5;cursor:pointer;margin-left:4px" onclick="event.stopPropagation();unmarkEditingDone('${z.id}')">cofnij</span></div>`;
    } else if(z.deliveryDeadline){
      editDoneBtn=`<div class="card-edit-deadline" onclick="event.stopPropagation();editDeadlineInline('${z.id}',this)">🎬 Obróbka do: <b>${formatDate(z.deliveryDeadline)}</b> <span style="font-size:9px;opacity:.6">✏</span><button class="card-finish-btn" onclick="event.stopPropagation();markEditingDone('${z.id}')">✓ Zakończ</button></div>`;
    } else {
      editDoneBtn=`<button class="card-edit-done btn" onclick="event.stopPropagation();editDeadlineInline('${z.id}',this)">🎬 Ustaw termin obróbki</button>`;
    }
  }
  const sesHtml=sessionEntries(z).map(sx=>{
    const head=`${sx.icon} ${sx.label[0].toUpperCase()+sx.label.slice(1)}: ${formatDate(sx.date)}`;
    if(sx.kind!=='narz'||!sesjaNarzKwota(z)) return `<div class="card-date" style="opacity:.85">${head}</div>`;
    const op=sesjaNarzOplacona(z);
    return `<div class="card-date" style="opacity:.85">${head}
      <span class="ses-pay ${op?'paid':''}" onclick="event.stopPropagation();toggleSesjaNarzPaid('${z.id}')" title="Kliknij, żeby zmienić">
        ${sesjaNarzKwota(z).toLocaleString('pl')} zł · ${op?'✓ opłacona':'○ nieopłacona'}</span>
    </div>`;
  }).join('');
  card.innerHTML=`
    <div class="card-cat" style="background:${cat.dim};color:${cat.color}">${cat.icon||''} ${getCatLabel(z)}</div>
    <div class="card-name">${esc(z.name)}</div>
    ${dateLabel?`<div class="card-date">📅 ${dateLabel}</div>`:''}
    ${sesHtml}
    ${ddHtml}${finHtml}
    ${total?`<div class="card-pbar-bg"><div class="card-pbar-fill" style="width:${pct}%;background:${cat.color}"></div></div>`:''}
    <div class="card-dots">${dotHtml}</div>
    ${editDoneBtn}
    ${paidBtn}
    ${calRetryBtn}
    ${z.status&&z.status===lastColId()?`<button class="card-finish-order-btn" onclick="event.stopPropagation();finishZlecenie('${z.id}')" title="Klient odebrał — zlecenie trafia do 🗄 Archiwum">✅ Zakończ zlecenie</button>`:''}
  `;
  card.addEventListener('dragstart',()=>{draggingId=z.id;setTimeout(()=>card.classList.add('dragging'),0);});
  card.addEventListener('dragend',()=>{card.classList.remove('dragging');draggingId=null;});
  card.addEventListener('click',()=>openDetail(z.id));
  return card;
}

// Column management
function startRenameCol(id,nameEl){
  const col=cols.find(c=>c.id===id);if(!col)return;
  const input=document.createElement('input');input.className='col-name-input';input.value=col.name;
  nameEl.replaceWith(input);input.focus();input.select();
  const finish=()=>{const v=input.value.trim()||col.name;col.name=v;saveCols();renderKanban();};
  input.addEventListener('blur',finish);
  input.addEventListener('keydown',e=>{if(e.key==='Enter')input.blur();if(e.key==='Escape')renderKanban();});
}
function addColumn(){
  const icons=['📌','🔖','⭐','🎯','🚀','💡','🔧','📝','🏷️','🎨'];
  const id='col_'+uid();cols.push({id,name:'Nowa kolumna',icon:icons[cols.length%icons.length]});
  saveCols();renderKanban();
  setTimeout(()=>{const n=document.querySelector(`[data-status="${id}"] .col-name-editable`);if(n)startRenameCol(id,n);},60);
}
async function deleteCol(id){
  const count=zlecenia.filter(z=>z.status===id).length;
  const remaining=cols.filter(c=>c.id!==id);
  if(!remaining.length){uiAlert('Nie możesz usunąć ostatniej kolumny.');return;}
  if(!await uiConfirm(count?`Kolumna zawiera ${count} zleceń. Przenieść do "${remaining[0].name}"?`:'Usunąć kolumnę?'))return;
  if(count){zlecenia.filter(z=>z.status===id).forEach(z=>z.status=remaining[0].id);save();}
  cols=remaining;saveCols();renderKanban();
}

async function clearZakonczone(){
  const lista=zlecenia.filter(z=>z.status==='zakonczone'&&!z.archived);
  if(!lista.length){uiAlert('Brak zakończonych zleceń do schowania.');return;}
  if(!await uiConfirm(`Schować ${lista.length} zakończonych zleceń do archiwum?\n\nZnikną z tablicy i kalendarza, ale zostaną w statystykach i w każdej chwili możesz je przywrócić (🗄 Archiwum).`))return;
  const teraz=Date.now();
  lista.forEach(z=>{z.archived=true;z.archivedAt=teraz;});
  save();renderAll();
  if(gdriveToken)gdriveSave();
  showDriveToast(`🗄 Schowano ${lista.length} zleceń do archiwum`);
}

// ── Okno archiwum ──────────────────────────────────────────────────────────
let archTab='zakonczone';
function openArchive(tab){
  if(tab)archTab=tab;
  let box=document.getElementById('modal-archive');
  if(!box){
    box=document.createElement('div');
    box.className='modal-overlay';box.id='modal-archive';
    box.innerHTML='<div class="modal" style="max-width:640px" id="modal-archive-body"></div>';
    document.body.appendChild(box);
  }
  renderArchive();
  box.classList.add('open');
}
function closeArchive(){document.getElementById('modal-archive')?.classList.remove('open');}
function archRow(cat,z,lines,buttons){
  return `<div style="display:flex;align-items:center;gap:10px;background:var(--surface2);border-radius:8px;padding:8px 10px;margin-bottom:6px">
    <div style="width:4px;align-self:stretch;border-radius:2px;background:${cat.color||'#888'}"></div>
    <div style="flex:1;min-width:0">
      <div style="font-size:13px;font-weight:600">${esc(z.name||'(bez nazwy)')}</div>
      <div style="font-size:11px;color:var(--text3)">${cat.icon||''} ${esc(getCatLabel(z))} · ${z.date?formatDate(z.date):'bez daty'}${zTotal(z)?` · ${zTotal(z).toLocaleString('pl')} zł`:''}</div>
      ${lines}
    </div>${buttons}</div>`;
}
function renderArchive(){
  const el=document.getElementById('modal-archive-body');if(!el)return;
  const zak=zlecenia.filter(z=>z.archived).sort((a,b)=>(b.date||'').localeCompare(a.date||''));
  const tr=trashActive();
  const anul=tr.filter(t=>t.kind==='cancelled'), usun=tr.filter(t=>t.kind!=='cancelled');
  const tabs=[['zakonczone','✅ Zakończone',zak.length],['anulowane','⛔ Anulowane',anul.length],['usuniete','🗑 Usunięte',usun.length]];
  let h=`<div class="modal-top">
      <div class="modal-title">🗄 Archiwum</div>
      <button class="modal-close" onclick="closeArchive()">✕</button>
    </div>
    <div class="detail-tabs" style="margin-bottom:12px">${tabs.map(([k,l,n])=>`<button class="dtab ${archTab===k?'active':''}" onclick="archTab='${k}';renderArchive()">${l} <span style="opacity:.6">(${n})</span></button>`).join('')}</div>`;
  const opis=t=>`<div style="font-size:12px;color:var(--text2);margin-bottom:12px;line-height:1.6">${t}</div>`;
  const pusto=t=>`<div style="text-align:center;color:var(--text3);padding:30px 10px;font-size:13px">${t}</div>`;
  if(archTab==='zakonczone'){
    const suma=zak.reduce((s,z)=>s+zTotal(z),0);
    const doZaplaty=zak.reduce((s,z)=>s+Math.max(0,zTotal(z)-zPaidAmount(z)),0);
    h+=opis(`Zlecenia odebrane przez klienta („✅ Zakończ zlecenie"). Liczą się w Dashboardzie i w historii obróbki.
      ${zak.length?`<br>Razem: <b style="color:var(--sesja)">${suma.toLocaleString('pl')} zł</b>${doZaplaty?` · niezapłacone: <b style="color:var(--warn)">${doZaplaty.toLocaleString('pl')} zł</b>`:''}`:''}`);
    if(!zak.length)h+=pusto('Brak zakończonych zleceń.<br><small>Na karcie w kolumnie „'+esc((cols.find(c=>c.id===lastColId())||{}).name||'Do odbioru')+'" kliknij „✅ Zakończ zlecenie".</small>');
    else{let rok=null;zak.forEach(z=>{
      const y=(z.date||'—').slice(0,4);if(y!==rok){rok=y;h+=`<div class="detail-sec">${y}</div>`;}
      const reszta=Math.max(0,zTotal(z)-zPaidAmount(z));
      h+=archRow(CATS[z.cat]||{},z,reszta?`<div style="font-size:11px;color:var(--warn)">do zapłaty ${reszta.toLocaleString('pl')} zł</div>`:'',
        `<button class="btn-ghost" style="font-size:11px;padding:4px 10px;white-space:nowrap" onclick="restoreFromArchive('${z.id}')">↩ Przywróć</button>`);
    });}
  } else {
    const lista=archTab==='anulowane'?anul:usun;
    h+=opis(archTab==='anulowane'
      ?'Klient odwołał. Karta zniknęła, a <b>zadatek liczy się do przychodu</b>. „↩ Przywróć" cofa anulację.'
      :'Usunięte karty. <b>Nie liczą się nigdzie</b> — ani zlecenie, ani zadatek. „↩ Przywróć" wstawia kartę z powrotem.');
    if(!lista.length)h+=pusto(archTab==='anulowane'?'Brak anulowanych zleceń.':'Brak usuniętych zleceń.');
    else lista.forEach(t=>{
      const z=t.z||{};
      const kiedy=new Date(t.deletedAt).toLocaleDateString('pl',{day:'2-digit',month:'2-digit',year:'numeric'});
      const tag=t.kind==='cancelled'?`anulowane ${kiedy} · zadatek ${Math.round(zPaidAmount(z)).toLocaleString('pl')} zł w przychodzie`:`usunięte ${kiedy}`;
      h+=archRow(CATS[z.cat]||{},z,`<div style="font-size:11px;color:var(--text3)">${tag}</div>`,
        `<button class="btn-ghost" style="font-size:11px;padding:4px 10px;white-space:nowrap" onclick="restoreFromTrash('${t.id}')">↩ Przywróć</button>
         <button class="btn-ghost" style="font-size:11px;padding:4px 8px;color:var(--danger)" title="Usuń na stałe" onclick="purgeFromTrash('${t.id}')">✕</button>`);
    });
  }
  el.innerHTML=h;
}

async function restoreFromArchive(id){
  const z=zlecenia.find(x=>x.id===id);if(!z)return;
  if(!await uiConfirm(`Przywrócić „${z.name}" na tablicę?`))return;
  z.archived=false;delete z.archivedAt;
  if(z.status==='zakonczone'||!cols.some(c=>c.id===z.status))z.status=lastColId();
  save();renderAll();renderArchive();
  showDriveToast('↩ Zlecenie wróciło na tablicę');
}

// ══ TIMELINE VIEW (#9) ════════════════════════════════════════════════════
let tlYear = new Date().getFullYear();
const TL_MONTH_W = 160; // px per month
const TL_TOTAL_W = TL_MONTH_W * 12;

function shiftTlYear(d){tlYear+=d;renderTimeline();}

function dayOfYear(ds) {
  const d=new Date(ds);
  const start=new Date(d.getFullYear(),0,1);
  return Math.ceil((d-start)/(1000*60*60*24));
}
function isLeap(y){return (y%4===0&&y%100!==0)||y%400===0;}
function totalDays(y){return isLeap(y)?366:365;}

function dateToX(ds,year){
  if(!ds)return null;
  const d=new Date(ds);
  if(d.getFullYear()!==year) return d.getFullYear()<year?0:TL_TOTAL_W;
  return Math.round((dayOfYear(ds)-1)/totalDays(year)*TL_TOTAL_W);
}

function monthStartX(m,year){
  const d=new Date(year,m,1);
  const ds=toISODate(d);
  return dateToX(ds,year);
}

function renderTimeline(){
  document.getElementById('tl-year-label').textContent=tlYear;
  // Legend
  const legend=document.getElementById('tl-legend');
  legend.innerHTML=Object.entries(CATS).map(([k,v])=>`<div class="tl-legend-item"><div class="tl-legend-dot" style="background:${v.color}"></div>${v.label}</div>`).join('');

  const container=document.getElementById('tl-container');
  // Na osi czasu tylko to, co jest jeszcze w obróbce. Zlecenia zamówione,
  // do odbioru, zakończone i te z odhaczoną obróbką znikają z wykresu.
  const yearZ=visibleZ().filter(z=>{
    if(!z.date)return false;
    if(leftEditingStage(z))return false;
    const y=Number(z.date.slice(0,4));
    const dy=z.deliveryDeadline?Number(z.deliveryDeadline.slice(0,4)):y;
    return y===tlYear||dy===tlYear;
  }).sort((a,b)=>(a.date||'').localeCompare(b.date||''));

  // Statystyka obróbki żyje własnym życiem — obejmuje też zlecenia usunięte.
  const editedZ=editStatsSource()
    .filter(z=>Number(z.date.slice(0,4))===tlYear)
    .map(z=>({...z,_start:editStartOf(z),editDays:editDaysOf(z)}))
    .filter(z=>z.editDays!==null)
    .sort((a,b)=>b.editDays-a.editDays);

  if(!yearZ.length&&!editedZ.length){container.innerHTML=`<div class="tl-empty">Brak zleceń w obróbce w roku ${tlYear}<br><small style="color:var(--text3);font-size:12px">Na osi widać tylko zlecenia przed zakończeniem obróbki</small></div>`;return;}

  const today=todayISO();
  const todayX=new Date().getFullYear()===tlYear?dateToX(today,tlYear):null;

  let html=`<div class="tl-inner">`;
  // Month headers
  html+=`<div class="tl-months-header">
    <div class="tl-row-header-top">Zlecenie</div>
    ${MONTHS_SHORT.map(m=>`<div class="tl-month-head">${m}</div>`).join('')}
  </div>`;

  // Rows
  html+=`<div class="tl-rows-area">`;
  if(!yearZ.length) html+=`<div style="padding:18px 14px;font-size:12px;color:var(--text3)">Brak zleceń w obróbce w roku ${tlYear}.</div>`;
  yearZ.forEach(z=>{
    const cat=CATS[z.cat]||{};
    const eventX=dateToX(z.date,tlYear);
    const dlX=z.deliveryDeadline?dateToX(z.deliveryDeadline,tlYear):null;
    const barLeft=eventX;
    const barWidth=dlX!==null?Math.max(6,dlX-eventX):6;
    const barColor=cat.color||'#888';
    const done=(z.tasks||[]).filter(t=>t.done).length,total=(z.tasks||[]).length;
    const pct=total?Math.round(done/total*100):0;

    html+=`<div class="tl-row" onclick="openDetail('${z.id}')">
      <div class="tl-row-label">
        <div class="tl-row-name">${esc(z.name)}</div>
        <div class="tl-row-meta" style="color:${cat.color}">${cat.icon||''} ${cat.label||''} ${pct?'· '+pct+'%':''}</div>
      </div>
      <div class="tl-track" style="position:relative">
        ${MONTHS_SHORT.map((_,i)=>{const x=monthStartX(i,tlYear);return `<div class="tl-month-grid" style="left:${x}px"></div>`;}).join('')}
        ${todayX!==null?`<div class="tl-today-line" style="left:${todayX}px"></div>`:''}
        ${sessionEntries(z).map(sx=>{const x=dateToX(sx.date,tlYear);return x===null?'':`<div style="position:absolute;top:50%;left:${x-4}px;width:8px;height:8px;margin-top:-4px;transform:rotate(45deg);background:var(--surface);border:2px solid ${barColor};border-radius:2px;z-index:3" title="${esc(sx.title)}: ${formatDate(sx.date)}"></div>`;}).join('')}
        ${dlX!==null?
          `<div class="tl-bar" style="left:${barLeft}px;width:${barWidth}px;background:${barColor};opacity:.85" title="${esc(z.name)}: ${formatDate(z.date)} → ${formatDate(z.deliveryDeadline)}">${barWidth>60?esc(z.name):''}</div>`:
          `<div class="tl-bar-dot" style="left:${barLeft-5}px;border-color:${barColor}" title="${esc(z.name)}: ${formatDate(z.date)}"></div>`
        }
      </div>
    </div>`;
  });
  html+=`</div>`; // close tl-rows-area

  // ── Sekcja: Czas obróbki (editedZ policzone wyżej, z archiwum włącznie) ──
  if(editedZ.length){
    const archCount=editedZ.filter(z=>z._archived).length;
    const maxDays=editedZ[0].editDays;
    const avgDays=Math.round(editedZ.reduce((s,z)=>s+z.editDays,0)/editedZ.length);
    const BAR_MAX=680;

    // Podsumowanie per kategoria
    const catGroups={};
    editedZ.forEach(z=>{
      if(!catGroups[z.cat])catGroups[z.cat]=[];
      catGroups[z.cat].push(z.editDays);
    });
    const catSummary=Object.entries(catGroups).map(([key,days])=>({
      key, cat:CATS[key]||{},
      avg:Math.round(days.reduce((s,d)=>s+d,0)/days.length),
      count:days.length
    })).sort((a,b)=>b.avg-a.avg);
    const maxCatAvg=catSummary[0]?.avg||1;

    html+=`<div class="tl-edit-section">
      <!-- Nagłówek -->
      <div class="tl-edit-section-header">
        <div class="tl-edit-section-label">
          <div class="tl-edit-section-title">📊 Czas obróbki</div>
          <div class="tl-edit-section-sub">śr. ${avgDays} dni · ${editedZ.length} zleceń${archCount?` · w tym ${archCount} usuniętych`:''}</div>
        </div>
        <div style="flex:1;padding:8px 12px;display:flex;align-items:center;font-size:10px;color:var(--text3)">
          dni od ostatnich zdjęć (sesja ślubna lub data zlecenia) do zakończenia obróbki
        </div>
      </div>

      <!-- Podsumowanie kategorii -->
      <div style="display:flex;align-items:stretch;background:var(--surface);border-bottom:2px solid var(--border2)">
        <div class="tl-edit-section-label" style="background:var(--surface);justify-content:center">
          <div style="font-size:9px;font-weight:700;color:var(--text3);text-transform:uppercase;letter-spacing:.5px">Wg kategorii</div>
        </div>
        <div style="flex:1;padding:10px 12px;display:flex;flex-direction:column;gap:7px">
          ${catSummary.map(({key,cat,avg,count})=>{
            const bw=Math.max(6,Math.round(avg/maxCatAvg*BAR_MAX));
            return `<div style="display:flex;align-items:center;gap:10px">
              <div style="width:140px;flex-shrink:0;font-size:11px;font-weight:600;color:${cat.color}">${cat.icon||''} ${cat.label||key} <span style="color:var(--text3);font-weight:400">(${count})</span></div>
              <div style="height:14px;border-radius:3px;background:${cat.color};opacity:.8;width:${bw}px;flex-shrink:0"></div>
              <div style="font-size:11px;color:var(--text2);white-space:nowrap">śr. ${avg} dni</div>
            </div>`;
          }).join('')}
        </div>
      </div>`;

    // Separtor przed zleceniami
    html+=`<div style="display:flex;align-items:stretch;border-bottom:1px solid var(--border)">
      <div class="tl-edit-section-label" style="justify-content:center">
        <div style="font-size:9px;font-weight:700;color:var(--text3);text-transform:uppercase;letter-spacing:.5px">Zlecenia</div>
      </div>
      <div style="flex:1;padding:7px 12px;display:flex;align-items:center;font-size:10px;color:var(--text3)">
        sortowane od najdłuższego
      </div>
    </div>`;

    // Poszczególne zlecenia
    const avgX=maxDays>0?Math.round(avgDays/maxDays*BAR_MAX):0;
    editedZ.forEach(z=>{
      const cat=CATS[z.cat]||{};
      const barW=maxDays>0?Math.max(4,Math.round(z.editDays/maxDays*BAR_MAX)):4;
      const overAvg=z.editDays>avgDays;
      html+=`<div class="tl-edit-row"${z._archived?' style="opacity:.72"':` onclick="openDetail('${z.id}')"`}>
        <div class="tl-edit-label">
          <div class="tl-row-name">${esc(z.name)}${z._archived?' <span style="font-size:9px;color:var(--text3);font-weight:400">· usunięte</span>':''}</div>
          <div class="tl-row-meta" style="color:${cat.color}">${cat.icon||''} ${formatDate(z._start)}${z._start!==z.date?' <span style="color:var(--text3)">(sesja)</span>':''}</div>
        </div>
        <div class="tl-edit-track">
          <div class="tl-edit-avg-line" style="left:${avgX+12}px" title="Średnia: ${avgDays} dni"></div>
          <div class="tl-edit-bar" style="width:${barW}px;background:${cat.color};opacity:${overAvg?'.9':'.5'}"></div>
          <div class="tl-edit-days-lbl" style="color:${overAvg?cat.color:'var(--text2)'}">${z.editDays} dni</div>
        </div>
      </div>`;
    });
    html+=`</div>`;
  }

  html+=`</div>`; // close tl-inner
  container.innerHTML=html;
  // Scroll to today
  if(todayX) setTimeout(()=>container.scrollLeft=Math.max(0,todayX-160),50);
}

// ══ DASHBOARD (#15, #3, #16) ════════════════════════════════════════════
let dashYear=new Date().getFullYear();
let chartInstances=[];

function shiftDashYear(d){dashYear+=d;renderDashboard();}

// ══ KALENDARZ ROCZNY ═══════════════════════════════════════════════════════
let yearViewYear=new Date().getFullYear();
function shiftYearView(d){yearViewYear+=d;renderYear();}
function yearGoToday(){yearViewYear=new Date().getFullYear();renderYear();}
function renderYear(){
  const lbl=document.getElementById('yr-year-label');if(lbl)lbl.textContent=yearViewYear;
  const body=document.getElementById('yr-body');if(!body)return;
  const today=toISODate(new Date());
  const byDate={};
  visibleZ().forEach(z=>{ if(!z.date)return; if(z.date.slice(0,4)!=String(yearViewYear))return; (byDate[z.date]=byDate[z.date]||[]).push(z); });
  let html='<div class="yr-grid">';
  for(let m=0;m<12;m++){
    const firstDow=(new Date(yearViewYear,m,1).getDay()+6)%7;
    const dim=new Date(yearViewYear,m+1,0).getDate();
    let cnt=0, cells='';
    for(let i=0;i<firstDow;i++) cells+='<div class="yr-day empty"></div>';
    for(let d=1;d<=dim;d++){
      const ds=`${yearViewYear}-${String(m+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
      const evs=byDate[ds]||[];
      let cls='yr-day'; if(ds===today)cls+=' today'; if(evs.length)cls+=' busy';
      let chips='';
      evs.slice(0,2).forEach(z=>{const c=CATS[z.cat]||{};chips+=`<div class="yr-chip" style="background:${c.color}" onclick="openDetail('${z.id}')" title="${esc(getCatLabel(z)+' — '+z.name)}">${c.icon||''} ${esc(getCatLabel(z))}</div>`;});
      if(evs.length>2)chips+=`<div class="yr-chip more" onclick="openDetail('${evs[2].id}')">+${evs.length-2}</div>`;
      cnt+=evs.length;
      cells+=`<div class="${cls}"><span class="yr-dnum">${d}</span>${chips}</div>`;
    }
    html+=`<div class="yr-month">
      <div class="yr-m-title"><span>${MONTHS_PL[m]}</span>${cnt?`<span class="yr-m-count">${cnt}</span>`:''}</div>
      <div class="yr-dow-row">${DAYS_SHORT.map(x=>`<div class="yr-dow">${x}</div>`).join('')}</div>
      <div class="yr-days">${cells}</div>
    </div>`;
  }
  html+='</div>';
  body.innerHTML=html;
}

const CHART_JS_URL='https://cdnjs.cloudflare.com/ajax/libs/Chart.js/4.4.0/chart.umd.min.js';
function renderDashboard(){
  // biblioteka wykresów wczytywana dopiero tutaj (nie blokuje startu; offline z pamięci aplikacji)
  if(!window.Chart&&!renderDashboard._loading){
    renderDashboard._loading=true;
    loadScript(CHART_JS_URL,()=>!!window.Chart).then(()=>{
      renderDashboard._loading=false;
      if(document.getElementById('view-dashboard')?.classList.contains('active'))renderDashboard();
    }).catch(()=>{renderDashboard._loading=false;});
  }
  document.getElementById('dash-year-label').textContent=dashYear;
  chartInstances.forEach(c=>{try{c.destroy();}catch(e){}});
  chartInstances=[];

  const rok=dashYear+'';
  const liveYear=zlecenia.filter(z=>z.date&&z.date.startsWith(rok));
  const wszystkieId=new Set(zlecenia.map(z=>z.id));
  // Skasowane zlecenia nadal liczą się do finansów roku (migawka z archiwum).
  const goneYear=editArchive
    .filter(a=>a.cancelled&&!a.restoredAs&&a.date&&a.date.startsWith(rok)&&!wszystkieId.has(a.id)&&(a.paid||0)>0)
    .map(a=>({id:a.id,name:a.name,cat:a.cat,customCat:a.customCat||'',date:a.date,
              editingFinished:a.editingFinished||'',status:'zakonczone',
              price:a.paid||0,deposit:a.paid||0,_usuniete:true}));
  const yearZ=[...liveYear,...goneYear];
  const sumaK=l=>l.reduce((s,z)=>s+zTotal(z),0);          // wartość kontraktów
  const sumaW=l=>l.reduce((s,z)=>s+zPaidAmount(z),0);      // już wpłacone
  const sumaD=l=>l.reduce((s,z)=>s+zDueAmount(z),0);       // jeszcze do zapłaty

  // Rok dzieli się na dwie rozłączne części: to, co przed Tobą, i to, co zrobione.
  // Liczymy tylko istniejące zlecenia. Skasowane (np. odwołane z zatrzymanym zadatkiem)
  // wchodzą wyłącznie do pieniędzy — nie są „zrobione" ani „do wykonania".
  const przedToba=liveYear.filter(czekaNaWykonanie);
  const wykonane =liveYear.filter(z=>!czekaNaWykonanie(z));

  const totalIncome=sumaK(yearZ), totalDeposits=sumaW(yearZ), totalRemaining=sumaD(yearZ);
  const przedKontrakty=sumaK(przedToba), przedZadatki=sumaW(przedToba), przedDoZaplaty=sumaD(przedToba);
  // Sumy niezależne od znacznika „Zapłacone" — stałe przez cały rok
  const sumaZ=l=>l.reduce((s,z)=>s+zZadatek(z),0);
  const sumaPoZ=l=>l.reduce((s,z)=>s+zPoZadatku(z),0);
  const totalZadatki=sumaZ(yearZ);
  const totalPoZadatkach=sumaPoZ(yearZ);
  const przedPoZadatkach=sumaPoZ(przedToba);
  const zrobKontrakty=sumaK(wykonane),  zrobZadatki=sumaW(wykonane),  zrobDoZaplaty=sumaD(wykonane);
  const zl=n=>Math.round(n).toLocaleString('pl')+' zł';
  // polska odmiana: 1 zlecenie / 2 zlecenia / 5 zleceń
  const odm=(n,a,b,c)=>{const d=n%10,s=n%100;return n+' '+(n===1?a:(d>=2&&d<=4&&!(s>=12&&s<=14)?b:c));};
  // z archiwum — usunięte zlecenia też liczą się do historii obróbki
  const editedZ=editStatsSource().filter(z=>z.date.startsWith(dashYear+''));
  const edDni=editedZ.map(editDaysOf).filter(d=>d!==null);
  const avgEdit=edDni.length?Math.round(edDni.reduce((s,d)=>s+d,0)/edDni.length):null;

  // Busiest month
  const monthlyCounts=Array(12).fill(0);
  liveYear.forEach(z=>{const m=Number(z.date.slice(5,7))-1;monthlyCounts[m]++;});
  const busiestM=monthlyCounts.indexOf(Math.max(...monthlyCounts));

  const body=document.getElementById('dash-body');
  body.innerHTML=`
    <div class="stat-grid">
      <div class="stat-card"><div class="stat-num" style="color:var(--wesele)">${przedToba.length}</div><div class="stat-lbl">Zlecenia do wykonania ${dashYear}</div>
        <div class="stat-sub">${!przedToba.length?'wszystko wykonane':wykonane.length?odm(wykonane.length,'zlecenie już po terminie (wykonane)','zlecenia już po terminie (wykonane)','zleceń już po terminie (wykonanych)'):'żadne jeszcze się nie odbyło'}</div></div>

      <div class="stat-card"><div class="stat-num" style="color:var(--roczek,#fbbf24)">${liveYear.length}</div><div class="stat-lbl">Zlecenia w skali roku</div>
        <div class="stat-sub">łącznie w bazie: ${zlecenia.length}${zlecenia.length-visibleZ().length?` (w tym ${zlecenia.length-visibleZ().length} w archiwum)`:''}${goneYear.length?` · ${odm(goneYear.length,'anulowane','anulowane','anulowanych')} (nie liczone) — ${zl(goneYear.reduce((s,z)=>s+zTotal(z),0))} zadatków zostaje w przychodzie`:''}</div></div>

      <div class="stat-card"><div class="stat-num" style="color:var(--sesja)">${totalIncome?zl(totalIncome):'—'}</div><div class="stat-lbl">Całoroczny przychód ${dashYear}</div>
        <div class="stat-sub">${totalIncome?`suma pakietów, dodatków i opłat · zadatki ${zl(totalZadatki)}`:'brak zleceń'}</div></div>

      <div class="stat-card"><div class="stat-num" style="color:${totalPoZadatkach?'var(--warn)':'var(--text3)'}">${yearZ.length?zl(totalPoZadatkach):'—'}</div><div class="stat-lbl">Przychód minus zadatki</div>
        <div class="stat-sub">${yearZ.length?`${zl(totalIncome)} − ${zl(totalZadatki)} zadatków`:'brak zleceń'}</div></div>

      <div class="stat-card"><div class="stat-num" style="color:var(--chrzest)">${przedToba.length?zl(przedPoZadatkach):'—'}</div><div class="stat-lbl">Do zapłaty z niewykonanych</div>
        <div class="stat-sub">${przedToba.length?`${odm(przedToba.length,'zlecenie przed Tobą','zlecenia przed Tobą','zleceń przed Tobą')} · wartość umów ${zl(przedKontrakty)}${zrobDoZaplaty?` · zaległości z wykonanych ${zl(zrobDoZaplaty)}`:''}`:'nic nie czeka na wykonanie'}</div></div>
    </div>
    <div class="charts-grid">
      <div class="chart-card chart-full"><div class="chart-title">Zlecenia per miesiąc</div><div class="chart-wrap"><canvas id="chart-monthly"></canvas></div></div>
      <div class="chart-card"><div class="chart-title">Kategorie zleceń</div><div class="chart-wrap"><canvas id="chart-cat"></canvas></div></div>
      <div class="chart-card"><div class="chart-title">Przychód per miesiąc (PLN)</div><div class="chart-wrap"><canvas id="chart-income"></canvas></div></div>
    </div>
    <div class="chart-card" style="margin-bottom:14px">
      <div class="chart-title">Średni czas obróbki wg kategorii</div>
      <div id="edit-cat-summary" style="padding:2px 0 4px"></div>
    </div>
    <div class="chart-card" style="margin-bottom:14px">
      <div class="chart-title">Czas obróbki per zlecenie</div>
      <table class="edit-table">
        <thead><tr><th>Zlecenie</th><th>Kategoria</th><th>Data sesji</th><th>Edycja zakończona</th><th>Dni</th></tr></thead>
        <tbody id="edit-table-body"></tbody>
      </table>
    </div>
  `;

  // Chart defaults for dark mode
  if(window.Chart){
    Chart.defaults.color='#999';
    Chart.defaults.borderColor='#2a2a2a';

    // Monthly events (grouped bar by category)
    const catKeys=Object.keys(CATS);
    const monthlyData=catKeys.map(ck=>({
      label:CATS[ck].label,
      data:Array(12).fill(0),
      backgroundColor:CATS[ck].color+'bb',
      borderRadius:3,
    }));
    liveYear.forEach(z=>{
      const mi=Number(z.date.slice(5,7))-1;
      const ci=catKeys.indexOf(z.cat);
      if(ci>=0)monthlyData[ci].data[mi]++;
    });
    const ctx1=document.getElementById('chart-monthly');
    if(ctx1){
      chartInstances.push(new Chart(ctx1,{
        type:'bar',
        data:{labels:MONTHS_SHORT,datasets:monthlyData},
        options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:true,labels:{boxWidth:12,font:{size:11}}}},scales:{x:{stacked:false,grid:{color:'#2a2a2a'}},y:{stacked:false,grid:{color:'#2a2a2a'},ticks:{stepSize:1}}}}
      }));
    }

    // Category donut
    const catCounts=catKeys.map(ck=>liveYear.filter(z=>z.cat===ck).length);
    const ctx2=document.getElementById('chart-cat');
    if(ctx2){
      chartInstances.push(new Chart(ctx2,{
        type:'doughnut',
        data:{labels:catKeys.map(k=>CATS[k].label),datasets:[{data:catCounts,backgroundColor:catKeys.map(k=>CATS[k].color+'bb'),borderWidth:0}]},
        options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{position:'right',labels:{boxWidth:12,font:{size:11}}}}}
      }));
    }

    // Monthly income bar
    const incomeData=Array(12).fill(0);
    yearZ.forEach(z=>{if(zTotal(z)){const mi=Number(z.date.slice(5,7))-1;incomeData[mi]+=zTotal(z);}});
    const ctx3=document.getElementById('chart-income');
    if(ctx3){
      chartInstances.push(new Chart(ctx3,{
        type:'bar',
        data:{labels:MONTHS_SHORT,datasets:[{label:'PLN',data:incomeData,backgroundColor:CATS.wesele.color+'99',borderRadius:3}]},
        options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false}},scales:{x:{grid:{color:'#2a2a2a'}},y:{grid:{color:'#2a2a2a'},ticks:{callback:v=>v?v.toLocaleString('pl'):0}}}}
      }));
    }
  }

  // Średnie per kategoria — te same dane co tabela niżej, tylko zgrupowane
  const catBox=document.getElementById('edit-cat-summary');
  if(catBox){
    const grupy={};
    editedZ.forEach(z=>{
      const d=editDaysOf(z);
      if(d===null)return;
      (grupy[z.cat]=grupy[z.cat]||[]).push(d);
    });
    const wiersze=Object.entries(grupy).map(([k,dni])=>({
      k, cat:CATS[k]||{},
      avg:Math.round(dni.reduce((a,b)=>a+b,0)/dni.length),
      min:Math.min(...dni), max:Math.max(...dni), n:dni.length
    })).sort((a,b)=>b.avg-a.avg);
    const maxAvg=wiersze[0]?.avg||1;
    catBox.innerHTML=wiersze.length?wiersze.map(({k,cat,avg,min,max,n})=>{
      const w=Math.max(3,Math.round(avg/maxAvg*100));
      return `<div style="display:flex;align-items:center;gap:10px;margin-bottom:7px">
        <div style="width:150px;flex-shrink:0;font-size:12px;font-weight:600;color:${cat.color||'#888'}">${cat.icon||''} ${esc(cat.label||k)} <span style="color:var(--text3);font-weight:400">(${n})</span></div>
        <div style="flex:1;min-width:60px;background:var(--surface2);border-radius:4px;height:16px;overflow:hidden">
          <div style="height:100%;width:${w}%;background:${cat.color||'#888'};opacity:.85;border-radius:4px"></div>
        </div>
        <div style="width:150px;flex-shrink:0;text-align:right;font-size:12px;color:var(--text2)">
          <b style="color:var(--text)">śr. ${avg} dni</b> <span style="color:var(--text3);font-size:11px">(${min}–${max})</span>
        </div>
      </div>`;}).join('')
      :'<div style="font-size:12px;color:var(--text3);padding:6px 2px">Brak zakończonych obróbek w tym roku.</div>';
  }

  // Editing time table
  const tbody=document.getElementById('edit-table-body');
  if(tbody){
    const rows=editedZ.map(z=>{
      const st=editStartOf(z)||z.date;
      const days=editDaysOf(z);
      return {z,days,st};
    }).sort((a,b)=>b.days-a.days);
    rows.forEach(({z,days,st})=>{
      const cat=CATS[z.cat]||{};
      const tr=document.createElement('tr');
      tr.innerHTML=`<td>${esc(z.name)}${z._archived?' <span style="font-size:9px;color:var(--text3)">· usunięte</span>':''}</td><td style="color:${cat.color}">${cat.icon||''} ${cat.label||z.cat||''}</td><td>${formatDate(st)}${st!==z.date?' <span style="font-size:9px;color:var(--text3)">sesja</span>':''}</td><td>${formatDate(z.editingFinished)}</td><td class="edit-days">${days}</td>`;
      tbody.appendChild(tr);
    });
    if(!rows.length){
      const tr=document.createElement('tr');
      tr.innerHTML=`<td colspan="5" style="text-align:center;color:var(--text3);padding:14px">Brak zakończonych edycji — uzupełnij pole "Edycja zakończona" w zleceniach</td>`;
      tbody.appendChild(tr);
    }
  }
}

