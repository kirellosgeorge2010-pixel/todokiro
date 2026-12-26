const $=s=>document.querySelector(s), esc=v=>String(v??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const day=(n=0,d=new Date())=>{d=new Date(d);d.setDate(d.getDate()+n);return d.toLocaleDateString('en-CA')};
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const CATS=['SAT','School','Exams','Chemistry','Mathematics','English R&W','Arabic & History','Coding','Personal','Fitness','Faith'];
const STATUS=['Not Started','In Progress','Completed'];
// field: [key, label, type or options]
const SCHEMA={
 tasks:[['title','Task'],['category','Category',CATS],['priority','Priority',['High','Medium','Low']],['status','Status',STATUS],['due','Day','date'],['time','Reminder time','time'],['repeat','Repeat',['None','Daily','Weekdays','Weekly','Monthly']],['subs','Subtasks, one per line','area'],['est','Estimated minutes','number'],['goal','Goal','goal'],['notes','Notes','area']],
 goals:[['title','Title'],['description','Description','area'],['category','Category',CATS],['term','Term',['Short-term','Long-term','This week']],['due','Target date','date'],['progress','Progress % (used without milestones)','number'],['milestones','Milestones, one per line (start with x when done)','area']],
 projects:[['title','Project name'],['description','Description','area'],['stack','Technology stack'],['status','Status',['Idea','Building','Paused','Shipped']],['progress','Progress %','number'],['due','Deadline','date'],['notes','Notes','area']],
 scores:[['due','Test date','date'],['english','English (200–800)','number'],['math','Math (200–800)','number']],
 sessions:[['due','Date','date'],['type','Type',['Coding','Study','Push','Pull','Legs','Reading']],['minutes','Minutes','number'],['notes','What you did (course, exercises)','area']],
 journal:[['due','Date','date'],['type','Type',['Journal','Self-reflection','Prayer','Bible reading']],['notes','Entry','area']]};
let S, filter={q:'',cat:''}, db;
const fresh=()=>({tasks:[],goals:[],projects:[],sessions:[],journal:[],scores:[],hide:[]});
const idb=(mode,fn)=>new Promise((ok,no)=>{const t=db.transaction('kv',mode),r=fn(t.objectStore('kv'));t.oncomplete=()=>ok(r.result);t.onerror=t.onabort=()=>no(t.error)});
const toast=m=>$('#toast').textContent=m;
async function save(){try{track();await idb('readwrite',s=>s.put(S,'state'));toast('')}catch(e){toast('Not saved: '+e?.message+'. Export a backup in Settings.')}render()}
const pct=(a,b)=>b?Math.round(a/b*100):0;
const goalPct=g=>{const m=(g.milestones||'').split('\n').filter(x=>x.trim());return m.length?pct(m.filter(x=>/^x /i.test(x)).length,m.length):Math.min(100,+g.progress||0)};
const bar=v=>`<progress max="100" value="${+v||0}"></progress>`;
const card=(h,b)=>`<section class="card"><h2>${h}</h2>${b}</section>`;
const addBtn=(k,l)=>`<button data-new="${k}">${l}</button>`;
const EMO={SAT:['🎯','#dbe8ff'],School:['🎒','#ffe9d2'],Exams:['📝','#ffdfe3'],Chemistry:['🧪','#dcf5e4'],Mathematics:['📐','#e4e1ff'],'English R&W':['📖','#d9f1f8'],'Arabic & History':['🏛️','#f6ead5'],Coding:['💻','#dbe8ff'],Personal:['🌱','#dcf5e4'],Fitness:['🏋️','#ffdfe3'],Faith:['🙏','#fff0c7']};
let sel=day();
function row(k,x){if(k=='tasks'){const d=x.status=='Completed',e=EMO[x.category]||['✨'],late=!d&&x.due&&x.due<day(),subs=(x.subs||'').split('\n').filter(a=>a.trim());
 return `<div class="task ${d?'done':''}" style="--t:${e[1]}"><button class="check" data-done="${x.id}" aria-label="Toggle complete">${d?'✓':''}</button>${cat(e[1],e[0])}<button class="body" data-edit="tasks:${x.id}"><b>${esc(x.title)}</b><small><span class="chip">${esc(x.category)}</span><span class="chip ${late?'late':''}">${x.due==day()?'Today':esc(x.due||'No date')} ${esc(x.time||(x.at?'≈'+x.at:''))}</span>${+x.est?`<span class="chip">⏱ ${+x.est} min</span>`:''}${x.priority=='High'?'<span class="chip late">︽ High</span>':''}${x.repeat&&x.repeat!='None'?'🔁':''}</small></button>${d?'':`${x.time&&x.due?`<button class="mini" data-ics="${x.id}" aria-label="Add alarm to phone calendar">📅</button>`:''}<button class="mini" data-move="${x.id}" aria-label="Move to next day">›</button>`}${subs.map((a,i)=>`<button class="sub" data-sub="${x.id}:${i}">${/^x /i.test(a)?'● <s>'+esc(a.slice(2))+'</s>':'○ '+esc(a)}</button>`).join('')}</div>`}
 const name=k=='scores'?`${+x.english+ +x.math} total (English ${esc(x.english)}, Math ${esc(x.math)})`:esc(x.title||x.type);
 const meta=[x.due,x.category,x.status,x.stack,x.minutes&&x.minutes+' min',x.description,x.notes].filter(Boolean).map(esc).join(' · ');
 const extra=k=='goals'?bar(goalPct(x))+`<small>${goalPct(x)}%${goalPct(x)==100?' 🏆':''} · Tasks: ${S.tasks.filter(a=>a.goal==x.id).map(a=>esc(a.title)).join(', ')||'none'}</small>`:k=='projects'?bar(x.progress):'';
 return `<div class="task"><button class="body" data-edit="${k}:${x.id}"><b>${name}</b><small>${meta}</small>${extra}</button></div>`}
const list=(k,a=S[k],empty='Nothing here yet.')=>a.map(x=>row(k,x)).join('')||`<p><small>${empty}</small></p>`;
const byDue=a=>[...a].sort((x,y)=>(x.due||'9').localeCompare(y.due||'9'));
function chart(vals,labels){if(!vals.length)return'<small>No data yet.</small>';const max=Math.max(...vals,1),w=300/vals.length;
 return `<svg class="chart" viewBox="0 0 300 130">${vals.map((v,i)=>`<g><title>${esc(labels[i])}: ${v}</title><rect x="${i*w+w*.15}" y="${110-v/max*95}" width="${w*.7}" height="${v/max*95}" rx="3" fill="#f4705c" stroke="#231f20"/><text x="${i*w+w/2}" y="${104-v/max*95}" fill="#231f20" font-size="9" text-anchor="middle">${v}</text><text x="${i*w+w/2}" y="124" fill="#6d675f" font-size="8" text-anchor="middle">${esc(labels[i])}</text></g>`).join('')}</svg>`}
const last=n=>[...Array(n)].map((_,i)=>day(i-n+1));
const doneOn=d=>S.tasks.filter(t=>t.doneAt==d).length;
const mins=(d,types)=>S.sessions.filter(s=>s.due==d&&types.includes(s.type)).reduce((a,s)=>a+ +s.minutes,0);
const rate=a=>pct(a.filter(t=>t.status=='Completed').length,a.length);
const week=()=>{const start=day(-new Date().getDay());return[...Array(7)].map((_,i)=>day(i,start+'T12:00'))}; // Saturday first
function streak(){let n=0,i=doneOn(day())?0:-1;while(doneOn(day(i))){n++;i--}return n}
const best=()=>Math.max(0,...S.scores.map(s=>+s.english+ +s.math));
const now=()=>new Date().toTimeString().slice(0,5);
setInterval(()=>{const t=$('#time');if(t)t.textContent=now()},10000);
const FACES=[['😄','great','#f48fb1'],['🙂','good','#8fd9b6'],['😐','okay','#ffd66b'],['😔','low','#8ec5f7'],['😤','stressed','#ffab76']];
let tab='Today',undo;
const tg=()=>({coding:60,gym:3,daily:180,start:16,...S.targets});
function habits(){const c=mins(day(),['Coding']),w=week(),g=S.sessions.filter(x=>w.includes(x.due)&&['Push','Pull','Legs'].includes(x.type)).length,T=tg();
 return `<section class="card"><h2>Habits</h2><small>💻 Coding today: ${c} of ${T.coding} min</small>${bar(pct(c,T.coding))}<div class="chips">${[15,30,60].map(n=>`<button data-log="Coding:${n}">+${n} min</button>`).join('')}</div><small>🏋️ Gym this week: ${g} of ${T.gym}</small>${bar(pct(g,T.gym))}<div class="chips">${['Push','Pull','Legs'].map(n=>`<button data-log="${n}:60">${n} ✓</button>`).join('')}</div></section>`}
async function offerUndo(msg,fn){undo=fn;await save();$('#toast').innerHTML=`${msg} <button id="undo">Undo</button>`;clearTimeout(offerUndo.t);offerUndo.t=setTimeout(()=>toast(''),6000)}
function ics(t){const d=(t.due+'T'+t.time).replace(/[-:]/g,'')+'00',txt=`BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//KIRO OS//EN\r\nBEGIN:VEVENT\r\nUID:${t.id}@kiro\r\nDTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d+/g,'')}\r\nDTSTART:${d}\r\nDURATION:PT30M\r\nSUMMARY:${t.title.replace(/[\\;,]/g,'\\$&')}\r\nBEGIN:VALARM\r\nTRIGGER:PT0M\r\nACTION:DISPLAY\r\nDESCRIPTION:Reminder\r\nEND:VALARM\r\nEND:VEVENT\r\nEND:VCALENDAR`;
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([txt],{type:'text/calendar'}));a.download='reminder.ics';a.click()}
async function notify(title){try{if(Notification.permission!='granted')return;const r=await navigator.serviceWorker?.getRegistration();r?r.showNotification('KIRO OS',{body:title,icon:'icon-192.png'}):new Notification('KIRO OS',{body:title})}catch(e){}}
setInterval(()=>{if(!S)return;const now=Date.now();for(const t of S.tasks){const k=t.due+'T'+t.time,at=+new Date(k);if(t.time&&t.status!='Completed'&&t.told!=k&&at<=now&&now-at<432e5){t.told=k;sound('done');notify(t.title);save().then(()=>toast('⏰ '+t.title))}}},15000);
// Smart planner: keyword rules that run on the device
const GUESS=[[/\bsat\b|bluebook|practice test/i,'SAT',60],[/exam|quiz|midterm|final/i,'Exams',90],[/chem/i,'Chemistry',45],[/math|algebra|calculus|geometry/i,'Mathematics',45],[/english|essay|reading passage|writing/i,'English R&W',45],[/arabic|history|عربي|تاريخ/i,'Arabic & History',45],[/cod(e|ing)|bug|app\b|game|website|project|python|react/i,'Coding',60],[/gym|workout|push|pull day|leg day|run\b/i,'Fitness',60],[/pray|bible|church|reflect/i,'Faith',20],[/homework|assignment|school/i,'School',45],[/read|journal|book/i,'Personal',30],[/call|message|email|reply|buy|pay|send/i,null,10]];
function guess(t){const g=GUESS.find(a=>a[0].test(t.title));let m=g?g[2]:30;const said=t.title.match(/(\d+)\s*(min|hour|hr|h\b)/i);if(said)m=+said[1]*(/^h/i.test(said[2])?60:1);else if(/review|quick|check/i.test(t.title))m=Math.min(m,20);return{category:g?.[1]||t.category,est:m}}
function plan(){const T=tg(),rank={High:0,Medium:1,Low:2},clock=m=>String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0'),now=new Date(),used={};
 const open=S.tasks.filter(t=>t.status!='Completed').map(t=>{const g=guess(t);return{t,category:t.category=='Personal'?g.category:t.category,est:+t.est||g.est,fixed:t.due>day()||!!t.time}});
 if(!open.length)return toast('Add some tasks first.');
 open.sort((a,b)=>b.fixed-a.fixed||rank[a.t.priority]-rank[b.t.priority]||(a.t.due||'9').localeCompare(b.t.due||'9'));
 for(const p of open){let n=0,d=p.fixed&&p.t.due>=day()?p.t.due:day();
  const begin=d=>d==day()?Math.max(T.start*60,Math.ceil((now.getHours()*60+now.getMinutes())/15)*15):T.start*60;
  if(!p.fixed)while(n<60&&((used[d]||0)+p.est>T.daily||begin(d)+(used[d]||0)+p.est>1440)&&(used[d]||p.est<=T.daily||begin(d)+p.est>1440))d=day(++n);
  p.due=d;p.at=p.t.time||clock(Math.min(1425,begin(d)+(used[d]||0)));used[d]=(used[d]||0)+p.est+(p.t.time?0:10)}
 const text=[...open].sort((a,b)=>(a.due+a.at).localeCompare(b.due+b.at)).slice(0,15).map(p=>`${p.due==day()?'Today':p.due.slice(5)} ${p.at} · ${p.t.title} (${p.est} min)`).join('\n');
 if(!confirm('Suggested plan:\n\n'+text+(open.length>15?`\n…and ${open.length-15} more`:'')+'\n\nApply it?'))return;
 const old=JSON.stringify(S.tasks);for(const p of open)Object.assign(p.t,{category:p.category,est:p.est,due:p.due,at:p.at});sound('done');offerUndo('Tasks planned.',()=>S.tasks=JSON.parse(old))}
const PAGES={
 Home(){const wk=week(),show=k=>!S.hide.includes(k),a=S.tasks.filter(t=>t.due==sel),dn=a.filter(t=>t.status=='Completed').length,h=new Date().getHours();
  const sec=(t,b)=>`<section class="card"><h2>${t}</h2>${b}</section>`;
  return `<h1>Good ${h<12?'morning ☀️':h<18?'afternoon 🌤️':'evening 🌙'}</h1>
  ${show('week')?`<p class="sub">Week of ${new Date(wk[0]+'T12:00').toLocaleDateString('en',{month:'long',day:'numeric'})}</p><div class="week">${wk.map(d=>{const n=new Date(d+'T12:00');return `<button data-day="${d}" class="${d==sel?'on':''} ${n.getDay()>4?'end':''}"><small>${n.toLocaleDateString('en',{weekday:'short'})}</small><b>${+d.slice(8)}</b></button>`}).join('')}</div>`:''}
  ${show('today')?sec(sel==day()?'Today':new Date(sel+'T12:00').toDateString().slice(0,10),`<p class="sub">You completed <em>${dn}</em>/${a.length} tasks</p>${list('tasks',a,'Nothing planned. Tap + to add a to-do.')}`):''}
  ${habits()}
  ${show('stats')?`<div class="tiles">${[['🔥',streak(),'day streak','#ffe9d2'],['🎯',best()||'–','SAT best','#dbe8ff'],['💻',+(mins(day(),['Coding'])/60).toFixed(1)+'h','coded today','#e4e1ff'],['🏋️',S.sessions.filter(x=>wk.includes(x.due)&&['Push','Pull','Legs'].includes(x.type)).length,'gym this week','#ffdfe3']].map(t=>`<a href="#Stats" style="--t:${t[3]}">${t[0]}<b>${t[1]}</b><small>${t[2]}</small></a>`).join('')}</div>`:''}
  ${sec('How do you feel?',`<div class="moods">${FACES.map((f,i)=>`<button data-mood="${i}" class="${S.moods?.[day()]===i?'on':''}">${f[0]}<small>${f[1]}</small></button>`).join('')}</div>`)}
  ${show('upcoming')?sec('Coming up',list('tasks',byDue(S.tasks.filter(t=>t.status!='Completed'&&t.due>day())).slice(0,4))):''}
  ${show('goals')?sec('Goals',S.goals.slice(0,4).map(g=>`<div><small>${esc(g.title)} · ${goalPct(g)}%</small>${bar(goalPct(g))}</div>`).join('')||'<p class="sub">Add your first goal.</p>'):''}
  ${show('quote')?sec('✨','You don’t have to be perfect, just consistent.'):''}
  ${show('links')?sec('Quick links',[['VS Code','https://vscode.dev'],['YouTube','https://youtube.com'],['Notion','https://notion.so'],['Drive','https://drive.google.com']].map(l=>`<a class="pill" href="${l[1]}" target="_blank" rel="noopener">${l[0]}</a>`).join('')):''}`},
 Tasks(){const q=filter.q.toLowerCase(),all=S.tasks.filter(t=>(!filter.cat||t.category==filter.cat)&&(t.title+(t.notes||'')).toLowerCase().includes(q)),rank={High:0,Medium:1,Low:2};
  const open=all.filter(t=>t.status!='Completed').sort((a,b)=>(a.due||'9').localeCompare(b.due||'9')||rank[a.priority]-rank[b.priority]);
  const sec=(n,a)=>a.length?`<h3>${n}<span>${a.length}</span></h3>${list('tasks',a)}`:'';
  return `<header class="bar"><button data-cat="" aria-label="All categories">▦</button><b>${esc(filter.cat||'All Tasks')}</b><button id="find" aria-label="Search">☰</button></header>
  <input id="q" placeholder="Search tasks" value="${esc(filter.q)}" class="${finding||filter.q?'':'hide'}">
  <div class="cats">${CATS.map(c=>`<button data-cat="${c}" class="${filter.cat==c?'on':''}" aria-label="${c}">${cat(EMO[c][1],EMO[c][0])}<small>${S.tasks.filter(t=>t.category==c&&t.status!='Completed').length}</small></button>`).join('')}</div>
  <button id="plan" class="ai">✨ Plan my tasks</button>
  <input id="quick" placeholder="✨ New task, then press Enter" enterkeyhint="done">
  ${sec('Overdue',open.filter(t=>t.due&&t.due<day()))}${sec('Today',open.filter(t=>!t.due||t.due==day()))}${sec('Next 7 days',open.filter(t=>t.due>day()&&t.due<=day(7)))}${sec('Later',open.filter(t=>t.due>day(7)))}${sec('Completed',all.filter(t=>t.status=='Completed'))}
  ${all.length?'':`<div class="empty">${cat('#ffd9a0','💤')}<p>No tasks yet. Add your first one.</p></div>`}`},
 Study(){return `<h1>Study planner</h1>${addBtn('goals','Add weekly goal')} ${addBtn('scores','Record SAT score')} ${addBtn('sessions','Log session')}<div class="grid">${week().map(d=>card(new Date(d+'T12:00').toDateString().slice(0,10),list('tasks',S.tasks.filter(t=>t.due==d),'Free'))).join('')}</div>${card('Weekly goals',list('goals',S.goals.filter(g=>g.term=='This week')))}${card('SAT scores',list('scores',byDue(S.scores)))}${card('Sessions and workouts',list('sessions',byDue(S.sessions).reverse()))}`},
 Projects(){return `<h1>Projects</h1>${addBtn('projects','Add project')}${card('',list('projects'))}`},
 Goals(){return `<h1>Goals</h1>${addBtn('goals','Add goal')}${card('',list('goals'))}`},
 Stats(){const d=last(7),l=d.map(x=>x.slice(8)),sc=byDue(S.scores).slice(-8),m=day().slice(0,7),mt=S.tasks.filter(t=>t.due?.startsWith(m));
  return `<h1>Statistics</h1><div class="grid">${card('Tasks completed per day',chart(d.map(doneOn),l))}${card('Coding hours',chart(d.map(x=>+(mins(x,['Coding'])/60).toFixed(1)),l))}${card('Study minutes',chart(d.map(x=>mins(x,['Study','Reading'])),l))}${card('Gym sessions',chart(['Push','Pull','Legs'].map(t=>S.sessions.filter(s=>s.type==t&&s.due?.startsWith(m)).length),['Push','Pull','Legs']))}${card('SAT progression',chart(sc.map(s=>+s.english+ +s.math),sc.map(s=>s.due.slice(5))))}${card('Completion',`Week ${rate(S.tasks.filter(t=>week().includes(t.due)))}%${bar(rate(S.tasks.filter(t=>week().includes(t.due))))}Month ${rate(mt)}%${bar(rate(mt))}Goals achieved: ${S.goals.filter(g=>goalPct(g)==100).length} of ${S.goals.length}`)}</div>`},
 Journal(){return `<h1>Journal</h1>${addBtn('journal','New entry')}${card('',list('journal',byDue(S.journal).reverse()))}`},
 Settings(){return `<h1>Settings</h1>${syncCard()}${card('Daily targets',`<label>Coding minutes per day <input type="number" min="1" data-tg="coding" value="${+tg().coding}"></label><label>Gym sessions per week <input type="number" min="1" data-tg="gym" value="${+tg().gym}"></label><label>Planner: minutes of tasks per day <input type="number" min="15" data-tg="daily" value="${+tg().daily}"></label><label>Planner: start hour (0–23) <input type="number" min="0" max="23" data-tg="start" value="${+tg().start}"></label>`)}${card('Reminders',`<button id="notif">Turn on notifications</button><p class="sub">Reminders ring while KIRO OS is open. For an alarm when it is closed, tap 📅 on a timed task.</p>`)}${card('Sound',`<label><input type="checkbox" id="snd" ${S.mute?'':'checked'}> Sound effects</label>`)}${card('Home widgets',['stats','today','upcoming','goals','week','links','quote'].map(k=>`<label><input type="checkbox" data-w="${k}" ${S.hide.includes(k)?'':'checked'}> ${k}</label><br>`).join(''))}${card('Backup','<button id="exp">Export JSON</button> <p>Import a backup: <input type="file" id="imp" accept=".json"></p>')}${card('Danger zone','<button id="wipe">Clear all data</button>')}`}};
const page=()=>PAGES[location.hash.slice(1)]?location.hash.slice(1):'Tasks';
const cat=(c,b='')=>`<svg class="cat" viewBox="0 0 48 48" aria-hidden="true"><rect x="5" y="5" width="36" height="36" rx="13" fill="${c}" stroke="#4a3528" stroke-width="2.2"/><text x="23" y="33" text-anchor="middle" font-size="27" font-weight="900" fill="#4a3528" font-family="system-ui,sans-serif">K</text><text x="31" y="46" font-size="16">${b}</text></svg>`;
const NAV={Tasks:['#ffbe55','✅'],Home:['#9ecbff','🏠'],Settings:['#cdbbff','⚙️']};
const MORE={Study:'📚',Projects:'🧩',Goals:'🎯',Stats:'📊',Journal:'📔'};
function render(){const p=page();$('#nav').classList.remove('open');
 $('#nav').innerHTML=`<div class="sheet">${Object.keys(MORE).map(n=>`<a href="#${n}">${cat('#ffe2b0',MORE[n])}<small>${n}</small></a>`).join('')}</div>`+Object.keys(NAV).map(n=>`<a href="#${n}" class="${n==p?'on':''}">${cat(...NAV[n])}<span>${n}</span></a>`).join('')+`<button id="more" class="${MORE[p]?'on':''}">${cat('#a8dcb5','✨')}<span>More</span></button>`;
 $('#add').innerHTML=cat('#ff9d76','➕');$('#main').innerHTML=PAGES[p]()}
let finding=false;
const calm=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;
function fx(x,y,cls,txt='',dx=0,dy=0){if(calm())return;const e=document.createElement('i');e.className=cls;e.textContent=txt;e.style.cssText=`left:${x}px;top:${y}px;--x:${dx}px;--y:${dy}px`;document.body.append(e);setTimeout(()=>e.remove(),800)}
document.addEventListener('pointerdown',e=>{if(e.target.closest('button,a,input,select')){fx(e.clientX,e.clientY,'ripple');navigator.vibrate?.(8)}});
document.addEventListener('click',e=>{const b=e.target.closest('[data-done]');if(b&&!b.closest('.done')){const r=b.getBoundingClientRect();['✨','✨','💛','✨','⭐','✨','🧡','✨'].forEach((c,i)=>fx(r.x+15,r.y+15,'pop',c,Math.cos(i*.8)*70,Math.sin(i*.8)*70))}},true);
let ac;function sound(n){if(S?.mute)return;try{ac=ac||new AudioContext();ac.resume();({tap:[520],done:[660,880,1320],add:[520,780],del:[300,180]})[n].forEach((f,i)=>{const o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime+i*.08;o.frequency.value=f;g.gain.setValueAtTime(.12,t);g.gain.exponentialRampToValueAtTime(.001,t+.14);o.connect(g).connect(ac.destination);o.start(t);o.stop(t+.15)})}catch(e){}}
function form(k,id){const x=S[k].find(a=>a.id==id)||{due:location.hash&&location.hash!='#Home'?day():sel,priority:'Medium',category:'School'},d=$('#dlg');
 d.innerHTML=`<form method="dialog">${SCHEMA[k].map(([n,l,t='text'])=>{const v=esc(x[n]);const o=t=='goal'?[['','None'],...S.goals.map(g=>[g.id,g.title])]:Array.isArray(t)&&t.map(a=>[a,a]);
  return `<label>${l}${o?`<select name="${n}">${o.map(([a,b])=>`<option value="${esc(a)}" ${a==x[n]?'selected':''}>${esc(b)}</option>`).join('')}</select>`:t=='area'?`<textarea name="${n}" rows="3">${v}</textarea>`:`<input name="${n}" type="${t}" value="${v}" ${n=='title'||n=='due'&&k!='goals'&&k!='projects'&&k!='tasks'?'required':''} ${n=='english'||n=='math'?'min="200" max="800" required':''} ${n=='progress'?'min="0" max="100"':''}>`}</label>`}).join('')}<button value="ok">Save</button> <button value="no" formnovalidate>Cancel</button> ${id?'<button value="del" formnovalidate>Delete</button>':''}</form>`;
 d.returnValue='';d.onclose=()=>{const r=d.returnValue;if(r=='del'&&confirm('Delete this item?')){const old=S[k].find(a=>a.id==id);S[k]=S[k].filter(a=>a.id!=id);sound('del');return offerUndo('Deleted.',()=>S[k].push(old))}
  else if(r=='ok'){sound('add');const n={...x,...Object.fromEntries(new FormData(d.querySelector('form'))),id:id||uid()};if(k=='tasks')stamp(n);const i=S[k].findIndex(a=>a.id==id);i<0?S[k].push(n):S[k][i]=n}else return;save()};d.showModal()}
function nextDay(t){let d=new Date((t.due||day())+'T12:00');if(t.repeat=='Monthly')d.setMonth(d.getMonth()+1);else d.setDate(d.getDate()+(t.repeat=='Weekly'?7:1));while(t.repeat=='Weekdays'&&d.getDay()>4)d.setDate(d.getDate()+1);return day(0,d)}
function stamp(t){if(t.status!='Completed'){delete t.doneAt;return}if(t.doneAt)return;t.doneAt=day();
 if(t.repeat&&t.repeat!='None'&&!t.spawned){t.spawned=true;S.tasks.push({...t,id:uid(),status:'Not Started',spawned:false,doneAt:undefined,told:undefined,subs:(t.subs||'').replace(/^x /gim,''),due:nextDay(t)})}}
document.onkeydown=e=>{if(e.key=='Enter'&&e.target.id=='quick'&&e.target.value.trim()){const v=e.target.value;e.target.value='';if(tab=='Done')tab='Today';addLines(v)}};
document.onclick=e=>{const b=e.target.closest('button,#nav a');if(!b||!S)return;const d=b.dataset;
 if(!d.done)sound('tap');
 if(d.day){sel=d.day;render()}
 if(d.tab){tab=d.tab;render()}
 if(d.cat!==undefined){filter.cat=filter.cat==d.cat?'':d.cat;render()}
 if(b.id=='plan'){const q=$('#quick');if(q?.value.trim())document.onkeydown({key:'Enter',target:q});plan()}
 if(b.id=='find'){finding=!finding;if(!finding)filter.q='';render();$('#q').focus()}
 if(d.log){const[type,m]=d.log.split(':'),n={id:uid(),due:day(),type,minutes:+m};S.sessions.push(n);sound('done');offerUndo(`Logged ${type}.`,()=>S.sessions=S.sessions.filter(x=>x!=n))}
 if(d.sub){const[id,i]=d.sub.split(':'),t=S.tasks.find(a=>a.id==id),l=t.subs.split('\n').filter(a=>a.trim());l[i]=/^x /i.test(l[i])?l[i].slice(2):'x '+l[i];t.subs=l.join('\n');save()}
 if(d.ics)ics(S.tasks.find(a=>a.id==d.ics));
 if(b.id=='undo'&&undo){undo();undo=null;save()}
 if(b.id=='notif'){if(!window.Notification)toast('This browser has no notifications.');else Notification.requestPermission().then(p=>{toast(p=='granted'?'Notifications on':'Notifications are blocked in browser settings');notify('Reminders are on')})}
 if(b.id=='more'){$('#nav').classList.toggle('open');return}
 if(d.mood){S.moods={...S.moods,[day()]:+d.mood};save()}
 if(b.id=='add')form('tasks');if(d.new)form(d.new);if(d.edit)form(...d.edit.split(':'));
 if(d.done){const t=S.tasks.find(a=>a.id==d.done);t.status=t.status=='Completed'?'Not Started':'Completed';sound(t.status=='Completed'?'done':'tap');stamp(t);save()}
 if(d.move){const t=S.tasks.find(a=>a.id==d.move);t.due=day(1,(t.due||day())+'T12:00');save()}
 if(b.id=='exp'){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(S)],{type:'application/json'}));a.download=`kiro-backup-${day()}.json`;a.click()}
 if(b.id=='wipe'&&confirm('Erase ALL data? Export a backup first. This cannot be undone.')){disconnect();S=fresh();S.scores=[];prev=null;save()}};
document.onchange=async e=>{const t=e.target;
 if(t.id=='q'||t.id=='cat'){filter[t.id]=t.value;render()}
 if(t.dataset.tg){S.targets={...tg(),[t.dataset.tg]:Math.max(1,+t.value||1)};save()}
 if(t.id=='snd'){S.mute=!t.checked;save()}
 if(t.dataset.w){S.hide=t.checked?S.hide.filter(k=>k!=t.dataset.w):[...S.hide,t.dataset.w];save()}
 if(t.id=='imp'&&t.files[0])try{const n=JSON.parse(await t.files[0].text());if(!Object.keys(SCHEMA).every(k=>Array.isArray(n[k])&&n[k].every(x=>x&&/^[a-z0-9]+$/.test(x.id))))throw Error('not a KIRO OS backup');if(confirm('Replace current data with this backup?')){S={...fresh(),...n};prev=null;save()}}catch(x){toast('Import failed: '+x.message)}};
onhashchange=()=>{if(!S)return;scrollTo(0,0);render();const m=$('#main');m.classList.remove('enter');void m.offsetWidth;m.classList.add('enter')};
const open=indexedDB.open('kiro-os',1);open.onupgradeneeded=()=>open.result.createObjectStore('kv');
open.onerror=()=>$('#main').textContent='Storage could not open. Nothing was changed. Try outside private mode.';
open.onsuccess=async()=>{db=open.result;try{S=await idb('readonly',s=>s.get('state'));if(!S){S=fresh();await save()}else render();prev={items:flat(),prefs:prefs()};cfg=await idb('readonly',s=>s.get('sync'));if(cfg){show('Connected');sync()}navigator.storage?.persist?.()}catch(e){$('#main').textContent='Could not read your data. Nothing was overwritten. Reload to retry.'}};
if(location.protocol!='file:')navigator.serviceWorker?.register('sw.js');
