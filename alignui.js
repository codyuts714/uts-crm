/* ===== UNIVERSAL ALIGNMENT tab (uses window.UTS_ALIGN + CRM globals) ===== */
var ALIGN=null, alignSubbed=false;
function alignLSKey(){return 'utscrm_'+(typeof uid!=='undefined'&&uid?uid:'demo')+'_align';}
function alignDefault(){return {rules:JSON.parse(JSON.stringify(UTS_ALIGN.DEFAULT_RULES)),checkins:{},forecasts:{},cfg:{incomeTarget:1000}};}
function loadAlign(){
  if(ALIGN)return ALIGN;
  try{var v=localStorage.getItem(alignLSKey());if(v)ALIGN=JSON.parse(v);}catch(e){}
  if(!ALIGN)ALIGN=alignDefault();
  ALIGN.checkins=ALIGN.checkins||{};ALIGN.forecasts=ALIGN.forecasts||{};ALIGN.cfg=ALIGN.cfg||{incomeTarget:1000};ALIGN.rules=ALIGN.rules||JSON.parse(JSON.stringify(UTS_ALIGN.DEFAULT_RULES));
  if(typeof LIVE!=='undefined'&&LIVE&&db&&!alignSubbed){alignSubbed=true;
    try{db.collection('crm').doc('_align').onSnapshot(function(doc){var d=doc.data();if(!d||!d.align)return;try{var r=JSON.parse(d.align),rt=d._ts||0,lt=+(localStorage.getItem(alignLSKey()+'_ts')||0);if(rt>=lt){ALIGN=r;ALIGN.checkins=ALIGN.checkins||{};ALIGN.forecasts=ALIGN.forecasts||{};ALIGN.cfg=ALIGN.cfg||{incomeTarget:1000};localStorage.setItem(alignLSKey(),JSON.stringify(ALIGN));localStorage.setItem(alignLSKey()+'_ts',rt);if(activeClient==='align')renderAlign();}}catch(e){}},function(e){});}catch(e){}}
  return ALIGN;
}
function saveAlign(){var now=Date.now();try{localStorage.setItem(alignLSKey(),JSON.stringify(ALIGN));localStorage.setItem(alignLSKey()+'_ts',now);}catch(e){}
  if(typeof LIVE!=='undefined'&&LIVE&&db){try{db.collection('crm').doc('_align').set({align:JSON.stringify(ALIGN),_ts:now},{merge:true}).catch(function(){});}catch(e){}}}
function bizDay(d){d=d||new Date();var x=new Date(d);if(x.getHours()<6)x.setDate(x.getDate()-1);x.setHours(12,0,0,0);return x;}
function scheduleAlignRollover(){var now=new Date(),nx=new Date(now);nx.setHours(6,0,0,0);if(nx<=now)nx.setDate(nx.getDate()+1);setTimeout(function(){if(activeClient==='align')renderAlign();scheduleAlignRollover();},Math.min(nx-now,2147483647));}
function aDate(key){var p=key.split('-');return new Date(+p[0],p[1]-1,+p[2],20,0,0);} // noon-ish PT -> 20:00 UTC
function alignIncome(key){var b=loadBiz();return (b.income||[]).filter(function(r){return r.date===key;}).reduce(function(s,r){return s+(+r.amt||0);},0);}
function alignExec(key){ // execution: business daily % blended with "did I follow recs"
  var b=loadBiz();var done=b.done&&b.done[key];if(!done)return null;var st=(typeof bizStats==='function')?bizStats(key).pct:null;var ci=ALIGN.checkins[key];var fol=ci&&ci.followed!=null?(ci.followed?100:0):null;
  if(st==null&&fol==null)return null;return Math.round(fol==null?st:(st==null?fol:(st*0.6+fol*0.4)));}
function alignEnergy(key){var c=ALIGN.checkins[key];if(!c||c.energy==null)return null;var v=[c.energy,c.focus,c.creativity,c.confidence].filter(function(x){return x!=null;});if(!v.length)return null;return Math.round(v.reduce(function(a,b){return a+b;},0)/v.length*10);}
function alignBizNorm(key){var inc=alignIncome(key);if(inc<=0)return null;return Math.min(100,Math.round(inc/(ALIGN.cfg.incomeTarget||1000)*100));}
// save today's forecast ONCE, timestamped, so a prediction is never rewritten after the fact
function alignTodayForecast(){var bd=bizDay();var k=UTS_ALIGN.isoDay(bd);var s=UTS_ALIGN.scoreDay(bd,ALIGN.rules);if(!ALIGN.forecasts[k]){ALIGN.forecasts[k]={overall:s.overall,at:Date.now()};saveAlign();}return s;}
var alignRange=30, alignLines={plan:true,biz:true,exec:true,energy:true};
var WEEKDEF=['Review, planning, recovery','Pipeline & outreach','Sales & meetings','Production & fulfillment','Business development & closing','Visibility, finances, follow-ups','Creative development']; // Sun..Sat
var ACTION={leadgen:'Source new leads',coldoutreach:'Send cold outreach',warmfollowups:'Follow up warm leads',salescalls:'Book discovery calls',meetings:'Hold client meetings',pitching:'Send pitches',negotiations:'Push proposals to close',closing:'Close a contract',revenue:'Collect on open invoices',creative:'Block creative direction',photography:'Shoot / capture',editing:'Clear edits',social:'Publish posts',personalbranding:'Post 1 proof / result',networking:'Reach new connections',partnerships:'Advance a partnership',financial:'Run the money review',systems:'Fix 1 system or template',product:'Build the product block',strategy:'Plan long-term',rest:'Recover, lighter day'};
function bestDay(cats){var best=null;var base=bizDay();for(var i=0;i<7;i++){var d=new Date(base);d.setDate(base.getDate()+i);var s=UTS_ALIGN.scoreDay(d,ALIGN.rules);var v=cats.reduce(function(a,c){return a+s.scores[c];},0)/cats.length;if(!best||v>best.v)best={v:Math.round(v),day:d.toLocaleDateString('en-US',{weekday:'long'}),date:UTS_ALIGN.isoDay(d)};}return best;}
function sparkPath(vals,x0,y0,w,h,min,max){var pts=[],n=vals.length;vals.forEach(function(v,i){if(v==null){pts.push(null);return;}var x=x0+(n<2?0:i/(n-1)*w),y=y0+h-(v-min)/(max-min)*h;pts.push([x,y]);});
  var segs=[],cur=[];pts.forEach(function(p){if(p){cur.push(p.map(function(z){return z.toFixed(1);}).join(','));}else{if(cur.length){segs.push(cur);cur=[];}}});if(cur.length)segs.push(cur);
  return segs.map(function(s){return 'M'+s.join(' L');}).join(' ');}
function alignChart(){
  var days=[],t=bizDay();for(var i=alignRange-1;i>=0;i--){var d=new Date(t);d.setDate(t.getDate()-i);days.push(UTS_ALIGN.isoDay(d));}
  var plan=days.map(function(k){var f=ALIGN.forecasts[k];return f?f.overall:UTS_ALIGN.scoreDay(aDate(k),ALIGN.rules).overall;});
  var biz=days.map(alignBizNorm),exec=days.map(alignExec),energy=days.map(alignEnergy);
  var W=640,H=180,x0=8,y0=8,w=W-16,h=H-30;
  var grid='';[0,25,50,75,100].forEach(function(g){var y=y0+h-g/100*h;grid+='<line x1="'+x0+'" y1="'+y+'" x2="'+(x0+w)+'" y2="'+y+'" stroke="var(--line)" stroke-width="1"/><text x="'+(x0+w+2)+'" y="'+(y+3)+'" font-size="9" fill="var(--faint)">'+g+'</text>';});
  var L=[['plan','#e0a400',plan],['biz','#16a34a',biz],['exec','#ffffff',exec],['energy','#8b5cf6',energy]];
  var lines=L.map(function(x){if(!alignLines[x[0]])return '';return '<path d="'+sparkPath(x[2],x0,y0,w,h,0,100)+'" fill="none" stroke="'+x[1]+'" stroke-width="2" stroke-linejoin="round"/>';}).join('');
  var dots=L.map(function(x){if(!alignLines[x[0]])return '';var n=x[2].length;return x[2].map(function(v,i){if(v==null)return '';var cx=x0+(n<2?0:i/(n-1)*w),cy=y0+h-v/100*h;return '<circle cx="'+cx.toFixed(1)+'" cy="'+cy.toFixed(1)+'" r="1.6" fill="'+x[1]+'"/>';}).join('');}).join('');
  return '<svg viewBox="0 0 '+W+' '+H+'" style="width:100%;height:auto;background:#141210;border-radius:12px">'+grid+lines+dots+'</svg>';
}
// honest pattern check: planetary(lagged) vs business, needs enough paired days
function pearson(a,b){var n=a.length;if(n<3)return null;var ma=a.reduce(function(s,x){return s+x;},0)/n,mb=b.reduce(function(s,x){return s+x;},0)/n;var num=0,da=0,dbb=0;for(var i=0;i<n;i++){num+=(a[i]-ma)*(b[i]-mb);da+=(a[i]-ma)*(a[i]-ma);dbb+=(b[i]-mb)*(b[i]-mb);}if(da===0||dbb===0)return null;return num/Math.sqrt(da*dbb);}
function alignPattern(){
  var keys=Object.keys(ALIGN.forecasts).sort();var rows=[];
  [0,1,3,7].forEach(function(lag){var P=[],B=[];keys.forEach(function(k){var bk=new Date(aDate(k));bk.setDate(bk.getDate()+lag);var bkey=UTS_ALIGN.isoDay(bk);var bv=alignBizNorm(bkey);if(bv!=null){P.push(ALIGN.forecasts[k].overall);B.push(bv);}});
    var n=P.length,r=pearson(P,B);var label;
    if(n<14)label='Insufficient data';else if(r==null)label='Insufficient data';else if(Math.abs(r)<0.2)label='No meaningful correlation';else label=(r>0?'Emerging positive':'Emerging negative')+' correlation';
    rows.push('<tr><td>'+(lag===0?'Same day':lag+'-day delay')+'</td><td>'+n+' paired days</td><td>'+(n>=14&&r!=null?r.toFixed(2):'—')+'</td><td>'+label+'</td></tr>');});
  return '<table style="width:100%;border-collapse:collapse;font-size:13px"><tr style="color:var(--muted);text-align:left"><th>Lag</th><th>Sample</th><th>r</th><th>Finding</th></tr>'+rows.join('')+'</table>'
    +'<p style="font-size:12px;color:var(--faint);margin-top:8px">Correlation is not cause. A finding needs 14+ paired days before it shows anything, and even then it only means the two lines moved together, not that the planets moved the business. This fills in as you log days.</p>';
}
function alignCheckin(){var k=UTS_ALIGN.isoDay(new Date());var c=loadAlign().checkins[k]||{};
  modal('Daily check-in',''+
    '<p class="sub">Under a minute. Your business numbers pull in automatically.</p>'+
    ['energy','focus','creativity','confidence','stress'].map(function(f){return '<div class="field"><label>'+f[0].toUpperCase()+f.slice(1)+' (1-10)</label><input id="ci-'+f+'" type="number" min="1" max="10" value="'+(c[f]!=null?c[f]:'')+'"></div>';}).join('')+
    '<div class="field"><label>Sleep (hours)</label><input id="ci-sleep" type="number" step="0.5" value="'+(c.sleep!=null?c.sleep:'')+'"></div>'+
    '<div class="field"><label>Did you follow today\'s recommendations?</label><select id="ci-followed"><option value="">—</option><option value="1"'+(c.followed===true?' selected':'')+'>Yes</option><option value="0"'+(c.followed===false?' selected':'')+'>No</option></select></div>'+
    '<div class="field"><label>What unexpectedly happened / opportunities / notes</label><textarea id="ci-notes">'+esc(c.notes||'')+'</textarea></div>',
    [{t:'Cancel',cls:'',fn:closeModal},{t:'Save check-in',cls:'primary',fn:function(){var o={};['energy','focus','creativity','confidence','stress','sleep'].forEach(function(f){var v=val('ci-'+f);o[f]=v===''?null:+v;});var fv=val('ci-followed');o.followed=fv===''?null:fv==='1';o.notes=val('ci-notes');o.income=alignIncome(k);o.at=Date.now();ALIGN.checkins[k]=o;saveAlign();closeModal();renderAlign();toast('Check-in saved','good');}}]);}
function alignLine(k){alignLines[k]=!alignLines[k];renderAlign();}
function alignSetRange(n){alignRange=n;renderAlign();}
function renderAlign(){
  var el=document.getElementById('alignBody');if(!el)return;if(!window.UTS_ALIGN){el.innerHTML='<div class="card"><p class="sub">The astronomy engine did not load. Check your connection and reopen.</p></div>';return;}
  var A=loadAlign();if(!window._alignRoll){window._alignRoll=1;scheduleAlignRollover();}var bday=bizDay();var s=alignTodayForecast();var now=new Date();var dow=bday.getDay();
  var top=UTS_ALIGN.CATS.map(function(c){return [c,s.scores[c]];}).sort(function(a,b){return b[1]-a[1];});
  var pos=UTS_ALIGN.positions(now),m=UTS_ALIGN.moon(now);
  var band=function(v){return v>=65?'#16a34a':v>=45?'#e0a400':'#b3261e';};
  var dot=function(v){return v>=65?'\uD83D\uDFE2':v>=45?'\uD83D\uDFE1':'\uD83D\uDD34';};
  var h='';
  h+='<div class="card" style="margin-bottom:14px"><div style="display:flex;flex-wrap:wrap;gap:14px;align-items:center;justify-content:space-between"><div><div style="font-size:11px;text-transform:uppercase;letter-spacing:.08em;color:var(--muted)">Today, '+bday.toLocaleDateString("en-US",{weekday:"long",month:"long",day:"numeric"})+'</div><div style="font-size:44px;font-weight:800;line-height:1;color:'+band(s.overall)+'">'+s.overall+'<span style="font-size:15px;color:var(--muted);font-weight:600"> / 100 alignment</span></div><div style="font-size:12px;color:var(--faint)">Symbolic favorability, not odds of success. '+WEEKDEF[dow]+' day. Rolls to the next day at 6:00 AM.</div></div><button class="btn primary" onclick="alignCheckin()">Daily check-in</button></div></div>';
  // 7-day forecast strip across the top
  h+='<div class="card" style="margin-bottom:14px"><b style="font-size:16px">7-day forecast</b><div style="display:flex;gap:8px;overflow-x:auto;margin-top:10px;padding-bottom:4px">';
  for(var i=0;i<7;i++){var fd=new Date(bday);fd.setDate(bday.getDate()+i);var fs=UTS_ALIGN.scoreDay(fd,A.rules);var ft=UTS_ALIGN.CATS.map(function(c){return [c,fs.scores[c]];}).sort(function(a,b){return b[1]-a[1];});
    h+='<div style="flex:0 0 118px;border:1px solid var(--line);border-radius:12px;padding:10px 8px;text-align:center">'+
      '<div style="font-size:12px;color:var(--muted);font-weight:700">'+(i===0?'Today':fd.toLocaleDateString("en-US",{weekday:"short"})+" "+fd.getDate())+'</div>'+
      '<div style="font-size:30px;font-weight:800;line-height:1.1;color:'+band(fs.overall)+'">'+fs.overall+'</div>'+
      '<div style="font-size:12px;font-weight:700;margin-top:2px">'+UTS_ALIGN.CATLABEL[ft[0][0]]+'</div>'+
      '<div style="font-size:11px;color:var(--muted);line-height:1.25;margin-top:2px">'+(ACTION[ft[0][0]]||"")+'</div></div>';}
  h+='</div><div style="font-size:12px;color:var(--faint);margin-top:6px">Each day\'s top focus. Full actions per day are lower down.</div></div>';
  // today actions
  h+='<div class="card" style="margin-bottom:14px"><b style="font-size:16px">Today\'s focus</b><div style="margin-top:10px">'+top.slice(0,3).map(function(x,i){return '<div style="display:flex;gap:10px;align-items:baseline;padding:7px 0;border-top:1px solid var(--line)"><b style="color:'+band(x[1])+';min-width:34px">'+x[1]+'</b><span><b>'+UTS_ALIGN.CATLABEL[x[0]]+'</b><br><span style="font-size:13px;color:var(--muted)">'+(ACTION[x[0]]||'')+(s.why[x[0]]&&s.why[x[0]].length?' · '+s.why[x[0]][0]:'')+'</span></span></div>';}).join('')+'</div>';
  h+='<div style="font-size:12px;color:var(--faint);margin-top:10px">Lowest today: '+top.slice(-2).map(function(x){return UTS_ALIGN.CATLABEL[x[0]]+' ('+x[1]+')';}).join(', ')+'. Deadlines, paid work and real leads always come first, whatever the score.</div></div>';
  // today by life area (color-coded recommendations)
  var AREAS=[['Business',['leadgen','pitching','closing','salescalls']],['Finances',['financial','revenue']],['Home & space',['rest','creative']],['Relationships',['partnerships','meetings','warmfollowups']],['Personal growth',['strategy','systems','personalbranding']]];
  h+='<div class="card" style="margin-bottom:14px"><b style="font-size:16px">Today by area</b><div style="display:grid;grid-template-columns:repeat(2,1fr);gap:8px;margin-top:10px;font-size:13px">'+AREAS.map(function(a){var v=Math.round(a[1].reduce(function(ss,c){return ss+s.scores[c];},0)/a[1].length);return '<div style="display:flex;justify-content:space-between;border:1px solid var(--line);border-radius:10px;padding:8px 10px"><span>'+dot(v)+' '+a[0]+'</span><b style="color:'+band(v)+'">'+v+'</b></div>';}).join('')+'</div><div style="font-size:12px;color:var(--faint);margin-top:8px">\uD83D\uDFE2 favorable \u00b7 \uD83D\uDFE1 mixed \u00b7 \uD83D\uDD34 challenging. Symbolic timing, not odds of success.</div></div>';
  // next 7 days, day by day
  h+='<div class="card" style="margin-bottom:14px"><b style="font-size:16px">Next 7 days</b><div style="font-size:12px;color:var(--faint);margin-bottom:4px">What each day leans toward. Your fixed week still runs underneath it.</div>';
  for(var i=0;i<7;i++){var dd=new Date(bday);dd.setDate(bday.getDate()+i);var ds=UTS_ALIGN.scoreDay(dd,A.rules);var dtop=UTS_ALIGN.CATS.map(function(c){return [c,ds.scores[c]];}).sort(function(a,b){return b[1]-a[1];});
    var lab=(i===0?'Today':i===1?'Tomorrow':dd.toLocaleDateString('en-US',{weekday:'long'}))+', '+dd.toLocaleDateString('en-US',{month:'short',day:'numeric'});
    h+='<div style="border-top:1px solid var(--line);padding:10px 0"><div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px"><b>'+lab+'</b><span style="font-weight:800;color:'+band(ds.overall)+'">'+ds.overall+'</span></div>'+
      '<div style="font-size:12px;color:var(--muted);margin:2px 0 6px">'+WEEKDEF[dd.getDay()]+' · lean: '+UTS_ALIGN.CATLABEL[dtop[0][0]]+', '+UTS_ALIGN.CATLABEL[dtop[1][0]]+'</div>'+
      '<div style="font-size:13px">'+dtop.slice(0,3).map(function(x){return '<div style="display:flex;gap:8px;padding:2px 0"><span style="color:'+band(x[1])+';min-width:26px;font-weight:700">'+x[1]+'</span><span>'+(ACTION[x[0]]||UTS_ALIGN.CATLABEL[x[0]])+'</span></div>';}).join('')+'</div></div>';}
  h+='</div>';
  // best days this week
  h+='<div class="card" style="margin-bottom:14px"><b style="font-size:16px">Best days this week</b><div style="display:grid;grid-template-columns:repeat(2,1fr);gap:8px;margin-top:10px;font-size:13px">'+
    [['Outreach',['coldoutreach','warmfollowups']],['Meetings',['meetings','salescalls']],['Closing',['closing','negotiations']],['Content',['creative','photography','social']],['Publishing',['social','personalbranding']],['Money / admin',['financial','systems']],['Strategy',['strategy','pitching']],['Recovery',['rest']]].map(function(x){var b=bestDay(x[1]);return '<div style="display:flex;justify-content:space-between;border:1px solid var(--line);border-radius:10px;padding:8px 10px"><span>'+x[0]+'</span><b>'+b.day+' <span style="color:'+band(b.v)+'">'+b.v+'</span></b></div>';}).join('')+'</div></div>';
  // upcoming favorable periods (next 30 days, real transits)
  var up=UTS_ALIGN.upcoming(30,A.rules);
  h+='<div class="card" style="margin-bottom:14px"><b style="font-size:16px">Upcoming favorable periods</b><div style="font-size:12px;color:var(--faint);margin:2px 0 10px">Best-aligned days in the next 30, from verified transits to your chart.</div>'+
    '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px">'+up.top.map(function(d){return '<div style="border:1px solid var(--line);border-radius:10px;padding:8px 10px;text-align:center;min-width:92px"><div style="font-size:12px;color:var(--muted);font-weight:700">'+d.label+'</div><div style="font-size:24px;font-weight:800;color:'+band(d.overall)+'">'+d.overall+'</div></div>';}).join('')+'</div>'+
    '<div style="display:grid;grid-template-columns:repeat(2,1fr);gap:8px;font-size:13px">'+up.domains.map(function(g){return '<div style="display:flex;justify-content:space-between;border:1px solid var(--line);border-radius:10px;padding:8px 10px"><span>'+g.name+'</span><b>'+g.best.label+' <span style="color:'+band(g.best.v)+'">'+g.best.v+'</span></b></div>';}).join('')+'</div></div>';
  // history chart
  h+='<div class="card" style="margin-bottom:14px"><div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px"><b style="font-size:16px">History</b><div style="display:flex;gap:4px">'+[7,30,90].map(function(n){return '<button class="btn sm '+(alignRange===n?'primary':'')+'" onclick="alignSetRange('+n+')">'+n+'d</button>';}).join('')+'</div></div>'+
    '<div style="display:flex;flex-wrap:wrap;gap:12px;margin:10px 0;font-size:12px">'+[['plan','Planetary','#e0a400'],['biz','Business','#16a34a'],['exec','Execution','#ffffff'],['energy','Energy','#8b5cf6']].map(function(x){return '<label style="display:flex;align-items:center;gap:5px;cursor:pointer;opacity:'+(alignLines[x[0]]?1:.4)+'" onclick="alignLine(\''+x[0]+'\')"><span style="width:14px;height:3px;background:'+x[2]+';display:inline-block"></span>'+x[1]+'</label>';}).join('')+'</div>'+
    alignChart()+'<p style="font-size:12px;color:var(--faint);margin-top:8px">Planetary is computed before each day from fixed rules. Business is your logged income, normalized to a $'+(A.cfg.incomeTarget)+'/day target. Execution is your daily business done %. Energy is your check-in. Missing days are left as gaps, never zeroed.</p></div>';
  // pattern
  h+='<div class="card" style="margin-bottom:14px"><b style="font-size:16px">Pattern check</b><p class="sub" style="margin:4px 0 10px">Does the planetary line actually move with your business? Answered honestly as the days add up.</p>'+alignPattern()+'</div>';
  // positions + natal
  h+='<div class="card" style="margin-bottom:14px"><b style="font-size:16px">Sky right now</b><div style="font-size:13px;color:var(--muted);margin:4px 0 8px">Moon: '+m.name+' in '+m.sign+'</div><div style="display:grid;grid-template-columns:repeat(2,1fr);gap:4px 16px;font-size:13px">'+pos.map(function(p){return '<div style="display:flex;justify-content:space-between;border-bottom:1px solid var(--line);padding:4px 0"><span>'+p.body+(p.retro?' <span style="color:var(--bad)">Rx</span>':'')+'</span><span>'+p.sign+' '+p.deg+'° · H'+p.house+'</span></div>';}).join('')+'</div>'+
    '<details style="margin-top:10px"><summary style="cursor:pointer;font-size:13px;color:var(--muted)">Your natal chart</summary><div style="display:grid;grid-template-columns:repeat(2,1fr);gap:4px 16px;font-size:13px;margin-top:8px">'+UTS_ALIGN.natalList().map(function(p){return '<div style="display:flex;justify-content:space-between;border-bottom:1px solid var(--line);padding:4px 0"><span>'+p.body+'</span><span>'+p.sign+' '+p.deg+'° · H'+p.house+'</span></div>';}).join('')+'</div><p style="font-size:12px;color:var(--faint);margin-top:8px">Computed from your birth data (Cincinnati, June 17 1994, 4:56 AM), not stored placements. Houses are whole-sign off your Gemini Ascendant.</p></details></div>';
  // natal wealth blueprint
  var bp=UTS_ALIGN.natalBlueprint();
  var pl=function(x){return '<span style="white-space:nowrap">'+x.planet+' <span style="color:var(--muted)">'+x.sign+' H'+x.house+'</span></span>';};
  h+='<div class="card" style="margin-bottom:14px"><b style="font-size:16px">Natal wealth blueprint</b>'+
    '<div style="font-size:13px;margin-top:8px"><b>Chart ruler:</b> '+bp.ruler+' ('+bp.rulerInfo.sign+', House '+bp.rulerInfo.house+', '+bp.rulerInfo.dignity.name+'). Your Ascendant is '+bp.asc+', so '+bp.ruler+' sets how you build.</div>'+
    '<div style="display:grid;grid-template-columns:repeat(2,1fr);gap:10px;margin-top:12px">'+
      '<div><div style="font-size:12px;text-transform:uppercase;letter-spacing:.06em;color:var(--muted);margin-bottom:4px">Strongest</div>'+bp.byStrength.slice(0,3).map(function(x){return '<div style="display:flex;justify-content:space-between;border-bottom:1px solid var(--line);padding:3px 0">'+pl(x)+'<b>'+x.strength+'</b></div>';}).join('')+'</div>'+
      '<div><div style="font-size:12px;text-transform:uppercase;letter-spacing:.06em;color:var(--muted);margin-bottom:4px">Most harmonious</div>'+bp.byHarmony.slice(0,3).map(function(x){return '<div style="display:flex;justify-content:space-between;border-bottom:1px solid var(--line);padding:3px 0">'+pl(x)+'<b style="color:#16a34a">'+(x.harmony>0?'+':'')+x.harmony+'</b></div>';}).join('')+'</div></div>'+
    '<div style="margin-top:10px;font-size:13px"><b>Most challenging:</b> '+(bp.challenging.length?bp.challenging.map(function(x){return x.planet+' ('+(x.dignity.score<0?x.dignity.name:'hard aspects')+')';}).join(', '):'none strongly afflicted')+'</div>'+
    '<div style="font-size:12px;text-transform:uppercase;letter-spacing:.06em;color:var(--muted);margin:14px 0 4px">Wealth houses</div>'+
    '<div style="display:grid;grid-template-columns:1fr;gap:6px;font-size:13px">'+bp.wealth.map(function(w){return '<div style="border:1px solid var(--line);border-radius:10px;padding:8px 10px"><div style="display:flex;justify-content:space-between;gap:8px"><b>H'+w.house+' \u00b7 '+w.label+'</b><span style="color:var(--muted);white-space:nowrap">'+w.sign+' \u00b7 '+w.ruler+'</span></div>'+(w.planetsIn.length?'<div style="font-size:12px;color:var(--muted);margin-top:2px">Planets here: '+w.planetsIn.join(', ')+'</div>':'')+'</div>';}).join('')+'</div>'+
    '<div style="margin-top:12px;font-size:13px"><b>Industries & activities that fit your chart:</b> '+bp.industries.join(', ')+'.</div>'+
    '<div style="font-size:13px;margin-top:4px"><b>Your materials & colors:</b> '+bp.resources.join(', ')+'.</div>'+
    '<p style="font-size:12px;color:var(--faint);margin-top:10px">'+bp.methodology+'</p></div>';
  // planetary profile (collapsible reference)
  h+='<div class="card" style="margin-bottom:14px"><details><summary style="cursor:pointer;font-size:16px;font-weight:700">Planetary profile</summary><div style="margin-top:10px;font-size:13px">'+Object.keys(UTS_ALIGN.planetProfile).map(function(p){var pr=UTS_ALIGN.planetProfile[p];return '<div style="border-top:1px solid var(--line);padding:8px 0"><b>'+p+'</b> <span style="color:var(--muted)">('+bp.info[p].sign+', H'+bp.info[p].house+')</span><div style="color:var(--muted);margin-top:2px"><b>Business:</b> '+pr.business.join(', ')+' \u00b7 <b>Partners:</b> '+pr.partners.join(', ')+' \u00b7 <b>Where:</b> '+pr.env.join(', ')+'</div><div style="color:var(--muted)"><b>Colors:</b> '+pr.colors.join(', ')+' \u00b7 <b>Number:</b> '+pr.numbers.join(', ')+' \u00b7 <b>Material:</b> '+pr.materials.join(', ')+'</div><div style="color:var(--muted)"><b>Strengths:</b> '+pr.strengths.join(', ')+' \u00b7 <b>Watch:</b> '+pr.obstacles.join(', ')+'</div></div>';}).join('')+'</div></details></div>';
  // rules note
  h+='<div class="card"><b style="font-size:16px">How scores are built</b><p class="sub" style="margin-top:6px">Every category starts at 50. Transits to your natal chart add or subtract: trines and sextiles help, squares and oppositions hurt, closer orbs count more, Mercury retrograde dents outreach. The weights are editable and versioned (v'+A.rules.version+'). This is a timing hypothesis to test, not a forecast.</p></div>';
  el.innerHTML=h;
}
