'use strict';
const $ = id => document.getElementById(id);
const {initial,strategies,bosses,types}=Lab;
let game=null,latest=null,busy=false,reference=[],source='all';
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
  if(x.input&&live()&&['campfire','chaos','astronomer','hallucination','diet_cola','perkeo'].includes(s.k))return '';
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
  $('pin').disabled=busy||!lineup.length;
  $('reference').hidden=!reference.length;
  $('referenceName').textContent='对照组　'+describe(reference);
  $('teamInfo').textContent=lineup.length?'按从左到右的顺序结算。':'可空手开始，或加入原版、Mod 和自定义小丑牌。';
  $('lineup').innerHTML=lineup.map((s,i)=>{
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
$('unpin').onclick=()=>{reference=[];renderTeam();edited()};
function validate(){
  const invalid=document.querySelector('aside input:invalid,.team input:invalid');
  if(!invalid)return true;
  for(let el=invalid.parentElement;el;el=el.parentElement)if(el.tagName==='DETAILS')el.open=true;
  invalid.reportValidity();return false;
}
function scenario(config,s){
  const {reference,...settings}=config;
  return {...settings,jokers:s.team};
}
function preview(){
  const c=settings();
  const k=c.strategy==='smart'?'high':c.strategy==='kings'?'pair':c.strategy==='royal'?'sf':c.strategy;
  const [a,b]=Lab.handBase(k,c.levels[k]||c.level);
  $('preview').textContent=Lab.packs[Lab.deckMode(c)]+ (live()?'': ' · '+types[k]+' '+num(a)+' × '+num(b))+'　小盲注 '+num(Lab.goalAt(c.first,c.stake))+' → '+num(Lab.goalAt(c.last,c.stake))+(c.stake>=4?' · 弃牌 −1':'');
}
function breakdown(s,c){
  $('benefit').textContent='每局平均　净收入 $'+num(s.income/s.n)+'　资源 '+num(s.items/s.n)+'　节省 $'+num(s.saved/s.n)+'　组合售价 $'+num(s.value/s.n)+(s.credit?'　额度 $'+num(s.credit/s.n):'')+(s.rights?'　允许重复购买':'');
  $('distribution').innerHTML=Object.entries({...types,royal:'皇家同花顺'}).map(([k,t])=>{
    const n=s.counts[k]||0,rate=n/(s.used||1);
    return '<div title="'+num(n)+' 手" style="--rate:'+rate*100+'%">'+t+' <b>'+pct(rate)+'</b></div>';
  }).join('');
}
$('strategy').innerHTML=options(strategies);
$('boss').innerHTML=options(bosses);
for(const [k,v] of Object.entries(initial)){
  if(k==='support')continue;
  $(k).value=v;
  $(k).oninput=edited;
}
$('seal').onchange=$('edition').onchange=edited;
function settings(){
  const config=Object.fromEntries(Object.keys(initial).filter(k=>k!=="support").map(k=>[k,['strategy','boss','pack','enhance'].includes(k)?$(k).value:+$(k).value]));
  config.support=0;config.cashout=true;
  config.seal=$('seal').value;
  config.edition=$('edition').value;
  config.levels=Object.fromEntries(levelKeys.filter(k=>$('lv_'+k).value).map(k=>[k,+$('lv_'+k).value]));
  config.jokers=structuredClone(lineup);config.reference=structuredClone(reference);
  return config;
}
$('first').onchange=()=>{if(+$('last').value<+$('first').value)$('last').value=$('first').value;edited()};
$('last').onchange=()=>{if(+$('first').value>+$('last').value)$('first').value=$('last').value;edited()};
function edited(){
  preview();
  if(live()){
    $('state').textContent='';
    $('run').textContent='自动打完本关';
    if(!game||game.done)intro();
    return;
  }
  $('run').textContent='运行对比';
  document.querySelector('article').hidden=!latest;
  $('batchIntro').hidden=!!latest;
  const dirty=!latest||JSON.stringify(latest.config)!==JSON.stringify(settings())||!!document.querySelector('aside input:invalid,.team input:invalid');
  $('run').classList.toggle('pending',!!dirty);
  $('pending').hidden=!dirty||!latest;
  $('state').className=dirty?'dirty':'';
  $('state').textContent=!latest?'':dirty?'参数已变动 · 运行后更新结果':'已完成 · 相同种子可复现';
}
function compare(){
  const {series,config}=latest;
  const test=series.at(-1).stats,base=series[0].stats;
  const hasComparison=series.length>1;
  const {diff,margin}=Lab.paired(test,base);
  breakdown(test,config);
  $('resultName').textContent=(config.jokers.length?'当前组合':'空组合')+' · '+strategies[config.strategy];
  $('sample').innerHTML=Lab.stakes[config.stake]+' · '+bosses[config.boss]+' · 底注 '+config.first+(config.first===config.last?'':'–'+config.last)+'　'+num(config.trials)+' 局 × '+test.perBlind.length+' 关';
  $('teamResult').textContent=(config.reference.length?'对照　'+describe(config.reference)+'　 /　':'')+'当前　'+describe(config.jokers);
  $('teamResult').hidden=!hasComparison;
  const metric=(label,value,color='inherit')=>'<div><label>'+label+'</label><strong style="color:'+color+'">'+value+'</strong></div>';
  $('metrics').innerHTML=metric('盲注达标率',pct(test.rate),'var(--mint)')+
    metric('较'+series[0].name,hasComparison?pp(diff)+'<sub>百分点</sub>':'—',diff<0?'var(--red)':diff>0?'var(--mint)':'inherit')+
    metric('区间通关率',pct(test.clear))+metric('平均每手得分',num(Math.round(test.mean)));
  const msg=diff>margin?'达标率提高。':diff< -margin?'达标率降低。':'本次样本未显示明确差异。';
  const caution=test.left<8?' 牌库接近耗尽，建议缩短持有时间。':'';
  $('diagnosis').innerHTML=(hasComparison?'<b>'+msg+'</b>相对'+series[0].name+'的差值 95% 区间为 ['+pp(diff-margin)+', '+pp(diff+margin)+'] 个百分点。':'<b>空组合基准</b>添加小丑牌后运行模拟，即可查看组合带来的变化。')+caution;
  $('results').innerHTML=series.map(({name,stats:s,current,color})=>'<tr class="'+(current?'active':'')+'"><td>'+dot(color)+name+'</td><td>'+pct(s.rate)+'</td><td>'+pct(s.clear)+'</td><td>'+num(Math.round(s.mean))+'</td><td>'+s.left.toFixed(1)+'</td></tr>').join('');
}
function lock(flag){
  busy=flag;
  document.body.classList.toggle('playing',flag&&live());
  document.querySelectorAll('aside input,aside select,.team button,.team input,.team select,#mode').forEach(el=>el.disabled=flag);
  $('choose').disabled=flag||lineup.length>=5;
  $('pin').disabled=flag||!lineup.length;
  $('run').textContent=flag?'停止模拟':'运行对比';
}
let cancel=false;
async function batch(){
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

const live=()=>$('mode').value==='live';
const desk=$('desk');
const money=n=>n<0?'−$'+num(-n):'$'+num(n);
const delta=n=>(n>0?'+':'')+money(n);
const blindName=v=>'底注 '+v.ante+' · '+['小盲注','大盲注',v.boss==='none'?'Boss':bosses[v.boss]][v.pos];
function intro(){
  const c=settings(),first=Lab.goalAt(c.first,c.stake);
  const interest=Math.max(0,Math.min(5,Math.floor(c.money/5)))*(1+countMoon(c));
  desk.innerHTML='<h2>经营模拟</h2><p>选「自动打完本关」，每关过后自己逛商店。选「自动打完本局」，系统会购物、开包、刷新和使用消耗牌，直到失败或通关。</p>'+
    '<div class="opening">'+[['首关目标',num(first)+' 分'],['起始资金',money(c.money)],['当前预计利息',money(interest)]].map(([k,v])=>'<div><small>'+k+'</small><b>'+v+'</b></div>').join('')+'</div>'+
    '<p>每剩一次出牌多拿 $1。每存 $5 多收 $1 基础利息，存到 $25 封顶。首店必有小丑包。</p>'+
    '<small>托管沿用你的打法，不主动卖出开局指定或手动买入的牌。自动生成的球可被替换。塔罗牌自动选目标，部分卡池和生成效果有简化。</small>';
}
const countMoon=c=>c.jokers.filter(s=>s.k==='to_the_moon').length;
function ledger(s){
  const t=s.history.at(-1);
  const line=(label,value)=>'<div><span>'+label+'</span><b>'+value+'</b></div>';
  const tx=t.transactions.map(x=>line(x.label,delta(x.change))).join('');
  return '<div class="balance"><small>可用资金'+(s.credit?' · 可借至 −$20':'')+'</small><strong>'+money(s.money)+'</strong>'+
    (s.done?'<small>本次经营已结束</small>':'<div>预计利息 <b>'+delta(s.interest)+'</b></div><small>'+
      (s.nextInterest==null?'已达到利息上限':'再存 '+money(s.nextInterest-s.money)+' 可提高利息')+'</small>')+'</div>'+
    '<div class="bill"><h3>本关收益 <b>'+delta(t.income)+'</b></h3>'+
    line('开局余额',money(t.opening))+line('盲注奖金',delta(t.reward))+line('剩余出牌',delta(t.unused))+
    line('牌效与自动出售',delta(t.effects))+(t.rent?line('租金',delta(-t.rent)):'')+line('利息',delta(t.interest))+
    '<div class="subtotal">结算余额<b>'+money(t.balance)+'</b></div></div>'+
    (tx?'<div class="bill trades"><h3>本店流水 <b>'+delta(s.money-t.balance)+'</b></h3>'+tx+'</div>':'');
}
function merchandise(s,o,i){
  if(!o)return '<div class="goods sold">已'+(s.pack?'选取':'售出')+'</div>';
  const cost=o.cost,after=s.money-cost;
  const interest=Math.max(0,Math.min(s.cap,Math.floor((after-s.rent)/5)*s.interestRate));
  const hint=o.reason||(!s.pack&&cost?'余 '+money(after)+' · 利息 '+money(interest):'');
  const text=s.pack?'选取':({joker:'购买',voucher:'兑换',pack:'开包'}[o.type]||'买并使用');
  return '<div class="goods '+o.type+'"><div class="between"><small>'+o.category+'</small>'+
    (s.pack?'':'<b class="price">'+money(cost)+'</b>')+'</div><strong>'+o.name+'</strong><span>'+o.note+'</span>'+
    '<div class="buy"><button data-do="'+(s.pack?'take':'buy')+'" data-i="'+i+'" aria-label="'+text+o.name+'" '+(o.reason?'disabled':'')+'>'+text+'</button>'+
    '<small>'+hint+'</small></div></div>';
}
function inventory(s){
  const row=s.team.map((slot,i)=>{
    const x=Lab.catalog[slot.k];
    const move=(action,label,arrow)=>'<button data-do="'+action+'" data-i="'+i+'" aria-label="'+label+x.name+'">'+arrow+'</button>';
    const controls=(i?move('left','左移','←'):'')+(i<s.team.length-1?move('right','右移','→'):'')+
      '<button class="sell" data-do="sell" data-i="'+i+'" aria-label="卖出'+x.name+'">卖 '+money(slot.sell)+'</button>';
    return '<div class="holding"><div><b>'+x.name+'</b><small>'+x.note.split(' [')[0]+
      (slot.progress?' · '+slot.progress:'')+'</small></div>'+(s.done?'':'<div class="moves">'+controls+'</div>')+'</div>';
  }).join('');
  const resources=s.inventory.map((o,i)=>{
    const locked=s.pack||s.done;
    const controls='<div class="moves"><button data-do="use" data-i="'+i+'" '+(o.reason?'disabled':'')+'>'+(o.reason||'使用')+'</button>'+
      '<button class="sell" data-do="cash" data-i="'+i+'">卖 '+money(o.sale)+'</button></div>';
    return '<div class="holding"><div><b>'+(o.negative?'负片 · ':'')+o.name+'</b><small>'+o.note+'</small></div>'+(locked?'':controls)+'</div>';
  }).join('');
  const supplies=resources?'<div class="inventory"><h2>消耗牌 <small>'+s.inventory.filter(x=>!x.negative).length+' / '+s.capacity+'　保留到下关或使用、出售</small></h2>'+resources+'</div>':'';
  return supplies+'<div class="inventory"><h2>当前阵容 <small>'+s.team.length+' / 5</small></h2>'+
    (row||'<small>暂无小丑牌</small>')+
    (s.owned.length?'<p>优惠券　'+s.owned.join(' · ')+'</p>':'')+
    '<details id="levelsNow"><summary>牌型等级 · 牌库 '+s.deck+' 张</summary><div class="levelGrid">'+
    Object.entries(s.levels).map(([k,v])=>'<span>'+types[k]+' <b>Lv.'+v+'</b></span>').join('')+'</div></details></div>';
}
function audit(s){
  let gains=0,costs=0,sales=0;
  const rows=s.history.map(t=>{
    let out=0,back=0;
    gains+=t.income;
    for(const x of t.transactions)if(x.change<0)out-=x.change;else back+=x.change;
    costs+=out;sales+=back;
    const purchases=t.transactions.map(x=>(x.automatic?'托管 · ':'')+x.label+(x.change?' '+delta(x.change):'')).join('，');
    return '<tr><td>'+blindName(t)+'</td><td>'+num(t.total)+' / '+num(t.goal)+'</td><td>'+(types[t.best]||'—')+'</td><td>'+money(t.opening)+'</td><td>'+money(t.reward)+'</td><td>'+money(t.unused)+'</td><td>'+money(t.effects)+'</td><td>'+money(t.rent)+'</td><td>'+money(t.interest)+'</td><td>'+money(out)+'</td><td>'+money(back)+'</td><td>'+money(t.balance-out+back)+'</td><td class="record">'+(purchases||'—')+'</td></tr>';
  });
  return '<details id="audit" '+(s.done?'open':'')+'><summary>全程账本　<small>'+s.history.length+' 关 · 收益 '+money(gains)+' · 店内支出 '+money(costs)+' · 店内入账 '+money(sales)+'</small></summary>'+
    '<div class="wide"><table><thead><tr><th>盲注</th><th>得分 / 目标</th><th>主力牌型</th><th>期初</th><th>奖金</th><th>余手</th><th>牌效</th><th>租金</th><th>利息</th><th>支出</th><th>店内入账</th><th>余额</th><th>商店操作</th></tr></thead><tbody>'+rows.join('')+'</tbody></table></div></details>';
}
function display(s){
  const t=s.receipt;
  const keep=[...desk.querySelectorAll('details[open]')].map(x=>x.id);
  const status=t.rescue?'骷髅先生救场':!t.won?'未过关':s.done?'区间通关':'已过关';
  const next=s.done?'<button class="primary" data-do="reset">返回开局设置</button>':
    '<div class="next"><label>下关打法<select id="nextStrategy" '+(s.pack?'disabled':'')+'>'+options(Economy.strategies)+'</select></label>'+
      '<button class="primary" data-do="next" '+(s.pack?'disabled':'')+'>自动打完本关</button>'+
      '<button class="whole" data-do="finish">自动打完本局</button></div>';
  const shopTitle=s.pack?s.pack.name+' · 还可选 '+s.pack.left+' 张':'商店';
  const shopButton=s.pack?'<button data-do="skip">跳过剩余</button>':
    '<button data-do="reroll" '+(s.canReroll?'':'disabled')+'>刷新 '+(s.reroll===0?'免费':money(s.reroll))+'</button>';
  const goods=s.pack?s.pack.choices:s.offers;
  const shop='<section class="shop"><div class="between"><h2>'+shopTitle+'</h2>'+shopButton+'</div>'+
    '<div class="shelf">'+goods.map((o,i)=>merchandise(s,o,i)).join('')+'</div>'+
    '<small>'+(s.pack?'选取后立即生效，也可卖出小丑牌腾出位置。':'余额与利息按扣款后估算，未计新牌效果。刷新只更换普通货位。')+'</small></section>';
  const wins=s.history.filter(h=>h.won).length;
  const hands=s.history.reduce((n,h)=>n+h.used,0);
  const completed='<div class="runSummary"><h2>'+(t.won?'区间通关':'止步于 '+blindName(t))+'</h2>'+
    '<p>通过 '+wins+' / '+(3*(s.last-s.history[0].ante+1))+' 关　累计出牌 '+hands+' 次　'+
    (t.won?'末关超出目标 '+num(t.total-t.goal):'末关还差 '+num(t.goal-t.total))+' 分</p></div>';
  desk.innerHTML='<div class="roundHead"><div><small>'+blindName(t)+'　<span class="'+(t.won?'win':'loss')+'">'+status+'</span></small>'+
    '<h2>'+num(t.total)+' <small>/ '+num(t.goal)+' 分</small></h2>'+
    (t.best?'<div class="lead">'+types[t.best]+' 贡献 '+num(t.bestPoints)+' 分</div>':'')+
    '<small>出牌 '+t.used+' 次 · 弃牌 '+t.discards+' 次'+(s.next?'　下关 '+blindName(s.next)+' · '+num(s.next.goal)+' 分':'')+'</small></div>'+next+'</div>'+
    '<div class="market"><div class="finances">'+ledger(s)+'</div><div class="manage">'+
    (s.done?completed:shop)+inventory(s)+'</div></div>'+
    audit(s)+'<div role="status" id="notice"></div>';
  if(!s.done)$('nextStrategy').value=s.strategy;
  for(const id of keep)if($(id))$(id).open=true;
  $('run').hidden=s.done;
}
function reset(){
  game=null;lock(false);$('run').hidden=false;edited();
  window.scrollTo(0,0);
}
desk.onchange=e=>{
  if(e.target.id==='nextStrategy')game.act('strategy',e.target.value);
};
desk.onclick=e=>{
  const btn=e.target.closest('button[data-do]');
  if(!btn||btn.disabled)return;
  const action=btn.dataset.do;
  if(action==='reset')return reset();
  if(action==='finish')return finishRun();
  if(action==='pause'){pauseRequested=true;return}
  try{
    const wasPack=!!desk.querySelector('[data-do=skip]');
    const s=game.act(action,+btn.dataset.i);
    display(s);
    if(action==='next')window.scrollTo(0,0);
    else if(wasPack!==!!s.pack)desk.querySelector('.shop')?.scrollIntoView({block:'nearest'});
  }catch(error){$('notice').textContent=error.message}
};
$('mode').onchange=()=>{
  document.body.className=live()?'live':'batchMode';
  $('pack').querySelector('[value="auto"]').disabled=live();
  if(live()&&$('pack').value==='auto')$('pack').value='normal';
  $('strategy').innerHTML=options(live()?Economy.strategies:strategies);
  $('strategy').value=live()?'smart':initial.strategy;
  renderTeam();$('run').classList.remove('pending');
  edited();
};
let pauseRequested=false,autoBusy=false;
async function finishRun(){
  if(autoBusy||!game||game.done)return;
  autoBusy=true;pauseRequested=false;$('run').hidden=true;
  window.scrollTo(0,0);
  desk.innerHTML='<div class="running"><h2>整局托管中</h2><p id="autoInfo" role="status"></p>'+
    '<progress id="autoProgress"></progress><button data-do="pause">暂停托管</button></div>';
  let message='';
  try{
    let s=game.state;
    while(!s.done&&!pauseRequested){
      $('autoInfo').textContent=blindName(s.receipt)+' 已通过 · 余额 '+money(s.money)+' · 正在经营商店';
      $('autoProgress').max=3*(s.last-s.history[0].ante+1);
      $('autoProgress').value=s.history.length;
      await new Promise(resolve=>setTimeout(resolve,30));
      if(!pauseRequested)s=game.autoStep();
    }
    if(!s.done)message='托管已暂停，可继续购物或重新托管。';
  }catch(error){
    console.error(error);message='托管中断。'+error.message;
  }finally{
    autoBusy=false;
    display(game.state);
    $('notice').textContent=message;
  }
}
function begin(whole){
  if(!validate())return;
  game=Economy.start(settings());
  lock(true);$('run').textContent='结束本次经营';
  display(game.state);
  window.scrollTo(0,0);
  if(whole)return finishRun();
}
$('finishRun').onclick=()=>begin(true);
$('run').onclick=()=>{
  if(!live())return batch();
  if(game){
    if(confirm('结束本次经营并返回开局设置？本次进度将清除。'))reset();
    return;
  }
  begin(false);
};
$('mode').onchange();
