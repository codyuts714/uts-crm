/* Universal Alignment, v1. A symbolic timing hypothesis tested against real CRM data.
   Astronomy is real (astronomy-engine, offline). Scores are symbolic favorability, not odds of success.
   Nothing here causes an action on its own. It never hides a lead, a deadline or a payment. */
(function(){
const A=window.Astronomy;
const BIRTH={name:'Cody Smith',utc:'1994-06-17T08:56:00Z',lat:39.1031,lon:-84.5120};
const SIGN=['Aries','Taurus','Gemini','Cancer','Leo','Virgo','Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces'];
const BODIES=['Sun','Moon','Mercury','Venus','Mars','Jupiter','Saturn','Uranus','Neptune','Pluto'];
const norm=l=>((l%360)+360)%360;
const signOf=l=>SIGN[Math.floor(norm(l)/30)];
const signDeg=l=>norm(l)%30;
function elon(body,date){return norm(A.Ecliptic(A.GeoVector(A.Body[body],date,true)).elon);}
function isRetro(body,date){if(body==='Sun'||body==='Moon')return false;const d2=new Date(+date+6*3600e3);let a=elon(body,date),b=elon(body,d2),diff=((b-a+540)%360)-180;return diff<0;}
// ---- natal, computed once from birth data (never hardcoded placements) ----
function buildNatal(){
  const d=new Date(BIRTH.utc),nat={planets:{}};
  BODIES.forEach(b=>nat.planets[b]=elon(b,d));
  const gast=A.SiderealTime(d);let lst=((gast+BIRTH.lon/15)%24+24)%24;const RAMC=lst*15*Math.PI/180;
  const T=A.MakeTime(d).tt/36525.0,eps=(23.439291-0.0130042*T)*Math.PI/180,phi=BIRTH.lat*Math.PI/180;
  const deg=r=>norm(r*180/Math.PI);
  nat.mc=deg(Math.atan2(Math.sin(RAMC),Math.cos(RAMC)*Math.cos(eps)));
  nat.asc=deg(Math.atan2(Math.cos(RAMC),-(Math.sin(RAMC)*Math.cos(eps)+Math.tan(phi)*Math.sin(eps))));
  nat.ascSign=Math.floor(nat.asc/30); // whole-sign houses off the Ascendant
  return nat;
}
const NATAL=buildNatal();
// whole-sign house a longitude falls in, relative to natal Ascendant
const houseOf=l=>((Math.floor(norm(l)/30)-NATAL.ascSign)+12)%12+1;
// ---- aspects ----
const ASPECTS=[['Conjunction',0,8,1],['Sextile',60,4,1],['Square',90,6,-1],['Trine',120,6,1],['Opposition',180,6,-1]];
function aspectsToNatal(date){
  const out=[],pts=Object.assign({},NATAL.planets,{Ascendant:NATAL.asc,Midheaven:NATAL.mc});
  BODIES.forEach(tb=>{const tl=elon(tb,date);
    Object.keys(pts).forEach(nb=>{let d=Math.abs(norm(tl-pts[nb]));if(d>180)d=360-d;
      ASPECTS.forEach(([name,ang,orb,pol])=>{const o=Math.abs(d-ang);if(o<=orb){
        const d2=Math.abs(((elon(tb,new Date(+date+36e5))-pts[nb]+540)%360)-180),applying=d2<Math.abs(d-0); // closing?
        out.push({t:tb,n:nb,type:name,orb:+o.toFixed(2),pol,strength:(1-o/orb),applying});}});});});
  return out;
}
// ---- scoring rules (editable, versioned) ----
const DEFAULT_RULES={version:1,
  // each transiting planet's symbolic domains
  planet:{Sun:['branding','personalbranding'],Moon:['clients','rest','creative'],Mercury:['outreach','coldoutreach','warmfollowups','salescalls','negotiations','closing'],
    Venus:['photography','social','clients','partnerships'],Mars:['leadgen','production','photography','closing'],
    Jupiter:['pitching','networking','partnerships','strategy'],Saturn:['financial','systems','strategy'],
    Uranus:['systems','product'],Neptune:['creative','photography'],Pluto:['strategy','negotiations']},
  // category -> the houses that matter for it (whole-sign)
  house:{leadgen:[11,3],coldoutreach:[3],warmfollowups:[3,7],salescalls:[3],meetings:[7],pitching:[9,10],negotiations:[7,8],closing:[8,10],
    revenue:[2,8],creative:[5],photography:[5],editing:[6],social:[3,11],personalbranding:[10,1],networking:[11],partnerships:[7],
    financial:[2],systems:[6],product:[5,11],strategy:[9,10],rest:[12]},
  aspectWeight:{Conjunction:10,Trine:8,Sextile:5,Square:-7,Opposition:-6},
  retroPenalty:6, houseBonus:6, applyingBonus:1.15};
const CATS=['leadgen','coldoutreach','warmfollowups','salescalls','meetings','pitching','negotiations','closing','revenue','creative','photography','editing','social','personalbranding','networking','partnerships','financial','systems','product','strategy','rest'];
const CATLABEL={leadgen:'Lead generation',coldoutreach:'Cold outreach',warmfollowups:'Warm follow-ups',salescalls:'Sales calls',meetings:'Client meetings',pitching:'Pitching',negotiations:'Negotiations',closing:'Closing contracts',revenue:'Revenue collection',creative:'Creative direction',photography:'Photography & filming',editing:'Editing & fulfillment',social:'Social publishing',personalbranding:'Personal branding',networking:'Networking',partnerships:'Strategic partnerships',financial:'Financial planning',systems:'Systems & automation',product:'Product development',strategy:'Long-term strategy',rest:'Rest & recovery'};
function scoreDay(date,rules){
  rules=rules||DEFAULT_RULES;
  const asp=aspectsToNatal(date),retro={},houses={};
  BODIES.forEach(b=>{retro[b]=isRetro(b,date);houses[b]=houseOf(elon(b,date));});
  const sc={},why={};CATS.forEach(c=>{sc[c]=50;why[c]=[];});
  const seen={};
  asp.forEach(a=>{const key=a.t+a.n+a.type;if(seen[key])return;seen[key]=1; // dedupe
    const cats=rules.planet[a.t]||[];const w=(rules.aspectWeight[a.type]||0)*a.strength*(a.applying?rules.applyingBonus:1);
    cats.forEach(c=>{if(sc[c]===undefined)return;sc[c]+=w;if(Math.abs(w)>=3)why[c].push(`${a.t} ${a.type.toLowerCase()} natal ${a.n} (${a.orb}°${a.applying?', applying':''})`);});});
  // house emphasis
  BODIES.forEach(b=>{(rules.planet[b]||[]).forEach(()=>{});});
  CATS.forEach(c=>{(rules.house[c]||[]).forEach(h=>{BODIES.forEach(b=>{if(houses[b]===h&&['Sun','Mars','Jupiter','Venus','Mercury'].includes(b)){sc[c]+=rules.houseBonus/2;}});});});
  // retrograde penalty on communication/outreach-ish categories when Mercury retro
  if(retro.Mercury)['coldoutreach','salescalls','negotiations','closing','warmfollowups'].forEach(c=>{sc[c]-=rules.retroPenalty;why[c].push('Mercury retrograde');});
  CATS.forEach(c=>{sc[c]=Math.max(0,Math.min(100,Math.round(sc[c])));});
  const overall=Math.round(CATS.reduce((s,c)=>s+sc[c],0)/CATS.length);
  return {date:isoDay(date),overall,scores:sc,why,retro,houses};
}
function isoDay(d){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
function positions(date){return BODIES.map(b=>{const l=elon(b,date);return {body:b,lon:l,sign:signOf(l),deg:signDeg(l).toFixed(1),house:houseOf(l),retro:isRetro(b,date)};});}
function moon(date){const ph=A.MoonPhase(date);const names=['New','Waxing crescent','First quarter','Waxing gibbous','Full','Waning gibbous','Last quarter','Waning crescent'];return {phase:ph,name:names[Math.round(ph/45)%8],sign:signOf(elon('Moon',date))};}
// ---- dignities, chart ruler, natal wealth blueprint (computed, never fabricated) ----
const RULES_SIGN={Sun:['Leo'],Moon:['Cancer'],Mercury:['Gemini','Virgo'],Venus:['Taurus','Libra'],Mars:['Aries','Scorpio'],Jupiter:['Sagittarius','Pisces'],Saturn:['Capricorn','Aquarius'],Uranus:['Aquarius'],Neptune:['Pisces'],Pluto:['Scorpio']};
const EXALT={Sun:'Aries',Moon:'Taurus',Mercury:'Virgo',Venus:'Pisces',Mars:'Capricorn',Jupiter:'Cancer',Saturn:'Libra'};
const PRIMARY={Aries:'Mars',Taurus:'Venus',Gemini:'Mercury',Cancer:'Moon',Leo:'Sun',Virgo:'Mercury',Libra:'Venus',Scorpio:'Pluto',Sagittarius:'Jupiter',Capricorn:'Saturn',Aquarius:'Uranus',Pisces:'Neptune'};
const oppSign=s=>SIGN[(SIGN.indexOf(s)+6)%12];
function dignity(planet,sign){
  if((RULES_SIGN[planet]||[]).includes(sign))return{score:5,name:'rulership'};
  if(EXALT[planet]===sign)return{score:4,name:'exaltation'};
  if((RULES_SIGN[planet]||[]).map(oppSign).includes(sign))return{score:-5,name:'detriment'};
  if(EXALT[planet]&&oppSign(EXALT[planet])===sign)return{score:-4,name:'fall'};
  return{score:0,name:'peregrine'};
}
const PLANET_PROFILE={
  Sun:{business:['brand','leadership','signature offers'],partners:['executives','founders'],env:['stages','prominent spaces'],colors:['gold','orange'],numbers:[1],materials:['gold'],habits:['stay visible','decide fast'],strengths:['authority','presence'],obstacles:['ego','overexposure']},
  Moon:{business:['audience','community','retainers'],partners:['clients','the public'],env:['home','water','intimate rooms'],colors:['silver','white'],numbers:[2],materials:['silver','pearl'],habits:['nurture','listen'],strengths:['intuition','loyalty'],obstacles:['moodiness','over-attachment']},
  Mercury:{business:['outreach','copy','sales','contracts','content'],partners:['agents','writers','dealmakers'],env:['offices','markets','online'],colors:['yellow'],numbers:[5],materials:['mixed metals'],habits:['communicate','negotiate'],strengths:['agility','wit'],obstacles:['scattered','overthinking']},
  Venus:{business:['photography','design','partnerships','luxury'],partners:['collaborators','patrons'],env:['studios','galleries'],colors:['green','rose'],numbers:[6],materials:['copper'],habits:['charm','curate'],strengths:['taste','relationships'],obstacles:['indulgence','people-pleasing']},
  Mars:{business:['production','lead gen','closing'],partners:['operators','closers'],env:['sets','field','gym'],colors:['red'],numbers:[9],materials:['iron','steel'],habits:['initiate','push'],strengths:['drive','courage'],obstacles:['haste','conflict']},
  Jupiter:{business:['pitching','networking','expansion','high-ticket'],partners:['mentors','investors'],env:['travel','institutions'],colors:['royal blue','purple'],numbers:[3],materials:['tin'],habits:['expand','teach'],strengths:['optimism','scale'],obstacles:['overreach','excess']},
  Saturn:{business:['systems','finance','long contracts','infrastructure'],partners:['authorities','CFOs'],env:['structured offices'],colors:['black','charcoal'],numbers:[8],materials:['lead'],habits:['discipline','plan'],strengths:['endurance','structure'],obstacles:['delay','pessimism']},
  Uranus:{business:['product','tech','automation'],partners:['engineers','innovators'],env:['labs','networks'],colors:['electric blue'],numbers:[4],materials:['aluminum'],habits:['experiment'],strengths:['innovation'],obstacles:['instability']},
  Neptune:{business:['creative direction','film','brand mystique'],partners:['artists'],env:['water','cinema','studios'],colors:['sea green','violet'],numbers:[7],materials:['glass'],habits:['imagine'],strengths:['vision'],obstacles:['illusion','escapism']},
  Pluto:{business:['strategy','negotiation','high-stakes deals'],partners:['power players'],env:['private rooms'],colors:['black','crimson'],numbers:[0],materials:['obsidian'],habits:['go deep','take leverage'],strengths:['intensity','control'],obstacles:['obsession','power struggles']}};
function natalAspects(){
  const pts=Object.assign({},NATAL.planets,{Ascendant:NATAL.asc,Midheaven:NATAL.mc}),names=Object.keys(pts),out=[];
  for(let i=0;i<names.length;i++)for(let j=i+1;j<names.length;j++){let d=Math.abs(norm(pts[names[i]]-pts[names[j]]));if(d>180)d=360-d;
    for(const a of ASPECTS){const o=Math.abs(d-a[1]);if(o<=a[2]){out.push({a:names[i],b:names[j],type:a[0],orb:+o.toFixed(2)});break;}}}
  return out;}
const HARMW={Trine:8,Sextile:5,Conjunction:3,Square:-7,Opposition:-6};
function natalBlueprint(){
  const asc=SIGN[NATAL.ascSign],ruler=PRIMARY[asc],na=natalAspects(),info={};
  BODIES.forEach(b=>{const sign=signOf(NATAL.planets[b]),house=houseOf(NATAL.planets[b]),dg=dignity(b,sign),myA=na.filter(x=>x.a===b||x.b===b);
    const harmony=myA.reduce((s,x)=>s+(HARMW[x.type]||0),0),ang=[1,4,7,10].includes(house)?3:[2,5,8,11].includes(house)?1:0;
    const strength=+(dg.score*2+ang+(b===ruler?2:0)+myA.length*0.5).toFixed(1);
    info[b]={planet:b,sign,house,dignity:dg,harmony,strength,aspects:myA.length,angular:ang>0};});
  const byStrength=BODIES.map(b=>info[b]).sort((a,b)=>b.strength-a.strength);
  const byHarmony=BODIES.map(b=>info[b]).sort((a,b)=>b.harmony-a.harmony);
  const challenging=BODIES.map(b=>info[b]).filter(x=>x.dignity.score<0||x.harmony<=-6).sort((a,b)=>a.harmony-b.harmony).slice(0,3);
  const wealth=[2,8,10,11].map(h=>{const si=(NATAL.ascSign+h-1)%12,sign=SIGN[si],rl=PRIMARY[sign];
    return{house:h,sign,ruler:rl,rulerInfo:info[rl],planetsIn:BODIES.filter(b=>houseOf(NATAL.planets[b])===h),
      label:({2:'Earned income & resources',8:'Investments, other people\u2019s money, debt',10:'Career, public standing, authority',11:'Networks, audiences, big payoffs'})[h]};});
  const key=[...new Set([byStrength[0].planet,byStrength[1].planet,byStrength[2].planet,...wealth.map(w=>w.ruler)])];
  const industries=[...new Set(key.flatMap(p=>(PLANET_PROFILE[p]||{}).business||[]))];
  const resources=[...new Set(key.flatMap(p=>[].concat((PLANET_PROFILE[p]||{}).materials||[],(PLANET_PROFILE[p]||{}).colors||[])))];
  return{asc,ruler,rulerInfo:info[ruler],info,byStrength,byHarmony,challenging,wealth,industries,resources,
    methodology:'Strength = essential dignity (ruler/exaltation vs detriment/fall) weighted x2, plus accidental dignity (angular house, being chart ruler) and aspect activity. Harmony = the sum of that planet\u2019s natal aspects (trine +8, sextile +5, conjunction +3, square -7, opposition -6). Strength is how empowered a planet is to act; harmony is how smoothly it works with the rest of the chart. Ranked separately on purpose.'};}
function upcoming(days,rules){days=days||30;rules=rules||DEFAULT_RULES;const base=new Date();base.setHours(12,0,0,0);const list=[];
  for(let i=0;i<days;i++){const d=new Date(base);d.setDate(base.getDate()+i);const s=scoreDay(d,rules);list.push({date:isoDay(d),overall:s.overall,scores:s.scores,label:d.toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric'})});}
  const top=list.slice().sort((a,b)=>b.overall-a.overall).slice(0,5);
  const domains=[{name:'Closing & money',cats:['closing','negotiations','revenue','financial']},{name:'Outreach & sales',cats:['coldoutreach','warmfollowups','salescalls']},{name:'Content & shoots',cats:['creative','photography','social']},{name:'Pitching & growth',cats:['pitching','networking','partnerships']}].map(g=>{let best=null;list.forEach(x=>{const v=Math.round(g.cats.reduce((s,c)=>s+x.scores[c],0)/g.cats.length);if(!best||v>best.v)best={v,date:x.date,label:x.label};});return{name:g.name,best};});
  return{top,domains};}
window.UTS_ALIGN={NATAL,SIGN,CATS,CATLABEL,DEFAULT_RULES,BIRTH,
  scoreDay,positions,moon,isoDay,signOf,signDeg,houseOf,dignity,natalBlueprint,upcoming,planetProfile:PLANET_PROFILE,
  natalList:()=>BODIES.map(b=>({body:b,sign:signOf(NATAL.planets[b]),deg:signDeg(NATAL.planets[b]).toFixed(1),house:houseOf(NATAL.planets[b])})).concat([{body:'Ascendant',sign:signOf(NATAL.asc),deg:signDeg(NATAL.asc).toFixed(1),house:1},{body:'Midheaven',sign:signOf(NATAL.mc),deg:signDeg(NATAL.mc).toFixed(1),house:10}])};
})();
