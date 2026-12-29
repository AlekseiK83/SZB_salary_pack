/* Reproducible engine tests. No browser required: only the form/DOM interface is mocked. */
const fs=require('fs'),vm=require('vm'),assert=require('assert'),path=require('path');
const file=process.argv[2]||path.join(__dirname,'../../index.html'), html=fs.readFileSync(file,'utf8');
const src=html.split('/* ===== Подбор ТОП-фич для компании · 1.7B ===== */')[1].split('</script>')[0];
const inputs=Array.from(html.match(/<form[^>]+id="pick-form"[\s\S]*?<\/form>/)[0].matchAll(/<input\b[^>]+>/g)).map(x=>{
 const t=x[0], attr=k=>(t.match(new RegExp(k+'="([^"]*)"'))||[])[1];
 return {name:attr('name'),value:attr('value'),id:attr('id'),type:attr('type'),checked:/\schecked(?:\s|>)/.test(t),disabled:false}
}).filter(x=>x.name);
const base={seg:'ksb',size:'m',pay:'p70',rko:'sber',region:'unknown',payroll:'unknown',flags:[],confirmed:[],goals:[],known:false};
function start(day='2026-12-24'){
 const elems=inputs.map(x=>({...x})),handlers={},listeners={},nodes={},region={value:'unknown'};
 const form={
  querySelector(s){if(s==='#pick-region')return region;const m=s.match(/input\[name="([^"]+)"\](:checked)?/);assert(m,s);return elems.find(e=>e.name===m[1]&&(!m[2]||e.checked))||null},
  querySelectorAll(s){const m=s.match(/input\[name="([^"]+)"\](:checked)?/);assert(m,s);return elems.filter(e=>e.name===m[1]&&(!m[2]||e.checked))},
  addEventListener(k,f){handlers[k]=f}
 };
 const document={getElementById(k){return k==='pick-form'?form:nodes[k]??(nodes[k]={})},documentElement:{classList:{add(){},remove(){}}}};
 const window={addEventListener(k,f){listeners[k]=f},removeEventListener(){}};window.self=window.top=window;
 let now=day;class Clock extends Date{constructor(...a){super(...(a.length?a:[now+'T12:00:00+03:00']))}}
 const location={hash:'#pick'};vm.runInNewContext(src,{document,window,location,Date:Clock,Intl,navigator:{},setTimeout:f=>f(),console});
 function set(p){for(const e of elems){if(['seg','size','pay','rko','payroll'].includes(e.name))e.checked=p[e.name]===e.value;
  else if(e.name==='f')e.checked=p.flags.includes(e.value);else if(e.name==='goal')e.checked=p.goals.includes(e.value);else if(e.name==='confirmed')e.checked=p.confirmed.includes(e.value);else if(e.name==='profile_known')e.checked=p.known;
 }region.value=p.region;}
 function apply(cfg,reset=true){let p={...base,...cfg};if(reset){for(let i=0;i<elems.length;i++){elems[i].checked=inputs[i].checked;elems[i].disabled=false}region.value='unknown';handlers.reset()}set({...p,confirmed:[],known:false});handlers.change();
   // Verification must be indicated after the actual profile is selected.
   set(p);handlers.change();return result()}
 function result(){let o=nodes.onepage;return {r:o._pickResult,html:o.innerHTML,copy:o._text}}
 return {apply,result,elems,nodes,window,location,change(){handlers.change()},set,reset(){for(let i=0;i<elems.length;i++){elems[i].checked=inputs[i].checked;elems[i].disabled=false}region.value='unknown';handlers.reset()},day(d){now=d;listeners['szb-date-refreshed']()}}
}
const T=start(), known=(x)=>({...base,...x,known:true});
let n=0, named=[];
function test(p,label,record=false){
 p={...base,...p};
 const {r,html,copy}=T.apply(p);n++;
 const top=r.top.map(x=>x.id),reserve=r.reserve.map(x=>x.id),pending=r.pending.map(x=>x.id),all=[...top,...reserve,...pending];
 assert.equal(top.length,7, label+' TOP7');
 assert.equal(new Set(all).size,all.length,label+' duplicate');
 assert(top.includes('univ'),label+' pinned universal');assert(!all.includes('pilot'),label+' pilot ranking');
 assert.equal(r.top.filter(x=>x.lead).length,3);
 assert.equal(r.known,p.known);
 const special=['key','ksb'].includes(p.seg);
 for(const k of ['multi','rko']){
  let required=k==='multi'?p.flags.includes('multibank'):p.seg!=='gov'&&p.rko==='other';
  if(required)assert(all.includes(k),label+' lost special task '+k);
  if(top.includes(k)||reserve.includes(k))assert(special&&required&&p.confirmed.includes(k),label+' invalid confirmed');
  if(!required)assert(!all.includes(k),label+' unrelated special');
 }
 if(p.flags.includes('custom_api'))assert(all.includes('api'),label+' lost API');else assert(!all.includes('api'));
 if(p.flags.includes('c1'))assert(all.includes('c1'),label+' lost 1c');else assert(!all.includes('c1'));
 if(p.flags.includes('custom_api')&&['mmb','gov'].includes(p.seg))assert(pending.includes('api'),label+' API eligibility');
 for(const [flag,id] of [['gig','gig'],['foreign','foreign'],['hire','hire'],['retain','pref'],['top','top'],['cash','free']])if(p.flags.includes(flag))assert(all.includes(id),label+' lost '+flag);
 if(all.includes('credit'))assert(p.goals.includes('finance'),label+' unrelated credit');
 if(top.includes('credit')||reserve.includes('credit'))assert(p.seg==='mmb'&&p.rko==='sber'&&p.flags.includes('business_card')&&p.goals.includes('finance'),label+' credit eligibility');
 if(['unknown','other'].includes(p.region))assert(!all.includes('city')&&!html.includes('ЭКТМ'),label+' wrong region');
 if(p.region==='pskov'||p.region==='karelia')assert(!html.includes('ЭКТМ'),label+' wrong migrant card');
 if(p.flags.includes('cash')){assert(html.includes('Не предлагайте перечисление суммы МРОТ как универсальное правило'));assert(!html.includes('Предложите начать с части выплат'))}
 for(const x of [...r.top,...r.reserve,...r.pending]){
   assert(html.includes('data-argument="'+x.id+'"'),label+' HTML lost '+x.id);
   assert(copy.includes(x.title),label+' copy lost '+x.id);
   assert(copy.includes(x.check),label+' copy missing check '+x.id);
   assert(copy.includes('https://alekseik83.github.io/SZB_salary_pack/'+x.href),label+' copy missing link '+x.id);
 }
 for(const x of r.pilots)assert(html.includes(x)&&copy.includes(x),label+' pilot parity');
 for(const x of [...r.questions,...r.extraQuestions])assert(copy.includes(x),label+' missing question');
 if(top.includes('pref'))assert(html.includes('Библиотека роста')&&html.includes('Врачи онлайн')&&html.includes('КМ и/или МЗП/СЗП'),label+' options');
 if(top.includes('payslip'))assert(html.includes('согласия работника')&&html.includes('электронному документообороту'),label+' payslip');
 if(top.includes('c1'))assert(html.includes('поддерживаемой конфигурации')&&html.includes('настроенном обмене'),label+' 1C');
 if(top.includes('gig'))assert(html.includes('ЕНС')&&html.includes('«Самозанятость»')&&html.includes('отдельный реестр'),label+' gig');
 if(record)named.push({label,top,reserve,pending,goals:r.goals});
 return {r,html,copy,top,reserve,pending};
}
// Original 21 named scenarios passed in via fixture; original 240 profile combinations.
const fixtures=[{"seg":"ksb","size":"m","pay":"p70","rko":"sber","region":"unknown","payroll":"unknown","flags":[],"confirmed":[],"name":"default"},{"seg":"mmb","size":"s","pay":"p0","rko":"other","region":"unknown","payroll":"new","flags":["cash","hire"],"confirmed":[],"name":"small_cash"},{"seg":"ksb","size":"l","pay":"p70","rko":"other","region":"spb","payroll":"unknown","flags":["multibank","c1","sites"],"confirmed":[],"name":"ksb_unverified"},{"seg":"ksb","size":"l","pay":"p70","rko":"other","region":"spb","payroll":"unknown","flags":["multibank","c1","sites"],"confirmed":["multi","rko"],"name":"ksb_verified"},{"seg":"skm","size":"xl","pay":"p70","rko":"sber","region":"lo","payroll":"unknown","flags":["c1","foreign","sites","hire"],"confirmed":[],"name":"skm_factory"},{"seg":"gov","size":"xl","pay":"p70","rko":"other","region":"lo","payroll":"unknown","flags":["c1","sites","hire","retain","foreign","multibank"],"confirmed":["multi","rko"],"name":"gov"},{"seg":"key","size":"xl","pay":"p500","rko":"sber","region":"spb","payroll":"existing","flags":["custom_api","top","retain","sites"],"confirmed":[],"name":"holding_api"},{"seg":"mmb","size":"s","pay":"p0","rko":"sber","region":"unknown","payroll":"unknown","flags":["business_card"],"confirmed":[],"name":"mmb_card"},{"seg":"mmb","size":"s","pay":"p0","rko":"sber","region":"unknown","payroll":"unknown","flags":[],"confirmed":[],"name":"mmb_no_card"},{"seg":"ksb","size":"m","pay":"p70","rko":"sber","region":"unknown","payroll":"unknown","flags":["c1"],"confirmed":[],"name":"ksb_1c"},{"seg":"ksb","size":"m","pay":"p70","rko":"sber","region":"unknown","payroll":"unknown","flags":["custom_api"],"confirmed":[],"name":"ksb_api"},{"seg":"ksb","size":"m","pay":"p70","rko":"sber","region":"unknown","payroll":"unknown","flags":["c1","custom_api"],"confirmed":[],"name":"ksb_both"},{"seg":"mmb","size":"m","pay":"p70","rko":"sber","region":"unknown","payroll":"unknown","flags":["custom_api"],"confirmed":[],"name":"mmb_api"},{"seg":"ksb","size":"m","pay":"p70","rko":"sber","region":"unknown","payroll":"unknown","flags":["hire","retain"],"confirmed":[],"name":"ksb_hr"},{"seg":"ksb","size":"m","pay":"p70","rko":"sber","region":"unknown","payroll":"unknown","flags":["gig"],"confirmed":[],"name":"ksb_gig"},{"seg":"ksb","size":"m","pay":"p70","rko":"sber","region":"other","payroll":"unknown","flags":["foreign"],"confirmed":[],"name":"foreign_other"},{"seg":"ksb","size":"m","pay":"p70","rko":"sber","region":"spb","payroll":"unknown","flags":["foreign"],"confirmed":[],"name":"foreign_spb"},{"seg":"ksb","size":"m","pay":"p0","rko":"sber","region":"unknown","payroll":"unknown","flags":[],"confirmed":[],"name":"ksb_p0"},{"seg":"ksb","size":"m","pay":"p150","rko":"sber","region":"unknown","payroll":"unknown","flags":[],"confirmed":[],"name":"ksb_p150"},{"seg":"ksb","size":"m","pay":"p500","rko":"sber","region":"unknown","payroll":"unknown","flags":[],"confirmed":[],"name":"ksb_p500"},{"seg":"key","size":"xl","pay":"p500","rko":"other","region":"spb","payroll":"new","flags":["multibank","c1","custom_api","business_card","gig","foreign","hire","retain","top","sites","cash","cmp"],"confirmed":["multi","rko"],"name":"all"}];
for(const p of fixtures)test(p,p.name,true);
const segs=['key','ksb','mmb','gov','skm'],patterns=[[],['c1','custom_api'],['multibank','sites','retain'],['business_card','cash','hire'],['foreign','gig','top'],['multibank','c1','sites','cmp']];
let i=0;
for(const seg of segs)for(const size of ['s','l'])for(const pay of ['p0','p500'])for(const rko of ['sber','other'])for(const flags of patterns){
 test({seg,size,pay,rko,flags,region:i%2?'lo':'unknown',payroll:i%3===0?'new':'existing',confirmed:i%2?['rko','multi']:[]},'grid '+i);i++
}
assert.equal(i,240);
for(const seg of segs)for(const size of ['s','m','l','xl'])test({seg,size,flags:['custom_api']},'API '+seg+' '+size,true);
// More systematic grid: all boundaries, regions, statuses, flags/goals, confirmations (2880 profiles).
let j=0,goalsets=[[],['accounting'],['hr','employee'],['finance'],['economy','delivery'],['accounting','finance','other']];
for(const seg of segs)for(const size of ['s','m','l','xl'])for(const pay of ['p0','p70','p150','p500'])for(const rko of ['sber','other'])for(const region of ['unknown','spb','lo','pskov','karelia','other'])for(const payroll of ['unknown','new','existing']){
 test({seg,size,pay,rko,region,payroll,flags:patterns[j%patterns.length],goals:goalsets[(j+Math.floor(j/6))%goalsets.length],confirmed:j%2?['rko','multi']:[],known:j%3===0},'extended '+j);j++
}
assert.equal(j,2880);
// Targeted behavioral tests:
let r=test(known({seg:'ksb',flags:['c1','custom_api'],goals:['accounting']}),'1C and API independently',true);assert(r.top.includes('c1')&&r.top.includes('api'));assert(r.top.indexOf('c1')<4&&r.top.indexOf('api')<4);
r=test(known({seg:'mmb',flags:['business_card'],goals:['finance']}),'credit requested',true);assert(r.top.includes('credit'));
r=test(known({seg:'mmb',flags:['business_card']}),'credit not requested',true);assert(![...r.top,...r.reserve,...r.pending].includes('credit'));
r=test(known({seg:'ksb',flags:['retain','hire'],goals:['hr']}),'HR',true);assert(r.top.includes('hire')&&r.top.includes('pref'));
r=test(known({seg:'mmb',goals:['finance']}),'credit prerequisites unknown',true);assert(r.pending.includes('credit'));
r=test(known({seg:'key',goals:['finance']}),'not MMB',true);assert(r.pending.includes('credit')&&r.copy.includes('скидку ММБ не предлагать'));
const low=test({pay:'p0'},'salary low'),mid=test({pay:'p70'},'salary 70'),high=test({pay:'p150'},'salary 150'),ultra=test({pay:'p500'},'salary 500');
assert(!low.r.pilots.length&&!mid.r.pilots.length&&high.r.pilots.length===2&&ultra.r.pilots.length===2);
assert(mid.r.top.find(x=>x.id==='univ').score>low.r.top.find(x=>x.id==='univ').score);
assert(mid.copy.includes('1% на все покупки')&&mid.copy.includes('5 000 бонусов'));
assert(!low.copy.includes('1% на все покупки'));
r=test(known({...fixtures.find(x=>x.name==='all'),goals:['accounting']}),'complex profile: accounting priority',true);
assert(r.top.includes('c1')&&r.top.includes('api'));
assert(r.r.top.slice(0,3).every(x=>x.goal), 'selected goal should lead');
// Simulated form events: verify stale flags cleared, reset and max-three choices.
T.apply(known({seg:'ksb',rko:'other',flags:['multibank'],confirmed:['multi','rko']}));
assert(T.result().r.top.some(x=>x.id==='multi'));
const reg=T.elems.find(e=>e.name==='size'&&e.value==='l');T.elems.filter(e=>e.name==='size').forEach(e=>e.checked=false);reg.checked=true;T.change();
assert(T.elems.filter(e=>e.name==='confirmed').every(e=>!e.checked));assert(!T.result().r.known);assert(T.result().r.pending.some(x=>x.id==='multi'));assert(T.nodes['pick-confirm-note'].textContent.includes('заново'));
T.elems.filter(e=>e.name==='goal').forEach(e=>e.checked=true);T.change();assert.equal(T.elems.filter(e=>e.name==='goal'&&e.checked).length,3);assert(T.elems.filter(e=>e.name==='goal'&&!e.checked).every(e=>e.disabled));T.reset();assert(!T.elems.some(e=>e.name==='goal'&&e.checked));assert(!T.elems.some(e=>e.name==='goal'&&e.disabled));
T.apply({size:'xl',pay:'p500'});T.nodes['op-calc'].onclick();assert.equal(T.window.CALC_PREFILL,null);T.nodes['op-example'].onclick();assert.equal(T.window.CALC_PREFILL.n,1500);assert.equal(T.window.CALC_PREFILL.s,600000);assert.equal(T.location.hash,'calc');
T.day('2027-02-07');assert.equal(T.result().r.pilots.length,2);
T.day('2027-02-08');assert.equal(T.result().r.pilots.length,1);assert(!T.result().r.pilots[0].includes('СберПремьер'));
T.day('2027-02-28');assert.equal(T.result().r.pilots.length,1);
T.day('2027-03-01');assert(T.result().r.pilots[0].includes('завершились'));assert(!T.result().copy.includes('СберПрайм бесплатно при выполнении условий: индивидуальная'));
// Unknown-state and goal coverage tests. Preserve all previous assertions.
let newCount=0;
const combos=[
 ['accounting','hr','finance'],['economy','delivery','employee'],['hr','employee','other'],['finance'],['other'],['accounting'],[]
];
for(const seg of ['unknown',...segs])for(const size of ['unknown','s','xl'])for(const pay of ['unknown','p0','p70','p500'])for(const rko of ['unknown','sber','other']){
 const flags=patterns[newCount%patterns.length], goals=combos[newCount%combos.length];
 const x=test({seg,size,pay,rko,flags,goals,known:false,confirmed:[]},'1.7B unknown '+newCount);newCount++;
 assert.equal(x.r.coverage.length,goals.length);
 for(const g of x.r.coverage){
  if(g.status==='argument')assert(x.r.top.slice(0,3).some(a=>a.title===g.argument&&a.goalIds.includes(g.id)));
  else assert(g.question&&g.needsCheck);
 }
 if(seg==='unknown'){
  assert(x.r.profile.includes('Сегмент не уточнён'));
  assert(![...x.top,...x.reserve].includes('credit'));
  if(flags.includes('custom_api'))assert(x.pending.includes('api'));
 }
 if(pay==='unknown'){
  assert(x.r.profile.includes('Средняя зарплата не уточнена'));
  assert(!x.r.top.find(a=>a.id==='univ').d.includes('Средняя зарплата от 70 тыс.'));
 }
 if(rko==='unknown'&&seg!=='gov')assert(x.r.profile.includes('РКО не уточнён'));
 if(x.pending.length){
  assert(x.html.indexOf('Проверить перед предложением')<x.html.indexOf('class="op-top"'));
  assert(x.copy.indexOf('Проверить перед предложением')<x.copy.indexOf('ТОП-7'));
 }
}
// all 3 distinct applicable goals, no displacement of pinned universal
const balanced=test(known({seg:'ksb',flags:['c1','custom_api','multibank','hire','retain','sites'],goals:['accounting','hr','delivery'],confirmed:['multi']}),'balance three',true);
assert(balanced.r.coverage.every(g=>g.status==='argument'));
const financePending=test({seg:'unknown',size:'unknown',pay:'unknown',rko:'unknown',goals:['finance']},'finance unknown',true);
assert(financePending.r.coverage[0].status==='question'&&financePending.pending.includes('credit'));
T.apply(known({seg:'ksb',rko:'other',flags:['multibank'],confirmed:['multi','rko']}));
T.elems.filter(e=>e.name==='size').forEach(e=>e.checked=e.value==='xl');T.change();
T.elems.find(e=>e.name==='confirmed'&&e.value==='multi').checked=true;T.change();
assert(T.nodes['pick-confirm-note'].textContent.includes('договор без РКО'));assert(!T.nodes['pick-confirm-note'].textContent.includes('мультиреестр'));
T.elems.find(e=>e.name==='confirmed'&&e.value==='rko').checked=true;T.change();
assert.equal(T.nodes['pick-confirm-note'].textContent,'');
assert.equal(n,3390);assert.equal(newCount,216);
console.log(JSON.stringify({scenarioCount:n,baseline:3172,newUnknown:newCount,newFocused:2,formAndBoundary:'PASS',named},null,2));
