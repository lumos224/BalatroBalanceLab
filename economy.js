// Seeded run controller. Shop randomness is separate from shuffles and Joker effects.
const Economy=(()=>{
  'use strict';
  const L=typeof module==='undefined'?Lab:require('./engine');
  const J=typeof module==='undefined'?Jokers:require('./jokers');
  const policy=typeof module==='undefined'?AutoShop:require('./autoshop');
  const strategies={smart:'自动择优',...L.strategies};
  const planets={high:'冥王星',pair:'水星',two:'天王星',three:'金星',straight:'土星',flush:'木星',
    house:'地球',four:'火星',sf:'海王星',five:'行星 X',fh:'谷神星',ff:'阋神星'};
  // Only vouchers that can affect the automatic simulation are offered.
  const vouchers={
    stock:['库存过剩','商店货位 +1'],stock2:['库存过剩加强版','商店货位再 +1','stock'],
    sale:['清仓特卖','商品和卡包打七五折'],sale2:['清仓大甩卖','商品和卡包打五折','sale'],
    reroll:['刷新盈余','刷新起价 −$2'],reroll2:['刷新过剩','刷新起价再 −$2','reroll'],
    hands:['抓手','每关出牌 +1'],hands2:['玉米片钳','每关出牌再 +1','hands'],
    drops:['浪费','每关弃牌 +1'],drops2:['回收术','每关弃牌再 +1','drops'],
    size:['画笔','手牌上限 +1'],size2:['调色板','手牌上限再 +1','size'],
    seed:['种子资金','每关基础利息上限升至 $10'],tree:['摇钱树','每关基础利息上限升至 $20','seed'],
    planet:['行星商人','商店行星牌权重翻倍'],planet2:['行星大亨','行星牌权重再翻倍','planet'],
    tarot:['塔罗商人','商店塔罗牌权重翻倍'],tarot2:['塔罗大亨','塔罗牌权重再翻倍','tarot'],
    crystal:['水晶球','消耗牌槽位 +1'],
    telescope:['望远镜','天体包必含打出最多的牌型对应行星']
  };
  const tarot={
    hermit:['隐者','付款后翻倍现金，最多获得 $20'],
    temperance:['节制','获得所有小丑牌售价之和，最多 $50'],
    judgement:['审判','生成一张随机小丑牌'],
    priestess:['女祭司','生成最多两张行星牌，需有空位'],
    magician:['魔术师','2 张牌变为幸运牌','lucky',2],
    empress:['皇后','2 张牌变为倍率牌','mult',2],
    hierophant:['教皇','2 张牌变为奖励牌','bonus',2],
    chariot:['战车','1 张牌变为钢铁牌','steel',1],
    lovers:['恋人','1 张牌变为万能牌','wild',1],
    justice:['正义','1 张牌变为玻璃牌','glass',1],
    devil:['恶魔','1 张牌变为黄金牌','gold',1],
    hanged:['倒吊人','移除最多 2 张低点数牌'],
    strength:['力量','2 张牌点数 +1，A 后为 2'],
    death:['死神','将一张低点数牌变成另一张高点数牌'],
    world:['世界','最多 3 张牌变为黑桃',0],sun:['太阳','最多 3 张牌变为红桃',1],
    moon:['月亮','最多 3 张牌变为梅花',2],star:['星星','最多 3 张牌变为方片',3]
  };
  const spectral={
    wraith:['怨灵','生成稀有小丑牌，余额归零'],
    immolate:['献祭','随机移除最多 5 张牌，获得 $20'],
    cryptid:['神秘生物','随机复制一张牌两次'],
    talisman:['护身符','为一张牌加金封','gold'],trance:['恍惚','为一张牌加蓝封','blue'],
    deja:['既视感','为一张牌加红封','red'],medium:['灵媒','为一张牌加紫封','purple']
  };
  const packs={buffoon:'小丑包',planet:'天体包',tarot:'秘术包',standard:'标准包',spectral:'幻灵包'};
  const enhancements={bonus:'奖励',mult:'倍率',glass:'玻璃',steel:'钢铁',lucky:'幸运',gold:'黄金',wild:'万能'};
  const pool=Object.keys(J.cards).filter(k=>J.cards[k].source==='base'&&J.cards[k].rarity<=3);
  const amount=(price,rate)=>Math.max(1,Math.floor((price+.5)*rate));
  const value=(k,rate)=>J.cards[k].cost?Math.max(1,Math.floor(amount(J.cards[k].cost,rate)/2)):0;
  const credit=j=>j.slots.some(s=>s.k==='credit_card')?20:0;

  function start(settings={}){
    const c=structuredClone({...L.initial,strategy:'smart',...settings,cashout:true,support:0});
    if(!Object.hasOwn(strategies,c.strategy)||c.first>c.last)throw Error('牌局设置无效');
    const rounds=L.campaignRounds(c);
    const random=L.rng(c.seed^0x47222);
    const pick=a=>a[Math.floor(random()*a.length)];
    const weighted=entries=>{
      let x=random()*entries.reduce((sum,[,w])=>sum+w,0);
      return entries.find(([,w])=>(x-=w)<0)[0];
    };
    const owned=new Set(),usedPlanets=new Set(),history=[];
    let automatic=false;
    let j,deck,receipt,done,record,voucher,offers,pack,paid,freeUsed;
    const has=k=>owned.has(k);
    const tier=k=>has(k+'2')?2:has(k)?1:0;
    const rate=()=>[1,.75,.5][tier('sale')];
    const price=o=>{
      if(o.type==='voucher')return 10;
      if(o.rental)return 1;
      if(j.f.astronomer&&(o.type==='planet'||o.type==='pack'&&o.key==='planet'))return 0;
      return amount(o.cost,rate());
    };
    const level=k=>(c.levels?.[k]||c.level||1)+(j.levels[k]||0);
    const free=()=>j.slots.find(s=>s.k==='chaos'&&!freeUsed.has(s));
    const rerollCost=()=>free()?0:5-2*tier('reroll')+paid;
    const canPay=cost=>cost===0||j.money-cost>=-credit(j);
    const saleTotal=()=>j.slots.reduce((n,s)=>n+s.sell,0);
    const bump=k=>{for(const s of j.slots)if(s.k===k)s.v++};
    function transact(label,change){
      j.money+=change;
      record.transactions.push({label,change,balance:j.money,automatic});
    }
    function joker(blocked=[],rare=false){
      const rarity=rare?3:weighted([[1,70],[2,25],[3,5]]);
      const eligible=pool.filter(k=>{
        if(!j.f.ring_master&&(blocked.includes(k)||j.slots.some(s=>s.k===k)))return false;
        if(k==='cavendish')return j.bananaGone;
        if(k==='gros_michel')return !j.bananaGone;
        if(k==='stone')return deck.some(c=>c.stone);
        const needs={steel_joker:'steel',glass:'glass',lucky_cat:'lucky',ticket:'gold'}[k];
        return !needs||deck.some(c=>c.en===needs);
      });
      const key=pick(eligible.filter(k=>J.cards[k].rarity===rarity))||pick(eligible);
      return {type:'joker',key,cost:J.cards[key].cost,rental:c.stake>=7&&random()<.3};
    }
    function consumable(type,blocked=[]){
      const keys=Object.keys({planet:planets,tarot,spectral}[type]).filter(k=>
        type!=='planet'||!['five','fh','ff'].includes(k)||j.counts[k]);
      return {type,key:pick(keys.filter(k=>!blocked.includes(k)))||pick(keys),cost:3};
    }
    function stock(existing=[]){
      const row=existing.slice();
      while(row.length<2+tier('stock')){
        const type=weighted([['joker',20],['tarot',4*2**tier('tarot')],['planet',4*2**tier('planet')]]);
        const blocked=row.filter(o=>o?.type===type).map(o=>o.key);
        row.push(type==='joker'?joker(blocked):consumable(type,blocked));
      }
      return row;
    }
    function booster(first){
      const key=first?'buffoon':weighted([['buffoon',2],['planet',6],['standard',6],['tarot',6],['spectral',.9]]);
      const size=first?0:weighted([[0,8],[1,4],[2,1]]);
      const shown=(['buffoon','spectral'].includes(key)?2:3)+(size?2:0);
      return {type:'pack',key,shown,limit:size===2?2:1,size,cost:[4,6,8][size]};
    }
    function fillInventory(){
      for(const item of j.inventory)if(!item.key){
        const blocked=j.inventory.filter(o=>o.type===item.type).map(o=>o.key);
        item.key=consumable(item.type,blocked).key;
      }
    }
    function dealShop(){
      paid=0;freeUsed=new Set();pack=null;
      offers=stock();
      const first=history.length===1;
      offers.push(booster(first),booster(false));
      if(first||receipt.pos===2){
        const eligible=Object.keys(vouchers).filter(k=>!has(k)&&(!vouchers[k][2]||has(vouchers[k][2])));
        const key=pick(eligible);
        voucher=key?{type:'voucher',key,cost:10}:null;
      }
      if(voucher)offers.push(voucher);
    }
    function advance(){
      const frame=rounds.next();
      ({receipt,j,cards:deck}=frame.value);
      J.resolve(j);
      fillInventory();
      done=frame.done;
      record={...receipt,transactions:[]};
      history.push(record);
      if(!done)dealShop();
      else{offers=[];pack=null}
    }
    function openPack(o){
      const choices=[];
      if(o.key==='planet'&&has('telescope')){
        const key=Object.keys(j.counts).sort((a,b)=>j.counts[b]-j.counts[a])[0];
        if(key)choices.push({type:'planet',key});
      }
      while(choices.length<o.shown){
        const blocked=choices.map(x=>x.key);
        if(o.key==='buffoon')choices.push(joker(blocked));
        else if(o.key==='standard'){
          const card={r:2+Math.floor(random()*13),s:Math.floor(random()*4)};
          if(random()<.4)card.en=pick(Object.keys(enhancements));
          choices.push({type:'standard',card});
        }else choices.push(consumable(o.key,blocked));
      }
      pack={name:packs[o.key],left:o.limit,choices};
      for(const s of j.order)if(s?.k==='hallucination'&&random()<.5*2**(j.f.oops||0))J.grant(j,'tarot');
      fillInventory();
    }
    function redeem(key){
      const prior=rate();
      owned.add(key);
      if(prior!==rate())for(const s of j.slots)if(!s.rental)s.sell+=value(s.k,rate())-value(s.k,prior);
      if(key.startsWith('stock')){
        const n=1+tier('stock');
        offers=stock(offers.slice(0,n)).concat(offers.slice(n));
      }
      if(key==='crystal')j.capacity++;
      if(key.startsWith('hands'))c.hands++;
      if(key.startsWith('drops'))c.discards++;
      if(key.startsWith('size'))c.handSize++;
      if(key==='seed'||key==='tree')j.interestCap=key==='tree'?20:10;
      voucher=null;
    }
    function recruit(k,rental=false){
      const s=J.slot(k,0,{},j);
      s.rental=rental;
      s.auto=automatic;
      s.sell=rental?1:value(k,rate());
      if(k==='fortune_teller')s.v=j.tarots||0;
      if(k==='satellite')s.v=usedPlanets.size;
      j.slots.push(s);
      J.resolve(j);
    }
    function planet(key){
      bump('constellation');
      if(!usedPlanets.has(key))bump('satellite');
      usedPlanets.add(key);
      j.levels[key]=(j.levels[key]||0)+1;
    }
    function addCard(card){deck.push({...card});j.added++}
    function consume(o){
      const {key,type}=o;
      if(type==='planet')return planet(key);
      if(type==='standard')return addCard(o.card);
      if(type==='joker')return recruit(key,o.rental);
      if(type==='voucher')return redeem(key);
      if(type==='pack')return openPack(o);
      if(type==='tarot'){j.tarots=(j.tarots||0)+1;bump('fortune_teller')}
      // Abstract targeted effects to a sample from the deck, not the next draw.
      const sample=deck.slice();
      for(let i=sample.length-1;i>0;i--){
        const t=Math.floor(random()*(i+1));
        [sample[i],sample[t]]=[sample[t],sample[i]];
      }
      const hand=sample.slice(0,c.handSize);
      const plain=hand.filter(x=>x.r).sort((a,b)=>a.r-b.r);
      const target=plain.at(-1);
      const info=(type==='tarot'?tarot:spectral)[key];
      switch(key){
        case 'hermit':transact('隐者',Math.max(0,Math.min(20,j.money)));break;
        case 'temperance':transact('节制',Math.min(50,saleTotal()));break;
        case 'judgement':recruit(joker().key);break;
        case 'wraith':recruit(joker([],true).key);transact('怨灵归零',-j.money);break;
        case 'priestess':
          J.grant(j,'planet');J.grant(j,'planet');fillInventory();break;
        case 'immolate':case 'hanged':{
          const removed=key==='immolate'?hand.slice(0,5):plain.slice(0,2);
          for(const card of removed){deck.splice(deck.indexOf(card),1);J.destroyed(j,card)}
          if(key==='immolate')transact('献祭',20);
          break;
        }
        case 'cryptid':if(hand.length){addCard(hand[0]);addCard(hand[0])}break;
        case 'strength':for(const card of plain.slice(0,2))card.r=card.r===14?2:card.r+1;break;
        case 'death':if(plain.length>=2)deck[deck.indexOf(plain[0])]={...target};break;
        default:
          if(type==='spectral'){if(hand.length)hand[0].seal=info[2]}
          else if(typeof info[2]==='number'){
            for(const card of plain.filter(x=>x.s!==info[2]).slice(-3))card.s=info[2];
          }else for(const card of plain.slice(-info[3]))J.enhance(card,info[2]);
      }
    }
    function describe(o,cost){
      const {type,key}=o;
      switch(type){
        case 'joker':{
          const card=J.cards[key];
          return [card.name,(o.rental?'租用，每关 −$3。':'')+card.note.split(' [')[0],['','普通','罕见','稀有','传奇'][card.rarity]];
        }
        case 'planet':{
          const [,,chips,mult]=L.base[key];
          return [planets[key]+' · '+L.types[key],'等级 '+level(key)+' → '+(level(key)+1)+'，筹码 +'+chips+'，倍率 +'+mult,'行星'];
        }
        case 'voucher':return [...vouchers[key].slice(0,2),'优惠券'];
        case 'tarot':{
          let [name,note]=tarot[key];
          if(key==='hermit')note+='（当前 +$'+Math.min(20,Math.max(0,j.money-cost))+'）';
          if(key==='temperance')note+='（当前 +$'+Math.min(50,saleTotal())+'）';
          return [name,note,'塔罗'];
        }
        case 'spectral':return [...spectral[key].slice(0,2),'幻灵'];
        case 'standard':return [L.label(o.card), (enhancements[o.card.en]||'普通')+'牌，加入牌库','扑克牌'];
        case 'pack':return [['','巨型','超级'][o.size]+packs[key],o.shown+' 选 '+o.limit+' · '+{
          buffoon:'招募小丑牌',planet:'提升牌型等级',standard:'扩充牌库',tarot:'使用塔罗牌',spectral:'使用幻灵牌'
        }[key],'卡包'];
      }
    }
    function listing(o,inside=false){
      if(!o)return null;
      const cost=inside?0:price(o);
      const [name,note,category]=describe(o,cost);
      const needsSlot=o.type==='joker'||o.key==='judgement'||o.key==='wraith';
      let reason='';
      if(needsSlot&&j.slots.length>=5)reason='槽位已满';
      else if(!canPay(cost))reason='资金不足';
      else if(o.type==='joker'&&!j.f.ring_master&&j.slots.some(s=>s.k===o.key))reason='已持有';
      return {type:o.type,key:o.key,name,note,category,cost,reason,rental:o.rental};
    }
    function holding(slot){
      const {k,gain,start,v}=slot;
      const n=j.round-start.round;
      const growth={
        green_joker:'+'+gain+' 倍率',ride_the_bus:'+'+gain+' 倍率',trousers:'+'+gain+' 倍率',
        ceremonial:'+'+gain+' 倍率',flash:'+'+v*2+' 倍率',red_card:'+'+v*3+' 倍率',
        runner:'+'+gain+' 筹码',square:'+'+gain+' 筹码',castle:'+'+gain+' 筹码',wee:'+'+gain+' 筹码',
        rocket:'当前 $'+(1+gain),invisible:'已持有 '+n+' 关',popcorn:'剩余 '+(5-n)+' 关',
        turtle_bean:'剩余 '+(5-n)+' 关',ice_cream:'剩余 '+(20-j.plays+start.plays)+' 手',
        selzer:'剩余 '+(10-j.plays+start.plays)+' 手',constellation:'×'+(1+v*.1).toFixed(1),
        campfire:'×'+(1+gain),bull:'+'+Math.max(0,2*j.money)+' 筹码',
        bootstraps:'+'+Math.max(0,Math.floor(j.money/5)*2)+' 倍率'
      };
      return {...slot,progress:[slot.rental?'租用 −$3 / 关':'',growth[k]].filter(Boolean).join(' · ')};
    }
    function resource(o){
      const sale=Math.max(1,Math.floor(amount(o.cost+(o.negative?5:0),rate())/2))+o.bonus;
      return {...listing(o,true),sale,negative:o.negative};
    }
    function snapshot(){
      const next=receipt.b+1;
      const ante=Math.ceil(next/3),pos=((next-1)%3+3)%3;
      const boss=j.f.chicot||j.f.luchador?'none':L.activeBoss(c.boss,next);
      const cap=j.interestCap||5;
      const multiplier=1+(j.f.to_the_moon||0);
      const rent=3*j.slots.filter(s=>s.rental).length;
      const interest=J.interestFor({money:j.money-rent,interestCap:cap})*multiplier;
      const levels=Object.fromEntries(Object.keys(planets).map(k=>[k,level(k)]));
      return structuredClone({
        done,last:c.last,history,receipt,money:j.money,credit:credit(j),interest,rent,interestRate:multiplier,cap:cap*multiplier,
        nextInterest:interest>=cap*multiplier?null:5*(interest/multiplier+1)+rent,
        levels,deck:deck.length,items:j.items,inventory:j.inventory.map(resource),capacity:j.capacity,team:j.slots.map(holding),owned:[...owned].map(k=>vouchers[k][0]),
        strategy:c.strategy,next:done?null:{ante,pos,boss,goal:L.goalFor(ante,pos,c.stake,boss)},
        offers:offers.map(o=>listing(o)),pack:pack&&{name:pack.name,left:pack.left,choices:pack.choices.map(o=>listing(o,true))},
        reroll:done?null:rerollCost(),canReroll:!done&&!pack&&canPay(rerollCost())
      });
    }
    function sell(i){
      const [s]=j.slots.splice(i,1);
      transact('卖出 '+J.cards[s.k].name,s.sell);
      for(const t of j.slots)if(t.k==='campfire')t.gain+=.25;
      if(s.k==='diet_cola')j.items++;
      if(s.k==='invisible'&&j.round-s.start.round>=2&&j.slots.length)j.slots.push(structuredClone(pick(j.slots)));
      J.resolve(j);
    }
    function act(action,arg){
      if(done)throw Error('本局已结束');
      const valid=list=>Number.isInteger(arg)&&arg>=0&&!!list[arg];
      if(action==='use'||action==='cash'){
        if(pack)throw Error('请先处理卡包');
        if(!valid(j.inventory))throw Error('无效消耗牌');
        const item=j.inventory[arg],view=resource(item);
        if(action==='use'&&view.reason)throw Error(view.reason);
        j.inventory.splice(arg,1);
        if(action==='use'){
          transact('使用 '+view.name,0);consume(item);
        }else{
          transact('卖出 '+view.name,view.sale);
          for(const s of j.slots)if(s.k==='campfire')s.gain+=.25;
        }
      }else if(action==='sell'||action==='left'||action==='right'){
        if(!valid(j.slots))throw Error('无效牌位');
        if(action==='sell')sell(arg);
        else{
          const to=arg+(action==='left'?-1:1);
          if(!j.slots[to])throw Error('不能移到该位置');
          [j.slots[arg],j.slots[to]]=[j.slots[to],j.slots[arg]];
          J.resolve(j);
        }
      }else if(pack){
        if(action==='take'){
          if(!valid(pack.choices))throw Error('请选择包内商品');
          const o=pack.choices[arg],view=listing(o,true);
          if(view.reason)throw Error(view.reason);
          transact('选取 '+view.name,0);
          consume(o);
          pack.choices[arg]=null;
          if(!--pack.left)pack=null;
        }else if(action==='skip'){
          bump('red_card');pack=null;
        }else throw Error('请先选取或跳过卡包');
      }else if(action==='buy'){
        if(!valid(offers))throw Error('商品已售出');
        const o=offers[arg],view=listing(o);
        if(view.reason)throw Error(view.reason);
        transact('购买 '+view.name,-view.cost);
        offers[arg]=null;
        consume(o);
      }else if(action==='reroll'){
        const cost=rerollCost();
        if(!canPay(cost))throw Error('资金不足');
        if(free())freeUsed.add(free());else paid++;
        transact('刷新',-cost);
        bump('flash');
        offers=stock().concat(offers.slice(2+tier('stock')));
      }else if(action==='strategy'){
        if(!Object.hasOwn(strategies,arg))throw Error('未知打法');
        c.strategy=arg;
      }else if(action==='next'){
        for(const s of j.order)if(s?.k==='perkeo'&&j.inventory.length){
          j.inventory.push({...pick(j.inventory),negative:true});
          j.items++;
        }
        advance();
      }
      else throw Error('未知操作');
      return snapshot();
    }
    // A step finishes the current shop, including an open pack, and plays
    // exactly one blind. Use the ordinary transaction checks throughout.
    function autoStep(){
      if(done)return snapshot();
      automatic=true;
      try{
        let s=snapshot(),refreshes=0;
        for(let n=0;n<40;n++){
          let [action,i]=policy.decide(s);
          if(action==='reroll'&&++refreshes>2)action='next';
          s=act(action,i);
          if(action==='next')return s;
        }
        if(pack)act('skip');
        return act('next');
      }finally{automatic=false}
    }
    function finish(){
      while(!done)autoStep();
      return snapshot();
    }
    advance();
    return {get state(){return snapshot()},get done(){return done},act,autoStep,finish};
  }
  return {start,strategies};
})();
if(typeof module!=='undefined')module.exports=Economy;
