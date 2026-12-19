'use strict';
const $ = id => document.getElementById(id);
const {heroes,defaults,initial,strategies,bosses,types}=Lab;
let id='watcher', expanded=false, latest=null, busy=false;
const drafts=Object.fromEntries(Object.keys(heroes).map(h=>[h,defaults(h)]));
const pct=v=>(100*v).toFixed(1)+'%';
const pp=v=>(v>0?'+':'')+(100*v).toFixed(2);
const num=v=>!Number.isFinite(v)?"∞":Math.abs(v)>=1e10?v.toExponential(2):v.toLocaleString('zh-CN',{maximumFractionDigits:2});
const colors=['#9397b3','#bfabff','#71e5bc'];
const names=['无角色','原值','测试值'];
const dot=c=>'<i class="dot" style="--series:'+c+'"></i>';
function options(obj){return Object.entries(obj).map(([k,v])=>'<option value="'+k+'">'+v+'</option>').join('')}
const lineup=[];
const rarities=['','普通','罕见','稀有','传奇','Mod'];
const nameOf=k=>Lab.catalog[k].name;
const pure=()=>$('scope').value==='pure';
const capacity=()=>pure()||id==='custom'?5:4;
const levelKeys=Object.keys(types);
$('pack').innerHTML=options(Lab.packs);
$('stake').innerHTML=options(Lab.stakes);
$('first').innerHTML=$('last').innerHTML=options(Array.from({length:40},(_,i)=>i===39?'39 · ∞':i));
$('levelList').innerHTML=levelKeys.map(k=>'<label>'+types[k]+'<input placeholder="随统一等级" type="number" min="1" max="100000" id="lv_'+k+'"></label>').join('');
$('levelList').oninput=edited;
function list(){
  const q=$('query').value.trim().toLowerCase(),r=+$('rarity').value;
  const entries=Object.entries(Lab.catalog).filter(([key,x])=>(!r||r===x.rarity)&&(key+' '+key.replaceAll('_',' ')+' '+x.name+x.note).toLowerCase().includes(q));
  $('total').textContent=entries.length+' 张匹配　·　原版 150 张 / Mod 球 4 张';
  $('catalog').innerHTML=entries.map(([key,x])=>'<button data-key="'+key+'"><b>'+x.name+'</b><em class="r'+x.rarity+'">'+rarities[x.rarity]+'</em><small>'+x.note+'</small></button>').join('')||'<p>没有匹配的小丑牌</p>';
}
function renderTeam(){
  const cap=capacity();
  $('slots').textContent=lineup.length+' / '+cap;
  $('choose').disabled=busy||lineup.length>=cap;
  $('clear').hidden=!lineup.length;
  $('lineup').hidden=!lineup.length;
  $('teamInfo').textContent=lineup.length>cap?'超出槽位，请移除一张或选择仅测组合。':!lineup.length?'可从 150 张原版小丑牌与 4 种球中选择。想单独测试原版请选「仅测组合」。':'按左到右顺序结算。'+(id==='defect'&&!pure()?'随机球只填剩余空槽。':'')+(pure()?'无角色、原值均为空组合。':'角色在组合后结算。');
  $('lineup').innerHTML=lineup.map(({k,v},i)=>{
    const x=Lab.catalog[k];
    return '<div><b>'+ (i+1)+'　'+x.name+'</b><button class="link" data-remove="'+i+'" aria-label="移除'+x.name+'">×</button>'+(i?'<button class="link" data-left="'+i+'" aria-label="左移'+x.name+'">←</button>':'')+
      '<small>'+x.note.split(' [')[0]+'</small>'+(x.input?'<label>'+x.input+'<input type="number" required min="0" max="'+(k==='perkeo'?1:1000)+'" value="'+v+'" data-idx="'+i+'"></label>':'')+'</div>';
  }).join('');
  for(const el of [$('portrait'),$('params'),$('paramHead')])el.hidden=pure();
  for(const el of $('params').querySelectorAll('input'))el.disabled=pure()||busy;
  $('heroes').classList.toggle('muted',pure());
  $('all').hidden=pure();
}
$('lineup').oninput=e=>{lineup[e.target.dataset.idx].v=+e.target.value;edited()};
$('lineup').onclick=e=>{
  const t=e.target.dataset;
  if(t.remove!=null)lineup.splice(+t.remove,1);
  else if(t.left!=null){const i=+t.left;[lineup[i],lineup[i-1]]=[lineup[i-1],lineup[i]]}
  else return;
  renderTeam();edited();
};
$('choose').onclick=()=>{$('query').value='';$('rarity').value=0;list();$('picker').showModal();$('query').focus();$('catalog').scrollTop=0};
$('query').oninput=$('rarity').onchange=list;
$('catalog').onclick=e=>{
  const k=e.target.closest('button')?.dataset.key;
  if(!k||lineup.length>=capacity())return;
  lineup.push({k,v:0});$('picker').close();renderTeam();edited();
};
$('scope').onchange=()=>{if(pure())expanded=false;renderTeam();edited()};
$('clear').onclick=()=>{lineup.length=0;renderTeam();edited()};
function scenario(config,index){
  return {...config,jokers:index===2||index!==0&&config.scope==='both'?config.jokers:[]};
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
$('legend').innerHTML=names.map((name,i)=>'<span>'+dot(colors[i])+name+'</span>').join('');
$('heroes').innerHTML=Object.entries(heroes).map(([h,[name]])=>
  '<button data-id="'+h+'"><span class="art '+h+'" aria-hidden="true">'+(h==='custom'?'+':'')+'</span>'+name+'</button>').join('');
$('heroes').onclick=event=>{
  const target=event.target.closest('button');
  if(!target||busy||target.dataset.id===id&&!pure())return;
  if(pure())$('scope').value='test';
  id=target.dataset.id;
  controls();run();
};
function settings(){
  const config=Object.fromEntries(Object.keys(initial).map(k=>[k,['strategy','boss','pack','enhance'].includes(k)?$(k).value:+$(k).value]));
  config.levels=Object.fromEntries(levelKeys.filter(k=>$('lv_'+k).value).map(k=>[k,+$('lv_'+k).value]));
  config.jokers=lineup.map(s=>({...s}));config.scope=$('scope').value;
  return config;
}
$('first').onchange=()=>{if(+$('last').value<+$('first').value)$('last').value=$('first').value;edited()};
$('last').onchange=()=>{if(+$('first').value>+$('last').value)$('first').value=$('last').value;edited()};
function edited(){
  preview();
  const dirty=!latest||latest.id!==id||JSON.stringify(latest.config)!==JSON.stringify(settings())||lineup.length>capacity()||document.querySelector('aside input:invalid,.team input:invalid')||
    !pure()&&heroes[id][2].some(([k])=>!$(k).checkValidity()||+$(k).value!==latest.p[k])||
    Object.keys(initial).some(k=>!$(k).checkValidity());
  $('run').classList.toggle('pending',!!dirty);
  $('state').className=dirty?'dirty':'';
  $('quickRun').disabled=busy||!dirty;
  $('quickRun').textContent=busy?'模拟中…':dirty?'运行模拟':'已更新';
  $('state').textContent=dirty?'参数已变动 · 运行后更新结果':'已完成 · 相同种子可复现';
  $('export').disabled=dirty||busy;
  $('all').disabled=dirty||busy;
}
function controls(){
  for(const b of $('heroes').children)b.setAttribute('aria-pressed',String(b.dataset.id===id));
  const [name,rule,fields]=heroes[id];
  $('portrait').innerHTML='<div class="art '+id+'">'+(id==='custom'?'+':'')+'</div><div><h2>'+name+'</h2><p>'+rule+'</p></div>';
  $('params').replaceChildren();
  for(const [k,label,origin,min,max,step] of fields){
    const div=document.createElement('div');
    div.className='param';
    const attrs=' min="'+min+'" max="'+max+'" step="'+step+'" value="'+drafts[id][k]+'"';
    const icon=['electric','ice','dark','plasma','soul','shiv'].includes(k)?'<i aria-hidden="true" class="mini '+k+'"></i>':'';
    div.innerHTML='<div class="between"><label for="'+k+'">'+icon+label+'<small>原 '+origin+'</small></label>'+
      '<input required type="number" id="'+k+'"'+attrs+'></div><input aria-label="'+label+'" type="range"'+attrs+'>';
    $('params').append(div);
    const range=div.querySelector('[type=range]'),input=$(k);
    const paint=()=>range.style.setProperty('--pos',(range.value-min)*100/(max-min)+'%');
    range.oninput=()=>{input.value=range.value;input.oninput()};
    input.oninput=()=>{
      if(input.checkValidity()){range.value=input.value;drafts[id][k]=+input.value;paint()}
      edited();
    };
    paint();
  }
  renderTeam();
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
  latest.series.slice(0,3).forEach(({stats:{curve}},j)=>{
    const path=curve.map((v,i)=>(i?'L':'M')+x(i)+' '+y(v)).join(' ');
    if(j===2)content+='<defs><linearGradient id="wash" x2="0" y2="1"><stop stop-color="#71e5bc" stop-opacity=".13"/><stop offset="1" stop-color="#71e5bc" stop-opacity="0"/></linearGradient></defs><path fill="url(#wash)" d="'+path+' V'+y(0)+' H'+x(0)+'Z"/>';
    content+='<path d="'+path+'" fill="none" stroke="'+colors[j]+'" stroke-width="'+(j===1?3:2)+'" stroke-linejoin="round" '+(j===0?'stroke-dasharray="5 4"':'')+'/>';
    curve.forEach((v,i)=>content+='<circle cx="'+x(i)+'" cy="'+y(v)+'" r="'+(j===1?5:3.2)+'" fill="'+colors[j]+'"/>');
  });
  host.innerHTML='<svg role="img" aria-label="三个方案的底注达标率曲线">'+content+'</svg><div hidden id="hint"></div>';
  host.onpointermove=host.onpointerdown=event=>{
    const i=Math.min(len-1,Math.max(0,Math.round((event.clientX-host.getBoundingClientRect().left-40)/step)));
    const hint=$('hint');
    hint.hidden=false;
    hint.innerHTML='<b>底注 '+(i+first)+'</b>'+names.map((name,j)=>'<br>'+dot(colors[j])+name+'　'+pct(latest.series[j].stats.curve[i])).join('');
    hint.style.left=Math.max(0,Math.min(width-hint.offsetWidth,x(i)+10))+'px';
  };
  host.onpointerleave=()=>$('hint').hidden=true;
}
function compare(){
  const {series,config}=latest;
  const [none,base,test]=series.map(s=>s.stats);
  const {diff,margin}=Lab.paired(test,base);
  breakdown(test,config);
  $('resultName').textContent=(config.scope==='pure'?'仅测组合':heroes[latest.id][0])+' · '+strategies[config.strategy];
  const coin=config.boss==='none'?'':'<i class="coin '+config.boss+'"></i>';
  $('sample').innerHTML=coin+Lab.stakes[config.stake]+' · '+bosses[config.boss]+' · 底注 '+config.first+(config.first===config.last?'':'–'+config.last)+'　'+num(config.trials)+' 局 × '+test.perBlind.length+' 关';
  $('teamResult').textContent=config.jokers.length?'本次组合　'+config.jokers.map(s=>nameOf(s.k)).join(' → '):'';
  $('teamResult').hidden=!config.jokers.length;
  const metric=(label,value,color='inherit')=>'<div><label>'+label+'</label><strong style="color:'+color+'">'+value+'</strong></div>';
  $('metrics').innerHTML=metric('测试达标率',pct(test.rate),'var(--mint)')+
    metric('较原值',pp(diff)+'<sub>百分点</sub>',diff<0?'var(--red)':diff>0?'var(--mint)':'inherit')+
    metric('区间通关率',pct(test.clear))+metric('平均每手得分',num(Math.round(test.mean)));
  const same=(!config.jokers.length||config.scope==="both")&&(config.scope==="pure"||Object.entries(defaults(latest.id)).every(([k,v])=>latest.p[k]===v));
  const msg=same?'当前使用原值，两条曲线重合。':diff>margin?'达标率高于原值。':diff< -margin?'达标率低于原值。':'本次样本未显示明确差异。';
  const caution=test.rate>.98?' 接近满分，建议降低外部加成后再测。':test.left<8?' 牌库接近耗尽，建议缩短持有时间。':'';
  $('diagnosis').innerHTML='<b>'+msg+'</b>较无角色 '+pp(test.rate-none.rate)+' 个百分点。'+
    (same?'调整数值后可查看差值的 95% 区间。':'相对原值的 95% 区间为 ['+pp(diff-margin)+', '+pp(diff+margin)+'] 个百分点。')+caution;
  $('results').innerHTML=series.map(({name,stats:s},i)=>'<tr class="'+(i===2?'active':'')+'"><td>'+dot(colors[i]||'#62657b')+name+'</td><td>'+pct(s.rate)+'</td><td>'+pct(s.clear)+'</td><td>'+num(Math.round(s.mean))+'</td><td>'+s.left.toFixed(1)+'</td></tr>').join('');
  $('variant').innerHTML=options(series.map(s=>s.name));
  $('variant').value='2';
  $('traceSeed').textContent='首局种子 '+config.seed;
  $('blind').innerHTML=options(Array.from({length:test.perBlind.length},(_,i)=>'底注 '+(config.first+Math.floor(i/3))+' · '+['小盲注','大盲注','Boss'][i%3]));
  trace();graph();
}
function trace(){
  if(!latest)return;
  const {config,series}=latest, variant=series[+$('variant').value];
  const blind=Lab.run(scenario(config,+$('variant').value),variant.id,variant.p,config.seed,true).blinds[+$('blind').value];
  $('traceInfo').textContent=bosses[blind.boss]+'　'+num(blind.total)+' / '+num(blind.goal)+'　'+(blind.rescue?'骷髅先生救场':blind.won?'达标':'未达标')+'　✦ 表示灵魂牌';
  $('history').innerHTML=blind.log.map(h=>'<tr><td>'+h.names+'</td><td>'+(h.royal?'皇家同花顺':types[h.kind])+' Lv.'+h.level+'</td><td>'+(h.effect||'—')+'</td><td>'+num(h.chips)+' × '+num(h.mult)+'</td><td>'+num(h.points)+'</td></tr>').join('')||'<tr><td colspan="5">牌库已空，无法出牌</td></tr>';
}
function lock(flag){
  busy=flag;
  $('quickRun').disabled=flag;
  if(flag)$('quickRun').textContent='模拟中…';
  document.querySelectorAll('aside input,aside select,.team button,.team input,.team select,nav button,#reset,#all,#export').forEach(el=>el.disabled=flag);
  if(pure())for(const el of $('params').querySelectorAll('input'))el.disabled=true;
  $('choose').disabled=flag||lineup.length>=capacity();
  $('run').textContent=flag?'停止模拟':'▶　运行模拟';
}
let cancel=false;
async function run(){
  if(busy){cancel=true;return}
  if(lineup.length>capacity()){$('state').textContent='组合超出可用槽位';return}
  const invalid=document.querySelector('aside input:invalid,.team input:invalid');
  if(invalid){
    if(invalid.closest('details'))invalid.closest('details').open=true;
    invalid.reportValidity();edited();return;
  }
  const config=settings(),p={...drafts[id]},n=config.trials;
  const series=[{id:'none',name:'无角色',p:{}},{id,name:heroes[id][0]+' · 原值',p:defaults(id)},
    {id,name:heroes[id][0]+' · 测试',p}];
  if(pure()){
    series[1]={id:'none',name:'空组合 · 原值',p:{}};
    series[2]={id:'none',name:'原版 / 球 · 测试',p:{}};
  }
  if(expanded&&!pure())for(const h in heroes)if(h!==id&&h!=='custom')series.push({id:h,name:heroes[h][0]+' · 原值',p:defaults(h)});
  cancel=false;lock(true);
  $('state').className='';
  try{
    let last=0;
    for(let i=0;i<series.length;i++){
      const s=series[i];
      const cfg=scenario(config,i);
      if(i>0&&s.id===series[i-1].id&&JSON.stringify(s.p)===JSON.stringify(series[i-1].p)&&cfg.jokers.length===scenario(config,i-1).jokers.length){s.stats=series[i-1].stats;continue}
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
        acc=Lab.merge(acc,Lab.simulate(cfg,s.id,s.p,Math.min(8,n-start),start));
      }
      s.stats=Lab.summarize(acc);
    }
    latest={config,id,p,series};
    $('all').textContent=expanded?'收起全部角色':'查看全部角色';
    $('sample').title=config.jokers.map(s=>nameOf(s.k)).join(' → ');
    compare();
  }catch(error){
    console.error(error);alert('模拟失败，请检查输入或刷新页面。');
  }finally{
    lock(false);edited();$('progress').firstChild.style.width='0';
    if(cancel){$('state').textContent='已停止 · 未更新结果';expanded=latest?.series.length>3}
  }
}
function csv(data){
  const keys=Object.keys(data.config);
  const records=[['方案','底注','盲注','达标率','平均盲注得分','平均出牌数','区间通关率','期末牌数','参数','每局收入','每局资源','牌型手数',...keys]];
  for(const s of data.series)s.stats.perBlind.forEach((b,i)=>{
    const n=s.stats.n;
    const cfg=scenario(data.config,data.series.indexOf(s));
    records.push([s.name,Math.floor(i/3)+data.config.first,['小盲注','大盲注','Boss'][i%3],b.wins/n,b.points/n,b.used/n,s.stats.clear,s.stats.left,JSON.stringify(s.p),s.stats.income/n,s.stats.items/n,JSON.stringify(s.stats.counts),...keys.map(k=>typeof cfg[k]==="object"?JSON.stringify(cfg[k]):cfg[k])]);
  });
  return '\uFEFF'+records.map(r=>r.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n');
}
$('export').onclick=()=>{
  const link=document.createElement('a');
  link.href=URL.createObjectURL(new Blob([csv(latest)],{type:'text/csv;charset=utf-8'}));
  link.download='Balatro-'+id+'-'+latest.config.strategy+'-'+latest.config.seed+'.csv';
  link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000);
};
$('help').onclick=()=>$('manual').showModal();
$('variant').onchange=$('blind').onchange=trace;
$('quickRun').onclick=$('run').onclick=run;
$('all').onclick=()=>{expanded=!expanded;run()};
$('reset').onclick=()=>{drafts[id]=defaults(id);controls();run()};
window.addEventListener('resize',graph);
controls();run();
