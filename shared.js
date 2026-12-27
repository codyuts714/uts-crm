/* UTS shared rules: the one package list, the money math and the 369 dates.
   Used by index.html, deals.html and sign.html so they can never disagree. */
const UTS_PACKAGES=[
 {id:'source',name:'The Source',price:777,up:389,hrs:2,days:9,items:['Prep call','2 hour shoot, one location','1 signature video, 30 to 60 seconds','12 edited photos','Pro lighting and audio'],dl:['1 x Signature video','Photos: 12 edited']},
 {id:'essence',name:'The Essence',price:999,up:500,hrs:3,days:9,items:['Prep call','2 to 3 hour shoot, one location','1 hero video, 30 to 60 seconds','1 social cutdown, 15 to 30 seconds','12 edited photos','Pro lighting and audio'],dl:['1 x Hero video','1 x Social cutdown','Photos: 12 edited']},
 {id:'spark',name:'369 Spark',price:1962,up:1000,hrs:4,days:9,items:['Creative direction and planning','4 hour shoot','1 hero film, 60 to 90 seconds','2 cutdowns, 15 to 30 seconds','4 teasers, 6 to 15 seconds','12 edited stills','9 day rollout'],dl:['1 x Hero film','2 x Cutdown','4 x Teaser','Photos: 12 stills']},
 {id:'infinite',name:'The Infinite',price:2369,up:1369,hrs:4,days:9,items:['Creative direction and planning','4 hour shoot','1 hero film, 60 to 90 seconds','3 cutdowns, 15 to 30 seconds','6 teasers, 6 to 15 seconds','21 edited stills','9 or 12 day rollout'],dl:['1 x Hero film','3 x Cutdown','6 x Teaser','Photos: 21 stills']},
 {id:'identity',name:'The Identity',price:7500,up:3750,hrs:8,days:0,items:['Creative strategy and direction','1 full production day','Up to 2 locations and 4 interviews','Cinematic jobsite coverage','Drone cinematography','1 cinematic company film, 2 to 3 minutes','1 recruitment video, 60 to 90 seconds','3 employee spotlights','3 culture and brand reels','25 edited photos'],dl:['1 x Company film','1 x Recruitment video','3 x Employee spotlight','3 x Culture reel','Photos: 25 edited']},
 {id:'collective',name:'The Collective',price:14500,up:7250,hrs:8,days:0,items:['Creative strategy and campaign development','Interview development and story direction','2 full production days','Up to 3 locations and 8 interviews','Corporate office and jobsite coverage','Drone cinematography','1 cinematic company film, 2 to 3 minutes','1 company culture film, 90 to 120 seconds','1 recruitment commercial, 60 to 90 seconds','1 leadership and vision film','5 employee spotlights','10 short form social videos','1 website background video','50 edited photos'],dl:['1 x Company film','1 x Culture film','1 x Recruitment commercial','1 x Leadership film','5 x Employee spotlight','10 x Social video','1 x Website background video','Photos: 50 edited']},
 {id:'legacy',name:'The Legacy',price:24500,up:12250,hrs:8,days:0,items:['Full creative strategy and campaign development','Documentary research and storyboarding','4 full production days','Up to 5 locations and 15 interviews','Executive and leadership interviews','Corporate office and jobsite coverage','Multiple project coverage','Drone cinematography','Company wide headshot update','1 flagship documentary and founding story, 2 to 3 minutes','1 company culture film, 2 to 3 minutes','2 recruitment commercials','1 leadership and vision film','8 employee spotlights','4 department recruitment videos','15 short form social videos','1 website background video','100 edited photos'],dl:['1 x Flagship documentary','1 x Culture film','2 x Recruitment commercial','1 x Leadership film','8 x Employee spotlight','4 x Department recruitment video','15 x Social video','1 x Website background video','Photos: 100 edited']}
];
const UTS_ADDONS=[['hrs','+2 shoot hours'],['rush','Rush delivery'],['raw','Raw footage'],['cut','+1 cutdown']], UTS_ADDON_PRICE=369;
const usd=n=>'$'+(Math.round((+n||0)*100)/100).toLocaleString('en-US');
const toNum=v=>{const n=parseFloat(String(v==null?'':v).replace(/[^0-9.]/g,''));return isNaN(n)?0:n;};
function pkgTier(p,rec){return {name:p.name,price:usd(p.price),terms:usd(p.up)+' to lock, '+usd(p.price-p.up)+' on delivery',recommended:!!rec,included:(p.items||[]).slice()};}
/* one place decides total, deposit and balance for a deal */
function dealMoney(d){
  const c=d.contract||{},p=d.pkg,ad=(p?(d.addons||[]).length:0)*UTS_ADDON_PRICE;
  let total,up;
  if(toNum(c.fee)){total=toNum(c.fee);up=(p&&total===p.price+ad)?p.up:Math.round(total/2);}
  else if(p){total=p.price+ad;up=p.up;}
  else{const t=((d.invest||{}).tiers||[])[0]||{};total=toNum(t.price);up=Math.round(total/2);}
  if(c.payFull)up=total;
  return {total,up,final:total-up,full:up>=total};
}
const dealDays=d=>d.pkg?((d.addons||[]).includes('rush')?Math.min(5,d.pkg.days||5):(+d.days||d.pkg.days||0)):(+d.days||0);
const isoOf=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const dayOf=s=>new Date(s+'T12:00');
const niceDay=s=>s?dayOf(s).toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric'}):'';
const longDay=s=>s?dayOf(s).toLocaleDateString('en-US',{month:'long',day:'numeric',year:'numeric'}):'';
const niceTime=t=>{if(!t)return'';const a=t.split(':').map(Number);return (a[0]%12||12)+(a[1]?':'+String(a[1]).padStart(2,'0'):'')+(a[0]<12?' AM':' PM');};
function addBiz(iso,n){const x=dayOf(iso),s=Math.sign(n);let k=Math.abs(n);while(k>0){x.setDate(x.getDate()+s);if(x.getDay()%6)k--;}return isoOf(x);}
/* every step hangs off the shoot date, so moving the shoot moves all of it */
function steps369(p){
  const s=p.date,n=+p.days||9,B=k=>addBiz(s,k<=0?k:Math.max(1,Math.round(k*n/9))),m=p.money||{},v=p.videos||[],some=x=>v.some(y=>(y.stage||0)>=x);
  const L=p.log||{};
  const a=[
   {k:'book',l:'1 Book',w:'Signed and deposit in',d:p.bookedOn||B(-6),auto:!!(p.dealId||m.upPaid)},
   {k:'brief',l:'2 Brief',w:'Brief signed',d:B(-5)},
   {k:'g3',l:'Gate 3: Greenlight',w:'Shot list and call sheet signed',d:B(-2),gate:1},
   {k:'prep',l:'4 Prep',w:'Gear, cards, call time',d:B(-1)},
   {k:'shoot',l:'5 Shoot',w:niceTime(p.time)+', '+(p.dur||4)+' hours',d:s},
   {k:'g6',l:'Gate 6: Hand off',w:'Two backups, edit note sent',d:s,gate:1},
   {k:'edit',l:'7 Edit',w:'Hero rough cut started',d:B(1),auto:some(1)},
   {k:'v1',l:'8 Review, round 1',w:'Hero and stills to client',d:B(4),auto:some(2)},
   {k:'v2',l:'8 Review, round 2',w:'Cutdowns and teasers, notes applied',d:B(7)},
   {k:'final',l:'Final payment',w:m.final?usd(m.final):'Paid in full up front',d:B(9),pay:1,auto:!!m.finalPaid||!m.final},
   {k:'g9',l:'Gate 9: Deliver',w:'Files and rollout guide sent',d:B(9),gate:1},
   {k:'post',l:'Posting started',w:'Teasers first, then the hero',d:B(10)},
   {k:'rebook',l:'Next shoot booked',w:'Ask while they are happy',d:B(10)}];
  let open=true;
  a.forEach(x=>{x.done=!!(x.auto||L[x.k]);x.locked=!open;if((x.gate||x.pay)&&!x.done)open=false;});
  return a;
}
const nextStep=p=>steps369(p).find(x=>!x.done&&!x.locked)||null;
