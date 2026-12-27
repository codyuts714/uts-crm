/* UTS engine: deals, one client link (sign, invoice, pay), payments, job creation, 369 steps.
   Each deal is its own document (crm/_deal_ID) so nothing is saved in one browser only. */
let DEALS={},SETUP=null,dealsReady=false,dealSubbed=false,dealTab='deals',dealT={};
const isOwner=()=>role==='owner';
const dealsKey=()=>'uts_deals_'+(LIVE?uid:'demo');
const setupDefault=()=>({packages:JSON.parse(JSON.stringify(UTS_PACKAGES)),pay:{zelle:'',venmo:'',link:'',other:''},_ts:0});
const PARENT_KEYS=['jobId','clientId','signTok','signedAt','sentAt','paidClaim','depositOn'];
function lsGet(k){try{return JSON.parse(localStorage.getItem(k));}catch(e){return null;}}
function lsSet(k,v){try{localStorage.setItem(k,JSON.stringify(v));return true;}catch(e){return false;}}
function cacheDeals(){const slim={};Object.values(DEALS).forEach(d=>{slim[d.id]=Object.assign({},d,{coverPhoto:null,photos:[null,null,null]});});if(!lsSet(dealsKey(),DEALS))lsSet(dealsKey(),slim);}

function startEngine(){
  if(!isOwner()||dealSubbed)return;dealSubbed=true;
  DEALS=lsGet(dealsKey())||{};SETUP=lsGet(dealsKey()+'_setup')||setupDefault();
  if(!LIVE){dealsReady=true;return;}
  db.collection('crm').doc('_setup').onSnapshot(s=>{const v=s.data();if(v&&v.setup&&(v._ts||0)>=(SETUP._ts||0)){try{SETUP=JSON.parse(v.setup);lsSet(dealsKey()+'_setup',SETUP);toFrame({t:'setup',packages:SETUP.packages});if(activeClient==='deals')renderDealBar();}catch(e){}}},e=>console.warn('setup',e));
  const id=firebase.firestore.FieldPath.documentId();
  db.collection('crm').where(id,'>=','_deal_').where(id,'<','_deal`').onSnapshot(q=>{
    q.docChanges().forEach(ch=>{const v=ch.doc.data()||{},did=ch.doc.id.slice(6);
      if(ch.type==='removed'||v.deleted){if(DEALS[did]){delete DEALS[did];toFrame({t:'gone',id:did});}return;}
      const mine=DEALS[did];if(mine&&(mine._ts||0)>=(v._ts||0))return;
      try{DEALS[did]=JSON.parse(v.deal);DEALS[did]._ts=v._ts||0;toFrame({t:'deal',deal:DEALS[did]});}catch(e){}});
    if(!dealsReady){dealsReady=true;const seen={};q.docs.forEach(x=>seen[x.id.slice(6)]=x.data()._ts||0);
      Object.values(DEALS).forEach(d=>{if((d._ts||0)>(seen[d.id]||0))pushDeal(d.id);});}
    cacheDeals();toFrame({t:'init',deals:Object.values(DEALS),packages:SETUP.packages});
    if(activeClient==='dashboard')renderDashboard();
  },e=>{console.warn('deals',e);toast('Deals could not sync','bad');});
  db.collection('sign').where('open','==',true).onSnapshot(q=>q.docChanges().forEach(ch=>{if(ch.type!=='removed')applySign(ch.doc.id,ch.doc.data());}),e=>console.warn('sign',e));
}
function pushDeal(id){
  const d=DEALS[id];if(!d||!LIVE)return;
  let body=JSON.stringify(d);
  if(body.length>900000){body=JSON.stringify(Object.assign({},d,{coverPhoto:null,photos:[null,null,null]}));toast('Deal saved. Photos were too big to sync','bad');}
  db.collection('crm').doc('_deal_'+id).set({deal:body,_ts:d._ts}).catch(e=>{console.warn(e);toast('Deal did not sync','bad');});
}
function saveDeal(d,now){d._ts=Date.now();DEALS[d.id]=d;cacheDeals();clearTimeout(dealT[d.id]);if(now)pushDeal(d.id);else dealT[d.id]=setTimeout(()=>{delete dealT[d.id];pushDeal(d.id);},700);}
window.addEventListener('pagehide',()=>Object.keys(dealT).forEach(id=>{clearTimeout(dealT[id]);pushDeal(id);}));
function patchDeal(d,p,stage){Object.assign(d,p||{});d.stage=Object.assign(d.stage||{},stage||{});saveDeal(d,true);toFrame({t:'patch',id:d.id,patch:p||{},stage:stage||{}});if(activeClient==='dashboard')renderDashboard();}
function saveSetup(){SETUP._ts=Date.now();lsSet(dealsKey()+'_setup',SETUP);if(LIVE)db.collection('crm').doc('_setup').set({setup:JSON.stringify(SETUP),_ts:SETUP._ts}).catch(e=>{console.warn(e);toast('Did not sync','bad');});toFrame({t:'setup',packages:SETUP.packages});}

/* ---- the Deals frame ---- */
const frameEl=()=>document.getElementById('dealFrame');
function toFrame(m){const f=frameEl();if(f&&f.contentWindow)f.contentWindow.postMessage(Object.assign({uts:1},m),'*');}
window.addEventListener('message',e=>{
  const f=frameEl(),s=document.getElementById('signFrame'),m=e.data;if(!m||!m.uts)return;
  if(s&&e.source===s.contentWindow){demoSignMsg(m);return;}
  if(!f||e.source!==f.contentWindow||!isOwner())return;
  if(m.t==='ready')toFrame({t:'init',deals:Object.values(DEALS),packages:SETUP.packages,open:pendingOpen}),pendingOpen=null;
  if(m.t==='save'&&m.deal&&m.deal.id){const old=DEALS[m.deal.id];if(old){PARENT_KEYS.forEach(k=>{if(old[k]!==undefined)m.deal[k]=old[k];});['signed','deposit','job'].forEach(k=>{if((old.stage||{})[k])m.deal.stage[k]=true;});if((old.contract||{}).sigClient&&old.signedAt){m.deal.contract.sigClient=old.contract.sigClient;m.deal.contract.sigClientDate=old.contract.sigClientDate;}}saveDeal(m.deal);}
  if(m.t==='del'){const d=DEALS[m.id];if(!d)return;clearTimeout(dealT[m.id]);delete dealT[m.id];delete DEALS[m.id];cacheDeals();if(LIVE)db.collection('crm').doc('_deal_'+m.id).set({deleted:true,_ts:Date.now()}).catch(()=>{});if(LIVE&&d.signTok&&!d.signedAt)db.collection('sign').doc(d.signTok).delete().catch(()=>{});}
  if(m.t==='send')sendLink(m);
  if(m.t==='deposit')depositIn(m.id);
  if(m.t==='job'){const d=DEALS[m.id];if(d&&d.clientId)openJob(d.clientId,d.jobId);}
});
let pendingOpen=null;
function openDealFromHome(id){pendingOpen=id;const f=frameEl();const up=f&&f.dataset.up;setActiveClient('deals');showDealTab('deals');if(up)toFrame({t:'open',id});}
function showDeals(){
  const f=frameEl();if(!f.dataset.up){f.dataset.up=1;f.src='deals.html#in';}
  renderDealBar();
}
function showDealTab(t){dealTab=t;renderDealBar();}
function renderDealBar(){
  const b=document.getElementById('dealBar');if(!b)return;
  b.innerHTML=[['deals','Deals'],['packages','Packages'],['pay','How you get paid'],['import','Bring in old deals']].map(x=>`<button class="btn sm ${dealTab===x[0]?'primary':''}" onclick="showDealTab('${x[0]}')">${x[1]}</button>`).join('');
  frameEl().parentNode.style.display=dealTab==='deals'?'':'none';
  const s=document.getElementById('dealSide');s.style.display=dealTab==='deals'?'none':'';
  if(dealTab==='packages')s.innerHTML=`<div class="card"><h2>Packages</h2><p class="sub">Change it here and every new pitch, contract and invoice uses it. Jobs already booked keep the price they were sold at.</p></div>`+SETUP.packages.map((p,i)=>`<div class="card" style="margin-top:12px">
    <div class="field"><label>Name</label><input id="pk-n-${i}" value="${esc(p.name)}"></div>
    <div class="row"><div class="field"><label>Price ($)</label><input id="pk-p-${i}" type="number" value="${p.price}"></div><div class="field"><label>Up front ($)</label><input id="pk-u-${i}" type="number" value="${p.up}"></div></div>
    <div class="row"><div class="field"><label>Shoot hours</label><input id="pk-h-${i}" type="number" value="${p.hrs}"></div><div class="field"><label>Business days to deliver</label><input id="pk-d-${i}" type="number" value="${p.days||''}" placeholder="Asked on each job"></div></div>
    <div class="field"><label>What the client sees, one per line</label><textarea id="pk-i-${i}" rows="6">${esc(p.items.join('\n'))}</textarea></div>
    <div class="field"><label>What lands in the job, one per line. "3 x Teaser" makes three. "Photos: 12 stills" makes a photo set.</label><textarea id="pk-l-${i}" rows="4">${esc(p.dl.join('\n'))}</textarea></div>
    <button class="btn primary sm" onclick="savePkg(${i})">Save</button> <button class="btn sm danger" onclick="rmPkg(${i})">Remove</button></div>`).join('')+`<button class="btn" style="margin-top:12px" onclick="addPkg()">+ Package</button>`;
  if(dealTab==='pay'){const y=SETUP.pay;s.innerHTML=`<div class="card"><h2>How you get paid</h2><p class="sub">Set once. Every client link shows these under the invoice. Zelle has no fee. Never put bank or card numbers here.</p><div style="margin-top:14px">
    <div class="field"><label>Zelle phone or email</label><input id="py-z" value="${esc(y.zelle)}"></div>
    <div class="field"><label>Venmo username</label><input id="py-v" value="${esc(y.venmo)}" placeholder="@name"></div>
    <div class="field"><label>Pay link (PayPal, Square, Stripe)</label><input id="py-l" value="${esc(y.link)}" placeholder="https://"></div>
    <div class="field"><label>Anything else</label><input id="py-o" value="${esc(y.other)}" placeholder="Apple Pay to 562..."></div>
    <button class="btn primary" onclick="savePay()">Save</button></div></div>`;}
  if(dealTab==='import')s.innerHTML=`<div class="card"><h2>Bring in old deals</h2><p class="sub">Open the old UTS Flow, press Copy all deals, then paste here. Nothing is removed from the old one.</p><div class="field" style="margin-top:12px"><textarea id="imp" rows="6"></textarea></div><button class="btn primary" onclick="importDeals()">Bring them in</button></div>`;
}
function savePkg(i){const p=SETUP.packages[i],g=k=>val('pk-'+k+'-'+i),lines=k=>g(k).split('\n').map(x=>x.trim()).filter(Boolean);
  const price=toNum(g('p')),up=toNum(g('u'));if(!g('n')||!price){toast('Name and price needed','bad');return;}if(up>price){toast('Up front is more than the price','bad');return;}
  Object.assign(p,{name:g('n'),price,up,hrs:toNum(g('h'))||4,days:toNum(g('d')),items:lines('i'),dl:lines('l')});saveSetup();toast('Package saved','good');}
function rmPkg(i){if(!confirm('Remove '+SETUP.packages[i].name+'? Booked jobs keep their copy.'))return;SETUP.packages.splice(i,1);saveSetup();renderDealBar();}
function addPkg(){SETUP.packages.push({id:uid4(),name:'New package',price:0,up:0,hrs:4,days:9,items:[],dl:['1 x Video']});renderDealBar();}
function savePay(){const l=val('py-l');if(l&&!/^https:\/\//i.test(l)){toast('Pay link must start with https://','bad');return;}SETUP.pay={zelle:val('py-z'),venmo:val('py-v').replace(/^@/,''),link:l,other:val('py-o')};saveSetup();toast('Saved','good');}
function importDeals(){let o;try{o=JSON.parse(val('imp'));}catch(e){toast('That did not read. Copy it again','bad');return;}
  const list=Array.isArray(o)?o:(o.deals||[]);let n=0;list.forEach(d=>{if(!d||!/^[\w-]{4,40}$/.test(d.id||'')||DEALS[d.id])return;d.stage=d.stage||{};delete d.jobId;if(d.stage.contract)d.stage.contractsent=true;delete d.stage.contract;saveDeal(d,true);n++;});
  toFrame({t:'init',deals:Object.values(DEALS),packages:SETUP.packages});showDealTab('deals');toast(n+' deal'+(n===1?'':'s')+' brought in',n?'good':'');}

/* ---- one link: sign, invoice, pay ---- */
const newTok=()=>[...crypto.getRandomValues(new Uint8Array(16))].map(x=>x.toString(16).padStart(2,'0')).join('');
const payReady=()=>{const y=SETUP.pay;return !!(y.zelle||y.venmo||y.link||y.other);};
async function sendLink(m){
  const d=DEALS[m.deal.id]||m.deal;DEALS[d.id]=Object.assign(d,m.deal,{});
  if(d.signedAt){toast('Already signed. Start a new deal to change terms','bad');return;}
  if(!payReady()){showDealTab('pay');toast('Add how you get paid first','bad');return;}
  const tok=d.signTok||newTok(),M=dealMoney(d);
  const body={open:true,dealId:d.id,client:d.contract.legalName||d.client,title:m.contract.title,clauses:JSON.stringify(m.contract.clauses),project:d.pkg?d.pkg.name:d.client,items:JSON.stringify(d.pkg?d.pkg.items.concat((d.addons||[]).map(a=>(UTS_ADDONS.find(x=>x[0]===a)||[])[1])):(d.deliverables||[]).map(v=>v.name)),shoot:d.shootDate||'',time:d.shootTime||'',inv:'UTS-'+String(d.created||Date.now()).slice(-6),total:M.total,up:M.up,final:M.final,pay:JSON.stringify(SETUP.pay),createdAt:Date.now(),sigName:'',sigAt:0,paidAt:0,paidVia:''};
  if(LIVE){try{await db.collection('sign').doc(tok).set(body);}catch(e){console.warn(e);toast('Client link is off until the new database rules are on','bad');return;}}
  else lsSet('uts_sign_'+tok,body);
  patchDeal(d,{signTok:tok,sentAt:Date.now()},{pitched:true,contractsent:true,invoice:true,paylink:true});
  const link=new URL('sign.html',location.href).href.split('#')[0]+'#'+tok,first=(body.client||'there').split(' ')[0],em=d.contract.cemail||'',ph=(d.contract.cphone||'').replace(/[^\d+]/g,'');
  const msg=`Hi ${first}, here is everything to lock your shoot${d.shootDate?' on '+longDay(d.shootDate):''}. Sign, see your invoice and pay the ${M.full?'total':'deposit'} of ${usd(M.up)} in one place: ${link}`;
  modal('Client link is ready',`<p class="sub">Contract, invoice and payment on one page. You will see it here the moment they sign.</p><div class="field" style="margin-top:12px"><label>Message</label><textarea id="lk-msg" rows="5">${esc(msg)}</textarea></div>
   <div class="chips"><a class="btn primary" href="sms:${ph}?&body=${encodeURIComponent(msg)}">Text it</a><a class="btn" href="mailto:${encodeURIComponent(em)}?subject=${encodeURIComponent('Your shoot with Under The Sun Studios')}&body=${encodeURIComponent(msg)}">Email it</a><button class="btn" onclick="copyLink()">Copy</button>${LIVE?`<a class="btn" href="${esc(link)}" target="_blank" rel="noopener">See it</a>`:`<button class="btn" onclick="demoSign('${tok}')">See what the client sees</button>`}</div>`,[{t:'Done',cls:'',fn:closeModal}]);
}
function copyLink(){const t=document.getElementById('lk-msg');(navigator.clipboard?navigator.clipboard.writeText(t.value):Promise.reject()).catch(()=>{t.select();document.execCommand('copy');}).then(()=>toast('Copied','good'));}
function applySign(tok,s){
  const d=Object.values(DEALS).find(x=>x.signTok===tok);if(!d||!s)return;
  if(s.sigAt&&!d.signedAt){d.contract=d.contract||{};d.contract.sigClient=s.sigName;d.contract.sigClientDate=longDay(isoOf(new Date(s.sigAt)));patchDeal(d,{signedAt:s.sigAt,contract:d.contract},{signed:true});toast((d.client||'Client')+' signed','good');}
  if(s.paidAt&&!d.paidClaim&&!(d.stage||{}).deposit){patchDeal(d,{paidClaim:{at:s.paidAt,via:s.paidVia||''}});toast((d.client||'Client')+' says the money is sent. Check and confirm','good');}
}
function demoSign(tok){closeModal();const o=document.createElement('div');o.id='demoSign';o.style.cssText='position:fixed;inset:0;z-index:999;background:#000a;display:flex;flex-direction:column;padding:12px';
  o.innerHTML='<button class="btn" style="align-self:flex-end;margin-bottom:8px" onclick="document.getElementById(\'demoSign\').remove()">Close client view</button><iframe id="signFrame" title="Client view" style="flex:1;border:0;border-radius:16px;background:#fff;max-width:760px;width:100%;margin:0 auto"></iframe>';document.body.appendChild(o);const f=o.querySelector('iframe');f.dataset.tok=tok;f.src='sign.html#demo';}
function demoSignMsg(m){const f=document.getElementById('signFrame'),tok=f.dataset.tok,k='uts_sign_'+tok;const s=lsGet(k)||{};
  if(m.t==='ready')f.contentWindow.postMessage({uts:1,t:'doc',doc:s},'*');
  if(m.t==='update'){Object.assign(s,m.data);lsSet(k,s);applySign(tok,s);}}

/* ---- money in ---- */
function logIncome(ref,amt,label,date){const b=loadBiz();if(!amt||b.income.some(r=>r.ref===ref))return false;b.income.push({id:uid4(),ref,date:date||bizToday(),amt,label});saveBiz();return true;}
function saveClient(id,key){
  if(DEMO){save('roster');return;}
  const payload=JSON.stringify(MULTI.data[id][key]),now=Date.now();(tsByClient[id]=tsByClient[id]||{})[key]=now;
  db.collection('crm').doc(id).set({[key]:payload,['_ts_'+key]:now},{merge:true}).catch(e=>{console.warn(e);toast('Did not sync','bad');});
}
function depositIn(id){
  const d=DEALS[id];if(!d)return;if(d.jobId){openJob(d.clientId,d.jobId);return;}
  const M=dealMoney(d);if(!M.total){toast('Pick a package first','bad');return;}
  const paid=(d.stage||{}).deposit;
  modal(paid?'Create the job':'Confirm '+usd(M.up)+' came in',`<p class="sub">${paid?'':'Check your account first. '}This logs the income, makes the client and the job, and sets every 369 date.</p>
   ${d.signedAt||(d.stage||{}).signed?'':'<p style="color:var(--bad);font-weight:700;margin-top:8px">The contract is not signed yet.</p>'}
   <div class="row" style="margin-top:12px"><div class="field"><label>Money came in on</label><input id="dp-on" type="date" value="${d.depositOn||bizToday()}"></div><div class="field"><label>Business days to deliver</label><input id="dp-days" type="number" min="1" value="${dealDays(d)||''}"></div></div>
   <div class="row"><div class="field"><label>Shoot date</label><input id="dp-date" type="date" value="${d.shootDate||''}"></div><div class="field"><label>Start</label><input id="dp-time" type="time" value="${d.shootTime||'10:00'}"></div></div>`,
   [{t:'Cancel',cls:'',fn:closeModal},{t:paid?'Create job':'Confirm and create job',cls:'primary',fn:()=>{
     const date=val('dp-date'),days=+val('dp-days');if(!date||!days){toast('Shoot date and delivery days needed','bad');return;}
     const on=val('dp-on')||bizToday();d.shootDate=date;d.shootTime=val('dp-time')||'10:00';d.days=days;
     closeModal();logIncome(d.id+':up',M.up,(d.client||'Client')+': '+(M.full?'paid in full':'deposit')+(d.pkg?', '+d.pkg.name:''),on);
     const j=createJob(d,M,on);patchDeal(d,{shootDate:date,shootTime:d.shootTime,days,depositOn:on,clientId:j.cid,jobId:j.pid,converted:true,paidClaim:null},{signed:!!d.signedAt||!!(d.stage||{}).signed,deposit:true,job:true});
     if(LIVE&&d.signTok)db.collection('sign').doc(d.signTok).update({open:false}).catch(()=>{});
     openJob(j.cid,j.pid);toast('Job created. Every date is set','good');}}]);
}
function jobVideos(dl,extraCut){const out=[];(dl||[]).forEach(line=>{const ph=line.match(/^photos?\s*:\s*(.+)$/i);if(ph){out.push({id:uid4(),name:'Photos: '+ph[1],kind:'photos',stage:0,frame:''});return;}
  const m=line.match(/^(\d+)\s*x\s+(.+)$/i),n=Math.min(60,m?+m[1]:1)+((extraCut&&/cutdown/i.test(line))?1:0),nm=m?m[2]:line;for(let i=1;i<=n;i++)out.push({id:uid4(),name:n>1?nm+' '+i:nm,kind:'video',stage:0,frame:''});});return out;}
function createJob(d,M,on){
  const em=(d.contract.cemail||'').trim().toLowerCase(),nm=(d.client||d.contract.legalName||'Client').trim();
  let c=MULTI.roster.find(r=>(em&&(r.email||'').toLowerCase()===em)||(!em||!r.email)&&r.name.trim().toLowerCase()===nm.toLowerCase());
  if(!c){const id=uid4(),color=['#6366f1','#0ea5a4','#e0567a','#3b82f6','#8b5cf6','#16a34a'][MULTI.roster.length%6];c={id,name:nm,color,email:em};MULTI.roster.push(c);
    MULTI.data[id]=blankClient();Object.assign(MULTI.data[id].settings,{clientName:nm,clientEmail:em,studioEmail:'cody@utsmedia.agency',color});
    if(LIVE){const p={clientEmail:em,clientName:nm,color};KEYS.forEach(k=>{p[k]=JSON.stringify(MULTI.data[id][k]);p['_ts_'+k]=Date.now();});db.collection('crm').doc(id).set(p,{merge:true}).then(()=>subscribeDoc(id)).catch(e=>{console.warn(e);toast('Client did not sync','bad');});}
    else save('roster');}
  const ad=d.addons||[],p={id:uid4(),dealId:d.id,title:d.pkg?d.pkg.name:(d.cover&&d.cover.title)||'Shoot',price:M.total,date:d.shootDate,time:d.shootTime,dur:((d.pkg&&d.pkg.hrs)||+d.shootLength||4)+(ad.includes('hrs')?2:0),notes:[d.concept,(d.location||{}).name].filter(Boolean).join('\n'),stage:0,
    videos:d.pkg?jobVideos(d.pkg.dl,ad.includes('cut')):(d.deliverables||[]).map(v=>({id:uid4(),name:v.name,kind:/photo|still/i.test(v.name)?'photos':'video',stage:0,frame:''})),supplies:[],links:[],createdAt:Date.now(),
    days:d.days,bookedOn:on,log:{},money:{total:M.total,up:M.up,final:M.final,upPaid:on,finalPaid:M.final?'':on},pkg:d.pkg?{id:d.pkg.id,name:d.pkg.name,price:d.pkg.price}:null,addons:ad.slice()};
  MULTI.data[c.id].projects.unshift(p);saveClient(c.id,'projects');return {cid:c.id,pid:p.id};
}
function openJob(cid,pid){if(!MULTI.data[cid]){toast('That client was removed','bad');return;}projExpand.add(pid);curTab='projects';setActiveClient(cid);go('projects');}

/* ---- 369 steps on each job ---- */
const jobOf=(cid,pid)=>((MULTI.data[cid]||{}).projects||[]).find(p=>p.id===pid);
function tick369(pid,k){const p=state.projects.find(x=>x.id===pid);if(!p||!isOwner())return;const s=steps369(p).find(x=>x.k===k);if(!s||s.auto)return;if(s.locked){toast('Finish the gate before it first','bad');renderProjects();return;}
  p.log=p.log||{};if(p.log[k])delete p.log[k];else p.log[k]=Date.now();save('projects');renderAll();}
function finalIn(pid){const p=state.projects.find(x=>x.id===pid);if(!p||!p.money||p.money.finalPaid)return;
  if(!confirm('Confirm '+usd(p.money.final)+' came in? This logs the income and opens Gate 9.'))return;
  p.money.finalPaid=bizToday();logIncome(p.id+':final',p.money.final,(clientMeta(activeClient)||{}).name+': final, '+p.title);save('projects');renderAll();toast('Final payment logged','good');}
function invite369(p){const st=new Date(p.date+'T'+(p.time||'10:00')),en=new Date(+st+(p.dur||4)*36e5),f=x=>x.toISOString().replace(/[-:]/g,'').split('.')[0]+'Z';
  return 'https://calendar.google.com/calendar/render?action=TEMPLATE&text='+encodeURIComponent('UTS shoot: '+p.title)+'&dates='+f(st)+'/'+f(en)+'&details='+encodeURIComponent(p.notes||'')+(state.settings.clientEmail?'&add='+encodeURIComponent(state.settings.clientEmail):'');}
function html369(p){
  if(!isOwner())return '';
  if(!p.log)return `<button class="btn sm" style="margin-top:10px" onclick="put369('${p.id}')">Put this shoot on 369 dates</button>`;
  const t=isoOf(new Date()),m=p.money||{};
  return `<div class="sup-head">369 steps</div><div class="steps369">${steps369(p).map(s=>{const late=!s.done&&s.d<t;return `<div class="s369 ${s.done?'done':''} ${s.locked?'lock':''} ${s.gate?'gate':''}">
   ${s.pay&&!s.done?`<button class="btn sm primary" onclick="finalIn('${p.id}')">Money in</button>`:`<input type="checkbox" aria-label="${esc(s.l)}" ${s.done?'checked':''} ${s.auto||s.locked?'disabled':''} onchange="tick369('${p.id}','${s.k}')">`}
   <span class="sp"><b>${esc(s.l)}</b><small>${esc(s.w)}${s.locked?'. Locked until the gate above is done':''}</small></span><span class="${late?'late':''}">${niceDay(s.d)}</span></div>`;}).join('')}</div>
   <div class="chips" style="margin-top:10px"><a class="btn sm" target="_blank" rel="noopener" href="${esc(invite369(p))}">Send calendar invite</a>${m.final&&!m.finalPaid?`<a class="btn sm" href="mailto:${encodeURIComponent(state.settings.clientEmail||'')}?subject=${encodeURIComponent('Final invoice, Under The Sun Studios')}&body=${encodeURIComponent('Hi '+(state.settings.clientName||'').split(' ')[0]+', your files are ready to go. The final balance is '+usd(m.final)+'. '+payLine()+' Thank you!')}">Send final invoice</a>`:''}</div>`;
}
function payLine(){const y=(SETUP||{}).pay||{};return [y.zelle&&'Zelle: '+y.zelle+'.',y.venmo&&'Venmo: https://venmo.com/u/'+y.venmo+' .',y.link&&'Pay here: '+y.link+' .',y.other&&y.other+'.'].filter(Boolean).join(' ');}
function put369(pid){const p=state.projects.find(x=>x.id===pid);if(!p)return;
  modal('Put on 369 dates',`<p class="sub">For shoots you already booked. This does not log any income.</p><div class="row" style="margin-top:12px"><div class="field"><label>Business days to deliver</label><input id="p3-d" type="number" min="1" value="9"></div>
   <div class="field"><label>Paid so far</label><select id="p3-m"><option value="full">All of it</option><option value="up">The deposit</option><option value="none">Nothing yet</option></select></div></div><div class="field"><label>Still owed ($), if any</label><input id="p3-f" type="number" value="0"></div>`,
   [{t:'Cancel',cls:'',fn:closeModal},{t:'Set the dates',cls:'primary',fn:()=>{const how=val('p3-m'),owed=how==='full'?0:(toNum(val('p3-f'))||(how==='none'?p.price:0));if(how==='up'&&!owed){toast('How much is still owed?','bad');return;}
     p.days=+val('p3-d')||9;p.log={};p.money={total:p.price||0,up:Math.max(0,(p.price||0)-owed),final:owed,upPaid:how==='none'?'':bizToday(),finalPaid:owed?'':bizToday()};save('projects');closeModal();renderAll();}}]);}
/* deliveries wait for the final payment */
function deliverBlocked(v){const r=findDeliv(v);return !!(isOwner()&&r&&r.p.money&&r.p.money.final&&!r.p.money.finalPaid);}

/* ---- Do next: every deal and job, one list ---- */
function doNext(){
  const t=isoOf(new Date()),a=[];
  Object.values(DEALS).forEach(d=>{const s=d.stage||{};if(d.jobId)return;const go=`openDealFromHome('${esc(d.id)}')`,n=d.client||d.name||'New deal';
    if(d.paidClaim)a.push([0,n,'Says the money is sent. Check and confirm',t,go]);
    else if(s.deposit)a.push([0,n,'Paid. Create the job',t,go]);
    else if(d.signedAt||s.signed)a.push([1,n,'Signed. Waiting on '+usd(dealMoney(d).up),isoOf(new Date(d.signedAt||Date.now())),go]);
    else if(d.sentAt)a.push([2,n,'Link sent, not signed. Follow up',isoOf(new Date(d.sentAt+2*864e5)),go]);
    else a.push([3,n,s.pitched?'Pitch sent. Get a yes, then send the link':d.pkg?'Send the pitch':'Pick a package and pitch',isoOf(new Date((d.created||Date.now())+864e5)),go]);});
  MULTI.roster.forEach(c=>((MULTI.data[c.id]||{}).projects||[]).forEach(p=>{if(!p.log||!p.date)return;const s=nextStep(p);if(s)a.push([s.d<t?0:2,c.name,s.l+'. '+s.w,s.d,`openJob('${c.id}','${p.id}')`]);}));
  return a.sort((x,y)=>x[0]-y[0]||x[3].localeCompare(y[3]));
}
function doNextHtml(){const L=doNext(),t=isoOf(new Date()),owed=MULTI.roster.reduce((s,c)=>s+((MULTI.data[c.id]||{}).projects||[]).reduce((q,p)=>q+((p.money&&p.money.final&&!p.money.finalPaid)?p.money.final:0)+((p.money&&!p.money.upPaid)?p.money.up:0),0),0);
  return `<div class="card" style="margin-bottom:16px"><div class="sec-head"><h2>Do next</h2><div class="sp"></div><b>${owed?usd(owed)+' still owed to you':''}</b></div>${L.length?L.slice(0,12).map(x=>`<button class="dn-row" onclick="${x[4]}"><span class="sp"><b>${esc(x[1])}</b><small>${esc(x[2])}</small></span><span class="${x[3]<t?'late':''}">${x[3]===t?'Today':niceDay(x[3])}</span></button>`).join(''):emptyBox('','Nothing waiting. Start a deal.')}<div class="chips" style="margin-top:12px"><button class="btn primary" onclick="newLead()">+ New lead</button><button class="btn" onclick="setActiveClient('deals')">All deals</button></div></div>`;}
function newLead(){modal('New lead',`<p class="sub">Catch it now, fill the rest later. It lands in Deals as the first step.</p>
  <div class="field"><label>Name</label><input id="ld-n" placeholder="Person or brand"></div>
  <div class="field"><label>Where from</label><select id="ld-s">${['','Recurring client','DM','Email','Phone (past client)','Referral','Walk-up','Other'].map(o=>`<option value="${o}">${o||'Lead source'}</option>`).join('')}</select></div>
  <div class="field"><label>Phone or email (optional)</label><input id="ld-c" placeholder="so you can follow up"></div>
  <div class="field"><label>Note (optional)</label><textarea id="ld-note" placeholder="what they want"></textarea></div>`,
  [{t:'Cancel',cls:'',fn:closeModal},{t:'Add lead',cls:'primary',fn:()=>{const nm=val('ld-n');if(!nm){toast('Name needed','bad');return;}
    const c=val('ld-c'),isEmail=/@/.test(c),id=uid4(),d={id,name:nm,client:nm,source:val('ld-s'),created:Date.now(),stage:{},contract:{cemail:isEmail?c:'',cphone:isEmail?'':c},cover:{title:nm},concept:val('ld-note'),deliverables:[],addons:[]};
    saveDeal(d,true);closeModal();toast('Lead added','good');openDealFromHome(id);}}]);}
function chips369(iso,projects){if(!isOwner())return '';let h='';projects.forEach(p=>{if(p.log&&p.date)steps369(p).forEach(s=>{if(s.d===iso&&!s.done&&s.k!=='shoot')h+=`<div class="ev note" title="${esc(p.title)}: ${esc(s.l)}">${esc(s.l)}</div>`;});});return h;}
