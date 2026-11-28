// FotoPlaner 1.28 — fp-2-widoki.js
window.FP_PARTS=(window.FP_PARTS||[]).concat({f:'fp-2-widoki.js',v:'1.28'});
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
    const price=zTotal(z),dep=zPaidAmount(z),rem=zDueAmount(z);
    const depNie=(Number(z.deposit)||0)>0&&!zDepPaid(z);
    if(rem<=0.5&&dep>0) finHtml=`<div class="card-finance">✓ Opłacone ${Math.round(price).toLocaleString('pl')} zł</div>`;
    else if(depNie) finHtml=`<div class="card-finance partial">💳 Zadatek nieopłacony: ${Number(z.deposit).toLocaleString('pl')} zł</div>`;
    else if(dep>0) finHtml=`<div class="card-finance partial">💳 Pozostało: ${Math.round(rem).toLocaleString('pl')} zł</div>`;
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

      <div class="stat-card"><div class="stat-num" style="color:var(--sesja)">${totalIncome?zl(totalIncome):'—'}</div><div class="stat-lbl">Wartość zleceń ${dashYear}</div>
        <div class="stat-sub">${totalIncome?`suma pakietów, dodatków i opłat · zadatki ${zl(totalZadatki)}`:'brak zleceń'}</div></div>

      ${(()=>{const ce=cashEntries().filter(e=>e.date.startsWith(rok));const suma=ce.reduce((s,e)=>s+e.amount,0);
        const nast=ce.filter(e=>(e.z.date||'')>rok+'-12-31').reduce((s,e)=>s+e.amount,0);const bez=ce.filter(e=>e.est&&(e.k==='zadatek'||e.k==='sesja')).length;
        return `<div class="stat-card"><div class="stat-num" style="color:#4ade80">${suma?zl(suma):'—'}</div><div class="stat-lbl">Wpływy ${dashYear}</div>
        <div class="stat-sub">wg dat wpłat${nast?` · w tym zadatki na kolejne lata ${zl(nast)}`:''}${bez?` · <a href="#" onclick="openPayDates();return false" style="color:var(--warn)">${bez} bez daty</a>`:''}</div></div>`;})()}
      <div class="stat-card"><div class="stat-num" style="color:${totalPoZadatkach?'var(--warn)':'var(--text3)'}">${yearZ.length?zl(totalPoZadatkach):'—'}</div><div class="stat-lbl">Przychód minus zadatki</div>
        <div class="stat-sub">${yearZ.length?`${zl(totalIncome)} − ${zl(totalZadatki)} zadatków`:'brak zleceń'}</div></div>

      <div class="stat-card"><div class="stat-num" style="color:var(--chrzest)">${przedToba.length?zl(przedPoZadatkach):'—'}</div><div class="stat-lbl">Do zapłaty z niewykonanych</div>
        <div class="stat-sub">${przedToba.length?`${odm(przedToba.length,'zlecenie przed Tobą','zlecenia przed Tobą','zleceń przed Tobą')} · wartość umów ${zl(przedKontrakty)}${zrobDoZaplaty?` · zaległości z wykonanych ${zl(zrobDoZaplaty)}`:''}`:'nic nie czeka na wykonanie'}</div></div>
    </div>
    <div id="fin-box"></div>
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
  if(window.Chart){Chart.defaults.color='#999';Chart.defaults.borderColor='#2a2a2a';}
  try{renderFinance(yearZ);}catch(e){console.error('finanse',e);}
  if(!localStorage.getItem('foto_paydates_asked')&&payMissingDates().length){
    localStorage.setItem('foto_paydates_asked','1');setTimeout(openPayDates,400);
  }
  if(window.Chart){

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

// ══ FINANSE: zestawienie KPiR z inFaktu + szacunek podatku rocznego ════════════
// Dane kwotowe trzymamy tylko w pamięci urządzenia i w pliku synchronizacji na
// Dysku Google (nigdy w kodzie aplikacji). Każdy rok osobno, nowszy zapis wygrywa.
const PDFJS_URL='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
const PDFJS_WORKER_URL='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
let finData={kpir:{},tax:{}};
try{const f=JSON.parse(localStorage.getItem('foto_fin')||'null');if(f&&typeof f==='object')finData={kpir:f.kpir||{},tax:f.tax||{}};}catch(e){}
function saveFin(sync=true){
  localStorage.setItem('foto_fin',JSON.stringify(finData));
  if(sync){markDirty();scheduleDriveSave();}
}
// scalanie z Dyskiem / kopią: {changed: coś przyszło, ahead: lokalnie jest nowsze}
function mergeFin(remote){
  let changed=false,ahead=false;
  const R=(remote&&typeof remote==='object')?remote:{};
  for(const sec of ['kpir','tax']){
    const L=finData[sec]||(finData[sec]={}),RS=R[sec]||{};
    for(const y of new Set([...Object.keys(L),...Object.keys(RS)])){
      const a=L[y],b=RS[y];
      if(b&&(!a||(b.updatedAt||0)>(a.updatedAt||0))){L[y]=b;changed=true;}
      else if(a&&(!b||(a.updatedAt||0)>(b.updatedAt||0)))ahead=true;
    }
  }
  if(changed)saveFin(false);
  return {changed,ahead};
}

// ── odczyt zestawienia ──
const FIN_MIES=['styczeń','luty','marzec','kwiecień','maj','czerwiec','lipiec','sierpień','wrzesień','październik','listopad','grudzień'];
// Działa na tekście z PDF-a i na tekście wklejonym (wiersz w linii albo komórka w linii):
// po nazwie miesiąca bierzemy 9 kolejnych kwot: (9)…(16) i dochód.
function parseKpirText(txt){
  // PDF-y potrafią rozbić polskie litery na osobne kawałki („Stycze ń”) — sklejamy je
  const t=String(txt||'').normalize('NFC')
    .replace(/([A-Za-ząćęłńóśźżĄĆĘŁŃÓŚŹŻ])[ \t]+(?=[ąćęłńóśźżĄĆĘŁŃÓŚŹŻ])/g,'$1')
    .replace(/([ąćęłńóśźżĄĆĘŁŃÓŚŹŻ])[ \t]+(?=[a-ząćęłńóśźż])/g,'$1');
  const yr=(t.match(/za\s+rok\s+(20\d{2})/i)||[])[1]||(t.match(/(20\d{2})-\d{2}\s*[-–_]\s*20\d{2}/)||[])[1]||null;
  const re=/(stycze[nń]|luty|marzec|kwiecie[nń]|maj|czerwiec|lipiec|sierpie[nń]|wrzesie[nń]|pa[zź]dziernik|listopad|grudzie[nń]|razem)|(-?\d+(?:[  ]\d{3})*,\d{2})(?!\d)/giu;
  const norm=w=>w.toLowerCase().replace(/n$/,'ń').replace(/^pazd/,'paźd');
  const toks=[];let m;
  while((m=re.exec(t))){
    if(m[1])toks.push({w:norm(m[1])});
    else toks.push({n:Number(m[2].replace(/[  ]/g,'').replace(',','.'))});
  }
  const months={};let total=null;
  for(let i=0;i<toks.length;i++){
    if(!toks[i].w)continue;
    const nums=[];let j=i+1;
    while(j<toks.length&&toks[j].n!==undefined&&nums.length<9){nums.push(toks[j].n);j++;}
    if(nums.length<9)continue;
    const [p9,p10,p11,p12,p13,p14,p15,p16,d]=nums;
    const row={p9,p10,p11,p12,p13,p14,p15,p16,d};
    if(toks[i].w==='razem')total=row;
    else{const mi=FIN_MIES.indexOf(toks[i].w)+1;if(mi>0)months[mi]=row;}
    i=j-1;
  }
  // Tekst skopiowany z PDF-a bywa ułożony kolumnami — nazwy miesięcy nie stoją wtedy
  // przy swoich kwotach. Plan B: kwoty po kolei w paczkach po 9 (każda musi się
  // zgadzać rachunkowo), miesiące kolejno od tego, który stoi przed pierwszą kwotą.
  const ok=r=>Math.abs(r.p9+r.p10-r.p11)<0.05&&Math.abs(r.p14+r.p15-r.p16)<0.05&&Math.abs(r.p11-r.p12-r.p13-r.p16-r.d)<0.05;
  const fi=toks.findIndex(x=>x.n!==undefined);
  if(fi>=0){
    const nums=toks.filter(x=>x.n!==undefined).map(x=>x.n);
    if(nums.length%9===0){
      const ch=[];for(let i=0;i<nums.length;i+=9){const [p9,p10,p11,p12,p13,p14,p15,p16,d]=nums.slice(i,i+9);ch.push({p9,p10,p11,p12,p13,p14,p15,p16,d});}
      if(ch.every(ok)){
        let tot=null;
        if(ch.length>1){const last=ch[ch.length-1],prev=ch.slice(0,-1);
          if(Math.abs(prev.reduce((a,r)=>a+r.p11,0)-last.p11)<0.05&&Math.abs(prev.reduce((a,r)=>a+r.d,0)-last.d)<0.05){tot=last;ch.pop();}}
        let start=1;for(let i=fi-1;i>=0;i--){if(toks[i].w&&toks[i].w!=='razem'){start=FIN_MIES.indexOf(toks[i].w)+1||1;break;}}
        if(ch.length>Object.keys(months).length&&start+ch.length-1<=12){
          const mm={};ch.forEach((r,i)=>mm[start+i]=r);
          return {year:yr?Number(yr):null,months:mm,total:tot};
        }
      }
    }
  }
  return {year:yr?Number(yr):null,months,total};
}
async function pdfToText(file){
  await loadScript(PDFJS_URL,()=>!!window.pdfjsLib);
  await loadScript(PDFJS_WORKER_URL,()=>!!window.pdfjsWorker);   // bez osobnego wątku — działa też offline
  pdfjsLib.GlobalWorkerOptions.workerSrc=PDFJS_WORKER_URL;
  const pdf=await pdfjsLib.getDocument({data:new Uint8Array(await file.arrayBuffer()),isEvalSupported:false}).promise;
  let out='';
  for(let p=1;p<=pdf.numPages;p++){
    const tc=await (await pdf.getPage(p)).getTextContent();
    const it=tc.items.filter(i=>i.str&&i.str.trim()).map(i=>({s:i.str,x:i.transform[4],y:i.transform[5],w:i.width||0})).sort((a,b)=>b.y-a.y);
    const lines=[];
    it.forEach(i=>{const l=lines[lines.length-1];if(l&&Math.abs(l.y-i.y)<=3)l.a.push(i);else lines.push({y:i.y,a:[i]});});
    // kawałki stykające się ze sobą (np. „Stycze”+„ń”) łączymy bez odstępu
    out+=lines.map(l=>{l.a.sort((a,b)=>a.x-b.x);let s='',end=null;
      l.a.forEach(i=>{s+=(end!==null&&i.x-end>1.5?'  ':'')+i.s;end=i.x+i.w;});return s;}).join('\n')+'\n';
  }
  return out;
}
const finZl=n=>(Math.round((n||0)*100)/100).toLocaleString('pl',{minimumFractionDigits:2,maximumFractionDigits:2})+' zł';
const finZl0=n=>Math.round(n||0).toLocaleString('pl')+' zł';
async function finApplyParsed(res,src){
  const ms=Object.keys(res.months).map(Number).sort((a,b)=>a-b);
  if(!ms.length){
    await uiAlert('Nie znalazłem tabeli „Zestawienie KPiR miesięcznie”.\n\nW inFakcie: Księgowość → Księga przychodów i rozchodów → zestawienie miesięczne → pobierz PDF. Możesz też otworzyć ten PDF, zaznaczyć wszystko, skopiować i użyć „Wklej tekst”.');
    return false;
  }
  const year=res.year||dashYear;
  const rows=ms.map(m=>res.months[m]);
  const s=k=>rows.reduce((a,r)=>a+r[k],0);
  const bad=ms.filter(m=>{const r=res.months[m];return Math.abs(r.p11-r.p12-r.p13-r.p16-r.d)>0.05;}).map(m=>MONTHS_PL[m-1]);
  const sumBad=res.total&&(Math.abs(s('p11')-res.total.p11)>0.05||Math.abs(s('d')-res.total.d)>0.05);
  const prev=finData.kpir[year];
  const msg=`Zestawienie KPiR za ${year}: ${MONTHS_PL[ms[0]-1]} – ${MONTHS_PL[ms[ms.length-1]-1]} (${ms.length} mies.)\n\n`+
    `Przychody: ${finZl(s('p11'))}\nWydatki: ${finZl(s('p12')+s('p13')+s('p16'))}\nDochód: ${finZl(s('d'))}`+
    (bad.length?`\n\n⚠ Nie zgadza się dochód w: ${bad.join(', ')} — sprawdź plik.`:'')+
    (sumBad?'\n\n⚠ Suma miesięcy różni się od wiersza „Razem” — możliwe, że czegoś nie odczytałem.':'')+
    (prev&&!prev.deleted?`\n\nZastąpi wcześniej wczytane zestawienie za ${year}.`:'');
  if(!await uiConfirm(msg,{ok:'Zapisz'}))return false;
  finData.kpir[year]={months:res.months,src:src||'',importedAt:Date.now(),updatedAt:Date.now()};
  saveFin();
  dashYear=year;renderDashboard();
  showDriveToast('✅ Wczytano zestawienie KPiR '+year);
  return true;
}
function finImportPdf(){
  const inp=document.createElement('input');inp.type='file';inp.accept='.pdf,application/pdf,.txt,.csv';
  inp.onchange=async e=>{
    const f=e.target.files[0];if(!f)return;
    try{
      showDriveToast('📄 Czytam zestawienie…');
      const isPdf=/\.pdf$/i.test(f.name)||f.type==='application/pdf';
      const txt=isPdf?await pdfToText(f):await f.text();
      await finApplyParsed(parseKpirText(txt+'\n'+f.name),f.name);
    }catch(err){ uiAlert('Nie udało się odczytać pliku: '+err.message+'\n\nSpróbuj „Wklej tekst”: otwórz PDF, zaznacz wszystko, skopiuj i wklej.'); }
  };
  inp.click();
}
function finPaste(){
  const ov=document.createElement('div');ov.className='ui-dlg-ov';
  ov.innerHTML=`<div class="ui-dlg" style="max-width:560px"><div class="ui-dlg-msg">Otwórz PDF „Zestawienie KPiR miesięcznie”, zaznacz wszystko (Cmd+A), skopiuj (Cmd+C) i wklej poniżej.</div>
    <textarea class="form-input" style="width:100%;height:200px;font-size:12px;font-family:monospace;margin-bottom:12px" placeholder="Wklej tutaj…"></textarea>
    <div class="ui-dlg-btns"><button class="btn-ghost">Anuluj</button><button class="btn-primary">Wczytaj</button></div></div>`;
  document.body.appendChild(ov);
  const ta=ov.querySelector('textarea');setTimeout(()=>ta.focus(),30);
  const [c,o]=ov.querySelectorAll('button');
  c.onclick=()=>ov.remove();
  o.onclick=async()=>{const t=ta.value;ov.remove();await finApplyParsed(parseKpirText(t),'wklejony tekst');};
}
async function finDeleteYear(y){
  if(!await uiConfirm(`Usunąć wczytane zestawienie KPiR za ${y}?\n(Dane w inFakcie zostają bez zmian, zawsze możesz wczytać je ponownie.)`,{ok:'Usuń'}))return;
  finData.kpir[y]={deleted:true,updatedAt:Date.now()};saveFin();renderDashboard();
}
function finKpir(y){
  const k=finData.kpir[y];if(!k||k.deleted||!k.months)return null;
  const ms=Object.keys(k.months).map(Number).filter(m=>m>=1&&m<=12).sort((a,b)=>a-b);
  if(!ms.length)return null;
  const r=m=>k.months[m];
  const wyd=m=>(r(m).p12||0)+(r(m).p13||0)+(r(m).p16||0);
  return {...k,ms,r,wyd,sumP:ms.reduce((s,m)=>s+(r(m).p11||0),0),sumW:ms.reduce((s,m)=>s+wyd(m),0),sumD:ms.reduce((s,m)=>s+(r(m).d||0),0)};
}

// ── podatek (skala) ──
// Progi i kwota zmniejszająca obowiązujące od 2022 r. (sprawdź, czy się nie zmieniły w danym roku).
const PIT_SKALA={prog:120000,niz:0.12,wyz:0.32,zmn:3600};
function pitSkala(base){
  base=Math.round(Math.max(0,base));
  const t=base<=PIT_SKALA.prog?base*PIT_SKALA.niz-PIT_SKALA.zmn:PIT_SKALA.prog*PIT_SKALA.niz-PIT_SKALA.zmn+(base-PIT_SKALA.prog)*PIT_SKALA.wyz;
  return Math.max(0,Math.round(t));
}
const FIN_TAX_DEF={plan:false,tryb:'szybki',dgGr:0,dgSpol:0,dgZal:0,ulgi:0,uopP:0,uopK:3000,uopS:0,uopZal:0,wsp:true,zP:0,zK:3000,zS:0,zZal:0,
  uopTyp:'brutto',uopPit2:false,uopKup300:false,zTyp:'netto',zOkres:'mies',zPit2:true,zKup300:false};
function finTaxIn(y){ return Object.assign({},FIN_TAX_DEF,typeof finTaxProfile==='function'?finTaxProfile(y):{},finData.tax[y]||{}); }
function finTaxCalc(y){
  const k=finKpir(y),T=finTaxIn(y),N=v=>Number(v)||0;
  const poza=(T.plan&&_finPlan.y===y)?_finPlan.poza:0;   // wpłaty z planera, których nie ma w KPiR
  const dgDoch=(k?k.sumD:0)+(k&&k.ms.includes(12)?0:N(T.dgGr))+poza;
  const dg=Math.max(0,dgDoch);
  if(T.tryb==='szybki'){
    // Szacunek z pasków: etat (symulacja pracodawcy, dane z „Prognozy”) + działalność do dziś (+ brakujące miesiące)
    const e=finEngine(y,dg);
    return {...e,tryb:'szybki',poza,dgDoch};
  }
  const uop=Math.max(0,N(T.uopP)-N(T.uopK)-N(T.uopS));
  const zona=T.wsp?Math.max(0,N(T.zP)-N(T.zK)-N(T.zS)):0;
  const calc=dgx=>{
    const A=Math.max(0,uop+dgx-N(T.dgSpol));
    const p=T.wsp?2*pitSkala((A+zona)/2):pitSkala(A);
    return {A,p:Math.max(0,p-N(T.ulgi))};
  };
  const z=calc(dg),bez=calc(0);
  const zaliczki=N(T.uopZal)+N(T.dgZal)+(T.wsp?N(T.zZal):0);
  const osobno=T.wsp?Math.max(0,pitSkala(z.A)+pitSkala(zona)-N(T.ulgi)):null;
  return {tryb:'pelny',poza,dgDoch,uop,zona,dochodA:z.A,podatek:z.p,podDG:z.p-bez.p,zaliczki,wynik:z.p-zaliczki,osobno,
          prog:T.wsp?(z.A+zona)/2>PIT_SKALA.prog:z.A>PIT_SKALA.prog,dzieckoLimit:(z.A+zona)>112000};
}
let _finTaxT=null;
let _finPlan={y:null,poza:0,planSum:0};
function finTaxSet(el){
  const y=dashYear,k=el.dataset.fk;
  const T=finData.tax[y]=Object.assign({},FIN_TAX_DEF,finData.tax[y]||{});
  T[k]=el.type==='checkbox'?el.checked:(el.dataset.str?el.value:Number(String(el.value).replace(/\s/g,'').replace(',','.'))||0);
  T.updatedAt=Date.now();
  localStorage.setItem('foto_fin',JSON.stringify(finData));
  clearTimeout(_finTaxT);_finTaxT=setTimeout(()=>saveFin(),1500);
  if(el.type==='checkbox'||el.dataset.str)renderFinTax();else renderFinTaxResult();
}
function finTaxMode(m){
  const y=dashYear;finData.tax[y]=Object.assign({},FIN_TAX_DEF,finData.tax[y]||{},{tryb:m,updatedAt:Date.now()});
  saveFin();renderFinTax();
}
function finField(T,k,label,hint){
  const v=T[k]?String(T[k]).replace('.',','):'';
  return `<div class="fin-f"><label>${label}</label><input class="form-input" inputmode="decimal" data-fk="${k}" value="${esc(v)}" placeholder="0" oninput="finTaxSet(this)">${hint?`<div class="fin-hint">${hint}</div>`:''}</div>`;
}
function renderFinTax(){
  const box=document.getElementById('fin-tax');if(!box)return;
  const y=dashYear,T=finTaxIn(y),k=finKpir(y);
  const brakGr=k&&!k.ms.includes(12);
  const wspolne=`<div class="fin-f"><label>Działalność</label></div>`;
  box.innerHTML=`
    <div class="fin-head"><div class="chart-title" style="margin:0">🧾 Podatek za ${y} — szacunek dopłaty</div>
      <div class="fin-mode">
        <button class="${T.tryb==='szybki'?'on':''}" onclick="finTaxMode('szybki')">Z pasków</button>
        <button class="${T.tryb==='pelny'?'on':''}" onclick="finTaxMode('pelny')">Pełny (PIT-11)</button>
      </div></div>
    <div class="fin-sub">${T.tryb==='szybki'
      ?'Szacunek z pasków: etat liczony tak jak u pracodawcy (z PIT-2 i 32% po progu), działalność z KPiR na dziś, żona przy wspólnym rozliczeniu.'
      :'Pełne rozliczenie na skali: etat + działalność (+ żona przy wspólnym rozliczeniu), od tego odejmujemy zaliczki pobrane w roku. Dane z PIT-11 (albo suma z pasków, zanim przyjdzie PIT-11).'}</div>
    <div class="fin-sec">Działalność</div>
    <div class="fin-grid">
      <div class="fin-f"><label>Dochód z KPiR ${k?`(${MONTHS_SHORT[k.ms[0]-1]}–${MONTHS_SHORT[k.ms[k.ms.length-1]-1]})`:''}</label><div class="fin-ro">${k?finZl(k.sumD):'— wczytaj zestawienie'}</div></div>
      ${brakGr?finField(T,'dgGr','Dochód za brakujące miesiące (szacunek)','np. grudzień, zanim będzie w KPiR; koszty wpisz z minusem'):''}
      ${finField(T,'dgZal','Zaliczki PIT z działalności zapłacone w roku','inFakt → Księgowość → Podatki')}
      ${finField(T,'dgSpol','Składki społeczne ZUS z działalności','0, jeśli etat zwalnia Cię ze społecznych')}
      ${finField(T,'ulgi','Ulgi odliczane od podatku','np. na dziecko: 1 112,04 zł (przy 1 dziecku limit dochodu 112 000 zł)')}
    </div>
    ${T.tryb==='szybki'?`<div class="fin-hint" style="margin-top:10px">Etat (Twój i żony) bierze się z karty „Prognoza” wyżej — kwoty z pasków, PIT-2, koszty. Działalność: stan z KPiR na dziś. Gdy przyjdą PIT-11, przełącz na „Pełny”.</div>`:''}
    ${_finPlan.y===y&&_finPlan.poza>0?`<label class="fin-chk"><input type="checkbox" data-fk="plan" ${T.plan?'checked':''} onchange="finTaxSet(this)"> Licz też od wpłat z planera, których nie ma w KPiR (+${finZl0(_finPlan.poza)})</label>`:''}
    ${T.tryb==='pelny'?`
    <div class="fin-sec">Etat — Ty (PIT-11, część E)</div>
    <div class="fin-grid">
      ${finField(T,'uopP','Przychód — poz. 29','wiersz 1 „stosunek pracy”, kolumna b; jeśli wypełniona poz. 34 — dodaj ją')}
      ${finField(T,'uopK','Koszty uzyskania — poz. 30','zwykle 3 000 zł; jeśli wypełniona poz. 35 — dodaj ją')}
      ${finField(T,'uopS','Składki społeczne — poz. 95','„składki na ubezpieczenia społeczne podlegające odliczeniu”; + poz. 96, jeśli jest')}
      ${finField(T,'uopZal','Zaliczka pobrana — poz. 33','kolumna f „zaliczka pobrana przez płatnika”')}
    </div>
    <label class="fin-chk"><input type="checkbox" data-fk="wsp" ${T.wsp?'checked':''} onchange="finTaxSet(this)"> Wspólne rozliczenie z żoną</label>
    ${T.wsp?`<div class="fin-grid">
      ${finField(T,'zP','Żona — przychód — poz. 29','+ poz. 34, jeśli wypełniona')}
      ${finField(T,'zK','Żona — koszty uzyskania — poz. 30','+ poz. 35, jeśli wypełniona')}
      ${finField(T,'zS','Żona — składki społeczne — poz. 95','+ poz. 96, jeśli jest')}
      ${finField(T,'zZal','Żona — zaliczka pobrana — poz. 33')}
    </div>`:''}
    <div class="fin-hint" style="margin-top:6px">Numery pól wg PIT-11 w wersji (29). Jeśli pracodawca przyśle nowszą wersję, numery mogą się przesunąć — kieruj się opisem pola. Masz kilka PIT-11 (np. dwóch pracodawców)? Zsumuj te same pozycje.</div>`:''}
    <div id="fin-tax-res"></div>
    <div class="fin-note">Szacunek wg skali: 12% do 120 000 zł, 32% powyżej, kwota zmniejszająca 3 600 zł. Nie uwzględnia innych dochodów ani odliczeń od dochodu (np. IKZE, darowizny). To nie jest porada podatkowa — ostateczną kwotę sprawdź w zeznaniu.</div>`;
  renderFinTaxResult();
}
function renderFinTaxResult(){
  const el=document.getElementById('fin-tax-res');if(!el)return;
  const y=dashYear,r=finTaxCalc(y);
  const dop=r.wynik>=0;
  const lines=r.tryb==='szybki'
    ?[['Dochód z etatu'+(r.uop?' (z pasków)':' — wpisz w Prognozie'),finZl0(r.uop)],['Dochód z działalności'+(r.poza?' (z wpłatami spoza KPiR)':''),finZl0(r.dgDoch)],...(finTaxIn(y).wsp?[['Dochód żony',finZl0(r.zona)]]:[]),
      ['Podatek należny (po ulgach)',finZl0(r.podatek)],['w tym przez działalność',finZl0(r.podDG)],['Zaliczki (pracodawcy, szacunek)','− '+finZl0(r.zalA+r.zalZ)],...(Number(finTaxIn(y).dgZal)?[['Zaliczki z działalności','− '+finZl0(Number(finTaxIn(y).dgZal))]]:[])]
    :[['Dochód z etatu',finZl0(r.uop)],['Dochód z działalności'+(r.poza?' (z wpłatami spoza KPiR)':''),finZl0(r.dgDoch)],...(finTaxIn(y).wsp?[['Dochód żony',finZl0(r.zona)]]:[]),
      ['Podatek należny (po ulgach)',finZl0(r.podatek)],['w tym przez działalność',finZl0(r.podDG)],['Zaliczki pobrane w roku','− '+finZl0(r.zaliczki)]];
  const zdrow=y===2026&&r.dgDoch>0?`<div class="fin-hint" style="margin-top:6px">Składka zdrowotna z działalności: 9% dochodu = ${finZl0(r.dgDoch*0.09)} za rok. Jeśli zapłacone składki minimalne były wyższe — nic nie dopłacasz (nadwyżka nie wraca).</div>`:'';
  el.innerHTML=`<div class="fin-res">
    <div class="fin-res-tbl">${lines.map(([a,b])=>`<div><span>${a}</span><b>${b}</b></div>`).join('')}</div>
    <div class="fin-res-big ${dop?'dop':'zwr'}"><div>${dop?'Do dopłaty':'Zwrot'}</div><b>${finZl0(Math.abs(r.wynik))}</b><small>termin: 30 kwietnia ${y+1}</small></div>
  </div>${r.prog?`<div class="fin-warn">⚠ Przekroczony próg 120 000 zł — część dochodu płaci 32%.${r.tryb==='szybki'?' Wspólne rozliczenie z żoną może to zmienić — policz w trybie „Pełny”.':''}</div>`:''}
  ${r.tryb==='pelny'&&((Number(finTaxIn(y).uopP)&&!Number(finTaxIn(y).uopZal))||(finTaxIn(y).wsp&&Number(finTaxIn(y).zP)&&!Number(finTaxIn(y).zZal)))?'<div class="fin-warn">⚠ Brakuje zaliczki pobranej (poz. 33) — bez niej wynik jest mocno zawyżony.</div>':''}
  ${r.tryb==='szybki'&&r.uopP&&!r.prog?`<div class="fin-hint">Do progu 32% zostało ${finZl0(PIT_SKALA.prog-r.razem)} dochodu.</div>`:''}
  ${r.tryb==='pelny'&&r.osobno!==null&&Math.abs(r.osobno-r.podatek)>=10?`<div class="fin-hint">Osobne rozliczenie: ${finZl0(r.osobno)} podatku (${r.osobno>r.podatek?'wspólne korzystniejsze o '+finZl0(r.osobno-r.podatek):'osobno korzystniej o '+finZl0(r.podatek-r.osobno)}).</div>`:''}
  ${r.tryb==='pelny'&&r.dzieckoLimit&&Number(finTaxIn(y).ulgi)>0?'<div class="fin-hint">Uwaga: przy jednym dziecku ulga przysługuje tylko przy dochodzie małżonków do 112 000 zł.</div>':''}
  ${zdrow}`;
}


// ── PROGNOZA I PODPOWIEDZI PODATKOWE ──
// Parametry na dany rok. Na kolejny rok trzeba je sprawdzić i dopisać — do tego czasu
// aplikacja używa ostatnich znanych i pokazuje ostrzeżenie.
const TAXP={2026:{prog:120000,niz:0.12,wyz:0.32,zmn:3600,spol:0.1371,zdr:0.09,vat:240000,kasa:20000,
  dz1lim:112000,ulgaDz:[1112.04,1112.04,2000.04,2700],amort:10000,lin:0.19,rycz:0.15}};
function taxP(y){ if(TAXP[y])return TAXP[y]; const ks=Object.keys(TAXP).map(Number).sort((a,b)=>a-b); return TAXP[ks.filter(k=>k<=y).pop()||ks[0]]; }
const MIES_DOP=['stycznia','lutego','marca','kwietnia','maja','czerwca','lipca','sierpnia','września','października','listopada','grudnia'];
const MIES_MSC=['styczniu','lutym','marcu','kwietniu','maju','czerwcu','lipcu','sierpniu','wrześniu','październiku','listopadzie','grudniu'];

// ── Etat: symulacja pracodawcy miesiąc po miesiącu ──
// składki społeczne 13,71%, zdrowotna 9% (od brutto − społeczne, nie odliczana od podatku),
// koszty 250 albo 300 zł (podwyższone), zaliczka 12%, a po przekroczeniu 120 000 zł
// narastająco — 32%; PIT-2 obniża zaliczkę o 300 zł miesięcznie.
function uopMonth(b,cum,o,P){
  const s=b*P.spol,zd=(b-s)*P.zdr,pod=b>0?Math.round(b-s-o.kup):0;
  const lo=Math.max(0,Math.min(pod,P.prog-cum)),hi=Math.max(0,pod-lo);
  const z=b>0?Math.max(0,Math.round(lo*P.niz+hi*P.wyz-(o.pit2?P.zmn/12:0))):0;
  return {s,zd,pod,z,hi,n:b-s-zd-z};
}
function uopSim(b12,o,P){
  let cum=0,br=0,spol=0,zal=0,kup=0,cross=0;
  b12.forEach((b,i)=>{if(!(b>0))return;const m=uopMonth(b,cum,o,P);cum+=Math.max(0,m.pod);
    br+=b;spol+=m.s;zal+=m.z;kup+=o.kup;if(m.hi>0&&!cross)cross=i+1;});
  return {br,spol,zal,kup,cross,doch:Math.max(0,br-kup-spol)};
}
// netto → brutto, kolejno miesiącami (uwzględnia próg narastająco)
function uopBrutto(n12,o,P){
  let cum=0;
  return n12.map(n=>{
    if(!(n>0))return 0;
    let lo=n,hi=n*3;
    for(let k=0;k<50;k++){const mid=(lo+hi)/2;if(uopMonth(mid,cum,o,P).n<n)lo=mid;else hi=mid;}
    const b=Math.round((lo+hi)/2*100)/100;cum+=Math.max(0,uopMonth(b,cum,o,P).pod);return b;
  });
}
// 12 kwot (brutto) z tego, co wpisano: miesiące (brak = średnia z wpisanych) albo kwota roczna
function finUop12(T,P){
  const N=v=>Number(v)||0,o={pit2:!!T.uopPit2,kup:T.uopKup300?300:250};
  const um=T.uopM||{};const ent=Object.keys(um).map(Number).filter(m=>N(um[m])>0);
  let v12,src='';
  if(ent.length){const avg=ent.reduce((s,m)=>s+N(um[m]),0)/ent.length;v12=Array.from({length:12},(_,i)=>N(um[i+1])||avg);src=`${ent.length} mies.${ent.length<12?' + średnia':''}`;}
  else if(N(T.uopRok)){v12=Array(12).fill(N(T.uopRok)/12);src='kwota roczna';}
  else if(N(T.uopP)){return {b12:Array(12).fill(N(T.uopP)/12),o,src:'kwota roczna (brutto)',typ:'brutto'};}
  else return {b12:Array(12).fill(0),o,src:'',typ:T.uopTyp};
  return {b12:T.uopTyp==='netto'?uopBrutto(v12,o,P):v12,o,src,typ:T.uopTyp};
}
function finZona12(T,P){
  const N=v=>Number(v)||0,o={pit2:T.zPit2!==false,kup:T.zKup300?300:250};
  let kw=N(T.zKw),typ=T.zTyp,okr=T.zOkres;
  if(!kw&&N(T.zonaRok)){kw=N(T.zonaRok);typ='brutto';okr='rok';}
  if(!kw)return {b12:Array(12).fill(0),o};
  const m=okr==='rok'?kw/12:kw;const v12=Array(12).fill(m);
  return {b12:typ==='netto'?uopBrutto(v12,o,P):v12,o};
}
// Silnik: cały rok — etat (symulacja pracodawcy) + działalność + żona (wspólnie) → podatek, zaliczki, wynik
function finEngine(y,dg){
  const P=taxP(y),T=finTaxIn(y),N=v=>Number(v)||0;
  const A=finUop12(T,P),Z=finZona12(T,P);
  const sa=uopSim(A.b12,A.o,P),sz=uopSim(Z.b12,Z.o,P);
  const zona=T.wsp?sz.doch:0;
  const calc=d=>{const a=Math.max(0,sa.doch+Math.max(0,d)-N(T.dgSpol));
    return {a,p:Math.max(0,(T.wsp?2*pitSkala((a+zona)/2):pitSkala(a))-N(T.ulgi))};};
  const z=calc(dg),bez=calc(0);
  const zaliczki=sa.zal+(T.wsp?sz.zal:0)+N(T.dgZal);
  const osobno=T.wsp?Math.max(0,pitSkala(z.a)+pitSkala(sz.doch)-N(T.ulgi)):null;
  return {P,T,sa,sz,uopSrc:A.src,uopTyp:A.typ,uop:sa.doch,zona,zonaAll:sz.doch,dochodA:z.a,dgDoch:dg,
    podatek:z.p,podDG:z.p-bez.p,zaliczki,zalA:sa.zal,zalZ:T.wsp?sz.zal:0,wynik:z.p-zaliczki,osobno,
    base:T.wsp?(z.a+zona)/2:z.a,prog:(T.wsp?(z.a+zona)/2:z.a)>P.prog,dzieckoLimit:(z.a+sz.doch)>P.dz1lim};
}
function finProj(y){
  const P=taxP(y),T=finTaxIn(y),k=finKpir(y);
  const lastM=k?Math.max(...k.ms):0,R=12-lastM;
  const poza=(T.plan&&_finPlan.y===y)?_finPlan.poza:0;
  const dgYtd=(k?k.sumD:0)+poza,przYtd=(k?k.sumP:0)+poza;
  let rev=0;
  if(R>0)zlecenia.forEach(z=>{if(!z.date||!z.date.startsWith(y+''))return;if(Number(z.date.slice(5,7))>lastM)rev+=zDueAmount(z);});
  const avgW=k&&k.ms.length?k.sumW/k.ms.length:0,cost=avgW*R;
  const dgProj=dgYtd+rev-cost,przProj=przYtd+rev;
  const eY=finEngine(y,dgYtd),eP=finEngine(y,dgProj);
  const lastD=k&&lastM?k.r(lastM).d:0;
  return {P,T,k,lastM,R,poza,dgYtd,przYtd,rev,cost,avgW,dgProj,przProj,eY,eP,lastD,
    rate:eY.base>P.prog?P.wyz:P.niz,rateProj:eP.base>P.prog?P.wyz:P.niz};
}
function finAdvice(y){
  const f=finProj(y),P=f.P,T=f.T,e=f.eP,H=[],kw=n=>Math.round(n).toLocaleString('pl')+' zł',N=v=>Number(v)||0;
  const nowM=new Date().getFullYear()===y?new Date().getMonth()+1:(y<new Date().getFullYear()?13:0);
  if(!TAXP[y])H.push({id:'param',lvl:'alert',t:`Parametry podatkowe na ${y} nie są uzupełnione`,d:`Aplikacja liczy według progów z ${Object.keys(TAXP).pop()}. Sprawdź progi, limity i stawki na ${y} (np. poproś Claude o aktualizację tabeli parametrów).`});
  if(!f.k)return {f,H};
  // 1. wynik roku
  H.push({id:'wynik',lvl:e.wynik>0?'info':'ok',t:e.wynik>0?`Prognoza: dopłata ~${kw(e.wynik)}`:`Prognoza: zwrot ~${kw(-e.wynik)}`,
    d:`Podatek należny ${T.wsp?'(wspólnie) ':''}${kw(e.podatek)} − zaliczki pobrane przez pracodawców${N(T.dgZal)?' i z działalności':''} ${kw(e.zaliczki)}. `+
      (e.wynik>0?`Odłóż tę kwotę do 30 kwietnia ${y+1}.`+(f.lastD>0?` Z dochodu ${MIES_DOP[f.lastM-1]} odłóż ok. ${kw(f.lastD*f.rate)}.`:''):'Nie musisz nic odkładać — pracodawcy pobrali więcej, niż wyniesie podatek.')});
  // 2. pracodawca liczy 32%
  if(e.sa.cross){
    H.push({id:'32',lvl:T.wsp?'info':'warn',t:`Pracodawca pobiera 32% od ${MIES_DOP[e.sa.cross-1]}`,
      d:`Twój dochód z etatu przekracza ${kw(P.prog)} narastająco, więc od ${MIES_DOP[e.sa.cross-1]} zaliczki idą według 32%. `+(T.wsp?'Przy wspólnym rozliczeniu z żoną dochód dzieli się na pół, więc nadwyżka wróci w zeznaniu.':'Rozważ wspólne rozliczenie z żoną — nadwyżka może wrócić.')});}
  // 3. próg 32% w zeznaniu
  const ratio=e.base/P.prog,zost=P.prog-e.base;
  if(ratio>=1)H.push({id:'prog',lvl:'alert',t:'Prognoza: przekroczysz próg 32% w zeznaniu',d:`Dochód ${T.wsp?'(połowa wspólnego) ':''}na koniec roku ok. ${kw(e.base)} — o ${kw(-zost)} ponad próg. Nadwyżka zapłaci 32%. Co możesz zrobić: koszty potrzebne firmie przed 31.12${T.wsp?'':', wspólne rozliczenie z żoną'}, ulgi.`});
  else if(ratio>=0.85)H.push({id:'prog',lvl:'warn',t:`Zbliżasz się do progu 32% (${Math.round(ratio*100)}%)`,d:`Prognoza dochodu ${T.wsp?'(połowa wspólnego) ':''}na koniec roku: ${kw(e.base)}. Do progu zostało ${kw(zost)} — tyle jeszcze może wpłynąć bez wyższej stawki.`});
  else H.push({id:'prog',lvl:'ok',t:'Próg 32% daleko',d:`Prognoza dochodu ${T.wsp?'(połowa wspólnego) ':''}: ${kw(e.base)} — do progu ${kw(zost)} (${Math.round(ratio*100)}%).`});
  // 4. wspólne vs osobno
  if(T.wsp&&e.osobno!=null){const zalOs=e.sa.zal+e.sz.zal+N(T.dgZal),roz=e.osobno-e.podatek;
    if(roz>50)H.push({id:'wsp',lvl:'ok',t:`Wspólne rozliczenie oszczędza ~${kw(roz)}`,d:`Osobno zapłacilibyście razem ${kw(e.osobno)} podatku, wspólnie ${kw(e.podatek)}.`});}
  else if(!T.wsp&&e.zonaAll){const wsp=2*pitSkala((e.dochodA+e.zonaAll)/2),os=pitSkala(e.dochodA)+pitSkala(e.zonaAll);
    if(os-wsp>50)H.push({id:'wsp',lvl:'warn',t:'Wspólne rozliczenie się opłaci',d:`Przy prognozie dochodów wspólne rozliczenie z żoną obniża podatek o ok. ${kw(os-wsp)}.`});}
  // 5. ulga na dzieci
  const dz=N(T.dzieci);
  if(dz>0){const suma=P.ulgaDz.slice(0,dz).reduce((s,v)=>s+v,0)+(dz>4?(dz-4)*P.ulgaDz[3]:0);
    const doch=e.dochodA+e.zonaAll;
    if(dz===1&&doch>P.dz1lim)H.push({id:'dz',lvl:'info',t:'Ulga na dziecko nie przysługuje',d:`Przy jednym dziecku limit dochodu małżonków to ${kw(P.dz1lim)}, prognoza: ${kw(doch)}. Od drugiego dziecka limitu nie ma.`});
    else{const wpis=N(T.ulgi);H.push({id:'dz',lvl:wpis>=suma-1?'ok':'warn',t:`Ulga na ${dz===1?'dziecko':'dzieci'}: ${kw(suma)}`,d:(dz===1?`Dochód małżonków (${kw(doch)}) mieści się w limicie ${kw(P.dz1lim)}. `:'')+(wpis>=suma-1?'Uwzględniona w szacunku.':`Wpisz ${kw(suma)} w polu „Ulgi odliczane od podatku” niżej.`)});}}
  // 6. koszty przed końcem roku
  if(nowM>=10&&nowM<=12)H.push({id:'koszty',lvl:'info',t:'Zakupy na firmę przed 31 grudnia',d:`Jeśli i tak planujesz zakup (sprzęt, oprogramowanie, materiały), kupno w tym roku obniża podatek o ok. ${Math.round(f.rateProj*100)}% ceny — każde 1 000 zł kosztu to ok. ${kw(1000*f.rateProj)} mniej podatku. Sprzęt powyżej ${kw(P.amort)} netto się amortyzuje (koszt rozłożony na lata). Nie kupuj niczego tylko dla podatku.`});
  // 7. wpływy spoza KPiR
  if(_finPlan.y===y&&_finPlan.poza>0.5)H.push({id:'poza',lvl:'warn',t:`Wpływy spoza KPiR: ${kw(_finPlan.poza)}`,d:'Planer pokazuje więcej wpłat niż przychód w księdze. Sprawdź, czy wszystkie wpłaty (także zadatki od osób prywatnych) są zaewidencjonowane w inFakcie.'});
  // 8. VAT
  const vr=f.przProj/P.vat;
  if(vr>=0.7)H.push({id:'vat',lvl:vr>=0.9?'alert':'warn',t:`Limit zwolnienia z VAT: ${Math.round(vr*100)}%`,d:`Prognoza sprzedaży: ${kw(f.przProj)} z limitu ${kw(P.vat)}. Po przekroczeniu trzeba się zarejestrować jako podatnik VAT.`});
  // 9. kasa fiskalna
  if(f.przYtd>P.kasa)H.push({id:'kasa',lvl:'info',t:'Kasa fiskalna — do sprawdzenia',d:`Sprzedaż przekroczyła ${kw(P.kasa)}. Kasa jest wymagana przy sprzedaży dla osób prywatnych powyżej tego limitu, chyba że masz zwolnienie (np. gdy klient płaci w całości przelewem, a z dokumentów wiadomo, czego płatność dotyczy). Wpłaty gotówką mogą liczyć się do limitu — potwierdź w inFakcie.`});
  // 10. forma opodatkowania na kolejny rok
  if(nowM>=11||(nowM<=2&&nowM>0)){
    const skala=e.podDG,lin=Math.max(0,f.dgProj)*P.lin,ry=f.przProj*P.rycz,best=Math.min(skala,lin,ry);
    H.push({id:'forma',lvl:best<skala-200?'warn':'ok',t:`Forma opodatkowania na ${nowM>=11?y+1:y}`,
      d:`Przy tegorocznych liczbach podatek od działalności: <b>skala ${kw(skala)}</b> · liniowy 19%: ${kw(lin)} · ryczałt 15% (usługi fotograficzne): ${kw(ry)}. `+
        (best<skala-200?'Inna forma wychodzi taniej — porównaj z księgową (składka zdrowotna i ulgi różnią się między formami).':'Skala wychodzi najkorzystniej — zmiana nie ma sensu.')+' Zmiana formy: do 20 lutego.'});}
  return {f,H};
}
function finTaxProfile(y){   // ustawienia osobiste przechodzą na kolejny rok
  const prev=finData.tax[y-1]||{},out={};
  ['uopTyp','uopPit2','uopKup300','zTyp','zOkres','zPit2','zKup300','wsp','dzieci','zKw'].forEach(k=>{if(prev[k]!==undefined)out[k]=prev[k];});
  return out;
}
function finAdvSet(el){
  const y=dashYear;const T=finData.tax[y]=Object.assign({},FIN_TAX_DEF,finTaxProfile(y),finData.tax[y]||{});
  const v=Number(String(el.value).replace(/\s/g,'').replace(',','.'))||0;
  if(el.dataset.fm){T.uopM=Object.assign({},T.uopM||{});if(v)T.uopM[el.dataset.fm]=v;else delete T.uopM[el.dataset.fm];}
  else T[el.dataset.fa]=el.type==='checkbox'?el.checked:v;
  T.updatedAt=Date.now();
  localStorage.setItem('foto_fin',JSON.stringify(finData));
  clearTimeout(_finTaxT);_finTaxT=setTimeout(()=>saveFin(),1500);
  if(el.type==='checkbox')renderFinAdvice();else{renderFinAdviceOut();renderFinAdvBr();}
  renderFinTaxResult();
}
function finAdvVal(k,v){
  const y=dashYear;const T=finData.tax[y]=Object.assign({},FIN_TAX_DEF,finTaxProfile(y),finData.tax[y]||{});
  T[k]=v;T.updatedAt=Date.now();saveFin();renderFinAdvice();renderFinTaxResult();
}
function finHide(id,show){
  const y=dashYear;const T=finData.tax[y]=Object.assign({},FIN_TAX_DEF,finTaxProfile(y),finData.tax[y]||{});
  T.hidden=Object.assign({},T.hidden||{});if(show)T.hidden={};else T.hidden[id]=1;
  T.updatedAt=Date.now();saveFin();renderFinAdviceOut();
}
function renderFinAdvBr(){
  const y=dashYear,e=finEngine(y,0),kw=n=>Math.round(n).toLocaleString('pl')+' zł';
  const a=document.getElementById('adv-br-a'),z=document.getElementById('adv-br-z');
  if(a)a.textContent=e.sa.br?`≈ ${kw(e.sa.br)} brutto rocznie (${e.uopSrc}) · zaliczki pracodawcy ≈ ${kw(e.sa.zal)}`:'';
  if(z)z.textContent=e.sz.br?`≈ ${kw(e.sz.br)} brutto rocznie · zaliczki ≈ ${kw(e.sz.zal)}`:'';
}
function renderFinAdvice(){
  const box=document.getElementById('fin-adv');if(!box)return;
  const y=dashYear,T=finTaxIn(y),um=T.uopM||{};
  const tg=(k,v,l)=>`<button class="${T[k]===v?'on':''}" onclick="finAdvVal('${k}','${v}')">${l}</button>`;
  const num=v=>v?String(v).replace('.',','):'';
  box.innerHTML=`<div class="fin-head"><div class="chart-title" style="margin:0">🧭 Prognoza i podpowiedzi ${y}</div></div>
    <div class="adv-in">
      <div class="adv-uop">
        <div class="adv-lbl">Etat — Ty <span class="fin-mode sm">${tg('uopTyp','brutto','brutto')}${tg('uopTyp','netto','netto (na rękę)')}</span></div>
        <div class="adv-mies">${MONTHS_SHORT.map((m,i)=>`<div><span>${m}</span><input class="form-input" inputmode="decimal" data-fm="${i+1}" value="${num(um[i+1])}" placeholder="—" oninput="finAdvSet(this)"></div>`).join('')}</div>
        <div class="adv-row"><span>albo za cały rok:</span><input class="form-input adv-rok" inputmode="decimal" data-fa="uopRok" value="${num(T.uopRok)}" placeholder="0" oninput="finAdvSet(this)">
          <label class="fin-chk"><input type="checkbox" data-fa="uopPit2" ${T.uopPit2?'checked':''} onchange="finAdvSet(this)"> PIT-2 u pracodawcy</label>
          <label class="fin-chk"><input type="checkbox" data-fa="uopKup300" ${T.uopKup300?'checked':''} onchange="finAdvSet(this)"> podwyższone koszty (300 zł/mies.)</label></div>
        <div class="fin-hint"><span id="adv-br-a"></span> · Brakujące miesiące = średnia z wpisanych. PIT-2: zaznacz, jeśli pracodawca odlicza Ci 300 zł (zwykle nie, gdy działalność jest otwarta).</div>
      </div>
      <div class="adv-side">
        <div class="adv-lbl">Żona — etat</div>
        <div class="adv-row"><input class="form-input adv-rok" inputmode="decimal" data-fa="zKw" value="${num(T.zKw||(T.zonaRok&&!T.zKw?T.zonaRok:''))}" placeholder="0" oninput="finAdvSet(this)">
          <span class="fin-mode sm">${tg('zTyp','netto','netto')}${tg('zTyp','brutto','brutto')}</span>
          <span class="fin-mode sm">${tg('zOkres','mies','mies.')}${tg('zOkres','rok','rok')}</span></div>
        <div class="adv-row"><label class="fin-chk"><input type="checkbox" data-fa="zPit2" ${T.zPit2!==false?'checked':''} onchange="finAdvSet(this)"> PIT-2</label>
          <label class="fin-chk"><input type="checkbox" data-fa="zKup300" ${T.zKup300?'checked':''} onchange="finAdvSet(this)"> podwyższone koszty</label></div>
        <div class="fin-hint" id="adv-br-z"></div>
        <div class="adv-row" style="margin-top:6px"><label class="fin-chk"><input type="checkbox" data-fa="wsp" ${T.wsp?'checked':''} onchange="finAdvSet(this);renderFinTax()"> Wspólne rozliczenie</label>
          <span style="font-size:12px;color:var(--text3)">dzieci:</span><input class="form-input" style="width:52px;padding:5px 8px" inputmode="numeric" data-fa="dzieci" value="${T.dzieci||''}" placeholder="0" oninput="finAdvSet(this)"></div>
      </div>
    </div>
    <div id="fin-adv-out"></div>`;
  renderFinAdvBr();renderFinAdviceOut();
}
function renderFinAdviceOut(){
  const el=document.getElementById('fin-adv-out');if(!el)return;
  const y=dashYear,{f,H}=finAdvice(y),kw=n=>Math.round(n).toLocaleString('pl')+' zł',T=finTaxIn(y),hid=T.hidden||{};
  const vis=H.filter(h=>!hid[h.id]),nh=H.length-vis.length,e=f.eP;
  const pr=Math.min(100,Math.round(e.base/f.P.prog*100)),prY=Math.min(100,Math.round(f.eY.base/f.P.prog*100));
  el.innerHTML=(f.k?`<div class="adv-proj">
      <div class="adv-pt">
        <div><span>Etat — Ty (dochód)</span><b>${e.uop?kw(e.uop):'—'}</b><small>${e.sa.br?`brutto ${kw(e.sa.br)}`:'wpisz kwoty z pasków'}</small></div>
        <div><span>Działalność (dochód)</span><b>${kw(f.dgProj)}</b><small>${kw(f.dgYtd)} do ${MONTHS_SHORT[f.lastM-1].toLowerCase()}${f.R?` + ${kw(f.rev)} należności z planera − ${kw(f.cost)} kosztów (średnia)`:''}</small></div>
        ${T.wsp?`<div><span>Żona (dochód)</span><b>${e.zona?kw(e.zona):'—'}</b><small>${e.sz.br?`brutto ${kw(e.sz.br)}`:'wpisz kwotę'}</small></div>`:''}
        <div><span>Podatek ${T.wsp?'wspólny ':''}/ zaliczki</span><b>${kw(e.podatek)}</b><small>pobrane zaliczki ${kw(e.zaliczki)} · w tym od działalności ${kw(e.podDG)}</small></div>
        <div class="adv-wyn ${e.wynik>0?'dop':'zwr'}"><span>${e.wynik>0?'Prognoza: dopłata':'Prognoza: zwrot'}</span><b>${kw(Math.abs(e.wynik))}</b><small>w zeznaniu za ${y}</small></div></div>
      <div class="adv-bar"><div class="adv-bar-l">Próg 32% (${kw(f.P.prog)}${T.wsp?', liczona połowa wspólnego dochodu':''})</div>
        <div class="adv-track"><div class="adv-fill" style="width:${prY}%"></div><div class="adv-fill2" style="left:${prY}%;width:${Math.max(0,pr-prY)}%"></div><div class="adv-mark" style="left:85%"></div></div>
        <div class="adv-bar-l" style="text-align:right">teraz ${prY}% · prognoza ${pr}%</div></div>
    </div>`:'')+
    `<div class="adv-list">${vis.map(h=>`<div class="adv-h ${h.lvl}"><div class="adv-ht">${h.t}<button class="adv-x" title="Ukryj na ten rok" onclick="finHide('${h.id}')">✕</button></div><div class="adv-hd">${h.d}</div></div>`).join('')||'<div class="fin-hint">Brak podpowiedzi.</div>'}</div>
    ${nh?`<div class="fin-hint" style="margin-top:6px"><a href="#" onclick="finHide('',true);return false" style="color:var(--text2)">Pokaż ukryte (${nh})</a></div>`:''}
    <div class="fin-note">Prognoza: działalność = KPiR + należności z planera za kolejne miesiące − średnie koszty; etat = symulacja pracodawcy miesiąc po miesiącu (składki, koszty, PIT-2, 32% po progu). Szacunek według parametrów ${TAXP[y]?y:'z ostatniego roku'}, nie porada podatkowa — dokładny wynik po wpisaniu PIT-11 w trybie „Pełny”.</div>`;
}

// ── karta w Dashboardzie ──
function renderFinance(yearZ){
  const box=document.getElementById('fin-box');if(!box)return;
  const y=dashYear,k=finKpir(y);
  if(!k){
    box.innerHTML=`<div class="chart-card fin-card"><div class="chart-title">💼 Finanse z księgowości ${y}</div>
      <div class="fin-sub">Wczytaj z inFaktu „Zestawienie KPiR miesięcznie” (PDF) — zobaczysz tu przychody, koszty i dochód z faktur oraz szacunek podatku do dopłaty na koniec roku.<br><span style="color:var(--text3)">inFakt → Księgowość → Księga przychodów i rozchodów → zestawienie miesięczne → PDF</span></div>
      <div class="fin-btns"><button class="btn-primary" onclick="finImportPdf()">📄 Wczytaj PDF z inFaktu</button><button class="btn-ghost" onclick="finPaste()">📋 Wklej tekst</button></div></div>`;
    return;
  }
  // „Aktualny stan" z planera: pieniądze faktycznie wpłacone (zadatki, dopłaty, „✓ Zapłacone"),
  // przypisane do miesiąca wydarzenia. Porównujemy tylko miesiące obecne w zestawieniu KPiR.
  // wpływy wg dat wpłat (zadatek w miesiącu wpłaty, jak w inFakcie); bez daty → miesiąc wydarzenia
  const plan=Array(12).fill(0),due=Array(12).fill(0);
  const ce=cashEntries().filter(e=>e.date.startsWith(y+''));
  ce.forEach(e=>{plan[Number(e.date.slice(5,7))-1]+=e.amount;});
  const bezDaty=ce.filter(e=>e.est&&(e.k==='zadatek'||e.k==='sesja')).length;
  (yearZ||[]).forEach(z=>{if(!z.date||z._usuniete)return;due[Number(z.date.slice(5,7))-1]+=zDueAmount(z);});
  // Porównujemy od pierwszego miesiąca, w którym planer ma jakiekolwiek zlecenie —
  // wcześniejsze miesiące (zanim zacząłeś prowadzić planer) tylko by zaciemniały wynik.
  const zMies=new Set(ce.map(e=>Number(e.date.slice(5,7))));
  const first=k.ms.find(m=>zMies.has(m));
  const cmp=first?k.ms.filter(m=>m>=first):[];
  const planSum=cmp.reduce((s,m)=>s+plan[m-1],0);
  const kpirCmp=cmp.reduce((s,m)=>s+k.r(m).p11,0);
  const dueSum=cmp.reduce((s,m)=>s+due[m-1],0);
  const poza=Math.max(0,planSum-kpirCmp);
  const od=first?MONTHS_PL[first-1].toLowerCase():'';
  const odG=first?['stycznia','lutego','marca','kwietnia','maja','czerwca','lipca','sierpnia','września','października','listopada','grudnia'][first-1]:'';
  _finPlan={y,poza,planSum};
  const best=k.ms.reduce((b,m)=>k.r(m).p11>k.r(b).p11?m:b,k.ms[0]);
  const rent=k.sumP?Math.round(k.sumD/k.sumP*100):0;
  const n2=v=>(Math.round(v*100)/100).toLocaleString('pl',{minimumFractionDigits:2,maximumFractionDigits:2});
  const n0=v=>Math.round(v).toLocaleString('pl');
  const rozTxt=v=>Math.abs(v)<0.5?'—':(v>0?'+':'−')+n0(Math.abs(v));
  // różnica procentowa planer vs KPiR (gdy w KPiR zero — pokazujemy kwotę)
  const proc=(pl,kp)=>{const d=pl-kp;if(Math.abs(d)<0.5)return {t:'0%',c:''};
    if(kp<0.5)return {t:'+'+n0(d)+' zł',c:'warn'};const v=Math.round(d/kp*100);
    return {t:(v>0?'+':v<0?'−':'±')+Math.abs(v)+'%',c:d>0.5?'warn':'low'};};
  let nar=0;
  const rows=k.ms.map(m=>{const r=k.r(m);nar+=r.d;const w=cmp.includes(m);const pr=proc(plan[m-1],r.p11);
    return `<tr><td>${MONTHS_SHORT[m-1]}</td><td class="g1">${n2(r.p11)}</td>`+
      (w?`<td class="g1">${plan[m-1]?n0(plan[m-1]):'0'}</td><td class="g1 g1e ${pr.c}" title="planer − KPiR: ${rozTxt(plan[m-1]-r.p11)} zł">${pr.t}</td>`
        :`<td class="g1 mut">·</td><td class="g1 g1e mut">·</td>`)+
      `<td>${n2(k.wyd(m))}</td><td class="${r.d<0?'neg':''}">${n2(r.d)}</td><td class="nar ${nar<0?'neg':''}">${n2(nar)}</td></tr>`;}).join('');
  const prS=proc(planSum,kpirCmp);
  const kiedy=k.importedAt?new Date(k.importedAt).toLocaleDateString('pl'):'';
  box.innerHTML=`<div class="chart-card fin-card">
    <div class="fin-head"><div class="chart-title" style="margin:0">💼 Finanse z księgowości ${y} <span class="fin-src">${MONTHS_SHORT[k.ms[0]-1]}–${MONTHS_SHORT[k.ms[k.ms.length-1]-1]} · wczytane ${kiedy}</span></div>
      <div class="fin-btns" style="margin:0"><button class="btn-ghost" onclick="finImportPdf()">📄 Wczytaj nowsze</button><button class="btn-ghost" onclick="finPaste()">📋 Wklej</button><button class="btn-ghost" onclick="finDeleteYear(${y})">🗑</button></div></div>
    <div class="fin-stats">
      <div class="stat-card"><div class="stat-num" style="color:#4ade80">${finZl0(k.sumP)}</div><div class="stat-lbl">Przychód z faktur</div><div class="stat-sub">śr. ${finZl0(k.sumP/k.ms.length)}/mies. · najlepszy ${MONTHS_SHORT[best-1].toLowerCase()}</div></div>
      <div class="stat-card"><div class="stat-num" style="color:#f87171">${finZl0(k.sumW)}</div><div class="stat-lbl">Wydatki</div><div class="stat-sub">materiały ${finZl0(k.ms.reduce((s,m)=>s+k.r(m).p12+k.r(m).p13,0))} · pozostałe ${finZl0(k.ms.reduce((s,m)=>s+k.r(m).p16,0))}</div></div>
      <div class="stat-card"><div class="stat-num" style="color:var(--sesja)">${finZl0(k.sumD)}</div><div class="stat-lbl">Dochód</div><div class="stat-sub">${rent}% przychodu</div></div>
      ${first?`<div class="stat-card"><div class="stat-num" style="color:var(--text2)">${finZl0(planSum)}</div><div class="stat-lbl">Wpływy wg planera</div><div class="stat-sub">od ${odG}, wg dat wpłat · w KPiR ${finZl0(kpirCmp)}${dueSum?` · do zapłaty ${finZl0(dueSum)}`:''}</div></div>
      <div class="stat-card"><div class="stat-num" style="color:${poza?'var(--warn)':'#4ade80'}">${poza?finZl0(poza):'✓'}</div><div class="stat-lbl">${poza?'Wpłaty poza KPiR':'Wpłaty są w KPiR'}</div><div class="stat-sub">${poza?`od ${odG}: tyle więcej wpłynęło niż jest w księdze`:(kpirCmp-planSum>0.5?`od ${odG} KPiR wyższy o ${finZl0(kpirCmp-planSum)}`:'kwoty się zgadzają')}</div></div>`
      :`<div class="stat-card"><div class="stat-num" style="color:var(--text3)">—</div><div class="stat-lbl">Wpłaty wg planera</div><div class="stat-sub">brak zleceń w tych miesiącach</div></div>`}
    </div>
    <div class="fin-split">
      <div class="fin-chart"><canvas id="chart-kpir"></canvas></div>
      <div class="fin-tbl-wrap"><table class="fin-tbl"><thead>
          <tr class="grp"><th></th><th colspan="3" class="g1 g1e">Przychód</th><th colspan="3">Księgowość</th></tr>
          <tr><th>Mies.</th><th class="g1">inFakt</th><th class="g1">Planer</th><th class="g1 g1e">Różnica</th><th>Wydatki</th><th>Dochód</th><th>Narast.</th></tr></thead>
        <tbody>${rows}
          ${first&&first>k.ms[0]?`<tr class="fin-sum2"><td>od ${MONTHS_SHORT[first-1].toLowerCase()}</td><td class="g1">${n2(kpirCmp)}</td><td class="g1">${n0(planSum)}</td><td class="g1 g1e ${prS.c}">${prS.t}</td><td colspan="3" class="mut" style="text-align:left">porównywalne miesiące</td></tr>`:''}
          <tr class="fin-sum"><td>Razem</td><td class="g1">${n2(k.sumP)}</td><td class="g1">${first?n0(planSum):''}</td><td class="g1 g1e ${first&&!(first>k.ms[0])?prS.c:''}">${first&&!(first>k.ms[0])?prS.t:''}</td><td>${n2(k.sumW)}</td><td class="${k.sumD<0?'neg':''}">${n2(k.sumD)}</td><td class="nar"></td></tr></tbody></table>
        ${bezDaty?`<div class="fin-warn" style="margin:0 0 6px">⚠ ${bezDaty} ${bezDaty===1?'zadatek nie ma':'zadatków nie ma'} daty wpłaty — liczone w miesiącu wydarzenia. <a href="#" onclick="openPayDates();return false" style="color:var(--warn);font-weight:700">Uzupełnij daty</a></div>`:''}<div class="fin-hint">Kwoty w zł. „Planer” = wpływy wg dat wpłat (zadatek w miesiącu wpłaty, reszta bez daty — w miesiącu wydarzenia)${first&&first>k.ms[0]?`; porównanie od ${odG}, wcześniej planer nie ma zleceń`:''}. „Różnica” = o ile % planer jest wyżej (+) lub niżej (−) niż inFakt; kwota po najechaniu.${poza?' Wpłaty spoza KPiR warto dopisać w inFakcie; podatek niżej możesz policzyć razem z nimi.':''}</div>
      </div>
    </div>
  </div>
  <div class="chart-card fin-card" id="fin-adv"></div>
  <div class="chart-card fin-card" id="fin-tax"></div>`;
  renderFinAdvice();
  renderFinTax();
  if(window.Chart){
    let acc=0;const narD=k.ms.map(m=>(acc+=k.r(m).d));
    const ctx=document.getElementById('chart-kpir');
    if(ctx)chartInstances.push(new Chart(ctx,{
      data:{labels:k.ms.map(m=>MONTHS_SHORT[m-1]),datasets:[
        {type:'bar',label:'Przychód',data:k.ms.map(m=>k.r(m).p11),backgroundColor:'#4ade80aa',borderRadius:3,order:2},
        {type:'bar',label:'Wydatki',data:k.ms.map(m=>k.wyd(m)),backgroundColor:'#f87171aa',borderRadius:3,order:2},
        {type:'line',label:'Dochód narastająco',data:narD,borderColor:'#fbbf24',backgroundColor:'#fbbf24',tension:.25,pointRadius:3,order:1}]},
      options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:true,labels:{boxWidth:12,font:{size:11}}},
        tooltip:{callbacks:{label:c=>c.dataset.label+': '+finZl(c.parsed.y)}}},
        scales:{x:{grid:{color:'#2a2a2a'}},y:{grid:{color:'#2a2a2a'},ticks:{callback:v=>v?v.toLocaleString('pl'):0}}}}
    }));
  }
}

