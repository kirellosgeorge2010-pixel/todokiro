// Sync through one JSON file in the user's own private GitHub repo
let cfg,prev,timer,busy,state='Not connected';
const flat=()=>Object.fromEntries(Object.keys(SCHEMA).flatMap(k=>S[k].map(x=>[k+':'+x.id,JSON.stringify({...x,u:0})])));
const prefs=()=>JSON.stringify([S.hide,S.targets,S.mute,S.moods]);
function track(){S.gone=S.gone||{};const now=flat(),t=Date.now();
 if(prev){for(const k of Object.keys(SCHEMA))for(const x of S[k])if(prev.items[k+':'+x.id]!==now[k+':'+x.id])x.u=t;
  for(const key in prev.items)if(!(key in now))S.gone[key]=t;if(prev.prefs!==prefs())S.pu=t}
 prev={items:now,prefs:prefs()};if(cfg){clearTimeout(timer);timer=setTimeout(sync,2500)}}
function merge(a,b){const gone={...b.gone};for(const k in a.gone)gone[k]=Math.max(a.gone[k],gone[k]||0);
 const newer=(b.pu||0)>(a.pu||0)?b:a,out={...newer,gone,moods:{...(newer==a?b:a).moods,...newer.moods}};
 for(const k of Object.keys(SCHEMA)){const m=new Map();for(const x of [...(b[k]||[]),...(a[k]||[])]){const o=m.get(x.id);if(!o||(x.u||0)>=(o.u||0))m.set(x.id,x)}
  out[k]=[...m.values()].filter(x=>!(gone[k+':'+x.id]>=(x.u||0))).sort((x,y)=>x.id<y.id?-1:1)}
 const seen=new Set();out.scores=out.scores.filter(x=>{const key=x.due+x.english+x.math;return !seen.has(key)&&seen.add(key)});return out}
const valid=n=>Object.keys(SCHEMA).every(k=>Array.isArray(n[k])&&n[k].every(x=>x&&/^[a-z0-9]+$/.test(x.id)));
const gh=(c,path,o={})=>fetch('https://api.github.com/repos/'+c.repo+path,{cache:'no-store',...o,headers:{Authorization:'Bearer '+c.token,Accept:'application/vnd.github+json'}});
function show(m){state=m;const e=$('#syncstate');if(e)e.textContent=m}
const typing=()=>$('#dlg').open||(document.activeElement?.matches('input,textarea,select')&&!!document.activeElement.value);
async function sync(){if(!cfg||!S||busy||typing())return;busy=true;
 try{const r=await gh(cfg,'/contents/kiro-data.json');let remote,sha;
  if(r.ok){const j=await r.json();sha=j.sha;remote=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(j.content.replace(/\s/g,'')),c=>c.charCodeAt(0))));if(!valid(remote))throw Error('cloud file is not KIRO data')}
  else if(r.status!=404)throw Error('GitHub error '+r.status);
  if(typing())return;
  const merged=remote?merge(S,remote):S,text=JSON.stringify(merged);
  if(remote&&text!==JSON.stringify(S)){S=merged;prev={items:flat(),prefs:prefs()};await idb('readwrite',s=>s.put(S,'state'));render()}
  if(!remote||text!==JSON.stringify(merge(remote,remote))){let bin='';for(const b of new TextEncoder().encode(text))bin+=String.fromCharCode(b);
   const p=await gh(cfg,'/contents/kiro-data.json',{method:'PUT',body:JSON.stringify({message:'KIRO sync',content:btoa(bin),sha})});if(!p.ok)throw Error('upload failed '+p.status)}
  show('Synced at '+new Date().toLocaleTimeString())}
 catch(e){show('Not synced: '+e.message+'. Your data is safe on this device.')}finally{busy=false}}
async function connect(){const c={repo:$('#repo').value.trim().replace(/^https:\/\/github\.com\/|\/$|\.git$/g,''),token:$('#token').value.trim()};
 try{const r=await gh(c,'');if(!r.ok)throw Error('cannot open that repository ('+r.status+')');if(!(await r.json()).private)throw Error('the repository must be private');
  cfg=c;await idb('readwrite',s=>s.put(c,'sync'));render();await sync()}catch(e){toast('Sync: '+e.message)}}
async function disconnect(){cfg=null;await idb('readwrite',s=>s.delete('sync'));show('Not connected')}
const syncCard=()=>`<section class="card"><h2>Sync devices</h2><p class="sub" id="syncstate">${esc(state)}</p>${cfg?`<p>${esc(cfg.repo)}</p><button id="syncnow">Sync now</button> <button id="unsync">Disconnect</button>`:`<label>Private repository<input id="repo" placeholder="username/kiro-data"></label><label>GitHub token<input id="token" type="password" autocomplete="off"></label><button id="connect">Connect</button>`}</section>`;
function addLines(text){const lines=text.split(/[\n;]+/).map(a=>a.replace(/^\s*[-*•]\s*/,'').trim()).filter(Boolean);
 for(const title of lines){const n={id:uid(),title,category:filter.cat||'Personal',priority:'Medium',status:'Not Started',due:day(),repeat:'None'},g=guess(n);n.est=g.est;if(!filter.cat)n.category=g.category;S.tasks.push(n)}
 if(lines.length){sound('add');save().then(()=>{toast(`Added ${lines.length} task${lines.length>1?'s':''}.`);setTimeout(()=>toast(''),3000)})}}
document.addEventListener('paste',e=>{if(e.target.id!='quick')return;const t=e.clipboardData.getData('text');if(!/[\n;]/.test(t.trim()))return;e.preventDefault();addLines(t)});
document.addEventListener('click',e=>{const id=e.target.closest('button')?.id;if(id=='connect')connect();if(id=='syncnow')sync();if(id=='unsync')disconnect()});
document.addEventListener('visibilitychange',()=>!document.hidden&&sync());addEventListener('online',()=>sync());setInterval(()=>{if(!document.hidden)sync()},30000);
