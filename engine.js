// Standalone model of BalatroMod 0.9.8. Both Node and the file:// UI use this file.
const Lab = (() => {
  'use strict';
  const heroes = {
    watcher: ['观者', '每手交替切换平静和愤怒，跨盲注保留姿态。', [
      ['calm','平静 · 筹码',35,0,150,5], ['wrath','愤怒 · 倍率乘数',2.5,1,6,0.05], ['cost','愤怒 · 扣除筹码',50,0,150,5]]],
    silent: ['静默猎手', '顺子生成小刀。小刀优先配合对子或高牌打出，计分后消耗。', [
      ['shiv','小刀 · 倍率',20,0,60,1], ['knives','每次生成张数',1,0,4,1]]],
    warrior: ['铁甲战士', '计分后移除计分牌。可模拟限制每手消耗数或中途卖牌。', [
      ['limit','每手最多移除',5,0,5,1], ['duration','持有盲注数',120,1,120,1]]],
    defect: ['故障机器人','获得时随机填满空槽。黑暗球随获胜次数成长，充能球增加出牌次数。', [
      ['slots','空余小丑槽',4,0,4,1],['electric','电球 · 倍率',10,0,30,1],['ice','冰球 · 筹码',20,0,100,5],['dark','黑暗球 · 每胜成长',0.1,0,0.5,0.01],['plasma','充能球 · 出牌次数',1,0,3,1]]],
    fool: ['愚者','三张计分牌的点数与花色分别互异时永久成长，每手限一次。', [
      ['growMult','每次增加倍率',6,0,15,1],['growChips','每次增加筹码',8,0,40,1]]],
    regent: ['储君','每张计分的 K 获得一星，攒够后本手触发一次，余星最多保留至门槛前一星。', [
      ['need','触发所需星数',2,1,6,1],['factor','触发时倍率乘数',2.25,1,6,0.05]]],
    necro: ['亡灵契约师','打出但未计分的牌永久变成灵魂牌，以后每次计分获得额外筹码。', [
      ['soul','灵魂牌 · 筹码',25,0,100,1]]],
    custom: ['自定义','测试一张固定加成小丑牌。原值为零加成，可组合筹码、倍率和乘数。', [
      ['chips','固定筹码',0,0,250,5],['mult','固定倍率',0,0,60,1],['x','倍率乘数',1,1,6,0.05]]]
  };
  const defaults = id => Object.fromEntries(heroes[id][2].map(([key,,value])=>[key,value]));
  const J=typeof module==='undefined'?Jokers:require('./jokers');
  const modInfo={watcher:[2,6,1],silent:[2,6,1],warrior:[1,5,0],defect:[2,6,0],fool:[1,5,1],regent:[2,7,1],necro:[2,6,0],custom:[0,0,1]};
  for(const [k,[name,note,fields]] of Object.entries(heroes)){
    const [rarity,cost,copy]=modInfo[k];
    J.cards[k]={name,note,fields,rarity,cost,copy,source:k==='custom'?'custom':'mod',defaults:defaults(k)};
  }
  for(const k of J.orbs){
    const field=heroes.defect[2].find(([key])=>key===k);
    Object.assign(J.cards[k],{rarity:1,cost:1,copy:Number(k!=='plasma'),fields:[field],defaults:{[k]:field[2]}});
  }
  const types={high:'高牌',pair:'对子',two:'两对',three:'三条',straight:'顺子',flush:'同花',house:'葫芦',four:'四条',sf:'同花顺',five:'五条',fh:'同花葫芦',ff:'同花五条'};
  const strategies={...Object.fromEntries(Object.entries(types).map(([k,v])=>[k,v+'优先'])),royal:'皇家同花顺优先',kings:'多 K 对子'};
  const bosses={none:'仅目标分',needle:'针 · 仅一手',water:'水 · 禁弃牌',wall:'墙 · 四倍目标',manacle:'镣铐 · 手牌 −1',flint:'燧石 · 基础减半',vessel:'紫罗兰之杯 · 六倍目标',kaka:'咔咔',neow:'涅奥',vakuu:'瓦库',heart:'心脏'};
  const base={high:[5,1,10,1],pair:[10,2,15,1],two:[20,2,20,1],three:[30,3,20,2],straight:[30,4,30,3],flush:[35,4,15,2],house:[40,4,25,2],four:[60,7,30,3],sf:[100,8,40,4],five:[120,12,35,3],fh:[140,14,40,4],ff:[160,16,50,3]};
  const stakes=['白注','红注','绿注','黑注','蓝注','紫注','橙注','金注'];
  const targets=[[300,800,2000,5000,11000,20000,35000,50000],[300,900,2600,8000,20000,36000,60000,100000],[300,1000,3200,9000,25000,60000,110000,200000]];
  function goalAt(a,stake=0){
    const row=targets[stake>=5?2:stake>=2?1:0];
    if(a<1)return 100;
    if(a<=8)return row[a-1];
    const c=a-8, raw=Math.floor(row[7]*(1.6+(.75*c)**(1+.2*c))**c);
    if(!Number.isFinite(raw))return Infinity;
    const unit=10**Math.floor(Math.log10(raw)-1);
    return Math.floor(raw/unit)*unit;
  }
  function handBase(k,l=1){
    const [c,m,dc,dm]=base[k];
    return [c+dc*(l-1),m+dm*(l-1)];
  }
  const support = [[8,1,1],[20,3,1],[33,5,1.25],[58,10,1.5],[95,17,1.75],[130,23,2],[165,30,2],[200,36,2.2]];
  const initial={strategy:'straight',boss:'none',seed:224,trials:300,hands:4,discards:3,handSize:8,support:0,first:1,last:8,stake:0,level:1,pack:'normal',money:4,enhance:'none',quantity:0};
  const packs={auto:'自动适配隐藏牌型',normal:'标准 52 张',five:'多 K · 16 张 K',fh:'同花葫芦 · 黑桃 K / Q',ff:'同花五条 · 黑桃 K',royal:'皇家 · 10 至 A'};
  function deck(mode=false){
    const cards=[];
    for(let s=0;s<4;s++)for(let r=2;r<=14;r++){
      let rank=r,suit=s;
      if((mode===true||mode==='five')&&r<=4)rank=13;
      if(mode==='ff'||mode==='fh'){rank=mode==='ff'||r%2?13:12;suit=0}
      if(mode==='royal'){rank=10+cards.length%5;suit=0}
      cards.push({r:rank,s:suit,soul:false});
    }
    return cards;
  }
  function deckMode(config){
    if(config.pack && config.pack!=='auto')return config.pack;
    const k=config.strategy;
    return k==='kings'?'five':packs[k]?k:'normal';
  }
  function groups(cards,by){
    const map=new Map();
    for(const c of cards){
      const k=by(c);
      if(!map.has(k))map.set(k,[]);
      map.get(k).push(c);
    }
    return [...map.values()].sort((a,b)=>b.length-a.length||b[0].r-a[0].r);
  }
  function straight(cards,n,shortcut,royal=false){
    const ranks=[];
    for(const c of cards)if(c.r&&!ranks[c.r])ranks[c.r]=c;
    ranks[1]=ranks[14];
    let best=[];
    for(let top=14;top>=(royal?14:n);top--){
      const seq=[];
      for(let r=top;r>=1 && (royal?r>=10:shortcut||r>top-n);r--){
        if(ranks[r])seq.push(ranks[r]);
        else if(shortcut && seq.length && !ranks[r-1])break;
        if(seq.length===n)break;
      }
      if(seq.length>best.length)best=seq;
      if(best.length===n)break;
    }
    return best;
  }
  const suitOf=(c,f)=>f.smeared?Number(c.s===1||c.s===3):c.s;
  function suitGroups(plain,f){
    const wild=plain.filter(c=>c.en==='wild');
    const suits=groups(wild.length?plain.filter(c=>c.en!=='wild'):plain,c=>suitOf(c,f));
    if(!wild.length)return suits;
    return suits.length?suits.map(g=>g.concat(wild).sort((a,b)=>b.r-a.r)):[wild];
  }
  function classify(full,f={}){
    const plain=full.filter(c=>c.r).sort((a,b)=>b.r-a.r);
    const by=groups(plain,c=>c.r),a=by[0]||[],b=by[1]||[];
    const n=f.four_fingers?4:5;
    const flush=suitGroups(plain,f)[0]||[];
    const seq=straight(plain,5,f.shortcut);
    const run=seq.length===5?seq:n===4?straight(plain,4,f.shortcut):seq;
    const fl=flush.length>=n,st=run.length>=n;
    const house=a.length===3&&b.length===2;
    const kind=a.length===5?(fl?'ff':'five'):house?(fl?'fh':'house'):fl&&st?'sf':a.length>=4?'four':fl?'flush':st?'straight':a.length===3?'three':b.length>=2?'two':a.length===2?'pair':'high';
    const royal=kind==='sf'&&plain.length===5&&plain[4].r===10&&new Set(plain.map(c=>c.r)).size===5;
    const chosen=f.splash?full:kind==='high'?plain.slice(0,1):['pair','three','four'].includes(kind)?a:kind==='two'?[...a,...b]:kind==='flush'?flush:kind==='straight'?run:kind==='sf'?[...flush,...run]:full;
    return {full,kind,royal,scored:full.filter(c=>!c.r||chosen.includes(c)),flags:{pair:a.length>=2,three:a.length>=3,two:b.length>=2,four:a.length>=4,straight:st,flush:fl}};
  }
  function plan(hand,strategy,f={},fallback=false){
    const plain=hand.filter(c=>c.r).sort((a,b)=>b.r-a.r),extras=hand.filter(c=>!c.r);
    const by=groups(plain,c=>c.r);
    let a=by[0]||[],b=by[1]||[];
    const pair=by.filter(g=>g.length>=2).sort((x,y)=>y[0].r-x[0].r);
    if(strategy==='kings')pair.sort((x,y)=>Number(y[0].r===13)-Number(x[0].r===13));
    const n=f.four_fingers?4:5;
    let keep=[],want=5;
    switch(strategy){
      case 'high': keep=plain.slice(0,1);want=1;break;
      case 'pair':case 'kings':keep=(pair[0]||a).slice(0,2);want=2;break;
      case 'two':keep=a.slice(0,2).concat(b.slice(0,2));want=4;break;
      case 'three':case 'four':case 'five':want=strategy==='three'?3:strategy==='four'?4:5;keep=a.slice(0,want);break;
      case 'house':keep=a.slice(0,3).concat(b.slice(0,2));break;
      case 'straight':keep=straight(plain,n,f.shortcut);want=n;break;
      default:{
        want=strategy==='royal'?5:['flush','sf'].includes(strategy)?n:5;
        for(const suits of suitGroups(plain,f)){
          const [u=[],v=[]]=groups(suits,c=>c.r);
          const candidate=strategy==='flush'?suits.slice(0,5):strategy==='fh'?u.slice(0,3).concat(v.slice(0,2)):strategy==='ff'?u.slice(0,5):straight(suits,want,f.shortcut,strategy==='royal');
          if(candidate.length>keep.length)keep=candidate;
        }
      }
    }
    const done=keep.length>=want;
    let full=done?keep.slice():pair.length?pair[0].slice(0,2):plain.slice(0,1);
    if(!done && fallback && ['five','ff','four','fh','house','two','three'].includes(strategy) && keep.length>=2)full=keep.slice();
    full.push(...extras.slice(0,5-full.length));
    if(full.length===2 && full[0].r && full[0].r===full[1].r && !f.dna){
      for(const c of plain)if(full.length<5&&!full.some(p=>p.r===c.r))full.push(c);
    }
    const drop=done||extras.length?[]:plain.filter(c=>!keep.includes(c)).reverse().slice(0,5);
    return {...classify(full,f),drop};
  }
  // Each seed uses independent random streams for the deck, orbs, and Vakuu.
  function rng(seed) {
    let x = seed >>> 0;
    const next=() => {
      x = (x + 0x6d2b79f5) | 0;
      let t = Math.imul(x ^ x >>> 15, x | 1);
      t ^= t + Math.imul(t ^ t >>> 7, t | 61);
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
    next.copy=()=>rng(x);
    return next;
  }
  function shuffle(cards,random) {
    for (let i=cards.length-1; i>0; i--) {
      const j=Math.floor(random()*(i+1));
      [cards[i],cards[j]]=[cards[j],cards[i]];
    }
    return cards;
  }
  function mix(full,random){
    const prev=full.slice();
    shuffle(full,random);
    if(prev.every((c,i)=>full[i]===c))full.push(full.shift());
  }
  function trio(cs,flags={}) {
    const mask=c=>c.en==='wild'?15:flags.smeared?(c.s%2?10:5):1<<c.s;
    const distinct=(a,b,c)=>{
      const x=mask(a),y=mask(b),z=mask(c);
      for(let i=1;i<=8;i*=2)if(x&i)
        for(let k=1;k<=8;k*=2)if(i!==k&&y&k&&z&~(i|k))return true;
      return false;
    };
    for(let i=0;i<cs.length;i++) for(let j=i+1;j<cs.length;j++) for(let k=j+1;k<cs.length;k++){
      const a=cs[i],b=cs[j],c=cs[k];
      if(a.r && b.r && c.r && a.r!==b.r && b.r!==c.r && a.r!==c.r &&
        !a.debuff&&!b.debuff&&!c.debuff&&distinct(a,b,c)) return true;
    }
    return false;
  }
  function activeBoss(name,blind){
    if(blind%3 || (name==='heart' && blind!==24) || (name==='neow' && blind<6) ||
       (name==='vakuu' && blind<9)) return 'none';
    const ante=blind/3;
    if(name==='vessel'&&!(ante>0&&ante%8===0))return 'none';
    if(['needle','water','wall','manacle','flint'].includes(name)&&
       (ante<(name==='manacle'?1:2)||ante%8===0))return 'none';
    return name;
  }
  // Advance each physical card once, even if a Blueprint copies its scoring effect.
  function prepare(k,p,s,scored,flags){
    if(k==='watcher'){s.active=!!s.wrath;s.wrath=!s.active}
    if(k==='fool'&&trio(scored,flags))s.growth++;
    if(k==='regent'){
      for(const c of scored)if(c.r===13&&!c.debuff)s.stars++;
      s.active=s.stars>=p.need;
      if(s.active)s.stars=Math.min(p.need-1,s.stars-p.need);
    }
  }
  function apply(k,p,s,chips,mult,effects){
    switch(k){
      case 'watcher':
        if(s.active){chips=Math.max(0,chips-p.cost);mult*=p.wrath}
        else chips+=p.calm;
        effects?.push(s.active?'愤怒':'平静');break;
      case 'fool':
        mult+=s.growth*p.growMult;chips+=s.growth*p.growChips;
        effects?.push('成长 '+s.growth+' 次');break;
      case 'regent':
        if(s.active)mult*=p.factor;
        effects?.push((s.active?'×'+p.factor+' · ':'')+s.stars+' 星');break;
      case 'custom':chips+=p.chips;mult=(mult+p.mult)*p.x;break;
    }
    return [chips,mult];
  }
  function scoreHand(id,p,state,play,ante,boost,boss,turn,meta={}){
    const {scored,kind,full}=play,[bc,bm,bx]=support[Math.max(0,Math.min(7,ante))];
    let [chips,mult]=handBase(kind,meta.level);
    if(boss==='flint'){chips=Math.round(chips/2);mult=Math.max(1,Math.round(mult/2))}
    chips+=Math.round(bc*boost);mult+=Math.round(bm*boost);
    const effects=meta.trace===false?null:[];
    if(meta.j){
      for(const slot of meta.j.slots)prepare(slot.k,slot.params,slot,scored,meta.j.f);
      meta.apply=(s,c,m)=>apply(s.k,s.params,s,c,m,effects);
      [chips,mult]=J.score(meta.j,play,[chips,mult],meta);
      if(effects&&meta.j.f.defect)effects.push(meta.j.slots.filter(s=>J.orbs.includes(s.k)).map(s=>J.cards[s.k].name).join(' '));
    }else{
      for(const c of scored){
        if(!c.r)mult+=c.shiv??p.shiv;
        else chips+=(c.r===14?11:Math.min(c.r,10))+(c.soul?c.soulValue??p.soul:0);
      }
      // Direct single-hand callers may supply a standalone card and persistent state.
      if(id!=='none'){
        prepare(id,p,state,scored);
        [chips,mult]=apply(id,p,state,chips,mult,effects);
        if(id==='defect')for(const orb of state.orbs){
          if(orb===0)mult+=p.electric;
          if(orb===1)chips+=p.ice;
          if(orb===2)mult*=1+state.wins*p.dark;
        }
      }
    }
    const effect=effects?.filter(Boolean).join(' · ')||'';
    if(boss==='kaka'){chips*=0.9**turn;mult*=0.9**turn}
    if(boss==='neow') mult*=turn===0?2:0.5;
    if(boss==='heart') mult*=(100-6*full.length)/100;
    mult*=1+(bx-1)*boost;
    return {chips,mult,points:Math.floor(chips*mult+1e-8),effect};
  }
  function label(c){return c.r?'♠♥♣♦'[c.s]+({11:'J',12:'Q',13:'K',14:'A'}[c.r]||c.r)+(c.soul?'✦':''):c.stone?'石':'刀'}
  function run(config,id,p,seed,trace=false){
    return rounds(config,id,p,seed,trace,false).next().value;
  }
  // Hypergeometric complement. Only the composition is used, never the draw order.
  function drawOdds(pile,n){
    const draws=Math.min(pile.length,Math.max(0,n));
    const suits=[0,1,2,3].map(s=>{
      const hits=pile.filter(c=>c.s===s||c.en==='wild').length;
      let miss=1;
      for(let i=0;i<draws&&miss;i++)miss*=(pile.length-hits-i)/(pile.length-i);
      return 1-miss;
    });
    return {draws,suits};
  }
  function session(settings){
    const c=structuredClone({...initial,...settings});
    const game=rounds(c,'none',{},c.seed,true,true);
    let current=game.next();
    return {
      get state(){return current.value},
      get done(){return current.done},
      act(action,indices=[]){
        if(current.done)throw Error('本局已结束');
        const view=current.value;
        if(view.summary){
          if(action!=='next')throw Error('请进入下一关');
        }else if(action==='move'){
          if(indices.length!==2||indices.some(i=>!Number.isInteger(i)||!view.team[i]))throw Error('无效牌位');
        }else{
          if(!['play','discard'].includes(action))throw Error('未知操作');
          if(!Array.isArray(indices)||!indices.length||indices.length>5||
             new Set(indices).size!==indices.length||indices.some(i=>!Number.isInteger(i)||!view.hand[i]))
            throw Error('请选择 1 至 5 张不同的牌');
          if(action==='discard'&&!view.drops)throw Error('没有剩余弃牌');
        }
        current=game.next({action,indices});
        return current.value;
      }
    };
  }
  // The economy controller resumes this generator only after leaving the shop.
  function campaignRounds(config){
    return rounds(config,'none',{},config.seed,false,false,true);
  }
  function goalFor(ante,pos,stake,boss){
    const factor={needle:1,wall:4,vessel:6,heart:2.5}[boss]??2;
    return goalAt(ante,stake)*[1,1.5,factor][pos];
  }
  function* rounds(config,id,p,seed,trace,interactive,market=false){
    let cards=deck(deckMode(config));
    if(config.quantity){
      for(const c of shuffle(cards.slice(),rng(seed+97)).slice(0,config.quantity)){
        if(config.enhance==='stone'){c.r=0;c.s=-1;c.stone=true}
        else if(config.enhance&&config.enhance!=='none')c.en=config.enhance;
        if(config.seal&&config.seal!=='none')c.seal=config.seal;
        if(config.edition&&config.edition!=='none')c.edition=config.edition;
      }
    }
    // Keep the original single-card API as a shorthand for appending a slot.
    const team=[...(config.jokers||[])];
    if(id&&id!=='none')team.push({k:id,params:p});
    const j=market||interactive||config.cashout||team.length||config.quantity?J.create({...config,jokers:team},rng(seed^0x3555),rng(seed)):null;
    const state={wins:0};
    if(market){
      Object.assign(j,{market:true,inventory:[],capacity:2});
      // Generated orbs may be traded. The configured starting lineup is retained.
      for(const slot of j.slots.slice(team.length))slot.auto=true;
    }
    const blinds=[],counts={};
    const first=config.first??1,last=config.last??8;
    for(let b=(first-1)*3+1;b<=last*3;b++){
      const ante=Math.ceil(b/3), pos=((b-1)%3+3)%3;
      const opening=j?.money;
      let boss=activeBoss(config.boss,b);
      if(j){
        if(J.begin(j,cards,boss,pos===2,config,types))boss='none';
        j.boss=boss;
      }
      const goal=goalFor(ante,pos,config.stake,boss);
      const pile=shuffle(cards.slice(),rng(Math.imul(seed,101)+b));
      const order=rng(Math.imul(seed,311)+b);
      const maxHands=boss==='needle'?1:Math.max(1,config.hands+(j?.extra||0));
      const drops=boss==='water'?0:j?.drops??Math.max(0,config.discards-Number(config.stake>=4));
      if(j)j.drops=drops;
      const limit=Math.max(1,(j?.limit??config.handSize)-Number(boss==='manacle'));
      let hand=[],discards=0,total=0,used=0;
      const log=[],actions=[],byHand=market?{}:null;
      const events={knives:0,consumed:0,removed:0,souls:0,soulHits:0,wrath:0,zero:0,regent:0};
      const deal=()=>{while(hand.length<limit&&pile.length)hand.push(pile.pop())};
      const remove=c=>{if(cards.includes(c)){cards.splice(cards.indexOf(c),1);if(j)J.destroyed(j,c)}};
      // Both paths settle the same hand. A preview clones the whole card graph
      // together so held cards and scored cards still point into the cloned deck.
      function evaluate(play,j,cards,hand,t){
        const {kind,full}=play;
        const spawned=[];
        if(j){
          if(play.flags.straight&&j.f.silent){
            for(const slot of j.order)if(slot?.k==='silent'){
              for(let i=0;i<slot.params.knives;i++){
                const knife={r:0,s:-1,shiv:slot.params.shiv};
                spawned.push(knife);cards.push(knife);j.added++;
              }
            }
          }
          if(!t&&full.length===1&&j.f.dna)for(let i=0;i<j.f.dna;i++){
            const clone={...full[0]};cards.push(clone);hand.push(clone);j.added++;
          }
          J.before(j,play,t);
        }
        const level=(config.levels?.[kind]||config.level||1)+(j?.levels[kind]||0);
        const result=scoreHand('none',{},state,play,ante-1,(config.support??0)/100,boss,t,{
          j,level,held:hand,pile:pile.length+spawned.length,remaining:drops-discards,left:maxHands-1-t,
          deck:cards,turn:t,wins:state.wins,trace,shiv:20,soul:25
        });
        return {level,result,spawned};
      }
      function forecast(indices,t){
        const {random,order:ignored,chance,...snapshot}=j;
        const copy=structuredClone({snapshot,cards,hand});
        copy.snapshot.random=random.copy();
        J.resolve(copy.snapshot);
        const full=indices.map(i=>copy.hand[i]);
        if(boss==='vakuu'&&full.length>1)mix(full,order.copy());
        const play=classify(full,copy.snapshot.f);
        const held=copy.hand.filter(c=>!full.includes(c));
        return {kind:play.kind,royal:play.royal,...evaluate(play,copy.snapshot,copy.cards,held,t)};
      }
      // Compare plausible plays using only visible cards. No draw or effect RNG
      // is consumed or inspected during automatic decisions.
      function smartPlan(t){
        const options=new Map();
        const offer=full=>{
          if(!full.length)return;
          const key=full.map(c=>hand.indexOf(c)).join(',');
          if(!options.has(key))options.set(key,classify(full,j.f));
        };
        for(const k of Object.keys(types)){
          const p=plan(hand,k,j.f,true);
          offer(p.full);
          if(p.scored.length!==p.full.length)offer(p.scored);
        }
        for(const c of hand)offer([c]);
        for(const g of groups(hand.filter(c=>c.r),c=>c.r)){
          if(g.length>=2)offer(g.slice(0,2));
        }
        const {order:ignored,random,chance,...base}=j;
        let best,points=-1;
        for(const p of options.values()){
          const copy=structuredClone({base,cards,hand,p});
          copy.base.random=()=>.51;
          J.resolve(copy.base);
          const held=copy.hand.filter(c=>!copy.p.full.includes(c));
          const value=evaluate(copy.p,copy.base,copy.cards,held,t).result.points;
          if(value>points){best=p;points=value}
        }
        best.drop=[];
        if(discards>=drops||!pile.length||points>=goal-total||points>=(goal-total)/(maxHands-t)&&points>=220)return best;
        const suited=plan(hand,'flush',j.f),run=plan(hand,'straight',j.f);
        const plain=hand.filter(c=>c.r);
        const target=j.f.four_fingers?3:4;
        const closeFlush=suitGroups(plain,j.f)[0]?.length>=target;
        const closeRun=straight(plain,target+1,j.f.shortcut).length>=target;
        if(['high','pair','two','three'].includes(best.kind)){
          if(closeFlush&&suited.drop.length)best.drop=suited.drop;
          else if(closeRun&&run.drop.length)best.drop=run.drop;
          else if(['two','three'].includes(best.kind))best.drop=plan(hand,'house',j.f).drop;
          else best.drop=suited.drop.length?suited.drop:run.drop;
        }
        return best;
      }
      const planNext=t=>market&&config.strategy==='smart'?smartPlan(t):
        plan(hand,config.strategy,j?.f,discards>=drops||!pile.length);
      for(let t=0;t<maxHands&&total<goal;t++){
        deal();
        let play;
        while(hand.length){
          let drop;
          if(interactive){
            const input=yield {ante,pos,boss,goal,total,used,hands:maxHands-t,drops:drops-discards,
              hand:structuredClone(hand),pile:pile.length,money:j.money,team:j.slots.map(s=>s.k),
              items:j.items,odds:n=>drawOdds(pile,limit-hand.length+n),
              actions:actions.slice(),preview:indices=>forecast(indices,t)};
            if(input.action==='move'){
              const [from,to]=input.indices;
              j.slots.splice(to,0,j.slots.splice(from,1)[0]);
              J.resolve(j);
              actions.push('调序　'+j.slots.map(s=>J.cards[s.k].name).join(' → '));
              continue;
            }
            const chosen=input.indices.map(i=>hand[i]);
            if(input.action==='play'){play=classify(chosen,j.f);break}
            drop=chosen;
          }else{
            play=planNext(t);
            if(discards>=drops||!play.drop.length||!pile.length)break;
            drop=play.drop.slice(0,pile.length);
          }
          if(trace)actions.push('弃牌　'+drop.map(label).join(' '));
          if(j)J.discard(j,drop,!discards,classify(drop,j.f).kind,remove);
          hand=hand.filter(c=>!drop.includes(c));
          discards++;deal();
        }
        if(!hand.length||!play)break;
        const {kind,full}=play;
        if(!full.length)break;
        if(boss==='vakuu'&&full.length>1){
          mix(full,order);
          play.scored=full.filter(c=>play.scored.includes(c));
        }
        const scored=play.scored;
        hand=hand.filter(c=>!full.includes(c));
        const cash=j?.money;
        const {level,result,spawned}=evaluate(play,j,cards,hand,t);
        total+=result.points; used++;
        const key=play.royal?'royal':kind;
        counts[key]=(counts[key]||0)+1;
        if(market)byHand[kind]=(byHand[kind]||0)+result.points;
        const names=trace?full.map(label).join(' '):'';
        if(j){
          const notes=trace?[result.effect]:null;
          if(market){
            events.knives+=spawned.length;
            for(const c of scored)if(c.soul)events.soulHits++;
            if(j.slots.some(s=>s.k==='watcher'&&s.active)){
              events.wrath++;
              if(!result.points)events.zero++;
            }
            if(j.slots.some(s=>s.k==='regent'&&s.active))events.regent++;
          }
          if(spawned.length){
            pile.unshift(...spawned);
            notes?.push('生成 '+spawned.length+' 刀');
          }
          const knives=scored.filter(c=>!c.r&&!c.stone);
          if(knives.length){
            events.consumed+=knives.length;
            for(const c of knives)remove(c);
            notes?.push('消耗 '+knives.length+' 刀');
          }
          for(const slot of j.slots){
            if(slot.k==='warrior'){
              const removed=scored.filter(c=>cards.includes(c)).slice(0,slot.params.limit);
              events.removed+=removed.length;
              for(const c of removed)remove(c);
              notes?.push('移除 '+removed.length+' 张');
            }
            if(slot.k==='necro'){
              const change=full.filter(c=>!scored.includes(c)&&!c.soul);
              events.souls+=change.length;
              for(const c of change)J.enhance(c,'soul',slot.params.soul);
              notes?.push('转化 '+change.length+' 张');
            }
          }
          if(notes)result.effect=notes.filter(Boolean).join(' · ');
          for(const c of scored){
            if(c.destroy)remove(c);
            if(c.en==='glass'&&j.chance(4)){remove(c);j.broken++}
          }
          if(j.f.selzer||j.f.ice_cream||j.f.ramen){
            const count=j.slots.length;
            j.slots=j.slots.filter(s=>!(s.k==='selzer'&&j.plays-s.start.plays>=10||
              s.k==='ice_cream'&&j.plays-s.start.plays>=20||s.k==='ramen'&&j.discards-s.start.discards>=100));
            if(j.slots.length!==count)J.resolve(j);
          }
          if(trace&&cash!==j.money)result.effect+=' +$'+(j.money-cash);
        }
        if(trace)actions.push((play.royal?'皇家同花顺':types[kind])+'　'+names+'　'+Number(result.chips.toPrecision(8))+' × '+Number(result.mult.toPrecision(8))+' = '+result.points+(result.effect?' · '+result.effect:''));
        if(trace)log.push({...result,level,kind,royal:play.royal,names,total,deck:cards.length});
      }
      const rescue=total<goal&&total>=goal/4&&!!j?.f.mr_bones;
      if(rescue)j.slots.splice(j.slots.findIndex(s=>s.k==='mr_bones'),1);
      const won=total>=goal||rescue;
      if(won)state.wins++;
      const cashout=market||interactive||config.cashout;
      if(market)j.rent=won?3*j.slots.filter(s=>s.rental).length:0;
      const interest=j?J.finish(j,won,cards,hand,discards,cashout):0;
      let payout=0,reward=0,unused=0;
      if(won&&cashout){
        reward=[config.stake>=1?0:3,4,ante>0&&ante%8===0?8:5][pos];
        unused=maxHands-used;
        payout=reward+unused+interest;
        j.money+=payout;
      }
      const summary={b,ante,pos,boss,goal,total,used,won,log,rescue,payout,money:j?.money,items:j?.items,actions};
      if(market){
        const effects=j.money-opening-payout+j.rent;
        const best=Object.keys(byHand).sort((a,b)=>byHand[b]-byHand[a])[0];
        const receipt={b,ante,pos,boss,goal,total,used,won,rescue,discards,opening,reward,unused,
          best,bestPoints:byHand[best]||0,events,
          interest,effects,rent:j.rent,income:j.money-opening,balance:j.money,strategy:config.strategy};
        const frame={receipt,j,cards};
        if(!won||b===last*3)return frame;
        yield frame;
        continue;
      }
      blinds.push(summary);
      if(interactive){
        if(!won||b===last*3)return {summary,complete:won};
        yield {summary};
      }
    }
    return {wins:state.wins,deck:cards.length,blinds,counts,income:j?j.money-(config.money??4):0,items:j?.items||0,saved:j?.saved||0,
      value:j?.slots.reduce((n,s)=>n+s.sell,0)||0,credit:j?.credit||0,rights:j?.rights||0};
  }
  const totals=['n','wins','completed','used','points','deck','income','items','saved','value','credit','rights'];
  function simulate(config,id,p,n=config.trials,start=0){
    const len=((config.last??8)-(config.first??1)+1)*3;
    if(len<=0||len>120)throw Error('底注范围错误');
    const acc=Object.fromEntries(totals.map(k=>[k,0]));
    acc.n=n;acc.counts={};acc.rates=[];
    acc.perBlind=Array.from({length:len},()=>({wins:0,points:0,used:0}));
    for(let i=start;i<start+n;i++){
      const r=run(config,id,p,config.seed+i);
      for(const key of totals.slice(5))acc[key]+=r[key];
      for(const k in r.counts)acc.counts[k]=(acc.counts[k]||0)+r.counts[k];
      acc.wins+=r.wins;acc.completed+=Number(r.wins===len);
      acc.rates.push(r.wins/len);
      r.blinds.forEach((b,j)=>{
        acc.perBlind[j].wins+=Number(b.won);acc.perBlind[j].used+=b.used;acc.perBlind[j].points+=b.total;
        acc.used+=b.used;acc.points+=b.total;
      });
    }
    return acc;
  }
  function merge(a,b){
    if(!a)return b;
    for(const key of totals)a[key]+=b[key];
    for(const k in b.counts)a.counts[k]=(a.counts[k]||0)+b.counts[k];
    a.rates.push(...b.rates);
    b.perBlind.forEach((s,i)=>{for(const k in s)a.perBlind[i][k]+=s[k]});
    return a;
  }
  function summarize(a){
    const curve=Array.from({length:a.perBlind.length/3},(_,i)=>a.perBlind.slice(3*i,3*i+3).reduce((sum,b)=>sum+b.wins,0)/(3*a.n));
    return {...a,curve,rate:a.wins/(a.perBlind.length*a.n),clear:a.completed/a.n,mean:a.points/(a.used||1),left:a.deck/a.n};
  }
  function paired(a,b){
    if(a.n!==b.n||a.n<2)throw Error('配对样本数不符');
    const diff=a.rate-b.rate;
    const variance=a.rates.reduce((sum,x,i)=>sum+(x-b.rates[i]-diff)**2,0)/(a.n-1);
    const margin=1.96*Math.sqrt(variance/a.n);
    return {diff,margin};
  }
  return {campaignRounds,rng,goalFor,drawOdds,session,label,classify,base,handBase,goalAt,stakes,packs,deckMode,catalog:J.cards,heroes,defaults,strategies,bosses,types,initial,deck,plan,trio,scoreHand,run,simulate,merge,summarize,paired,activeBoss};
})();
if(typeof module!=='undefined') module.exports=Lab;
