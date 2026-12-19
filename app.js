'use strict';
const $ = id => document.getElementById(id);
const {initial,strategies,bosses,types}=Lab;
let latest=null,busy=false,reference=[],source='all';
const pct=v=>(100*v).toFixed(1)+'%';
const pp=v=>(v>0?'+':'')+(100*v).toFixed(2);
const num=v=>!Number.isFinite(v)?"∞":Math.abs(v)>=1e10?v.toExponential(2):v.toLocaleString('zh-CN',{maximumFractionDigits:2});
const dot=c=>'<i class="dot" style="--series:'+c+'"></i>';
function options(obj){return Object.entries(obj).map(([k,v])=>'<option value="'+k+'">'+v+'</option>').join('')}
const lineup=[];
const rarities=['','普通','罕见','稀有','传奇'];
const nameOf=k=>Lab.catalog[k].name;
const levelKeys=Object.keys(types);
$('pack').innerHTML=options(Lab.packs);
$('stake').innerHTML=options(Lab.stakes);
$('first').innerHTML=$('last').innerHTML=options(Array.from({length:40},(_,i)=>i===39?'39 · ∞':i));
$('levelList').innerHTML=levelKeys.map(k=>'<label>'+types[k]+'<input placeholder="随统一等级" type="number" min="1" max="100000" id="lv_'+k+'"></label>').join('');
$('levelList').oninput=edited;
function badge(k){
  const x=Lab.catalog[k];
  return '<em class="r'+x.rarity+'">'+(x.source==='mod'?'Mod · ':'')+(rarities[x.rarity]||'自定义')+'</em>';
}
function list(){
  const q=$('query').value.trim().toLowerCase(),r=+$('rarity').value;
  const entries=Object.entries(Lab.catalog).filter(([key,x])=>
    (source==='all'||x.source===source)&&(!r||r===x.rarity)&&
    (key+' '+key.replaceAll('_',' ')+' '+x.name+' '+x.note+' '+x.source).toLowerCase().includes(q));
  $('total').textContent=entries.length+' 个匹配　·　点击卡牌加入组合';
  $('catalog').innerHTML=entries.map(([key,x])=>'<button data-key="'+key+'">'+badge(key)+'<b>'+x.name+'</b><small>'+x.note+'</small></button>').join('')||'<p>没有匹配的小丑牌</p>';
  $('catalog').scrollTop=0;
}
function filterSource(value){
  source=value;
  for(const b of $('sources').children)b.setAttribute('aria-pressed',String(b.dataset.source===source));
  $('rarity').disabled=value==='custom';
  $('rarity').value=0;list();
}
$('sources').onclick=e=>{if(e.target.dataset.source)filterSource(e.target.dataset.source)};
function fields(s,i){
  const x=Lab.catalog[s.k];
  if(x.input)return '<label>'+x.input+'<input type="number" required min="0" max="'+(s.k==='perkeo'?1:1000)+'" value="'+s.v+'" data-idx="'+i+'"></label>';
  if(!x.fields)return '';
  return '<details '+(s.k==='custom'?'open':'')+'><summary>调整数值</summary>'+x.fields.map(([k,label,origin,min,max,step])=>
    '<label>'+label+' <small>默认 '+origin+'</small><input type="number" required min="'+min+'" max="'+max+'" step="'+step+'" value="'+s.params[k]+'" data-idx="'+i+'" data-field="'+k+'"></label>'
  ).join('')+'<button class="link" data-reset="'+i+'">恢复默认</button></details>';
}
const describe=team=>team.map(s=>nameOf(s.k)).join(' → ')||'空组合';
function renderTeam(){
  $('slots').textContent=lineup.length+' / 5';
  $('choose').disabled=busy||lineup.length>=5;
  $('clear').hidden=!lineup.length;
  $('pin').disabled=busy||!lineup.length;
  $('reference').hidden=!reference.length;
  $('referenceName').textContent='对照组　'+describe(reference);
  $('teamInfo').textContent=!lineup.length?'可直接模拟空组合，也可任选原版、Mod 或自定义牌。':'按从左到右的顺序结算。'+(lineup.some(s=>s.k==='defect')?'故障机器人最多再生成 '+(5-lineup.length)+' 个球。':'')+(reference.length?'':'默认与空组合比较。');
  $('lineup').innerHTML=Array.from({length:5},(_,i)=>{
    const s=lineup[i];
    if(!s)return '<button class="empty" data-add="'+i+'" aria-label="添加第 '+(i+1)+' 张小丑牌"><strong>＋</strong>空槽 '+(i+1)+'</button>';
    const x=Lab.catalog[s.k];
    return '<div class="slot">'+badge(s.k)+'<b>'+x.name+'</b><small>'+x.note.split(' [')[0]+'</small>'+fields(s,i)+
      '<div class="slotActions">'+(i?'<button class="link" data-left="'+i+'" aria-label="左移'+x.name+'">←</button>':'')+
      (i<lineup.length-1?'<button class="link" data-right="'+i+'" aria-label="右移'+x.name+'">→</button>':'')+
      '<button class="link remove" data-remove="'+i+'" aria-label="移除'+x.name+'">移除</button></div></div>';
  }).join('');
}
$('lineup').oninput=e=>{
  const t=e.target,slot=lineup[t.dataset.idx];
  if(t.dataset.field)slot.params[t.dataset.field]=+t.value;
  else slot.v=+t.value;
  edited();
};
$('lineup').onclick=e=>{
  const t=e.target.closest('button')?.dataset;
  if(!t||busy)return;
  if(t.add!=null)return openPicker();
  if(t.remove!=null)lineup.splice(+t.remove,1);
  else if(t.reset!=null){
    const s=lineup[t.reset];s.params={...Lab.catalog[s.k].defaults};
  }else{
    const i=+(t.left??t.right),other=i+(t.left!=null?-1:1);
    [lineup[i],lineup[other]]=[lineup[other],lineup[i]];
  }
  renderTeam();edited();
};
function openPicker(){
  if(busy||lineup.length>=5)return;
  $('query').value='';filterSource('all');$('picker').showModal();$('query').focus();
}
$('choose').onclick=openPicker;
$('query').oninput=$('rarity').onchange=list;
$('catalog').onclick=e=>{
  const k=e.target.closest('button')?.dataset.key;
  if(!k||lineup.length>=5)return;
  lineup.push({k,v:0,params:{...Lab.catalog[k].defaults}});$('picker').close();renderTeam();edited();
};
$('pin').onclick=()=>{
  if(!validate())return;
  reference=structuredClone(lineup);renderTeam();edited();
};
$('restore').onclick=()=>{lineup.splice(0,lineup.length,...structuredClone(reference));renderTeam();edited()};
$('unpin').onclick=()=>{reference=[];renderTeam();edited()};
$('clear').onclick=()=>{lineup.length=0;renderTeam();edited()};
function validate(){
  const invalid=document.querySelector('aside input:invalid,.team input:invalid');
  if(!invalid)return true;
  const details=invalid.closest('details');
  if(details)details.open=true;
  invalid.reportValidity();return false;
}
function scenario(config,s){
  const {reference,...settings}=config;
  return {...settings,jokers:s.team};
}
function preview(){
  const c=settings();
  const k=c.strategy==='kings'?'pair':c.strategy==='royal'?'sf':c.strategy;
  const [a,b]=Lab.handBase(k,c.levels[k]||c.level);
  $('preview').textContent=Lab.packs[Lab.deckMode(c)]+' · '+types[k]+' '+num(a)+' × '+num(b)+'　小盲注 '+num(Lab.goalAt(c.first,c.stake))+' → '+num(Lab.goalAt(c.last,c.stake))+(c.stake>=4?' · 弃牌 −1':'');
}
function breakdown(s,c){
  $('benefit').textContent='每局平均　牌效收入 $'+num(s.income/s.n)+'　资源 '+num(s.items/s.n)+'　节省 $'+num(s.saved/s.n)+'　组合售价 $'+num(s.value/s.n)+(s.credit?'　额度 $'+num(s.credit/s.n):'')+(s.rights?'　允许重复购买':'');
  $('distribution').innerHTML=Object.entries({...types,royal:'皇家同花顺'}).map(([k,t])=>{
    const n=s.counts[k]||0,rate=n/(s.used||1);
    return '<div title="'+num(n)+' 手" style="--rate:'+rate*100+'%">'+t+' <b>'+pct(rate)+'</b></div>';
  }).join('');
}
$('strategy').innerHTML=options(strategies);
$('boss').innerHTML=options(bosses);
for(const [k,v] of Object.entries(initial)){
  $(k).value=v;
  $(k).oninput=edited;
}
function settings(){
  const config=Object.fromEntries(Object.keys(initial).map(k=>[k,['strategy','boss','pack','enhance'].includes(k)?$(k).value:+$(k).value]));
  config.levels=Object.fromEntries(levelKeys.filter(k=>$('lv_'+k).value).map(k=>[k,+$('lv_'+k).value]));
  config.jokers=structuredClone(lineup);config.reference=structuredClone(reference);
  return config;
}
$('first').onchange=()=>{if(+$('last').value<+$('first').value)$('last').value=$('first').value;edited()};
$('last').onchange=()=>{if(+$('first').value>+$('last').value)$('first').value=$('last').value;edited()};
function edited(){
  preview();
  const dirty=!latest||JSON.stringify(latest.config)!==JSON.stringify(settings())||!!document.querySelector('aside input:invalid,.team input:invalid');
  $('run').classList.toggle('pending',!!dirty);
  $('pending').hidden=!dirty||!latest;
  $('state').className=dirty?'dirty':'';
  $('quickRun').disabled=busy||!dirty;
  $('quickRun').textContent=busy?'模拟中…':dirty?'运行模拟':'已更新';
  $('state').textContent=dirty?'参数已变动 · 运行后更新结果':'已完成 · 相同种子可复现';
  $('export').disabled=dirty||busy;
}
function graph(){
  if(!latest)return;
  const host=$('chart'),width=host.clientWidth,height=host.clientHeight;
  const {first,last}=latest.config,len=last-first+1;
  const step=(width-58)/Math.max(1,len-1),x=i=>len===1?width/2:40+i*step,y=v=>height-29-v*(height-44);
  let content='';
  for(let i=0;i<=4;i++){
    const h=y(i/4);
    content+='<path d="M40 '+h+'H'+(width-12)+'" stroke="#393b48" stroke-dasharray="3 4"/><text x="0" y="'+(h+4)+'">'+i*25+'%</text>';
  }
  for(let i=0;i<len;i++) if(i%Math.max(1,Math.ceil(len*46/width))===0)content+='<text x="'+x(i)+'" y="'+(height-6)+'" text-anchor="middle">'+(width>430&&len<=8?'底注 ':'')+(i+first)+'</text>';
  latest.series.forEach(({stats:{curve},color,current})=>{
    const path=curve.map((v,i)=>(i?'L':'M')+x(i)+' '+y(v)).join(' ');
    if(current)content+='<defs><linearGradient id="wash" x2="0" y2="1"><stop stop-color="#71e5bc" stop-opacity=".13"/><stop offset="1" stop-color="#71e5bc" stop-opacity="0"/></linearGradient></defs><path fill="url(#wash)" d="'+path+' V'+y(0)+' H'+x(0)+'Z"/>';
    content+='<path d="'+path+'" fill="none" stroke="'+color+'" stroke-width="'+(current?3:2)+'" stroke-linejoin="round" '+(!current?'stroke-dasharray="5 4"':'')+'/>';
    curve.forEach((v,i)=>content+='<circle cx="'+x(i)+'" cy="'+y(v)+'" r="'+(current?3.5:5)+'" fill="'+color+'"/>');
  });
  host.innerHTML='<svg role="img" aria-label="各方案的底注达标率曲线">'+content+'</svg><div hidden id="hint"></div>';
  host.onpointermove=host.onpointerdown=event=>{
    const i=Math.min(len-1,Math.max(0,Math.round((event.clientX-host.getBoundingClientRect().left-40)/step)));
    const hint=$('hint');
    hint.hidden=false;
    hint.innerHTML='<b>底注 '+(i+first)+'</b>'+latest.series.map(({name,color},j)=>'<br>'+dot(color)+name+'　'+pct(latest.series[j].stats.curve[i])).join('');
    hint.style.left=Math.max(0,Math.min(width-hint.offsetWidth,x(i)+10))+'px';
  };
  host.onpointerleave=()=>$('hint').hidden=true;
}
function compare(){
  const {series,config}=latest;
  const test=series.at(-1).stats,base=series[0].stats;
  const hasComparison=series.length>1;
  const {diff,margin}=Lab.paired(test,base);
  $('legend').innerHTML=series.map(s=>'<span>'+dot(s.color)+s.name+'</span>').join('');
  breakdown(test,config);
  $('resultName').textContent=(config.jokers.length?'当前组合':'空组合')+' · '+strategies[config.strategy];
  const coin=config.boss==='none'?'':'<i class="coin '+config.boss+'"></i>';
  $('sample').innerHTML=coin+Lab.stakes[config.stake]+' · '+bosses[config.boss]+' · 底注 '+config.first+(config.first===config.last?'':'–'+config.last)+'　'+num(config.trials)+' 局 × '+test.perBlind.length+' 关';
  $('teamResult').textContent=(config.reference.length?'对照　'+describe(config.reference)+'　 /　':'')+'当前　'+describe(config.jokers);
  $('teamResult').hidden=!hasComparison;
  const metric=(label,value,color='inherit')=>'<div><label>'+label+'</label><strong style="color:'+color+'">'+value+'</strong></div>';
  $('metrics').innerHTML=metric('盲注达标率',pct(test.rate),'var(--mint)')+
    metric('较'+series[0].name,hasComparison?pp(diff)+'<sub>百分点</sub>':'—',diff<0?'var(--red)':diff>0?'var(--mint)':'inherit')+
    metric('区间通关率',pct(test.clear))+metric('平均每手得分',num(Math.round(test.mean)));
  const msg=diff>margin?'达标率提高。':diff< -margin?'达标率降低。':'本次样本未显示明确差异。';
  const caution=test.rate>.98?' 接近满分，建议降低外部加成后再测。':test.left<8?' 牌库接近耗尽，建议缩短持有时间。':'';
  $('diagnosis').innerHTML=(hasComparison?'<b>'+msg+'</b>相对'+series[0].name+'的差值 95% 区间为 ['+pp(diff-margin)+', '+pp(diff+margin)+'] 个百分点。':'<b>空组合基准</b>添加小丑牌后运行模拟，即可查看组合带来的变化。')+caution;
  $('results').innerHTML=series.map(({name,stats:s,current,color})=>'<tr class="'+(current?'active':'')+'"><td>'+dot(color)+name+'</td><td>'+pct(s.rate)+'</td><td>'+pct(s.clear)+'</td><td>'+num(Math.round(s.mean))+'</td><td>'+s.left.toFixed(1)+'</td></tr>').join('');
  $('variant').innerHTML=options(series.map(s=>s.name));
  $('variant').value=String(series.length-1);
  $('traceSeed').textContent='首局种子 '+config.seed;
  $('blind').innerHTML=options(Array.from({length:test.perBlind.length},(_,i)=>'底注 '+(config.first+Math.floor(i/3))+' · '+['小盲注','大盲注','Boss'][i%3]));
  trace();graph();
}
function trace(){
  if(!latest)return;
  const {config,series}=latest, variant=series[+$('variant').value];
  const blind=Lab.run(scenario(config,variant),'none',{},config.seed,true).blinds[+$('blind').value];
  $('traceInfo').textContent=bosses[blind.boss]+'　'+num(blind.total)+' / '+num(blind.goal)+'　'+(blind.rescue?'骷髅先生救场':blind.won?'达标':'未达标')+'　✦ 表示灵魂牌';
  $('history').innerHTML=blind.log.map(h=>'<tr><td>'+h.names+'</td><td>'+(h.royal?'皇家同花顺':types[h.kind])+' Lv.'+h.level+'</td><td>'+(h.effect||'—')+'</td><td>'+num(h.chips)+' × '+num(h.mult)+'</td><td>'+num(h.points)+'</td></tr>').join('')||'<tr><td colspan="5">牌库已空，无法出牌</td></tr>';
}
function lock(flag){
  busy=flag;
  $('quickRun').disabled=flag;
  if(flag)$('quickRun').textContent='模拟中…';
  document.querySelectorAll('aside input,aside select,.team button,.team input,.team select,#export').forEach(el=>el.disabled=flag);
  $('choose').disabled=flag||lineup.length>=5;
  $('pin').disabled=flag||!lineup.length;
  $('run').textContent=flag?'停止模拟':'▶　运行模拟';
}
let cancel=false;
async function run(){
  if(busy){cancel=true;return}
  if(!validate()){edited();return}
  const config=settings(),n=config.trials;
  const series=[];
  if(config.jokers.length||config.reference.length){
    series.push({name:config.reference.length?'对照组':'空组合',team:config.reference,color:'#bfabff'});
  }
  series.push({name:config.jokers.length?'当前组合':'空组合',team:config.jokers,color:'#71e5bc',current:true});
  cancel=false;lock(true);
  $('state').className='';
  try{
    let last=0;
    for(let i=0;i<series.length;i++){
      const s=series[i];
      const cfg=scenario(config,s);
      if(i&&JSON.stringify(s.team)===JSON.stringify(series[0].team)){s.stats=series[0].stats;continue}
      let acc;
      for(let start=0;start<n;start+=8){
        if(performance.now()-last>32 || !last){
          const percent=Math.round(100*(i+start/n)/series.length);
          $('progress').firstChild.style.width=percent+'%';
          $('state').textContent='正在模拟 '+s.name+'　'+percent+'%';
          await new Promise(resolve=>setTimeout(resolve,0));
          if(cancel)return;
          last=performance.now();
        }
        acc=Lab.merge(acc,Lab.simulate(cfg,'none',{},Math.min(8,n-start),start));
      }
      s.stats=Lab.summarize(acc);
    }
    latest={config,series};
    $('sample').title=config.jokers.map(s=>nameOf(s.k)).join(' → ');
    compare();
  }catch(error){
    console.error(error);alert('模拟失败，请检查输入或刷新页面。');
  }finally{
    lock(false);edited();$('progress').firstChild.style.width='0';
    if(cancel){$('state').textContent='已停止 · 未更新结果';}
  }
}
function csv(data){
  const keys=Object.keys(data.config).filter(k=>!['reference','jokers'].includes(k));
  const records=[['方案','底注','盲注','达标率','平均盲注得分','平均出牌数','区间通关率','期末牌数','组合','参数','每局收入','每局资源','牌型手数',...keys]];
  for(const s of data.series)s.stats.perBlind.forEach((b,i)=>{
    const n=s.stats.n;
    const cfg=scenario(data.config,s);
    records.push([s.name,Math.floor(i/3)+data.config.first,['小盲注','大盲注','Boss'][i%3],b.wins/n,b.points/n,b.used/n,s.stats.clear,s.stats.left,describe(s.team),JSON.stringify(s.team),s.stats.income/n,s.stats.items/n,JSON.stringify(s.stats.counts),...keys.map(k=>typeof cfg[k]==="object"?JSON.stringify(cfg[k]):cfg[k])]);
  });
  return '\uFEFF'+records.map(r=>r.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n');
}
$('export').onclick=()=>{
  const link=document.createElement('a');
  link.href=URL.createObjectURL(new Blob([csv(latest)],{type:'text/csv;charset=utf-8'}));
  link.download='Balatro-'+latest.config.strategy+'-'+latest.config.seed+'.csv';
  link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000);
};
$('help').onclick=()=>$('manual').showModal();
$('variant').onchange=$('blind').onchange=trace;
$('quickRun').onclick=$('run').onclick=run;
window.addEventListener('resize',graph);
renderTeam();run();
