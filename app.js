const $=s=>document.querySelector(s), esc=v=>String(v??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const day=(n=0,d=new Date())=>{d=new Date(d);d.setDate(d.getDate()+n);return d.toLocaleDateString('en-CA')};
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const CATS=['SAT','School','Exams','Chemistry','Mathematics','English R&W','Arabic & History','Coding','Personal','Fitness','Faith'];
const STATUS=['Not Started','In Progress','Completed'];
// field: [key, label, type or options]
const SCHEMA={
 tasks:[['title','Task'],['category','Category',CATS],['priority','Priority',['High','Medium','Low']],['status','Status',STATUS],['due','Day','date'],['repeat','Repeat',['None','Daily','Weekly']],['goal','Goal','goal'],['notes','Notes','area']],
 goals:[['title','Title'],['description','Description','area'],['category','Category',CATS],['term','Term',['Short-term','Long-term','This week']],['due','Target date','date'],['progress','Progress % (used without milestones)','number'],['milestones','Milestones, one per line (start with x when done)','area']],
 projects:[['title','Project name'],['description','Description','area'],['stack','Technology stack'],['status','Status',['Idea','Building','Paused','Shipped']],['progress','Progress %','number'],['due','Deadline','date'],['notes','Notes','area']],
 scores:[['due','Test date','date'],['english','English (200–800)','number'],['math','Math (200–800)','number']],
 sessions:[['due','Date','date'],['type','Type',['Coding','Study','Push','Pull','Legs','Reading']],['minutes','Minutes','number'],['notes','What you did (course, exercises)','area']],
 journal:[['due','Date','date'],['type','Type',['Journal','Self-reflection','Prayer','Bible reading']],['notes','Entry','area']]};
let S, filter={q:'',cat:''}, db;
const fresh=()=>({tasks:[],goals:[],projects:[],sessions:[],journal:[],scores:[{id:uid(),due:day(),english:510,math:680}],hide:[]});
const idb=(mode,fn)=>new Promise((ok,no)=>{const t=db.transaction('kv',mode),r=fn(t.objectStore('kv'));t.oncomplete=()=>ok(r.result);t.onerror=t.onabort=()=>no(t.error)});
const toast=m=>$('#toast').textContent=m;
async function save(){try{await idb('readwrite',s=>s.put(S,'state'));toast('')}catch(e){toast('Not saved: '+e?.message+'. Export a backup in Settings.')}render()}
const pct=(a,b)=>b?Math.round(a/b*100):0;
const goalPct=g=>{const m=(g.milestones||'').split('\n').filter(x=>x.trim());return m.length?pct(m.filter(x=>/^x /i.test(x)).length,m.length):Math.min(100,+g.progress||0)};
const bar=v=>`<progress max="100" value="${+v||0}"></progress>`;
const card=(h,b)=>`<section class="card"><h2>${h}</h2>${b}</section>`;
const addBtn=(k,l)=>`<button data-new="${k}">${l}</button>`;
function row(k,x){const t=k=='tasks',d=x.status=='Completed';
 const name=k=='scores'?`${+x.english+ +x.math} total (English ${esc(x.english)}, Math ${esc(x.math)})`:esc(x.title||x.type);
 const meta=[x.due,x.priority,x.status,x.stack,x.minutes&&x.minutes+' min',x.description,x.notes].filter(Boolean).map(esc).join(', ');
 const extra=k=='goals'?bar(goalPct(x))+`<small>${goalPct(x)}%${goalPct(x)==100?' 🏆 Achieved':''}. Tasks: ${S.tasks.filter(a=>a.goal==x.id).map(a=>esc(a.title)).join(', ')||'none'}</small>`:k=='projects'?bar(x.progress):'';
 return `<div class="row ${d?'done':''}">${t?`<button data-done="${x.id}" aria-label="Toggle complete">${d?'✓':'○'}</button>`:''}<div>${d?`<s>${name}</s>`:name}${x.category?` <span class="tag" data-c="${esc(x.category)}">${esc(x.category)}</span>`:''}<br><small>${meta}</small>${extra}</div>${t&&!d?`<button data-move="${x.id}" title="Move to next day">→</button>`:''}<button data-edit="${k}:${x.id}">Edit</button></div>`}
const list=(k,a=S[k],empty='Nothing here yet.')=>a.map(x=>row(k,x)).join('')||`<p><small>${empty}</small></p>`;
const byDue=a=>[...a].sort((x,y)=>(x.due||'9').localeCompare(y.due||'9'));
function chart(vals,labels){if(!vals.length)return'<small>No data yet.</small>';const max=Math.max(...vals,1),w=300/vals.length;
 return `<svg viewBox="0 0 300 130">${vals.map((v,i)=>`<g><title>${esc(labels[i])}: ${v}</title><rect x="${i*w+w*.15}" y="${110-v/max*95}" width="${w*.7}" height="${v/max*95}" rx="3" fill="#f4705c" stroke="#231f20"/><text x="${i*w+w/2}" y="${104-v/max*95}" fill="#231f20" font-size="9" text-anchor="middle">${v}</text><text x="${i*w+w/2}" y="124" fill="#6d675f" font-size="8" text-anchor="middle">${esc(labels[i])}</text></g>`).join('')}</svg>`}
const last=n=>[...Array(n)].map((_,i)=>day(i-n+1));
const doneOn=d=>S.tasks.filter(t=>t.doneAt==d).length;
const mins=(d,types)=>S.sessions.filter(s=>s.due==d&&types.includes(s.type)).reduce((a,s)=>a+ +s.minutes,0);
const rate=a=>pct(a.filter(t=>t.status=='Completed').length,a.length);
const week=()=>{const start=day(-((new Date().getDay()+1)%7));return[...Array(7)].map((_,i)=>day(i,start+'T12:00'))}; // Saturday first
function streak(){let n=0,i=doneOn(day())?0:-1;while(doneOn(day(i))){n++;i--}return n}
const best=()=>Math.max(0,...S.scores.map(s=>+s.english+ +s.math));
const now=()=>new Date().toTimeString().slice(0,5);
setInterval(()=>{const t=$('#time');if(t)t.textContent=now()},10000);
const FACES=[['😄','great','#f48fb1'],['🙂','good','#8fd9b6'],['😐','okay','#ffd66b'],['😔','low','#8ec5f7'],['😤','stressed','#ffab76']];
const buddy=m=>`<svg class="buddy" viewBox="0 0 100 100" aria-hidden="true"><path d="M50 5 63 30 92 36 73 58 77 91 50 78 23 91 27 58 8 36 37 30Z" fill="${FACES[m]?.[2]||'#ffd66b'}" stroke="#231f20" stroke-width="4" stroke-linejoin="round"/><g fill="#fff" stroke="#231f20" stroke-width="2"><circle cx="40" cy="50" r="10"/><circle cx="62" cy="50" r="10"/></g><circle cx="42" cy="52" r="5"/><circle cx="60" cy="52" r="5"/><path d="M42 66Q51 ${m>2?60:74} 60 66" fill="none" stroke="#231f20" stroke-width="3"/></svg>`;
const PAGES={
 Home(){const today=S.tasks.filter(t=>t.due==day()),wk=week(),show=k=>!S.hide.includes(k),st=streak(),mood=S.moods?.[day()],goal=[7,14,30,100].find(n=>n>st)||365;
  const head=(t,h,l)=>`<h2>${t}<a href="#${h}">${l}</a></h2>`,m=day().slice(0,7),len=new Date(+m.slice(0,4),+m.slice(5),0).getDate();
  return `<header class="hero card">${buddy(mood)}<div><span class="stamp">${new Date().toDateString().slice(0,10)}</span><h1>Hi Kiro!</h1><p class="hand">${today.length?`${today.filter(t=>t.status=='Completed').length} of ${today.length} done today`:'a fresh page. add one tiny task'}</p></div></header>
  ${show('stats')?`<section class="card streak"><div class="flame">🔥<b>${st}</b><small>day streak</small></div><div class="week">${wk.map(d=>`<span class="${doneOn(d)?'lit':''} ${d==day()?'on':''}">${new Date(d+'T12:00').toLocaleDateString('en',{weekday:'narrow'})}<b>${doneOn(d)?'🔥':+d.slice(8)}</b></span>`).join('')}</div>${bar(pct(st,goal))}<small>${goal}-day challenge</small></section>
  <div class="tiles">${[['SAT best',best()||'–','of 1400+','Study','#4d9bea'],['Coding',+(mins(day(),['Coding'])/60).toFixed(1)+'h','today','Study','#5fcfa6'],['Gym',S.sessions.filter(x=>wk.includes(x.due)&&['Push','Pull','Legs'].includes(x.type)).length,'this week','Study','#f4705c'],['Today',rate(today)+'%','complete','Stats','#f7c344']].map(t=>`<a href="#${t[3]}" style="background:${t[4]}">${t[0]}<b>${t[1]}</b><small>${t[2]}</small></a>`).join('')}</div>`:''}
  ${show('today')?`<section class="card">${head('Today’s plan','Tasks','all')}${list('tasks',today,'Nothing yet. Tap + to add one.')}</section>`:''}
  <section class="card">${head('How do you feel?','Journal','journal')}<div class="moods">${FACES.map((f,i)=>`<button data-mood="${i}" aria-label="${f[1]}" class="${mood===i?'on':''}">${f[0]}<small>${f[1]}</small></button>`).join('')}</div><div class="month">${[...Array(len)].map((_,i)=>{const f=FACES[S.moods?.[m+'-'+String(i+1).padStart(2,'0')]];return `<span style="background:${f?f[2]:'#fff'}">${f?f[0]:i+1}</span>`}).join('')}</div></section>
  ${show('upcoming')?`<section class="card">${head('Coming up','Tasks','all')}${list('tasks',byDue(S.tasks.filter(t=>t.status!='Completed'&&t.due!=day())).slice(0,4))}</section>`:''}
  ${show('goals')?`<section class="card">${head('Goals','Goals','all')}${S.goals.slice(0,4).map(g=>`<div><small>${esc(g.title)} (${goalPct(g)}%)</small>${bar(goalPct(g))}</div>`).join('')||'<small>Add your first goal.</small>'}</section>`:''}
  ${show('quote')?`<p class="card note hand">You don’t have to be perfect, just consistent.</p>`:''}
  ${show('links')?`<div class="links">${[['VS Code','https://vscode.dev'],['YouTube','https://youtube.com'],['Notion','https://notion.so'],['Drive','https://drive.google.com']].map(l=>`<a href="${l[1]}" target="_blank" rel="noopener">${l[0]}</a>`).join('')}</div>`:''}`},
 Tasks(){const a=byDue(S.tasks).filter(t=>(!filter.cat||t.category==filter.cat||t.status==filter.cat||t.priority==filter.cat)&&(t.title+t.notes).toLowerCase().includes(filter.q.toLowerCase()));
  return `<h1>Tasks</h1><input id="q" placeholder="Search" value="${esc(filter.q)}"> <select id="cat"><option value="">All</option>${[...CATS,...STATUS,'High','Medium','Low'].map(c=>`<option ${c==filter.cat?'selected':''}>${c}</option>`).join('')}</select>${card('',list('tasks',a,'No matching tasks.'))}`},
 Study(){return `<h1>Study planner</h1>${addBtn('goals','Add weekly goal')} ${addBtn('scores','Record SAT score')} ${addBtn('sessions','Log session')}<div class="grid">${week().map(d=>card(new Date(d+'T12:00').toDateString().slice(0,10),list('tasks',S.tasks.filter(t=>t.due==d),'Free'))).join('')}</div>${card('Weekly goals',list('goals',S.goals.filter(g=>g.term=='This week')))}${card('SAT scores',list('scores',byDue(S.scores)))}${card('Sessions and workouts',list('sessions',byDue(S.sessions).reverse()))}`},
 Projects(){return `<h1>Projects</h1>${addBtn('projects','Add project')}${card('',list('projects'))}`},
 Goals(){return `<h1>Goals</h1>${addBtn('goals','Add goal')}${card('',list('goals'))}`},
 Stats(){const d=last(7),l=d.map(x=>x.slice(8)),sc=byDue(S.scores).slice(-8),m=day().slice(0,7),mt=S.tasks.filter(t=>t.due?.startsWith(m));
  return `<h1>Statistics</h1><div class="grid">${card('Tasks completed per day',chart(d.map(doneOn),l))}${card('Coding hours',chart(d.map(x=>+(mins(x,['Coding'])/60).toFixed(1)),l))}${card('Study minutes',chart(d.map(x=>mins(x,['Study','Reading'])),l))}${card('Gym sessions',chart(['Push','Pull','Legs'].map(t=>S.sessions.filter(s=>s.type==t&&s.due?.startsWith(m)).length),['Push','Pull','Legs']))}${card('SAT progression',chart(sc.map(s=>+s.english+ +s.math),sc.map(s=>s.due.slice(5))))}${card('Completion',`Week ${rate(S.tasks.filter(t=>week().includes(t.due)))}%${bar(rate(S.tasks.filter(t=>week().includes(t.due))))}Month ${rate(mt)}%${bar(rate(mt))}Goals achieved: ${S.goals.filter(g=>goalPct(g)==100).length} of ${S.goals.length}`)}</div>`},
 Journal(){return `<h1>Journal</h1>${addBtn('journal','New entry')}${card('',list('journal',byDue(S.journal).reverse()))}`},
 Settings(){return `<h1>Settings</h1>${card('Home widgets',['stats','today','upcoming','goals','week','links','quote'].map(k=>`<label><input type="checkbox" data-w="${k}" ${S.hide.includes(k)?'':'checked'}> ${k}</label><br>`).join(''))}${card('Backup','<button id="exp">Export JSON</button> <p>Import a backup: <input type="file" id="imp" accept=".json"></p>')}${card('Danger zone','<button id="wipe">Clear all data</button>')}`}};
const page=()=>PAGES[location.hash.slice(1)]?location.hash.slice(1):'Home';
const ICONS={Home:'⌂',Tasks:'☑',Study:'▤',Projects:'⌘',Goals:'◎',Journal:'✎',Stats:'▥',Settings:'⚙'};
function render(){$('#nav').classList.remove('open');document.body.dataset.page=page();const p=page();$('#nav').innerHTML='<b>KIRO OS</b>'+Object.keys(PAGES).map(n=>`<a href="#${n}" class="${n==p?'on':''}">${ICONS[n]} ${n}</a>`).join('')+'<button id="more">⋯ More</button>';$('#main').innerHTML=PAGES[p]()}
function form(k,id){const x=S[k].find(a=>a.id==id)||{due:day(),priority:'Medium',category:'School'},d=$('#dlg');
 d.innerHTML=`<form method="dialog">${SCHEMA[k].map(([n,l,t='text'])=>{const v=esc(x[n]);const o=t=='goal'?[['','None'],...S.goals.map(g=>[g.id,g.title])]:Array.isArray(t)&&t.map(a=>[a,a]);
  return `<label>${l}${o?`<select name="${n}">${o.map(([a,b])=>`<option value="${esc(a)}" ${a==x[n]?'selected':''}>${esc(b)}</option>`).join('')}</select>`:t=='area'?`<textarea name="${n}" rows="3">${v}</textarea>`:`<input name="${n}" type="${t}" value="${v}" ${n=='title'||n=='due'&&k!='goals'&&k!='projects'&&k!='tasks'?'required':''} ${n=='english'||n=='math'?'min="200" max="800" required':''} ${n=='progress'?'min="0" max="100"':''}>`}</label>`}).join('')}<button value="ok">Save</button> <button value="no" formnovalidate>Cancel</button> ${id?'<button value="del" formnovalidate>Delete</button>':''}</form>`;
 d.returnValue='';d.onclose=()=>{const r=d.returnValue;if(r=='del'&&confirm('Delete this item?'))S[k]=S[k].filter(a=>a.id!=id);
  else if(r=='ok'){const n={...x,...Object.fromEntries(new FormData(d.querySelector('form'))),id:id||uid()};if(k=='tasks')stamp(n);const i=S[k].findIndex(a=>a.id==id);i<0?S[k].push(n):S[k][i]=n}else return;save()};d.showModal()}
function stamp(t){if(t.status!='Completed'){delete t.doneAt;return}if(t.doneAt)return;t.doneAt=day();
 if(t.repeat&&t.repeat!='None'&&!t.spawned){t.spawned=true;S.tasks.push({...t,id:uid(),status:'Not Started',spawned:false,doneAt:undefined,due:day(t.repeat=='Daily'?1:7,(t.due||day())+'T12:00')})}}
document.onclick=e=>{const b=e.target.closest('button');if(!b||!S)return;const d=b.dataset;
 if(b.id=='more'){$('#nav').classList.toggle('open');return}
 if(d.mood){S.moods={...S.moods,[day()]:+d.mood};save()}
 if(b.id=='add')form('tasks');if(d.new)form(d.new);if(d.edit)form(...d.edit.split(':'));
 if(d.done){const t=S.tasks.find(a=>a.id==d.done);t.status=t.status=='Completed'?'Not Started':'Completed';stamp(t);save()}
 if(d.move){const t=S.tasks.find(a=>a.id==d.move);t.due=day(1,(t.due||day())+'T12:00');save()}
 if(b.id=='exp'){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(S)],{type:'application/json'}));a.download=`kiro-backup-${day()}.json`;a.click()}
 if(b.id=='wipe'&&confirm('Erase ALL data? Export a backup first. This cannot be undone.')){S=fresh();S.scores=[];save()}};
document.onchange=async e=>{const t=e.target;
 if(t.id=='q'||t.id=='cat'){filter[t.id]=t.value;render()}
 if(t.dataset.w){S.hide=t.checked?S.hide.filter(k=>k!=t.dataset.w):[...S.hide,t.dataset.w];save()}
 if(t.id=='imp'&&t.files[0])try{const n=JSON.parse(await t.files[0].text());if(!Object.keys(SCHEMA).every(k=>Array.isArray(n[k])&&n[k].every(x=>x&&/^[a-z0-9]+$/.test(x.id))))throw Error('not a KIRO OS backup');if(confirm('Replace current data with this backup?')){S={...fresh(),...n};save()}}catch(x){toast('Import failed: '+x.message)}};
onhashchange=()=>S&&render();
const open=indexedDB.open('kiro-os',1);open.onupgradeneeded=()=>open.result.createObjectStore('kv');
open.onerror=()=>$('#main').textContent='Storage could not open. Nothing was changed. Try outside private mode.';
open.onsuccess=async()=>{db=open.result;try{S=await idb('readonly',s=>s.get('state'));if(!S){S=fresh();await save()}else render();navigator.storage?.persist?.()}catch(e){$('#main').textContent='Could not read your data. Nothing was overwritten. Reload to retry.'}};
if(location.protocol!='file:')navigator.serviceWorker?.register('sw.js');
