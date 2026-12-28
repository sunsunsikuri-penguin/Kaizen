'use strict';
const KEY='kaizen-v1',$=s=>document.querySelector(s);
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const iso=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const date=s=>new Date(s+'T12:00');
const add=(s,n)=>{const d=date(s);d.setDate(d.getDate()+n);return iso(d)};
const today=()=>iso(new Date());
const monday=s=>add(s,-((date(s).getDay()+6)%7));
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const habit=(name,tiny,mini,min)=>({id:uid(),name,tiny,mini,min,goal:'',days:5,created:today(),pauses:[]});
const fresh=()=>({habits:[habit('Drink water','Drink one glass','Take one sip',2),habit('Read','Read two pages','Read one line',3),habit('Tidy','Clear one small spot','Put one thing away',2),habit('Stretch','Stretch gently','One slow breath and stretch',2)],log:{},low:{}});
// Keeps only well-formed data from storage or a backup file.
function clean(d){if(!d||!Array.isArray(d.habits))throw Error('bad');const num=(v,a,b)=>Math.min(b,Math.max(a,Math.round(+v)||a));const day=/^\d{4}-\d{2}-\d{2}$/;
return{habits:d.habits.map(h=>({id:String(h.id).replace(/\W/g,'')||uid(),name:String(h.name||'Habit'),tiny:String(h.tiny||''),mini:String(h.mini||''),goal:String(h.goal||''),min:num(h.min,1,240),days:num(h.days,1,7),created:day.test(h.created)?h.created:today(),pauses:(Array.isArray(h.pauses)?h.pauses:[]).filter(p=>Array.isArray(p)&&day.test(p[0])).map(p=>[p[0],day.test(p[1])?p[1]:null])})),log:Object.fromEntries(Object.entries(d.log||{}).filter(e=>day.test(e[0])&&e[1]&&typeof e[1]==='object')),low:Object.assign({},d.low)}}
let db,view='today',sel=today(),month=today().slice(0,7),edit=null,broken=false,note='';
try{const raw=localStorage.getItem(KEY);db=raw?clean(JSON.parse(raw)):fresh()}catch(e){db=fresh();broken=true}
function save(){if(broken)return;try{localStorage.setItem(KEY,JSON.stringify(db))}catch(e){alert('Could not save. Please export a backup.')}}
const done=(h,d)=>db.log[d]?.[h.id]||0;
// A pause runs from its start date up to, not including, the resume date.
const paused=(h,d)=>h.pauses.some(([a,b])=>d>=a&&(!b||d<b));
const isPaused=h=>h.pauses.some(p=>!p[1]);
const active=d=>db.habits.filter(h=>(h.created<=d||done(h,d))&&!paused(h,d));
const firstDay=h=>Object.keys(db.log).filter(d=>db.log[d][h.id]).concat(h.created).sort()[0];
function streak(h){let d=today(),n=0;if(!done(h,d))d=add(d,-1);const f=firstDay(h);while(d>=f){if(done(h,d))n++;else if(!paused(h,d))break;d=add(d,-1)}return n}
function week(start){let got=0,goal=0;for(const h of db.habits){let c=0,open=0;for(let i=0;i<7;i++){const d=add(start,i);if(done(h,d))c++;if(!paused(h,d)&&d>=firstDay(h))open++}const t=Math.min(h.days,open);got+=Math.min(c,t);goal+=t;}return{got,goal,pct:goal?Math.round(got/goal*100):0}}
const bar=p=>`<div class="bar" role="progressbar" aria-valuenow="${p}"><i style="width:${Math.min(100,p)}%"></i></div>`;
const btn=(act,label,id='',cls='')=>`<button data-act="${act}" data-id="${id}" class="${cls}">${label}</button>`;
function checklist(d){const low=db.low[d];return active(d).map(h=>{const v=done(h,d);return `<div class="card habit"><button class="tick ${v?'on':''}" data-act="tick" data-id="${h.id}" aria-pressed="${!!v}" aria-label="${esc(h.name)}">${v?'✓':''}</button><div><h2>${esc(h.name)}</h2><div>${esc(low?h.mini||h.tiny:h.tiny)}</div><div class="mute">${low?'Any small effort counts':h.min+' min'} · ${streak(h)} day streak${v===2?' · minimum done':''}</div></div></div>`}).join('')||'<p>No habits for this day. Rest is fine.</p>'}
const views={
today(){const a=active(sel),n=a.filter(h=>done(h,sel)).length,w=week(monday(today()));
return `<h1>${sel===today()?'Today':'Editing a past day'}</h1><p>${date(sel).toLocaleDateString(undefined,{weekday:'long',day:'numeric',month:'long',year:'numeric'})}</p>${sel!==today()?btn('now','Back to today'):''}
<div class="card">${n} of ${a.length} done${bar(a.length?n/a.length*100:0)}<p class="mute">This week: ${w.pct}% of your goals. ${n?'Nice. Small steps add up.':'One tiny step is enough.'}</p>${btn('low',db.low[sel]?'Minimum effort day is on':'Make this a minimum effort day','',db.low[sel]?'on':'')}</div>${checklist(sel)}`},
calendar(){const first=date(month+'-01'),len=new Date(first.getFullYear(),first.getMonth()+1,0).getDate(),ids=db.habits;let cells='MTWTFSS'.split('').map(x=>`<b>${x}</b>`).join('')+'<span></span>'.repeat((first.getDay()+6)%7);
for(let i=1;i<=len;i++){const d=month+'-'+String(i).padStart(2,'0'),n=ids.filter(h=>done(h,d)).length,all=n&&active(d).every(h=>done(h,d));cells+=`<button data-act="pick" data-id="${d}" class="${all?'on':n?'some':''}" ${d>today()?'disabled':''} aria-label="${d}, ${n} done">${i}${db.low[d]?'·':''}</button>`}
return `<h1>Calendar</h1><div class="card"><div class="row" style="justify-content:space-between">${btn('month','‹','-1')}<h2>${first.toLocaleDateString(undefined,{month:'long',year:'numeric'})}</h2>${btn('month','›','1')}</div><div class="cal">${cells}</div><p class="mute">Light: some done. Dark: all done. Dot: minimum effort day. Tap a day to edit it.</p></div>`},
progress(){const weeks=[...Array(8)].map((_,i)=>add(monday(today()),(i-7)*7));const days=Object.keys(db.log).filter(d=>d.startsWith(month)),counts=db.habits.map(h=>[h,days.filter(d=>done(h,d)).length]),total=counts.reduce((a,c)=>a+c[1],0);
return `<h1>Progress</h1><div class="card"><h2>Weekly goals met</h2><div class="chart">${weeks.map(s=>{const p=week(s).pct;return `<div>${p}%<i style="height:${p*.8}px"></i>${date(s).getDate()}/${date(s).getMonth()+1}</div>`}).join('')}</div></div>
<div class="card"><div class="row" style="justify-content:space-between">${btn('month','‹','-1')}<h2>${date(month+'-01').toLocaleDateString(undefined,{month:'long',year:'numeric'})}</h2>${btn('month','›','1')}</div>
<p>${total} check-ins on ${days.filter(d=>Object.keys(db.log[d]).length).length} days, including ${days.reduce((a,d)=>a+Object.values(db.log[d]).filter(v=>v===2).length,0)} minimum efforts.</p>${counts.map(([h,c])=>`<p>${esc(h.name)}: ${c}</p>${bar(c/(h.days*30/7)*100)}`).join('')}<p class="mute">Bars compare with a month at your weekly goal.</p></div>`},
habits(){const h=edit&&(db.habits.find(x=>x.id===edit)||{name:'',tiny:'',mini:'',goal:'',min:2,days:5});const f=(k,l,type='text',x='')=>`<label>${l}<input name="${k}" type="${type}" value="${esc(h[k])}" ${x}></label>`;
return `<h1>Habits</h1>${h?`<form class="card" id="form">${f('name','Habit name','text','required')}${f('tiny','Tiny daily action')}${f('mini','Minimum effort version')}${f('min','Minutes (start with 2–5)','number','min="1" max="240"')}${f('days','Goal: days per week','number','min="1" max="7"')}${f('goal','My longer-term goal (optional)')}<div class="row"><button class="on">Save</button><button type="button" data-act="cancel">Cancel</button></div></form>`:btn('edit','+ New habit','new','on')}
<div style="height:12px"></div>${db.habits.map(x=>{const recent=[0,1,2,3,4,5,6].filter(i=>done(x,add(today(),-i))).length;return `<div class="card"><h2>${esc(x.name)}${isPaused(x)?' (paused)':''}</h2><div class="mute">${x.min} min · ${x.days} days a week${x.goal?' · Goal: '+esc(x.goal):''}</div>${recent>=5&&!isPaused(x)?`<p>You showed up ${recent} of the last 7 days. Add one minute only if it feels easy.</p>`:''}<div class="row">${btn('up','+1 min',x.id)}${x.min>1?btn('down','−1 min',x.id):''}${btn('edit','Edit',x.id)}${btn('pause',isPaused(x)?'Resume':'Pause',x.id)}${btn('del','Delete',x.id)}</div></div>`}).join('')}`},
backup(){return `<h1>Backup</h1><div class="card"><p>Your data stays on this device. Export a backup about once a week, because clearing Chrome’s site data erases it.</p>${broken?'<p><b>Saved data could not be read, so nothing is being overwritten. Import a backup to continue.</b></p>':''}<div class="row">${btn('export','Export backup','','on')}</div><label style="margin-top:16px">Import backup<input type="file" id="file" accept=".json,application/json"></label><p role="status">${note}</p></div>`}};
function render(){$('#nav').innerHTML=['today','calendar','progress','habits','backup'].map(v=>`<button data-go="${v}" class="${v===view?'on':''}">${v[0].toUpperCase()+v.slice(1)}</button>`).join('');$('#app').innerHTML=views[view]()}
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const{go,act,id}=b.dataset;
if(go){view=go;edit=null;note='';if(go==='today')sel=today();render();scrollTo(0,0);return}if(!act)return;const h=db.habits.find(x=>x.id===id);
if(act==='tick'){const l=db.log[sel]||(db.log[sel]={});l[id]?delete l[id]:l[id]=db.low[sel]?2:1}
if(act==='low')db.low[sel]?delete db.low[sel]:db.low[sel]=true;
if(act==='now')sel=today();
if(act==='pick'){sel=id;view='today'}
if(act==='month'){const d=date(month+'-01');d.setMonth(d.getMonth()+ +id);month=iso(d).slice(0,7)}
if(act==='edit')edit=id;if(act==='cancel')edit=null;
if(act==='up')h.min=Math.min(240,h.min+1);if(act==='down')h.min--;
if(act==='pause'){const p=h.pauses.find(p=>!p[1]);p?p[1]=today():h.pauses.push([today(),null])}
if(act==='del'){if(!confirm('Delete this habit and its history?'))return;db.habits=db.habits.filter(x=>x!==h);for(const d in db.log)delete db.log[d][id]}
if(act==='export'){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(db)],{type:'application/json'}));a.download=`kaizen-backup-${today()}.json`;a.click();return}
save();render();if(act==='edit')scrollTo(0,0)});
document.addEventListener('submit',e=>{e.preventDefault();const v=Object.fromEntries(new FormData(e.target));if(!v.name.trim())return;const h=db.habits.find(x=>x.id===edit);if(h)Object.assign(h,v);else db.habits.push({...habit('', '', '',2),...v});db=clean(db);edit=null;save();render()});
document.addEventListener('change',async e=>{if(e.target.id!=='file'||!e.target.files[0])return;try{const d=clean(JSON.parse(await e.target.files[0].text()));if(!confirm('Replace current data with this backup?'))return;db=d;broken=false;save();note='Backup imported.'}catch(x){note='That file is not a valid backup.'}render()});
let last=today();document.addEventListener('visibilitychange',()=>{if(today()!==last){last=sel=today();month=last.slice(0,7);render()}});
render();save();
navigator.storage?.persist?.();
if('serviceWorker' in navigator)navigator.serviceWorker.register('service-worker.js');
