// Standalone model of BalatroMod 0.9.8. Both Node and the file:// UI use this file.
const Lab = (() => {
  'use strict';
  const heroes = {
    watcher: ['观者', '每手交替切换平静和愤怒，跨盲注保留姿态。', [
      ['calm','平静 · 筹码',35,0,150,5], ['wrath','愤怒 · 倍率乘数',2.5,1,6,0.05], ['cost','愤怒 · 扣除筹码',50,0,150,5]]],
    silent: ['静默猎手', '顺子生成小刀。小刀优先配合对子或高牌打出，计分后消耗。', [
      ['shiv','小刀 · 倍率',20,0,60,1], ['knives','每次生成张数',1,0,4,1]]],
    warrior: ['铁甲战士', '计分后移除计分牌。可模拟限制每手消耗数或中途卖牌。', [
      ['limit','每手最多移除',5,0,5,1], ['duration','持有盲注数',24,1,24,1]]],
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
  const strategies = {pair:'对子优先', straight:'顺子优先', flush:'同花优先', kings:'多 K 对子'};
  const bosses = {none:'普通目标',kaka:'咔咔',neow:'涅奥',vakuu:'瓦库',heart:'心脏'};
  const types = {high:'高牌',pair:'对子',straight:'顺子',flush:'同花',sf:'同花顺'};
  const goals = [300,800,2000,5000,11000,20000,35000,50000];
  const support = [[8,1,1],[20,3,1],[33,5,1.25],[58,10,1.5],[95,17,1.75],[130,23,2],[165,30,2],[200,36,2.2]];
  const base = {high:[5,1],pair:[10,2],straight:[30,4],flush:[35,4],sf:[100,8]};
  const initial = {strategy:'straight',boss:'none',seed:224,trials:300,hands:4,discards:3,handSize:8,support:100};
  // Each seed uses independent random streams for the deck, orbs, and Vakuu.
  function rng(seed) {
    let x = seed >>> 0;
    return () => {
      x = (x + 0x6d2b79f5) | 0;
      let t = Math.imul(x ^ x >>> 15, x | 1);
      t ^= t + Math.imul(t ^ t >>> 7, t | 61);
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function shuffle(cards,random) {
    for (let i=cards.length-1; i>0; i--) {
      const j=Math.floor(random()*(i+1));
      [cards[i],cards[j]]=[cards[j],cards[i]];
    }
    return cards;
  }
  function deck(kings=false) {
    const cards=[];
    for(let s=0;s<4;s++) for(let r=2;r<=14;r++)
      cards.push({s,r:kings && r<=4 ? 13 : r,soul:false});
    return cards;
  }
  function straight(cards) {
    const byRank=[];
    for(const c of cards) if(c.r && !byRank[c.r]) byRank[c.r]=c;
    byRank[1]=byRank[14];
    let best=[];
    for(let top=14;top>=5;top--){
      const seq=[];
      for(let r=top;r>top-5;r--) if(byRank[r]) seq.push(byRank[r]);
      if(seq.length>best.length) best=seq;
      if(best.length===5) break;
    }
    return best;
  }
  function plan(hand,strategy) {
    const plain=hand.filter(c=>c.r).sort((a,b)=>b.r-a.r);
    const knives=hand.filter(c=>!c.r);
    let pair=plain.find((c,i)=>i && c.r===plain[i-1].r);
    if(strategy==='kings' && plain.filter(c=>c.r===13).length>=2) pair={r:13};
    let kind=pair?'pair':'high';
    let scored=pair ? plain.filter(c=>c.r===pair.r).slice(0,2) : plain.slice(0,1);
    let keep=scored, chase=!pair;
    if(strategy==='straight'||strategy==='flush'){
      if(strategy==='straight') keep=straight(plain);
      else {
        const groups=[[],[],[],[]];
        for(const c of plain) groups[c.s].push(c);
        keep=groups.sort((a,b)=>b.length-a.length)[0].slice(0,5);
      }
      if(keep.length===5){
        const flush=keep.every(c=>c.s===keep[0].s);
        const run=strategy==='straight'||straight(keep).length===5;
        kind=flush && run?'sf':flush?'flush':'straight';
        return {kind,full:keep,scored:keep,drop:[]};
      }
      chase=true;
    }
    // Use Shivs on incomplete runs instead of discarding to chase another five-card hand.
    const drop=chase && !knives.length ? plain.filter(c=>!keep.includes(c)).reverse().slice(0,5) : [];
    scored=scored.concat(knives.slice(0,5-scored.length));
    const full=scored.slice();
    if(pair) for(const c of plain){
      if(full.length>=5) break;
      if(!full.some(p=>p.r===c.r)) full.push(c);
    }
    return {full,scored,drop,kind};
  }
  function trio(cs) {
    for(let i=0;i<cs.length;i++) for(let j=i+1;j<cs.length;j++) for(let k=j+1;k<cs.length;k++){
      const a=cs[i],b=cs[j],c=cs[k];
      if(a.r && b.r && c.r && a.r!==b.r && b.r!==c.r && a.r!==c.r &&
        a.s!==b.s && b.s!==c.s && a.s!==c.s) return true;
    }
    return false;
  }
  function activeBoss(name,blind){
    if(blind%3 || (name==='heart' && blind!==24) || (name==='neow' && blind<6) ||
       (name==='vakuu' && blind<9)) return 'none';
    return name;
  }
  function scoreHand(id,p,state,play,ante,boost,boss,turn){
    const {scored,full,kind}=play, [bc,bm,bx]=support[ante];
    let chips=base[kind][0]+Math.round(bc*boost);
    let mult=base[kind][1]+Math.round(bm*boost), x=1;
    for(const c of scored){
      if(!c.r) mult+=p.shiv;
      else chips+=(c.r===14?11:Math.min(c.r,10))+(c.soul?p.soul:0);
    }
    let effect='';
    if(id==='watcher'){
      if(state.wrath){chips=Math.max(0,chips-p.cost); x=p.wrath;effect='愤怒'}
      else {chips+=p.calm;effect='平静'}
      state.wrath=!state.wrath;
    } else if(id==='fool'){
      if(trio(scored)) state.growth++;
      mult+=state.growth*p.growMult;chips+=state.growth*p.growChips;
      effect='成长 '+state.growth+' 次';
    } else if(id==='regent'){
      for(const c of scored) if(c.r===13) state.stars++;
      if(state.stars>=p.need){state.stars=Math.min(p.need-1,state.stars-p.need);x=p.factor}
      effect=(x>1?'×'+x+' · ':'')+state.stars+' 星';
    } else if(id==='defect'){
      for(const orb of state.orbs){
        if(orb===0) mult+=p.electric;
        if(orb===1) chips+=p.ice;
        if(orb===2) mult*=1+state.wins*p.dark;
      }
      effect=state.orbs.map(n=>'电冰暗充'[n]).join('');
    } else if(id==='custom'){
      chips+=p.chips;mult+=p.mult;x=p.x;
    }
    mult*=x;
    if(boss==='kaka'){chips*=0.9**turn;mult*=0.9**turn}
    if(boss==='neow') mult*=turn===0?2:0.5;
    if(boss==='heart') mult*=(100-6*full.length)/100;
    mult*=1+(bx-1)*boost;
    return {chips,mult,points:Math.floor(chips*mult+1e-8),effect};
  }
  function label(c){return c.r?'♠♥♣♦'[c.s]+({11:'J',12:'Q',13:'K',14:'A'}[c.r]||c.r)+(c.soul?'✦':''):'刀'}
  function run(config,id,p,seed,trace=false){
    let cards=deck(config.strategy==='kings');
    const random=rng(seed),state={growth:0,wrath:false,wins:0,stars:0,orbs:[]};
    if(id==='defect') for(let i=0;i<p.slots;i++)state.orbs.push(Math.floor(random()*4));
    const hands=config.hands+state.orbs.filter(n=>n===3).length*(p.plasma||0);
    const blinds=[];
    for(let b=1;b<=24;b++){
      const ante=Math.floor((b-1)/3), boss=activeBoss(config.boss,b);
      const goal=goals[ante]*[1,1.5,boss==='heart'?2.5:2][(b-1)%3];
      const pile=shuffle(cards.slice(),rng(Math.imul(seed,101)+b));
      const order=rng(Math.imul(seed,311)+b);
      let hand=[],discards=0,total=0,used=0;
      const log=[];
      const deal=()=>{while(hand.length<config.handSize && pile.length)hand.push(pile.pop())};
      for(let t=0;t<hands && total<goal;t++){
        deal();
        let play=plan(hand,config.strategy);
        while(discards<config.discards && play.drop.length && pile.length){
          const drop=play.drop.slice(0,pile.length);
          hand=hand.filter(c=>!drop.includes(c));
          discards++;deal();play=plan(hand,config.strategy);
        }
        const {kind,full,scored}=play;
        if(!full.length)break;
        if(boss==='vakuu' && full.length>1){
          const prev=full.slice();
          shuffle(full,order);
          if(prev.every((c,i)=>full[i]===c))full.push(full.shift());
        }
        const result=scoreHand(id,p,state,play,ante,config.support/100,boss,t);
        total+=result.points; used++;
        const names=trace?full.map(label).join(' '):'';
        if(id==='silent'){
          if(kind==='straight'||kind==='sf'){
            for(let i=0;i<p.knives;i++){
              const knife={r:0,s:-1}; cards.push(knife);pile.unshift(knife);
            }
            result.effect='生成 '+p.knives+' 刀';
          }
          const count=scored.filter(c=>!c.r).length;
          if(count){cards=cards.filter(c=>c.r||!scored.includes(c)); result.effect='消耗 '+count+' 刀'}
        }
        if(id==='warrior' && b<=p.duration){
          const removed=full.filter(c=>scored.includes(c)).slice(0,p.limit);
          cards=cards.filter(c=>!removed.includes(c));result.effect='移除 '+removed.length+' 张';
        }
        if(id==='necro'){
          const change=full.filter(c=>!scored.includes(c)&&!c.soul);
          for(const c of change)c.soul=true;
          result.effect='转化 '+change.length+' 张';
        }
        if(trace)log.push({...result,kind,names,total,deck:cards.length});
        hand=hand.filter(c=>!full.includes(c));
      }
      const won=total>=goal;
      if(won)state.wins++;
      blinds.push({b,boss,goal,total,used,won,log});
    }
    return {wins:state.wins,deck:cards.length,blinds};
  }
  function simulate(config,id,p,n=config.trials,start=0) {
    const perBlind=Array.from({length:24},()=>({wins:0,points:0,used:0}));
    let wins=0,completed=0,used=0,points=0,deck=0;
    const rates=[];
    for(let i=start;i<start+n;i++){
      const r=run(config,id,p,config.seed+i);
      wins+=r.wins; completed+=Number(r.wins===24);deck+=r.deck;
      rates.push(r.wins/24);
      r.blinds.forEach((b,j)=>{
        perBlind[j].wins+=Number(b.won);perBlind[j].used+=b.used;
        perBlind[j].points+=b.total;used+=b.used;points+=b.total;
      });
    }
    return {n,wins,completed,used,points,deck,rates,perBlind};
  }
  function merge(a,b){
    if(!a)return b;
    for(const key of ['n','wins','completed','used','points','deck'])a[key]+=b[key];
    a.rates.push(...b.rates);
    b.perBlind.forEach((s,i)=>{for(const k in s)a.perBlind[i][k]+=s[k]});
    return a;
  }
  function summarize(a){
    const curve=goals.map((_,i)=>a.perBlind.slice(3*i,3*i+3).reduce((sum,b)=>sum+b.wins,0)/(3*a.n));
    return {...a,curve,rate:a.wins/(24*a.n),clear:a.completed/a.n,mean:a.points/(a.used||1),left:a.deck/a.n};
  }
  function paired(a,b){
    if(a.n!==b.n||a.n<2)throw Error('配对样本数不符');
    const diff=a.rate-b.rate;
    const variance=a.rates.reduce((sum,x,i)=>sum+(x-b.rates[i]-diff)**2,0)/(a.n-1);
    const margin=1.96*Math.sqrt(variance/a.n);
    return {diff,margin};
  }
  return {heroes,defaults,strategies,bosses,types,initial,deck,plan,trio,scoreHand,run,simulate,merge,summarize,paired,activeBoss};
})();
if(typeof module!=='undefined') module.exports=Lab;
