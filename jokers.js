'use strict';
const Jokers=(()=>{
  const cards={...(typeof module==='undefined'?Catalog:require('./catalog'))};
  // The short labels follow collection order. Brackets expose external scenario inputs.
  const help=[
    '+4 倍率','方片 +3 倍率','红桃 +3 倍率','黑桃 +3 倍率','梅花 +3 倍率',
    '含对子 +8 倍率','含三条 +12 倍率','含两对 +10 倍率','含顺子 +12 倍率','含同花 +10 倍率',
    '含对子 +50 筹码','含三条 +100 筹码','含两对 +80 筹码','含顺子 +100 筹码','含同花 +80 筹码',
    '至多出三张 +20 倍率','每个空槽计入乘数，自身也计入','四张即可构成顺子或同花','手中牌额外触发一次','借款上限 $20，记为额度',
    '选盲注时摧毁右邻，增加其售价两倍的倍率','剩余每次弃牌 +30 筹码','无弃牌次数时 +15 倍率','每关加入石头牌','每六手 ×4',
    '8 有 1/4 概率产生塔罗牌','随机 +0 至 23 倍率','末手重触发计分牌','手中最低牌点数翻倍加倍率','每次进店可省一次刷新费 [每关刷新次数]',
    'A、2、3、5、8 各 +8 倍率','每张钢铁牌增加 ×0.2','人头牌 +30 筹码','每张小丑牌 +3 倍率','未弃牌时每次剩余弃牌赚 $2',
    '2 至 5 额外触发','所有牌视作人头牌','+15 倍率，每关 1/6 消失','偶数 +4 倍率','奇数和 A +31 筹码',
    'A +20 筹码和 +4 倍率','人头牌有一半概率赚 $2','增加当前牌型累计打出次数的倍率','无人头牌计分时累计 +1 倍率，否则清零','1/4 概率提升本手等级',
    '每关售价 +$3','+3 次出牌，无法弃牌','手中全黑色 ×3','每次顺子永久 +15 筹码','初始 +100 筹码，每手减少 5',
    '首手单张时复制到手牌与牌库','打出的所有牌计分','抽牌堆每张 +2 筹码','首手单张 6 换幻灵牌','每张行星增加 ×0.1 [已用行星]',
    '计分牌永久 +5 筹码','一次弃至少三张人头赚 $5','每手 +1 倍率，每弃一次 −1','含 A 的顺子产出塔罗牌','打出本关指定牌型赚 $4',
    '×3，每关 1/1000 消失','本关重复牌型 ×3','每跳过一个卡包 +3 倍率 [跳过卡包]','非 Boss 关 ×0.5 成长并随机摧毁一张其他小丑牌','出四张永久 +4 筹码',
    '同花顺产生幻灵牌','选关时填入至多两张随机普通小丑牌','移除计分牌增强，每张增加 ×0.1','顺子允许间隔一点','每张新增游戏牌增加 ×0.25 [此前新增牌]',
    '手头至多 $4 时产出塔罗牌','手中每张 K ×1.5','每张 9 每关赚 $1','每关赚 $1，过 Boss 后永久多赚 $2','避开打出最多的牌型，每手增加 ×0.2',
    '打出的人头牌变黄金牌','首个特殊 Boss 时卖掉并禁用其能力','首张计分人头牌 ×2','每关增加其他小丑牌售价 $1','手牌上限 +5，每关减少 1',
    '牌库少于 52 时每少一张 +4 倍率','手中人头牌一半概率赚 $1','丢弃指定点数每张赚 $5','每 $5 额外 $1 利息，上限 $5','每开包一半概率产出塔罗牌 [每关开包数]',
    '每张塔罗牌 +1 倍率 [已用塔罗牌]','手牌上限 +1','弃牌次数 +1','每张石头牌 +25 筹码','每关赚 $4',
    '幸运牌成功每次增加 ×0.25','每张罕见小丑牌 ×1.5','每 $1 加 2 筹码','卖出换双倍标签，记录资源 [第几关卖出]','首次只弃一张时销毁它并赚 $3',
    '每次刷新 +2 倍率 [已刷新次数]','+20 倍率，每关 −4','含两对时永久 +2 倍率','指定花色 ×1.5','初始 ×2，每弃一张减 0.01',
    '10 和 4 加 10 筹码与 4 倍率','前十手重复计分','每弃指定花色一张永久 +3 筹码','人头牌 +5 倍率','每卖一张增加 ×0.25，过 Boss 重置 [每关卖牌数]',
    '黄金牌计分赚 $4','达到目标四分之一时可免死一次','末手 ×3','人头牌重复计分','加上其他小丑牌总售价的倍率',
    '手牌上限 +2，出牌次数 −1','每关添加带随机蜡封的牌，简化为普通牌','红黑两色各自视为同花','每次跳盲增加 ×0.25 [已跳盲注]','第一张计分牌额外触发两次',
    '方片赚 $1','红桃一半概率 ×1.5','黑桃 +50 筹码','梅花 +7 倍率','每张玻璃牌破碎后增加 ×0.75 [此前破碎数]',
    '允许重复购买，记录商店权限','四种花色都计分 ×3','复制右邻可兼容效果','每次 2 计分永久 +8 筹码','弃牌次数 +3，手牌上限 −1',
    '概率翻倍','本关指定牌 ×2','梅花与非梅花同时计分 ×2','触发 Boss 赚 $8，按特殊 Boss 手数估计','每弃一张 J 本关增加 ×0.5',
    '含对子 ×2','含三条 ×3','含四条 ×4','含顺子 ×3','含同花 ×2',
    '+250 筹码，手牌上限 −2','两关后卖掉复制随机其他小丑牌','复制最左兼容效果','每类行星每关赚 $1 [已用行星种类]','手中每张 Q +13 倍率',
    '至少 16 张增强牌 ×3','选关时产生塔罗牌','每张行星省 $3，按单买估计 [每关买行星数]','本关首次弃牌提升所弃牌型等级','每 $5 加 2 倍率',
    '每销毁一张人头牌增加 ×1 [此前销毁数]','K 和 Q 计分 ×2','每弃 23 张增加 ×1','禁用特殊 Boss 能力','每次离店复制一张消耗牌 [是否持有 0/1]',
    '+10 倍率','+20 筹码','每胜一关增加 ×0.1','每关 +1 出牌'
  ];
  if(help.length!==Object.keys(cards).length)throw Error('卡牌说明不完整');
  Object.values(cards).forEach((v,i)=>{v.source=v.rarity===5?'mod':'base';v.note=help[i];v.input=v.note.match(/\[(.+)\]/)?.[1]});
  const common=Object.keys(cards).filter(k=>cards[k].rarity===1);
  const orbs=['electric','ice','dark','plasma'];
  function slot(k,v=0,params={},j={}){
    const card=cards[k];
    // A card acquired mid-run starts its own timers and growth counters.
    const {round=0,plays=0,discards=0,added=0,lucky=0,broken=0,faces=0}=j;
    return {k,v,start:{round,plays,discards,added,lucky,broken,faces},sell:card.cost?Math.max(1,Math.floor(card.cost/2)):0,gain:0,
      params:{...card.defaults,...params},growth:0,stars:0,wrath:false};
  }
  function create(config,random,orbRandom=random){
    const slots=(config.jokers||[]).map(({k,v,params})=>slot(k,v,params));
    if(slots.length>5)throw Error('最多选择五张小丑牌');
    // Reserve every chosen slot before generating any orbs.
    for(const s of slots)if(s.k==='defect'){
      for(let i=0;i<s.params.slots&&slots.length<5;i++){
        const k=orbs[Math.floor(orbRandom()*4)];
        slots.push(slot(k,0,{[k]:s.params[k]}));
      }
    }
    return {slots,random,money:config.money??4,items:0,saved:0,credit:0,rights:0,levels:{},counts:{},plays:0,added:0,broken:0,faces:0,lucky:0,discards:0,round:0};
  }
  function resolve(j){
    const a=j.slots;
    j.order=a.map((s,i)=>{
      let q=i,depth=0;
      while(a[q] && ['blueprint','brainstorm'].includes(a[q].k)){
        if(++depth>a.length)return null;
        q=a[q].k==='blueprint'?q+1:0;
      }
      return a[q] && (!depth||cards[a[q].k].copy)?a[q]:null;
    });
    j.f={};
    for(const s of j.order)if(s)j.f[s.k]=(j.f[s.k]||0)+1;
    j.chance=n=>j.random()<2**(j.f.oops||0)/n;
  }
  function enhance(c,type,bonus){
    delete c.en;delete c.soul;delete c.soulValue;
    if(type==='soul'){c.soul=true;c.soulValue=bonus}
    else if(type)c.en=type;
  }
  function face(c,j){return !!j.f.pareidolia||c.r>=11&&c.r<=13}
  const black=c=>c.s===0||c.s===2;
  function suit(c,s,j){return c.en==='wild'||c.s===s||!!(j.f.smeared&&c.r&&black(c)===(s===0||s===2))}
  const pick=(arr,j)=>arr[Math.floor(j.random()*arr.length)];
  function grant(j,type,key){
    if(j.market){
      if(j.inventory.filter(o=>!o.negative).length>=j.capacity)return;
      j.inventory.push({type,key,cost:type==='spectral'?4:3,bonus:0});
    }
    j.items++;
  }
  function begin(j,cardsIn,boss,isBoss,config,types){
    j.round++; j.seen={}; j.isBoss=isBoss;
    j.slots=j.slots.filter(s=>s.k!=='warrior'||j.round<=s.params.duration);
    const a=j.slots;
    const sell=s=>{j.money+=s.sell;a.splice(a.indexOf(s),1)};
    let disable=false;
    for(const s of [...a]){
      if(!a.includes(s))continue;
      const i=a.indexOf(s);
      if(s.k==='ceremonial'&&a[i+1])s.gain+=2*a.splice(i+1,1)[0].sell;
      if(s.k==='madness'&&!isBoss){
        s.gain+=.5;
        const other=pick(a.filter(t=>t!==s),j);if(other)a.splice(a.indexOf(other),1);
      }
      if(!j.market&&s.k==='diet_cola'&&s.v===j.round){sell(s);j.items++}
      if(!j.market&&s.k==='invisible'&&j.round===3&&a.length>1){sell(s);a.push({...pick(a,j)})}
      if(s.k==='luchador'&&boss!=='none'){sell(s);disable=true}
      if(s.k==='hit_the_road')s.gain=0;
    }
    resolve(j);
    for(const t of [...j.order]){
      if(!t)continue;
      if(t.k==='riff_raff')for(let i=0;i<2&&a.length<5;i++)a.push(slot(pick(common,j),0,{},j));
      if(t.k==='marble'||t.k==='certificate'){
        cardsIn.push(t.k==='marble'?{r:0,s:-1,stone:true}:{r:2+Math.floor(j.random()*13),s:Math.floor(j.random()*4)});
        j.added++;
      }
      if(t.k==='cartomancer')grant(j,'tarot');
    }
    resolve(j);
    const f=j.f;
    j.rank=pick(cardsIn.filter(c=>c.r),j)||{};
    j.castle=pick(cardsIn.filter(c=>c.r),j)?.s??0;
    j.ancient=pick([0,1,2,3].filter(s=>s!==j.ancient),j);
    j.todo=pick(Object.keys(types).slice(0,9),j);
    j.credit=f.credit_card?20:0;j.rights=f.ring_master?1:0;
    j.limit=Math.max(1,config.handSize+(f.juggler||0)+2*(f.troubadour||0)-(f.merry_andy||0)-2*(f.stuntman||0)+a.reduce((n,s)=>n+(s.k==='turtle_bean'?Math.max(0,6-j.round+s.start.round):0),0));
    j.drops=f.burglar?0:Math.max(0,config.discards-Number(config.stake>=4)+(f.drunkard||0)+3*(f.merry_andy||0));
    j.extra=3*(f.burglar||0)+j.order.reduce((n,s)=>n+(s?.k==='plasma'?s.params.plasma:0),0)-(f.troubadour||0);
    return disable||f.chicot;
  }
  function destroyed(j,c){if(face(c,j))j.faces++}
  function discard(j,drop,first,kind,remove){
    j.discards+=drop.length;
    for(const card of drop)if(card.seal==='purple')grant(j,'tarot');
    for(const s of j.slots)switch(s.k){
      case 'green_joker':s.gain=Math.max(0,s.gain-1);break;
      case 'castle':s.gain+=3*drop.filter(c=>suit(c,j.castle,j)).length;break;
      case 'hit_the_road':s.gain+=.5*drop.filter(c=>c.r===11).length;break;
      case 'trading':if(first&&drop.length===1){remove(drop[0]);j.money+=3}break;
    }
    for(const s of j.order)if(s)switch(s.k){
      case 'burnt':if(first)j.levels[kind]=(j.levels[kind]||0)+1;break;
      case 'faceless':if(drop.filter(c=>face(c,j)).length>=3)j.money+=5;break;
      case 'mail':j.money+=5*drop.filter(c=>c.r===j.rank.r).length;break;
    }
  }

  function before(j,p,turn){
    const {kind,flags,scored,full}=p;
    j.plays++;j.lastKind=kind;
    const top=Math.max(0,...Object.values(j.counts)),prev=j.counts[kind]||0;
    j.counts[kind]=prev+1;
    j.seen[kind]=(j.seen[kind]||0)+1;
    for(const s of j.slots)switch(s.k){
      case 'ride_the_bus':s.gain=scored.some(c=>face(c,j))?0:s.gain+1;break;
      case 'green_joker':s.gain++;break;
      case 'runner':if(flags.straight)s.gain+=15;break;
      case 'square':if(full.length===4)s.gain+=4;break;
      case 'trousers':if(flags.two)s.gain+=2;break;
      case 'obelisk':s.gain=prev>=top?0:s.gain+.2;break;
      case 'midas_mask':for(const c of full)if(face(c,j)&&c.r)enhance(c,'gold');break;
      case 'vampire':for(const c of scored)if(c.en||c.soul){enhance(c);s.gain+=.1}break;
      case 'sixth_sense':if(turn===0&&full.length===1&&full[0].r===6){grant(j,'spectral');full[0].destroy=true}break;
    }
    for(const s of j.order)if(s)switch(s.k){
      case 'space':if(j.chance(4))j.levels[kind]=(j.levels[kind]||0)+1;break;
      case 'superposition':if(flags.straight&&full.some(c=>c.r===14))grant(j,'tarot');break;
      case 'seance':if(kind==='sf')grant(j,'spectral');break;
      case 'todo_list':if(kind===j.todo)j.money+=4;break;
      case 'vagabond':if(j.money<=4)grant(j,'tarot');break;
      case 'matador':if(j.boss!=='none')j.money+=8;break;
    }
  }
  function score(j,p,initial,meta){
    const {kind,flags,scored,full}=p,{held,remaining,left,deck,turn,wins}=meta;
    const f=j.f,order=j.order;
    let [chips,mult]=initial;
    const firstFace=scored.find(c=>face(c,j));
    for(const c of scored){
      const r=c.r,isFace=face(c,j);
      const repeat=1+Number(c.seal==='red')+(!left?(f.dusk||0):0)+(r>=2&&r<=5?f.hack||0:0)+(isFace?f.sock_and_buskin||0:0)+(c===scored[0]?2*(f.hanging_chad||0):0)+(f.selzer||0);
      for(let t=0;t<repeat;t++){
        if(c.stone)chips+=50;
        else if(!r)mult+=c.shiv??meta.shiv;
        else chips+=(r===14?11:Math.min(10,r))+(c.soul?(c.soulValue??meta.soul):0);
        chips+=c.bonus||0;
        if(c.en==='bonus')chips+=30;
        if(c.en==='mult')mult+=4;
        if(c.en==='glass')mult*=2;
        if(c.en==='lucky'){
          const x=j.chance(5),y=j.chance(15);
          if(x||y)j.lucky++;
          if(x)mult+=20;if(y)j.money+=20;
        }
        if(c.seal==='gold')j.money+=3;
        if(c.edition==='foil')chips+=50;
        if(c.edition==='holo')mult+=10;
        if(c.edition==='poly')mult*=1.5;
        for(const s of order)if(s)switch(s.k){
          case 'greedy_joker':if(suit(c,3,j))mult+=3;break;
          case 'lusty_joker':if(suit(c,1,j))mult+=3;break;
          case 'wrathful_joker':if(suit(c,0,j))mult+=3;break;
          case 'gluttenous_joker':if(suit(c,2,j))mult+=3;break;
          case '8_ball':if(r===8&&j.chance(4))grant(j,'tarot');break;
          case 'fibonacci':if([14,2,3,5,8].includes(r))mult+=8;break;
          case 'scary_face':if(isFace)chips+=30;break;
          case 'even_steven':if(r&&r<=10&&r%2===0)mult+=4;break;
          case 'odd_todd':if(r===14||r<11&&r%2)chips+=31;break;
          case 'scholar':if(r===14){chips+=20;mult+=4}break;
          case 'business':if(isFace&&j.chance(2))j.money+=2;break;
          case 'hiker':c.bonus=(c.bonus||0)+5;break;
          case 'photograph':if(c===firstFace)mult*=2;break;
          case 'ancient':if(suit(c,j.ancient,j))mult*=1.5;break;
          case 'walkie_talkie':if(r===4||r===10){chips+=10;mult+=4}break;
          case 'smiley':if(isFace)mult+=5;break;
          case 'ticket':if(c.en==='gold')j.money+=4;break;
          case 'rough_gem':if(suit(c,3,j))j.money++;break;
          case 'bloodstone':if(suit(c,1,j)&&j.chance(2))mult*=1.5;break;
          case 'arrowhead':if(suit(c,0,j))chips+=50;break;
          case 'onyx_agate':if(suit(c,2,j))mult+=7;break;
          case 'idol':if(r&&r===j.rank.r&&suit(c,j.rank.s,j))mult*=2;break;
          case 'triboulet':if(r===13||r===12)mult*=2;break;
        }
        if(r===2)for(const s of j.slots)if(s.k==='wee')s.gain+=8;
      }
    }
    const low=held.reduce((a,b)=>b.r&&(!a||b.r<=a.r)?b:a,null);
    for(const c of held)for(let t=0;t<=(f.mime||0)+Number(c.seal==='red');t++){
      if(c.en==='steel')mult*=1.5;
      for(const s of order)if(s)switch(s.k){
        case 'baron':if(c.r===13)mult*=1.5;break;
        case 'shoot_the_moon':if(c.r===12)mult+=13;break;
        case 'raised_fist':if(c===low)mult+=2*(c.r===14?11:Math.min(c.r,10));break;
        case 'reserved_parking':if(face(c,j)&&j.chance(2))j.money++;break;
      }
    }
    const count=j.slots.length, cash=Math.max(0,j.money);
    for(const [i,s] of order.entries()){
      if(s){
        const {k,v,gain}=s;
        switch(k){
          case 'joker':mult+=4;break;
          case 'jolly':if(flags.pair)mult+=8;break;
          case 'zany':if(flags.three)mult+=12;break;
          case 'mad':if(flags.two)mult+=10;break;
          case 'crazy':if(flags.straight)mult+=12;break;
          case 'droll':if(flags.flush)mult+=10;break;
          case 'sly':if(flags.pair)chips+=50;break;
          case 'wily':if(flags.three)chips+=100;break;
          case 'clever':if(flags.two)chips+=80;break;
          case 'devious':if(flags.straight)chips+=100;break;
          case 'crafty':if(flags.flush)chips+=80;break;
          case 'half':if(full.length<=3)mult+=20;break;
          case 'stencil':mult*=Math.max(1,5-count+j.slots.filter(x=>x.k==='stencil').length);break;
          case 'ceremonial':case 'ride_the_bus':case 'trousers':case 'green_joker':mult+=gain;break;
          case 'banner':chips+=30*remaining;break;
          case 'mystic_summit':if(!remaining)mult+=15;break;
          case 'loyalty_card':if((j.plays-s.start.plays)%6===0)mult*=4;break;
          case 'misprint':mult+=Math.floor(j.random()*24);break;
          case 'steel_joker':mult*=1+.2*deck.filter(c=>c.en==='steel').length;break;
          case 'abstract':mult+=3*count;break;
          case 'gros_michel':mult+=15;break;
          case 'supernova':mult+=j.counts[kind];break;
          case 'blackboard':if(held.every(c=>c.en==='wild'||black(c)))mult*=3;break;
          case 'runner':case 'square':case 'castle':case 'wee':chips+=gain;break;
          case 'ice_cream':chips+=Math.max(0,105-5*(j.plays-s.start.plays));break;
          case 'blue_joker':chips+=2*meta.pile;break;
          case 'constellation':mult*=1+.1*v;break;
          case 'cavendish':mult*=3;break;
          case 'card_sharp':if(j.seen[kind]>1)mult*=3;break;
          case 'red_card':mult+=3*v;break;
          case 'madness':case 'obelisk':case 'vampire':case 'campfire':case 'hit_the_road':mult*=1+gain;break;
          case 'hologram':mult*=1+.25*(j.added-s.start.added+v);break;
          case 'erosion':mult+=4*Math.max(0,52-deck.length);break;
          case 'fortune_teller':mult+=v;break;
          case 'stone':chips+=25*deck.filter(c=>c.stone).length;break;
          case 'lucky_cat':mult*=1+.25*(j.lucky-s.start.lucky);break;
          case 'bull':chips+=2*cash;break;
          case 'flash':mult+=2*v;break;
          case 'popcorn':mult+=Math.max(0,24-(j.round-s.start.round)*4);break;
          case 'ramen':mult*=Math.max(1,2-(j.discards-s.start.discards)*.01);break;
          case 'acrobat':if(!left)mult*=3;break;
          case 'swashbuckler':mult+=j.slots.reduce((n,x)=>n+(x===s?0:x.sell),0);break;
          case 'throwback':mult*=1+.25*v;break;
          case 'glass':mult*=1+.75*(j.broken-s.start.broken+v);break;
          case 'flower_pot':if(new Set(scored.filter(c=>c.r&&c.en!=='wild').map(c=>c.s)).size+scored.filter(c=>c.en==='wild').length>=4)mult*=3;break;
          case 'seeing_double':if(scored.some(c=>suit(c,2,j)&&scored.some(d=>d!==c&&d.r&&(d.en==='wild'||d.s!==2))))mult*=2;break;
          case 'duo':if(flags.pair)mult*=2;break;
          case 'trio':if(flags.three)mult*=3;break;
          case 'family':if(flags.four)mult*=4;break;
          case 'order':if(flags.straight)mult*=3;break;
          case 'tribe':if(flags.flush)mult*=2;break;
          case 'stuntman':chips+=250;break;
          case 'drivers_license':if(deck.filter(c=>c.en||c.soul||c.stone).length>=16)mult*=3;break;
          case 'bootstraps':mult+=2*Math.floor(cash/5);break;
          case 'caino':mult*=1+j.faces-s.start.faces+v;break;
          case 'yorick':mult*=1+Math.floor((j.discards-s.start.discards)/23);break;
          case 'ice':chips+=s.params.ice;break;
          case 'electric':mult+=s.params.electric;break;
          case 'dark':mult*=1+wins*s.params.dark;break;
          default:if(cards[k].fields)[chips,mult]=meta.apply(s,chips,mult);
        }
      }
      if(f.baseball&&cards[j.slots[i].k].rarity===2)mult*=1.5**f.baseball;
    }
    return [chips,mult];
  }
  function interestFor(j){
    return Math.max(0,Math.min(j.interestCap??5,Math.floor(j.money/5)));
  }
  function finish(j,won,deck,held,discards,cashout){
    if(!won)return 0;
    if(j.market){
      j.money-=j.rent;
      for(const o of j.inventory)o.bonus+=j.f.gift||0;
    }
    for(const c of held){
      const triggers=1+(j.f.mime||0)+Number(c.seal==='red');
      if(c.en==='gold')j.money+=3*triggers;
      if(c.seal==='blue')for(let i=0;i<triggers;i++)grant(j,'planet',j.lastKind);
    }
    // Held gold has already paid. Cash-out Joker rewards do not earn interest yet.
    const interest=interestFor(j);
    for(const s of j.slots){
      switch(s.k){
        case 'egg':s.sell+=3;break;
        case 'gift':for(const t of j.slots)if(t!==s)t.sell++;break;
        case 'delayed_grat':if(!discards)j.money+=j.drops*2;break;
        case 'cloud_9':j.money+=deck.filter(c=>c.r===9).length;break;
        case 'rocket':if(j.isBoss)s.gain+=2;j.money+=1+s.gain;break;
        case 'to_the_moon':if(!cashout)j.money+=interest;break;
        case 'golden':j.money+=4;break;
        case 'satellite':j.money+=Math.min(12,s.v);break;
        case 'campfire':s.gain=(j.isBoss?0:s.gain)+(j.market?0:s.v*.25);break;
        case 'chaos':if(!j.market&&s.v)j.saved+=5;break;
        case 'astronomer':if(!j.market)j.saved+=3*s.v;break;
      }
    }
    for(const s of j.order)if(s){
      if(!j.market&&s.k==='hallucination')for(let i=0;i<s.v;i++)if(j.chance(2))j.items++;
      if(!j.market&&s.k==='perkeo'&&s.v)j.items++;
    }
    j.slots=j.slots.filter(s=>{
      if(s.k==='gros_michel'&&j.chance(6)){j.bananaGone=true;return false}
      if(s.k==='cavendish'&&j.chance(1000))return false;
      return !['turtle_bean','popcorn'].includes(s.k)||j.round-s.start.round<5;
    });
    return interest*(1+(j.f.to_the_moon||0));
  }
  return {cards,orbs,slot,enhance,grant,interestFor,create,begin,discard,destroyed,before,score,finish,resolve};
})();
if(typeof module!=='undefined')module.exports=Jokers;
