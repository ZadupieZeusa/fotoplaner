// FotoPlaner 1.26 — fp-1-dane.js
window.FP_PARTS=(window.FP_PARTS||[]).concat({f:'fp-1-dane.js',v:'1.26'});

// ══ CONSTANTS ══════════════════════════════════════════════════════════════
const CATS = {
  wesele:   {label:'Wesele',   icon:'💒',color:'#e84393',dim:'#e8439325'},
  roczek:   {label:'Roczek',   icon:'🎈',color:'#fbbf24',dim:'#fbbf2425'},
  urodziny: {label:'Urodziny', icon:'🎂',color:'#ff7a2f',dim:'#ff7a2f25'},
  chrzest:  {label:'Chrzest',  icon:'👶',color:'#38bdf8',dim:'#38bdf825'},
  komunia:  {label:'Komunia',  icon:'✝️',color:'#a78bfa',dim:'#a78bfa25'},
  sesja:    {label:'Sesja',    icon:'📸',color:'#4ade80',dim:'#4ade8025'},
  inne:     {label:'Inne',    icon:'📷',color:'#94a3b8',dim:'#94a3b825'},
};

// Standard tasks for all categories
const STANDARD_TASKS = [
  {id:'selekcja',    label:'Selekcja zdjęć'},
  {id:'obrobka',     label:'Obróbka'},
  {id:'pendrive',    label:'Pendrive'},
  {id:'fotoksiazka', label:'Fotoksiążka'},
];
const WESELE_TASKS = [
  {id:'selekcja',         label:'Selekcja zdjęć'},
  {id:'obrobka',          label:'Obróbka'},
  {id:'sesja_plenerowa',  label:'Sesja plenerowa'},
  {id:'pendrive',         label:'Pendrive'},
  {id:'fotoksiazka_prem', label:'Fotoksiążka Premium'},
  {id:'fotoksiazka_bas',  label:'Fotoksiążka Basic'},
];
const CAT_TASKS = {
  wesele:   [...WESELE_TASKS],
  roczek:   [...STANDARD_TASKS],
  urodziny: [...STANDARD_TASKS],
  chrzest:  [...STANDARD_TASKS],
  komunia:  [...STANDARD_TASKS],
  sesja:    [...STANDARD_TASKS],
  inne:     [...STANDARD_TASKS],
};
const DEFAULT_TASKS = STANDARD_TASKS;

const CAT_ADDR = {
  wesele:   [{id:'kosciol',label:'Adres kościoła'},{id:'pan',label:'Adres Pana Młodego'},{id:'pani',label:'Adres Pani Młodej'},{id:'sala',label:'Adres sali weselnej'}],
  roczek:   [{id:'sala',label:'Adres sali'}],
  urodziny: [{id:'sala',label:'Adres sali'}],
  chrzest:  [{id:'kosciol',label:'Adres kościoła'},{id:'sala',label:'Adres sali'}],
  komunia:  [{id:'kosciol',label:'Adres kościoła'},{id:'sala',label:'Adres sali'}],
  sesja:    [{id:'lokalizacja',label:'Lokalizacja'}],
  inne:     [{id:'adres',label:'Adres'}],
};

// Domyślne czasy obróbki (dni od daty zlecenia) — ładowane z localStorage
const EDIT_DAYS_DEFAULTS = {
  wesele:   90,
  roczek:   30,
  urodziny: 60,
  chrzest:  21,
  komunia:  21,
  sesja:    30,
  inne:     30,
};
let EDIT_DAYS = (()=>{
  try{const s=localStorage.getItem('foto_edit_days');return s?Object.assign({},EDIT_DAYS_DEFAULTS,JSON.parse(s)):Object.assign({},EDIT_DAYS_DEFAULTS);}
  catch{return Object.assign({},EDIT_DAYS_DEFAULTS);}
})();

// ══ PAKIETY (na podstawie ofert PDF) ══════════════════════════════════════
// Każdy pakiet: nazwa, cena, items[] (zawartość pokazywana na karcie), tasks[] (auto-zadania)
const TASK_LABELS = {
  selekcja:'Selekcja zdjęć', obrobka:'Obróbka', galeria:'Galeria internetowa',
  pendrive:'Pendrive', sesja_dzien:'Sesja ślubna (w dzień ślubu)',
  sesja_inny:'Sesja ślubna (w inny dzień)', mini_sesja:'Mini sesja w dniu Komunii',
  fks_basic:'Fotoksiążka BASIC 30x30', fks_pro:'Fotoksiążka PRO 30x30',
  fotoksiazka:'Fotoksiążka 30x30', etui_pro:'Etui PRO na fotoksiążkę',
};
const T = ids => ids.map(i=>({id:i,label:TASK_LABELS[i]||i}));

// Oferta „Eventy okolicznościowe" — obsługuje Urodziny oraz kategorię Inne
const EVENT_PACKAGES = pfx => [
  {id:pfx+'_mini', name:'MINI', price:1100, items:[
    'Reportaż z Przyjęcia do 3h','Galeria internetowa - 1 miesiąc','Pakiet 150 zdjęć'],
    tasks:T(['selekcja','obrobka','galeria'])},
  {id:pfx+'_silver', name:'SILVER', price:1300, items:[
    'Reportaż z Przyjęcia do 5h','Pendrive z materiałem','Galeria internetowa - 2 miesiące',
    'Pakiet 300 zdjęć'],
    tasks:T(['selekcja','obrobka','galeria','pendrive'])},
  {id:pfx+'_gold', name:'GOLD', price:1500, items:[
    'Reportaż z Przyjęcia do 5h','Pendrive z materiałem','Galeria internetowa - 2 miesiące',
    'Pakiet 300 zdjęć','Fotoksiążka 30x30cm 28 str','Zabezpieczona kopia materiału - 2 lata'],
    tasks:T(['selekcja','obrobka','galeria','pendrive','fotoksiazka'])},
];

const PACKAGES_DEFAULTS = {
  wesele: [
    {id:'w_mini', name:'MINI', price:3600, items:[
      'Reportaż ze ślubu','Reportaż z wesela do 4h','Galeria internetowa - 2 miesiące',
      'Pakiet 250 zdjęć','Pendrive w drewnianym boxie'],
      tasks:T(['selekcja','obrobka','galeria','pendrive'])},
    {id:'w_silver', name:'SILVER', price:4200, items:[
      'Reportaż z Przygotowań','Reportaż ze Ślubu','Reportaż z Wesela (do 1:00)',
      'Sesja ślubna w dzień ślubu','Galeria internetowa - 2 miesiące','Pakiet 500 zdjęć',
      'Pendrive w drewnianym boxie'],
      tasks:T(['selekcja','obrobka','sesja_dzien','galeria','pendrive'])},
    {id:'w_gold', name:'GOLD', price:4400, items:[
      'Reportaż z Przygotowań','Reportaż ze Ślubu','Reportaż z Wesela (do 1:00)',
      'Sesja ślubna w inny dzień','Galeria internetowa - 6 miesięcy','Pakiet 600 zdjęć',
      'Pendrive w drewnianym boxie','Fotoksiążka BASIC 30x30cm - 28 str'],
      tasks:T(['selekcja','obrobka','sesja_inny','galeria','pendrive','fks_basic'])},
    {id:'w_platinum', name:'PLATINUM', price:4700, items:[
      'Reportaż z Przygotowań','Reportaż ze Ślubu','Reportaż z Wesela (do 1:00)',
      'Sesja ślubna w inny dzień','Galeria internetowa - 6 miesięcy','Pakiet 700 zdjęć',
      'Pendrive w drewnianym boxie','Fotoksiążka PRO 30x30cm - 28 str.',
      'Etui PRO na Fotoksiążkę 30x30cm'],
      tasks:T(['selekcja','obrobka','sesja_inny','galeria','pendrive','fks_pro','etui_pro'])},
  ],
  chrzest: [
    {id:'ch_silver', name:'SILVER', price:800, items:[
      'Reportaż z Mszy','Reportaż z Przyjęcia - 2h','Galeria internetowa - 1 miesiąc','Pakiet 100 zdjęć'],
      tasks:T(['selekcja','obrobka','galeria'])},
    {id:'ch_gold', name:'GOLD', price:900, items:[
      'Reportaż z Mszy','Reportaż z Przyjęcia - 2h','Pendrive z materiałem',
      'Galeria internetowa - 2 miesiące','Pakiet 130 zdjęć'],
      tasks:T(['selekcja','obrobka','galeria','pendrive'])},
    {id:'ch_platinum', name:'PLATINUM', price:1100, items:[
      'Reportaż z Przygotowań - ok. 1h','Reportaż z Mszy','Reportaż z Przyjęcia - 2h',
      'Pendrive z materiałem','Galeria internetowa - 2 miesiące','Pakiet min. 150 zdjęć',
      'Fotoksiążka 30x30cm 28 str.'],
      tasks:T(['selekcja','obrobka','galeria','pendrive','fotoksiazka'])},
  ],
  komunia: [
    {id:'k_silver', name:'SILVER', price:800, items:[
      'Reportaż z Przyjęcia na sali 2h','Pendrive z materiałem',
      'Galeria internetowa - 2 miesiące','Pakiet 100 zdjęć'],
      tasks:T(['selekcja','obrobka','galeria','pendrive'])},
    {id:'k_gold', name:'GOLD', price:1000, items:[
      'Reportaż z Przyjęcia na sali 2h','Mini Sesja w dniu Komunii','Pendrive z materiałem',
      'Galeria internetowa - 2 miesiące','Pakiet 150 zdjęć','Fotoksiążka 30x30cm 28 str.'],
      tasks:T(['selekcja','obrobka','mini_sesja','galeria','pendrive','fotoksiazka'])},
    {id:'k_platinum', name:'PLATINUM', price:1200, items:[
      'Reportaż z Mszy','Reportaż z Przyjęcia na sali 2h','Mini Sesja w dniu Komunii',
      'Pendrive z materiałem','Galeria internetowa - 2 miesiące','Pakiet min. 150 zdjęć',
      'Fotoksiążka 30x30cm 28 str.'],
      tasks:T(['selekcja','obrobka','mini_sesja','galeria','pendrive','fotoksiazka'])},
  ],
  roczek: [
    {id:'r_gold', name:'GOLD', price:800, items:[
      'Reportaż z Przyjęcia - 2,5-3h','Galeria internetowa - 1 miesiąc','Pakiet min. 80 zdjęć'],
      tasks:T(['selekcja','obrobka','galeria'])},
    {id:'r_platinum', name:'PLATINUM', price:900, items:[
      'Reportaż z Przyjęcia - 2,5-3h','Pendrive z materiałem','Galeria internetowa - 2 miesiące',
      'Pakiet min. 80 zdjęć','Fotoksiążka 30x30cm 28 str.'],
      tasks:T(['selekcja','obrobka','galeria','pendrive','fotoksiazka'])},
  ],
  urodziny: EVENT_PACKAGES('u'),
  inne:     EVENT_PACKAGES('e'),
  sesja: [],
};

// ══ DODATKI PŁATNE ════════════════════════════════════════════════════════
// Wszystko poza pakietem z cennika: teledysk, fotoksiążka dla rodziców, dodruki…
// Format: z.dodatki = [{id, name, price}]. Edytowalne w dowolnym momencie zlecenia.
const ADDON_TELEDYSK = {wesele:1500, urodziny:600, inne:600};   // stare, zostawione dla migracji
// Podpowiedzi po kategorii — same nazwy. Cenę wpisujesz przy dodawaniu,
// bo za każdym razem bywa inna; potem i tak można ją zmienić.
const ADDON_SUGGEST = {
  wesele:  ['🎬 Teledysk','📕 Fotoksiążka dla rodziców','📕 Dodatkowa fotoksiążka','🖼 Odbitki / dodruki','💾 Dodatkowy pendrive','🎞 Dodatkowa godzina reportażu'],
  urodziny:['🎬 Teledysk','📕 Fotoksiążka','🖼 Odbitki / dodruki','💾 Pendrive'],
  inne:    ['🎬 Teledysk','📕 Fotoksiążka','🖼 Odbitki / dodruki','💾 Pendrive'],
  chrzest: ['📕 Fotoksiążka dla rodziców','📕 Dodatkowa fotoksiążka','🖼 Odbitki / dodruki','💾 Dodatkowy pendrive'],
  komunia: ['📕 Fotoksiążka dla rodziców','📕 Dodatkowa fotoksiążka','🖼 Odbitki / dodruki','💾 Dodatkowy pendrive'],
  roczek:  ['📕 Fotoksiążka','🖼 Odbitki / dodruki','💾 Pendrive'],
  sesja:   ['📕 Fotoksiążka','🖼 Odbitki / dodruki','💾 Pendrive'],
};
// Zapytanie o kwotę przy dodawaniu dodatku. Pusto / Anuluj = dodatek bez ceny
// (można uzupełnić później ołówkiem).
function zapytajOCene(nazwa,domyslna){
  const v=prompt('Cena za: '+nazwa+'\n\n(zostaw puste, jeśli ustalisz później)', domyslna??'');
  if(v===null)return undefined;                 // Anuluj → nie dodawaj
  const n=Number(String(v).replace(',','.').replace(/\s/g,''));
  return (v.trim()==='' || !isFinite(n) || n<=0) ? null : n;
}
// Lista podpowiedzi jest edytowalna w Ustawieniach; domyślne wpadają tylko
// dla kategorii, których użytkownik nie ruszył.
let ADDONS = (()=>{
  const dom=JSON.parse(JSON.stringify(ADDON_SUGGEST));
  try{
    const st=JSON.parse(localStorage.getItem('foto_addons')||'null');
    if(st&&typeof st==='object')Object.keys(dom).forEach(k=>{if(Array.isArray(st[k]))dom[k]=st[k];});
  }catch(e){}
  return dom;
})();
function saveAddons(){ localStorage.setItem('foto_addons',JSON.stringify(ADDONS)); }
function addonSuggestions(cat){ return (ADDONS[cat]||ADDONS.sesja||[]).filter(Boolean); }
function zDodatki(z){ return Array.isArray(z&&z.dodatki)?z.dodatki:[]; }
function zDodatkiSuma(z){ return zDodatki(z).reduce((s,d)=>s+(Number(d.price)||0),0); }
// Kwota całkowita zlecenia = pakiet + dodatki + sesja narzeczeńska
function zTotal(z){return (Number(z.price)||0)+zDodatkiSuma(z)+sesjaNarzKwota(z);}
// Sesja narzeczeńska rozliczana osobno, przed ślubem: dolicza się do sumy zlecenia,
// a po oznaczeniu „opłacona" wchodzi do wpłaconych — tak jak zadatek.
function sesjaNarzKwota(z){ return (z&&hasSessions(z.cat)&&z.sesjaNarz)?(Number(z.sesjaNarzPrice)||0):0; }
function sesjaNarzOplacona(z){ return sesjaNarzKwota(z)>0&&!!z.sesjaNarzPaid; }
// Wszystko, co klient już wpłacił. Przycisk „✓ Zapłacone" oznacza całość rozliczoną —
// wcześniej Dashboard tego nie widział i pokazywał takie zlecenia jako niezapłacone.
// ── PŁATNOŚCI: zadatek (kwota, opłacony, data) + sesja narzeczeńska + reszta (wyliczana) ──
// Stare zlecenia nie mają pola depositPaid — wpisany zadatek był zawsze liczony jako wpłacony,
// więc brak pola = opłacony. Data wpłaty pusta = liczymy w miesiącu wydarzenia.
function zDepPaid(z){ return (Number(z&&z.deposit)||0)>0 && z.depositPaid!==false; }
// Reszta = pakiet + dodatki + sesja − zadatek − opłacona sesja
function zReszta(z){ return Math.max(0,zTotal(z)-(Number(z.deposit)||0)-(sesjaNarzOplacona(z)?sesjaNarzKwota(z):0)); }
function zExtraSum(z){ return (Array.isArray(z.extraPays)?z.extraPays:[]).reduce((s,e)=>s+(Number(e.amount)||0),0); }
// Wszystkie pozycje płatności zlecenia: {k, amount, paid, date, i?}
function zPays(z){
  const out=[];if(!z)return out;
  const dep=Number(z.deposit)||0;
  if(dep>0)out.push({k:'zadatek',amount:dep,paid:zDepPaid(z),date:zDepPaid(z)?(z.depositDate||''):''});
  const sn=sesjaNarzKwota(z);
  if(sn>0)out.push({k:'sesja',amount:sn,paid:!!z.sesjaNarzPaid,date:z.sesjaNarzPaid?(z.sesjaNarzPaidDate||''):''});
  const r=zReszta(z);
  if(z.paid){
    const pa=(z.paidAmount!=null)?Number(z.paidAmount)||0:r;
    out.push({k:'reszta',amount:pa,paid:true,date:z.paidDate||''});
    (Array.isArray(z.extraPays)?z.extraPays:[]).forEach((e,i)=>out.push({k:'doplata',i,amount:Number(e.amount)||0,paid:true,date:e.date||''}));
    const extra=r-pa-zExtraSum(z);
    if(extra>0.5)out.push({k:'doplata',amount:extra,paid:false,date:''});
  } else if(r>0) out.push({k:'reszta',amount:r,paid:false,date:''});
  return out;
}
const PAY_LBL={zadatek:'Zadatek',sesja:'💍 Sesja narzeczeńska',reszta:'Reszta',doplata:'Dopłata za dodatki'};
// Wszystko, co klient już wpłacił.
function zPaidAmount(z){ return zPays(z).filter(p=>p.paid).reduce((s,p)=>s+p.amount,0); }
// Ile jeszcze zostało do zainkasowania z tego zlecenia.
function zDueAmount(z){ return zPays(z).filter(p=>!p.paid).reduce((s,p)=>s+p.amount,0); }
// Zadatek (i opłacona sesja) — pieniądze pobrane z góry, niezależne od „✓ Zapłacone".
function zZadatek(z){ return (zDepPaid(z)?Number(z.deposit)||0:0)+(sesjaNarzOplacona(z)?sesjaNarzKwota(z):0); }
// Wpływy wg dat wpłat — z aktywnych zleceń i z anulowanych (zatrzymany zadatek).
// Brak daty → miesiąc wydarzenia (est:true).
function cashEntries(){
  const out=[];const ids=new Set(zlecenia.map(z=>z.id));
  zlecenia.forEach(z=>zPays(z).forEach(p=>{if(p.paid&&p.amount>0)out.push({date:p.date||z.date||'',est:!p.date,amount:p.amount,k:p.k,z});}));
  (typeof editArchive!=='undefined'?editArchive:[]).forEach(a=>{
    if(!a.cancelled||a.restoredAs||ids.has(a.id)||!((a.paid||0)>0))return;
    if(Array.isArray(a.pays)&&a.pays.length)a.pays.forEach(p=>{if(p.amount>0)out.push({date:p.date||a.date||'',est:!p.date,amount:p.amount,k:p.k,z:a});});
    else out.push({date:a.date||'',est:true,amount:a.paid,k:'zadatek',z:a});
  });
  return out;
}
// Zapłacone pozycje bez daty (do uzupełnienia) — zadatki i sesje; reszta bez daty = data wydarzenia
function payMissingDates(){
  const out=[];
  zlecenia.forEach(z=>zPays(z).forEach(p=>{if(p.paid&&!p.date&&(p.k==='zadatek'||p.k==='sesja'))out.push({z,p});}));
  return out.sort((a,b)=>(a.z.date||'').localeCompare(b.z.date||''));
}
async function payToggle(id,k,i){
  const z=zlecenia.find(x=>x.id===id);if(!z)return;
  const t=todayISO();
  if(k==='zadatek'){
    if(zDepPaid(z)){z.depositPaid=false;z.depositDate='';}
    else{z.depositPaid=true;z.depositDate=t;}
  } else if(k==='sesja'){
    z.sesjaNarzPaid=!z.sesjaNarzPaid;z.sesjaNarzPaidDate=z.sesjaNarzPaid?t:'';
  } else if(k==='reszta'){
    if(z.paid){z.paid=false;z.paidDate='';z.paidAmount=null;z.extraPays=[];}
    else{
      if((Number(z.deposit)||0)>0&&!zDepPaid(z)&&await uiConfirm(`Zadatek ${Number(z.deposit).toLocaleString('pl')} zł nie jest oznaczony jako opłacony.\nOznaczyć go też jako opłacony (dziś)?`,{ok:'Tak, opłacony',cancel:'Nie'})){z.depositPaid=true;z.depositDate=t;}
      z.paid=true;z.paidDate=t;z.paidAmount=zReszta(z);z.extraPays=[];
    }
  } else if(k==='doplata'){
    const ex=Array.isArray(z.extraPays)?z.extraPays:[];
    if(i!=null&&i!==''&&ex[i]){ex.splice(Number(i),1);}
    else{const d=zPays(z).find(p=>p.k==='doplata'&&!p.paid);if(d)ex.push({amount:Math.round(d.amount*100)/100,date:t});}
    z.extraPays=ex;
  }
  save();renderAll();
  if(document.getElementById('modal-detail')?.classList.contains('open'))renderDetailModal(id);
  if(document.getElementById('view-dashboard')?.classList.contains('active'))renderDashboard();
}
function payEditDate(id,k,i){
  const z=zlecenia.find(x=>x.id===id);if(!z)return;
  const cur=k==='zadatek'?z.depositDate:k==='sesja'?z.sesjaNarzPaidDate:k==='reszta'?z.paidDate:((z.extraPays||[])[i]||{}).date;
  pickDate('Data wpłaty — '+(PAY_LBL[k]||'').replace(/^💍 /,''),cur||todayISO(),v=>{
    if(k==='zadatek')z.depositDate=v;else if(k==='sesja')z.sesjaNarzPaidDate=v;else if(k==='reszta')z.paidDate=v;
    else if(z.extraPays&&z.extraPays[i])z.extraPays[i].date=v;
    save();renderAll();
    if(document.getElementById('modal-detail')?.classList.contains('open'))renderDetailModal(id);
    if(document.getElementById('view-dashboard')?.classList.contains('active'))renderDashboard();
  });
}
function renderPayBox(z){
  const ps=zPays(z);if(!ps.length)return '';
  const tot=zTotal(z),wpl=zPaidAmount(z),zost=zDueAmount(z);
  const kw=n=>Math.round(n).toLocaleString('pl')+' zł';
  return `<div class="pay-box">${ps.map(p=>{
    const lbl=PAY_LBL[p.k]+(p.k==='zadatek'&&!p.paid&&p.amount?'':'');
    const ii=p.i!=null?p.i:'';
    const right=p.paid
      ?`<span class="pay-ok">✓ ${p.k==='zadatek'?'opłacony':'opłacona'}</span><button class="pay-date ${p.date?'':'none'}" onclick="payEditDate('${z.id}','${p.k}','${ii}')">${p.date?formatDate(p.date):(p.k==='reszta'||p.k==='doplata'?'data = dzień wydarzenia':'+ dodaj datę wpłaty')}</button><button class="pay-undo" title="Cofnij" onclick="payToggle('${z.id}','${p.k}','${ii}')">↺</button>`
      :`<button class="pay-mark" onclick="payToggle('${z.id}','${p.k}','')">○ Oznacz jako ${p.k==='zadatek'?'opłacony':'opłaconą'}</button>`;
    return `<div class="pay-line ${p.paid?'ok':''}"><span class="pay-k">${lbl}</span><b>${kw(p.amount)}</b><span class="pay-r">${right}</span></div>`;
  }).join('')}
  <div class="pay-sum">Wpłacono <b>${kw(wpl)}</b> z ${kw(tot)}${zost>0.5?` · zostało <b style="color:var(--warn)">${kw(zost)}</b>`:` · <b style="color:#4ade80">rozliczone</b>`}</div></div>`;
}
function openPayDates(){
  const list=payMissingDates();
  const ov=document.createElement('div');ov.className='ui-dlg-ov';
  ov.innerHTML=`<div class="ui-dlg" style="max-width:600px"><div class="ui-dlg-msg" style="margin-bottom:10px"><b>Uzupełnij daty wpłat</b>\nŻeby wpływy zgadzały się z inFaktem (zadatek liczy się w miesiącu, w którym wpłynął). Puste zostaw — wtedy liczy się miesiąc wydarzenia.</div>
    <div class="pd-list">${list.length?list.map((r,n)=>`<div class="pd-row"><div class="pd-name">${esc(r.z.name)}<small>${PAY_LBL[r.p.k].replace(/^💍 /,'')} ${Math.round(r.p.amount).toLocaleString('pl')} zł · wydarzenie ${r.z.date?formatDate(r.z.date):'—'}</small></div><input type="date" class="form-input" data-n="${n}"></div>`).join(''):'<div style="color:var(--text3);font-size:13px">Wszystkie wpłaty mają daty ✓</div>'}</div>
    <div class="ui-dlg-btns" style="margin-top:12px"><button class="btn-ghost">${list.length?'Później':'Zamknij'}</button>${list.length?'<button class="btn-primary">Zapisz</button>':''}</div></div>`;
  document.body.appendChild(ov);
  const [c,o]=ov.querySelectorAll('.ui-dlg-btns button');
  c.onclick=()=>ov.remove();
  if(o)o.onclick=()=>{
    let n=0;
    ov.querySelectorAll('input[data-n]').forEach(inp=>{if(!inp.value)return;const r=list[Number(inp.dataset.n)];
      if(r.p.k==='zadatek')r.z.depositDate=inp.value;else if(r.p.k==='sesja')r.z.sesjaNarzPaidDate=inp.value;n++;});
    ov.remove();
    if(n){save();renderAll();if(document.getElementById('view-dashboard')?.classList.contains('active'))renderDashboard();showDriveToast(`✅ Zapisano ${n} ${n===1?'datę':'dat'} wpłat`);}
  };
}
function zPoZadatku(z){ return Math.max(0,zTotal(z)-zZadatek(z)); }
// Zlecenie „przed Tobą" = jeszcze niewykonane: siedzi w kolumnie „Wszystkie zlecenia",
// czyli nie trafiło jeszcze do żadnego etapu pracy (edycja / zamówione / odbiór / zakończone).
function czekaNaWykonanie(z){
  // „Do wykonania" = impreza jeszcze się NIE odbyła. Zlecenia po sesji/ślubie
  // (nawet te w obróbce albo do oddania) są już zrobione — praca poprodukcyjna
  // to nie jest zlecenie czekające na wykonanie.
  if(!z||z.archived||z._usuniete) return false;
  if(!z.date) return true;              // bez daty — jeszcze nieumówione
  return z.date>=todayISO();
}

function clonePackages(src){return JSON.parse(JSON.stringify(src));}
let PACKAGES = (()=>{
  try{
    const s=localStorage.getItem('foto_packages');
    if(!s)return clonePackages(PACKAGES_DEFAULTS);
    const stored=JSON.parse(s);
    const out=clonePackages(PACKAGES_DEFAULTS);
    Object.keys(out).forEach(k=>{if(Array.isArray(stored[k]))out[k]=stored[k];});
    return out;
  }catch{return clonePackages(PACKAGES_DEFAULTS);}
})();
function savePackages(){localStorage.setItem('foto_packages',JSON.stringify(PACKAGES));}

// ── USTAWIENIA JAKO DANE SYNCHRONIZOWANE ─────────────────────────────────
// Czasy obróbki, pakiety i podpowiedzi dodatków jeżdżą razem ze zleceniami —
// inaczej każde urządzenie liczy terminy po swojemu, a eksport nie jest pełną
// kopią zapasową. Scalanie po znaczniku czasu: nowsza konfiguracja wygrywa.
let settingsAt=Number(localStorage.getItem('foto_settings_at')||0);
function touchSettings(){ settingsAt=Date.now(); localStorage.setItem('foto_settings_at',String(settingsAt)); }
function settingsPayload(){ return {editDays:EDIT_DAYS,packages:PACKAGES,addons:ADDONS,settingsAt}; }
function applySettings(data,force){
  if(!data) return false;
  if(!(data.editDays||data.packages||data.addons)) return false;
  const remoteAt=Number(data.settingsAt||0);
  if(!force && remoteAt<=settingsAt) return false;
  if(data.editDays&&typeof data.editDays==='object'){
    EDIT_DAYS=Object.assign({},EDIT_DAYS_DEFAULTS,data.editDays);
    localStorage.setItem('foto_edit_days',JSON.stringify(EDIT_DAYS));
  }
  if(data.packages&&typeof data.packages==='object'){ PACKAGES=clonePackages(data.packages); savePackages(); }
  if(data.addons&&typeof data.addons==='object'){ ADDONS=JSON.parse(JSON.stringify(data.addons)); saveAddons(); }
  settingsAt=remoteAt||Date.now();
  localStorage.setItem('foto_settings_at',String(settingsAt));
  return true;
}
function getPackages(cat){return PACKAGES[cat]||[];}
function findPackage(cat,pkgId){return getPackages(cat).find(p=>p.id===pkgId)||null;}
// szukaj pakietu też poza własną kategorią (stare karty, roczek zapisany jako urodziny itp.)
// Tekst pakietu zapisywany w zleceniu: 1. linia = nazwa, kolejne = "- pozycja"
function packageToText(p){return p?[p.name,...(p.items||[]).map(i=>'- '+i)].join('\n'):'';}
// Rozbicie zapisanego pakietu na [nazwa, ...pozycje].
// Nowy format = jedna pozycja na linię. Stary (jednoliniowy) rozbijamy po " - ",
// ale tylko wtedy — inaczej myślniki wewnątrz pozycji ("Galeria - 6 miesięcy") łamałyby tekst.
function packageLines(txt){
  const t=(txt||'').trim();
  if(!t)return [];
  // W starym zapisie jednoliniowym dzielimy tylko tam, gdzie po myślniku zaczyna się
  // nowa pozycja (wielka litera). Dzięki temu „... 30x30cm - 28 str" czy
  // „Galeria internetowa - 6 miesięcy" zostają w całości.
  const raw = t.includes('\n') ? t.split('\n') : t.split(/\s+[-–]\s+(?=[A-ZĄĆĘŁŃÓŚŹŻ])/);
  return raw.map(s=>s.replace(/^\s*[-–•]\s*/,'').trim()).filter(Boolean);
}

const WEDDING_SCHEDULE_TEMPLATE = [
  {id:'s1',time:'09:00',activity:'Sesja przygotowań Panny Młodej'},
  {id:'s2',time:'11:00',activity:'Sesja przygotowań Pana Młodego'},
  {id:'s3',time:'13:00',activity:'Ceremonia ślubna'},
  {id:'s4',time:'14:30',activity:'Sesja plenerowa pary młodej'},
  {id:'s5',time:'16:00',activity:'Przyjęcie weselne — wejście gości'},
  {id:'s6',time:'16:30',activity:'Pierwsza para'},
  {id:'s7',time:'19:00',activity:'Tort weselny'},
  {id:'s8',time:'23:59',activity:'Koniec pracy fotografa'},
];

const MONTHS_PL    = ['Styczeń','Luty','Marzec','Kwiecień','Maj','Czerwiec','Lipiec','Sierpień','Wrzesień','Październik','Listopad','Grudzień'];
const MONTHS_SHORT = ['Sty','Lut','Mar','Kwi','Maj','Cze','Lip','Sie','Wrz','Paź','Lis','Gru'];
const DAYS_SHORT   = ['Pn','Wt','Śr','Cz','Pt','So','Nd'];

// ══ DATA ═══════════════════════════════════════════════════════════════════
const DEFAULT_COLS = [
  {id:'edycja_st',  name:'W edycji',   icon:'🖥️'},
  {id:'fotoksiazka',name:'Projekt fotoksiążki', icon:'📕'},
  {id:'wysylka',    name:'Zamówione',  icon:'📦'},
  {id:'odbior',     name:'Do odbioru', icon:'🎁'},
];

let zlecenia = [], cols = [];

// Migracja: stare pakiety zapisane w jednej linii („Platinum - Pakiet 700zdj - ...")
// przepisujemy na format „1 pozycja = 1 linia". Idempotentna — rekordy z \n są pomijane,
// więc bezpiecznie przechodzi też po danych wciągniętych z Drive.
function migratePackageFormat(){
  let n=0;
  (zlecenia||[]).forEach(z=>{
    const t=(z.pakiet||'').trim();
    if(!t||t.includes('\n'))return;
    const lines=packageLines(t);
    if(lines.length<2)return;
    z.pakiet=[lines[0],...lines.slice(1).map(l=>'- '+l)].join('\n');
    n++;
  });
  if(n){save();console.log('FotoPlaner: przepisano format pakietu w '+n+' zleceniach');}
  return n;
}

// Migracja: usuń z istniejących kart zadania „Zamówienie" i „Oddanie materiału".
// Te etapy śledzimy kolumnami kanbana (Zamówione / Do odbioru), więc checkbox to dubel.
const REDUNDANT_TASK_IDS = ['zamowienie','oddanie','kopia'];
const REDUNDANT_TASK_RE  = /^(zam[oó]wienie|oddanie materia[łl]u|zabezpieczona kopia.*)$/i;
function migrateDropRedundantTasks(){
  let n=0;
  (zlecenia||[]).forEach(z=>{
    if(!Array.isArray(z.tasks)||!z.tasks.length)return;
    const keep=z.tasks.filter(t=>!(REDUNDANT_TASK_IDS.includes(t.id)||REDUNDANT_TASK_RE.test((t.label||'').trim())));
    if(keep.length!==z.tasks.length){z.tasks=keep;n++;}
  });
  if(n){save();console.log('FotoPlaner: usunięto zbędne zadania w '+n+' zleceniach');}
  return n;
}

// Migracja: pojedynczy „teledysk" (stare pole) → pozycja na liście dodatków.
// Idempotentna — po przepisaniu stare pola znikają, więc drugi przebieg nic nie robi.
function migrateAddons(){
  let n=0;
  (zlecenia||[]).forEach(z=>{
    if(!Array.isArray(z.dodatki))z.dodatki=[];
    if(z.teledysk&&Number(z.teledyskPrice)>0&&!z.dodatki.some(d=>d.id==='teledysk')){
      z.dodatki.push({id:'teledysk',name:'🎬 Teledysk',price:Number(z.teledyskPrice)});
      n++;
    }
    if('teledysk' in z||'teledyskPrice' in z){ delete z.teledysk; delete z.teledyskPrice; n++; }
  });
  if(n)save();
  return n;
}

function loadData() {
  try { cols = JSON.parse(localStorage.getItem('foto_cols')||'null') || DEFAULT_COLS.map(c=>({...c})); } catch(e) { cols=DEFAULT_COLS.map(c=>({...c})); }
  try { zlecenia = JSON.parse(localStorage.getItem('foto_v4')||'[]'); } catch(e) { zlecenia=[]; }
  if (!zlecenia.length) {
    ['foto_v3','foto_v2'].forEach(k=>{
      if (zlecenia.length) return;
      try {
        const old=JSON.parse(localStorage.getItem(k)||'[]');
        if (old.length) {
          const map={nowe:'nowe',edycja:'edycja_st',edycja_st:'edycja_st',wysylka:'wysylka',zakonczone:'zakonczone'};
          zlecenia=old.map(z=>({deliveryDeadline:'',price:null,deposit:null,secondShooter:'',orderedItems:[],editingFinished:'',daySchedule:[],...z,status:map[z.status]||cols[0]?.id||'nowe'}));
          save();
        }
      } catch(e){}
    });
  }
  // Migration: remove 'nowe' column, move its zlecenia to first remaining col
  if(cols.some(c=>c.id==='nowe')){
    const remaining=cols.filter(c=>c.id!=='nowe');
    if(remaining.length){
      zlecenia.forEach(z=>{if(z.status==='nowe')z.status=remaining[0].id;});
      cols=remaining;
      save();saveCols();
    }
  }
  // Migration: remove 'zlecenia' column → move its items to first remaining col
  if(cols.some(c=>c.id==='zlecenia')){
    const remaining=cols.filter(c=>c.id!=='zlecenia');
    if(remaining.length){
      zlecenia.forEach(z=>{if(z.status==='zlecenia')z.status=remaining[0].id;});
      cols=remaining;
      save();saveCols();
    }
  }
  migratePackageFormat();migrateDropRedundantTasks();migrateAddons();
  // Migration: rename 'Do wysyłki' → 'Zamówione'
  const wysCol=cols.find(c=>c.id==='wysylka');
  if(wysCol&&wysCol.name==='Do wysyłki'){wysCol.name='Zamówione';saveCols();}
  // Migration: add 'fotoksiazka' column between 'edycja_st' and 'wysylka'
  if(!cols.some(c=>c.id==='fotoksiazka')){
    const wysIdx=cols.findIndex(c=>c.id==='wysylka');
    const edIdx=cols.findIndex(c=>c.id==='edycja_st');
    const pos=wysIdx>=0?wysIdx:(edIdx>=0?edIdx+1:cols.length);
    cols.splice(pos,0,{id:'fotoksiazka',name:'Projekt fotoksiążki',icon:'📕'});
    saveCols();
  }
  // Migration: add 'odbior' column before 'zakonczone' if missing
  if(!cols.some(c=>c.id==='odbior')){
    const zakIdx=cols.findIndex(c=>c.id==='zakonczone');
    const pos=zakIdx>=0?zakIdx:cols.length;
    cols.splice(pos,0,{id:'odbior',name:'Do odbioru',icon:'🎁'});
    saveCols();
  }
}

// ── Znaczniki modyfikacji zleceń (scalanie: najnowsza wersja rekordu wygrywa) ──
let recSigMap={};
try{recSigMap=JSON.parse(localStorage.getItem('foto_sig')||'{}');}catch(e){recSigMap={};}
// Zmienił się format sygnatury (stabilna kolejność kluczy) — stare sygnatury
// są nieporównywalne, więc czyścimy je, żeby nie ostemplować wszystkiego naraz.
if(localStorage.getItem('foto_sig_v')!=='2'){recSigMap={};localStorage.setItem('foto_sig_v','2');}
// Stabilna serializacja: kolejność kluczy nie może wpływać na sygnaturę,
// bo JSON z Drive potrafi mieć inną kolejność pól niż lokalny obiekt.
function stableStr(v){
  if(v===null||typeof v!=='object')return JSON.stringify(v);
  if(Array.isArray(v))return '['+v.map(stableStr).join(',')+']';
  return '{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+stableStr(v[k])).join(',')+'}';
}
function recSig(z){const o={};for(const k in z){if(k!=='updatedAt')o[k]=z[k];}return stableStr(o);}
function stampUpdated(){
  const ids=new Set();
  zlecenia.forEach(z=>{
    ids.add(z.id);
    const sig=recSig(z);
    // UWAGA: stary rekord bez updatedAt NIE dostaje Date.now() — inaczej samo
    // otwarcie aplikacji na drugim urządzeniu czyniło jego kopię "najnowszą"
    // i kasowało prawdziwą edycję z pierwszego urządzenia.
    if(recSigMap[z.id]===undefined){if(!z.updatedAt)z.updatedAt=1;}
    else if(recSigMap[z.id]!==sig){z.updatedAt=Date.now();}
    recSigMap[z.id]=sig;
  });
  Object.keys(recSigMap).forEach(k=>{if(!ids.has(k))delete recSigMap[k];});
  localStorage.setItem('foto_sig',JSON.stringify(recSigMap));
}
function syncSignatures(){
  recSigMap={};
  zlecenia.forEach(z=>{recSigMap[z.id]=recSig(z);});
  localStorage.setItem('foto_sig',JSON.stringify(recSigMap));
}
function mergeByNewest(localArr,driveArr,delSet){
  const map={};
  localArr.forEach(z=>{if(!delSet.has(z.id))map[z.id]=z;});
  let added=0,updated=0;
  driveArr.forEach(z=>{
    if(delSet.has(z.id))return;
    const cur=map[z.id];
    if(!cur){map[z.id]=z;added++;return;}
    if((z.updatedAt||0)>(cur.updatedAt||0)){map[z.id]=z;updated++;}
  });
  return {list:Object.values(map),added,updated};
}
// ── Flaga „są niewysłane zmiany" — przeżywa zamknięcie aplikacji ──
let syncDirty = localStorage.getItem('foto_dirty')==='1';
function markDirty(){ syncDirty=true; localStorage.setItem('foto_dirty','1'); updateDriveBtn(); }
function clearDirty(){ syncDirty=false; localStorage.removeItem('foto_dirty'); updateDriveBtn(); }
function scheduleDriveSave(){
  if(!gdriveToken)return;              // brak tokenu → flaga dirty wymusi zapis przy starcie
  clearTimeout(autoSyncTimer);
  autoSyncTimer=setTimeout(()=>gdriveSave(),2000);
}
// Natychmiastowy zapis, gdy aplikacja idzie w tło / jest zamykana.
// Wcześniej 5-sekundowy timer nie zdążał się wykonać i zmiana zostawała tylko lokalnie.
function flushSync(){
  if(!syncDirty)return;
  clearTimeout(autoSyncTimer);
  if(gdriveToken && zlecenia.length>0) gdriveSave();
}
document.addEventListener('visibilitychange',()=>{ if(document.visibilityState==='hidden')flushSync(); });
window.addEventListener('pagehide',flushSync);
window.addEventListener('blur',()=>{ if(syncDirty)scheduleDriveSave(); });

function save(){
  stampUpdated();
  archiveEditStats(zlecenia);
  localStorage.setItem('foto_v4', JSON.stringify(zlecenia));
  markDirty();
  if(zlecenia.length>0) scheduleDriveSave();
}
// zapis samego stanu lokalnego (bez stemplowania updatedAt), np. po nadaniu gcalEventId
function saveCols() { localStorage.setItem('foto_cols', JSON.stringify(cols)); }

// ══ ARCHIWUM CZASU OBRÓBKI ═════════════════════════════════════════════════
// Statystyka obróbki musi przeżyć usunięcie zlecenia (np. „Wyczyść zakończone"),
// inaczej historia znika razem z kartą. Trzymamy lekki wpis: id, nazwa, kategoria,
// data sesji, data zakończenia obróbki.
let editArchive=[];
try{ editArchive=JSON.parse(localStorage.getItem('foto_edit_archive')||'[]'); }catch(e){ editArchive=[]; }
function saveEditArchive(){
  editArchive=editArchive.slice(-2000);
  localStorage.setItem('foto_edit_archive',JSON.stringify(editArchive));
}
// ══ KOSZ — usunięte i anulowane zlecenia z możliwością przywrócenia ══════════
// Wpis: {id, z (pełna karta), kind:'deleted'|'cancelled', deletedAt, restoredAt?, purgedAt?}
// Nic nie znika z listy fizycznie — przywrócenie/skasowanie to znacznik czasu,
// dzięki temu scalanie między urządzeniami działa (nowszy znacznik wygrywa).
let trash=[];
try{ trash=JSON.parse(localStorage.getItem('foto_trash')||'[]'); }catch(e){ trash=[]; }
function saveTrash(){ trash=trash.slice(-400); localStorage.setItem('foto_trash',JSON.stringify(trash)); }
function trashStamp(t){ return Math.max(t.deletedAt||0,t.restoredAt||0,t.purgedAt||0); }
function trashActive(){ return trash.filter(t=>!t.restoredAt&&!t.purgedAt).sort((a,b)=>(b.deletedAt||0)-(a.deletedAt||0)); }
function putInTrash(z,kind){
  trash=trash.filter(t=>t.id!==z.id);
  trash.push({id:z.id,z:JSON.parse(JSON.stringify(z)),kind,deletedAt:Date.now()});
  saveTrash();updateTrashBtn();
}
function mergeTrash(remote){
  if(!Array.isArray(remote)||!remote.length)return 0;
  const map=new Map(trash.map(t=>[t.id,t]));let n=0;
  remote.forEach(t=>{ if(!t||!t.id)return; const prev=map.get(t.id); if(!prev||trashStamp(t)>trashStamp(prev)){map.set(t.id,t);n++;} });
  if(n){trash=[...map.values()];saveTrash();updateTrashBtn();}
  return n;
}
function updateTrashBtn(){
  const b=document.getElementById('trash-badge');if(!b)return;
  const n=trashActive().length;b.textContent=n;b.style.display=n?'':'none';
}

// Migawka każdego zlecenia z datą: historia obróbki ORAZ finanse.
// Dzięki temu rok pamięta zarobek nawet po skasowaniu karty.
function archiveEditStats(list){
  if(!Array.isArray(list))return;
  const map=new Map(editArchive.map(a=>[a.id,a]));
  let changed=false;
  list.forEach(z=>{
    if(!z||!z.id||!z.date)return;
    const snap={
      id:z.id,name:z.name,cat:z.cat,customCat:z.customCat||'',date:z.date,
      startDate:editStartDate(z)||z.date,editingFinished:z.editingFinished||'',
      total:zTotal(z),paid:zPaidAmount(z),archivedAt:Date.now(),
      pays:zPays(z).filter(p=>p.paid&&p.amount>0).map(p=>({k:p.k,amount:p.amount,date:p.date||''}))
    };
    const prev=map.get(z.id);
    if(prev&&prev.date===snap.date&&prev.startDate===snap.startDate&&prev.editingFinished===snap.editingFinished
       &&prev.name===snap.name&&prev.cat===snap.cat&&prev.total===snap.total&&prev.paid===snap.paid
       &&JSON.stringify(prev.pays||[])===JSON.stringify(snap.pays))return;
    map.set(z.id,snap);
    changed=true;
  });
  if(!changed)return;
  editArchive=[...map.values()];
  saveEditArchive();
}
// Scalanie archiwum z drugiego urządzenia (suma zbiorów, nowszy wpis wygrywa).
function mergeEditArchive(remote){
  if(!Array.isArray(remote)||!remote.length)return 0;
  const map=new Map(editArchive.map(a=>[a.id,a]));
  let added=0;
  remote.forEach(a=>{
    if(!a||!a.id||!a.date)return;
    const prev=map.get(a.id);
    if(!prev||(a.archivedAt||0)>(prev.archivedAt||0)){ map.set(a.id,a); added++; }
  });
  if(added){ editArchive=[...map.values()]; saveEditArchive(); }
  return added;
}
// Pełna lista do statystyk: aktualne zlecenia + archiwum usuniętych.
function editStatsSource(){
  const live=zlecenia.filter(z=>z.date&&z.editingFinished);
  const wszystkieId=new Set(zlecenia.map(z=>z.id));
  const gone=editArchive.filter(a=>!wszystkieId.has(a.id)&&!a.restoredAs&&a.editingFinished).map(a=>({...a,_archived:true}));
  // startDate: dla wpisów sprzed tej wersji spada do daty zlecenia
  return [...live,...gone];
}

// ══ SESJE DODATKOWE (wesela) ═══════════════════════════════════════════════
// Sesja narzeczeńska — ZAWSZE przed ślubem, wyłącznie termin w kalendarzu.
// Sesja ślubna (plenerowa) — ZAWSZE po ślubie; to ona wyznacza start obróbki,
// bo termin oddania liczymy od dnia ostatnich zdjęć.
const SESSION_KINDS=[
  {key:'narz',field:'sesjaNarz',ev:'gcalSesNarzId',label:'sesja narzeczeńska',icon:'💍'},
  {key:'slub',field:'sesjaSlub',ev:'gcalSesSlubId',label:'sesja ślubna',icon:'📸'},
];
function hasSessions(cat){ return cat==='wesele'; }
// Wpisane terminy sesji danego zlecenia (posortowane chronologicznie).
function sessionEntries(z){
  if(!z||!hasSessions(z.cat))return [];
  return SESSION_KINDS.filter(k=>z[k.field]).map(k=>({
    kind:k.key,cfg:k,date:z[k.field],z,label:k.label,icon:k.icon,
    title:`${z.name} — ${k.label}`
  })).sort((a,b)=>a.date.localeCompare(b.date));
}
// Dzień ostatnich zdjęć — od niego liczy się cała obróbka.
function editStartDate(z){ return (z&&hasSessions(z.cat)&&z.sesjaSlub)?z.sesjaSlub:(z?(z.date||''):''); }
function editDaysFor(cat){ return EDIT_DAYS[cat]||30; }
function suggestedDeadline(z){ const st=editStartDate(z); return st?addDaysISO(st,editDaysFor(z.cat)):''; }
// Termin obróbki jest DETERMINISTYCZNY: dzień ostatnich zdjęć + dni z ustawień.
// Automatyczny termin zawsze podąża za ustawieniami; ręczny (deadlineManual) jest nietykalny.
function refreshDeadline(z){
  if(!z||z.deadlineManual||z.editingFinished) return false;
  if(!(z.deliveryDeadline||z.status==='edycja_st')) return false;
  const st=editStartDate(z); if(!st) return false;
  const nd=addDaysISO(st,editDaysFor(z.cat));
  if(nd&&nd!==z.deliveryDeadline){ z.deliveryDeadline=nd; return true; }
  return false;
}
function refreshAllDeadlines(){ let n=0; zlecenia.forEach(z=>{ if(refreshDeadline(z)) n++; }); return n; }
// Jedno źródło prawdy dla „ile trwała obróbka" — używane przez Timeline i Dashboard,
// żeby oba widoki nigdy nie pokazywały różnych liczb. null = brak/niespójne dane.
function editStartOf(z){
  if(!z||!z.editingFinished) return '';
  let st=z.startDate||editStartDate(z)||z.date||'';
  if(st&&z.editingFinished<st) st=z.date||'';   // dane niespójne → licz od daty zlecenia
  return st;
}
function editDaysOf(z){
  const st=editStartOf(z); if(!st) return null;
  const d=Math.round((new Date(z.editingFinished)-new Date(st))/86400000);
  return d>=0?d:null;
}

// ══ ARCHIWUM ZLECEŃ ════════════════════════════════════════════════════════
// Zakończone zlecenia chowamy (z.archived), nigdy nie kasujemy — Dashboard musi
// widzieć cały rok, żeby policzyć, ile zostało do zarobienia. Archiwum jest
// odwracalne: każde zlecenie wraca jednym kliknięciem.
// Zlecenia widoczne w kalendarzu, na kanbanie, na osi czasu i w powiadomieniach.
function visibleZ(){ return zlecenia.filter(z=>!z.archived); }

// Etapy PO obróbce — takie zlecenia znikają z osi czasu.
const POST_EDIT_STATUSES=['wysylka','odbior','zakonczone'];
function leftEditingStage(z){
  return !!z.editingFinished || POST_EDIT_STATUSES.includes(z.status);
}
function uid()      { return Date.now().toString(36)+Math.random().toString(36).slice(2,6); }
function esc(s)     { return (s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }

function getCatLabel(z){
  if(z.cat==='inne'&&z.customCat)return z.customCat;
  return CATS[z.cat]?.label||z.cat;
}

function daysUntil(dateStr) {
  if(!dateStr) return null;
  const d=new Date(dateStr); d.setHours(0,0,0,0);
  const t=new Date(); t.setHours(0,0,0,0);
  return Math.floor((d-t)/(1000*60*60*24));
}

// Data lokalna jako 'YYYY-MM-DD'. new Date().toISOString() zwraca UTC,
// więc między północą a 2:00 (PL) wskazywało wczorajszy dzień.
function toISODate(d){
  const p=n=>String(n).padStart(2,'0');
  return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate());
}
function todayISO(){ return toISODate(new Date()); }

function formatDate(ds) {
  if(!ds) return '';
  const [y,m,d]=ds.split('-');
  return `${Number(d)} ${MONTHS_SHORT[Number(m)-1]} ${y}`;
}

// ══ LISTA ZADAŃ „DO ZROBIENIA" ═════════════════════════════════════════════
// Prosta lista codzienna — bez kalendarza, bez terminów. Odhaczone znika.
let todos=[];
try{ todos=JSON.parse(localStorage.getItem('foto_todos')||'[]'); }catch(e){ todos=[]; }
let todosDeleted=[];
try{ todosDeleted=JSON.parse(localStorage.getItem('foto_todos_del')||'[]'); }catch(e){ todosDeleted=[]; }

function markTodoDeleted(ids){
  todosDeleted=[...new Set([...todosDeleted,...ids])].slice(-300);
  localStorage.setItem('foto_todos_del',JSON.stringify(todosDeleted));
}
function saveTodos(){
  localStorage.setItem('foto_todos',JSON.stringify(todos));
  markDirty();
  scheduleDriveSave();
}
function mergeTodosByNewest(localArr,driveArr,delSet){
  const map={};
  (localArr||[]).forEach(t=>{if(!delSet.has(t.id))map[t.id]=t;});
  let added=0;
  (driveArr||[]).forEach(t=>{
    if(!t||!t.id||delSet.has(t.id))return;
    const cur=map[t.id];
    if(!cur){map[t.id]=t;added++;return;}
    if((t.updatedAt||0)>(cur.updatedAt||0))map[t.id]=t;
  });
  const list=Object.values(map).sort((a,b)=>(a.createdAt||0)-(b.createdAt||0));
  return {list,added};
}
function renderTodos(){
  const box=document.getElementById('todo-list');
  const cnt=document.getElementById('todo-count');
  if(!box)return;
  if(cnt)cnt.textContent=todos.length?todos.length+(todos.length===1?' zadanie':(todos.length<5?' zadania':' zadań')):'';
  if(!todos.length){
    box.innerHTML='<div class="todo-empty">Brak zadań. Dodaj pierwsze powyżej.</div>';
    return;
  }
  box.innerHTML=todos.map(t=>`
    <div class="todo-item" id="todo-${t.id}">
      <button class="todo-box" onclick="completeTodo('${t.id}')" title="Odhacz — zadanie zniknie">✓</button>
      <div class="todo-text" onclick="editTodo('${t.id}',this)">${esc(t.text)}</div>
      <button class="todo-del" onclick="removeTodo('${t.id}')" title="Usuń bez odhaczania">×</button>
    </div>`).join('');
}
function addTodo(){
  const inp=document.getElementById('todo-input');
  const txt=(inp.value||'').trim();
  if(!txt)return;
  todos.push({id:uid(),text:txt,createdAt:Date.now(),updatedAt:Date.now()});
  inp.value='';
  saveTodos();renderTodos();
  inp.focus();
}
function dropTodo(id){
  markTodoDeleted([id]);
  todos=todos.filter(t=>t.id!==id);
  saveTodos();renderTodos();
}
function completeTodo(id){
  const el=document.getElementById('todo-'+id);
  if(el){el.classList.add('leaving');setTimeout(()=>dropTodo(id),280);}
  else dropTodo(id);
}
function removeTodo(id){ dropTodo(id); }
function editTodo(id,el){
  const t=todos.find(x=>x.id===id);if(!t)return;
  const input=document.createElement('input');
  input.className='todo-input';input.type='text';input.maxLength=200;input.value=t.text;
  el.replaceWith(input);input.focus();input.select();
  let done=false;
  const commit=()=>{
    if(done)return;done=true;
    const v=input.value.trim();
    if(v&&v!==t.text){t.text=v;t.updatedAt=Date.now();saveTodos();}
    renderTodos();
  };
  input.addEventListener('blur',commit);
  input.addEventListener('keydown',e=>{
    if(e.key==='Enter'){e.preventDefault();input.blur();}
    if(e.key==='Escape'){done=true;renderTodos();}
  });
}

