// Whole-run policy. Operates on the same visible shop state and actions as the UI.
const AutoShop=(()=>{
  'use strict';
  // Relative priorities, not changes to prices or scoring.
  const ratings={
    cavendish:100,card_sharp:96,blueprint:94,brainstorm:89,blackboard:76,ramen:78,
    photograph:86,hanging_chad:82,acrobat:74,duo:75,order:65,tribe:71,stencil:46,
    constellation:85,hologram:87,throwback:0,drivers_license:28,green_joker:80,
    abstract:81,half:74,gros_michel:82,bull:76,blue_joker:71,stuntman:83,
    fibonacci:80,smiley:74,ancient:74,scholar:68,even_steven:68,odd_todd:60,
    baseball:80,supernova:69,jolly:60,misprint:69,bootstraps:74,
    droll:69,crazy:69,onyx_agate:72,arrowhead:76,shoot_the_moon:76,
    trousers:62,runner:66,banner:63,mystic_summit:66,flower_pot:36,
    walkie_talkie:60,ride_the_bus:41,flash:72,swashbuckler:72,red_card:42,
    bloodstone:62,baron:57,sock_and_buskin:72,seeing_double:70,scary_face:70,
    wrathful_joker:57,lusty_joker:57,greedy_joker:57,gluttenous_joker:57,
    juggler:55,shortcut:62,four_fingers:69,smeared:72,space:68,burnt:63,
    burglar:68,mr_bones:51,ice_cream:54,popcorn:60,selzer:63,ice:36,electric:67,
    plasma:61,dark:82,golden:54,rocket:50,to_the_moon:54,cartomancer:61,
    joker:50,credit_card:0,ceremonial:0,madness:0,invisible:0,diet_cola:0,
    riff_raff:0,luchador:0,obelisk:0,sixth_sense:0,egg:0,ring_master:0
  };
  const multipliers=new Set(['cavendish','card_sharp','blackboard','ramen','acrobat','duo',
    'order','tribe','constellation','hologram','baseball','seeing_double','dark']);
  function rating(key,s){
    const has=k=>s.team.some(t=>t.k===k);
    if(key==='photograph'&&has('hanging_chad')||key==='hanging_chad'&&has('photograph'))return 111;
    if(key==='brainstorm'&&(!s.team.length||['defect','warrior','necro','plasma'].includes(s.team[0].k)))return 0;
    if(key==='blueprint'&&!s.team.some(t=>t.auto))return 0;
    if(['rocket','golden','to_the_moon'].includes(key)&&s.next.ante>4)return 20;
    if(key==='baseball'&&s.team.filter(t=>t.k!=='baseball').length<2)return 42;
    if(key==='order'&&s.strategy==='straight'||key==='tribe'&&s.strategy==='flush')return 92;
    return ratings[key]??35;
  }
  function focus(s){
    if(s.strategy!=='smart')return {kings:'pair',royal:'sf'}[s.strategy]||s.strategy;
    const scores={};
    for(const {best} of s.history)if(best)scores[best]=(scores[best]||0)+1;
    return Object.keys(scores).sort((a,b)=>scores[b]-scores[a])[0]||'flush';
  }
  function priority(o,s){
    const k=o.key;
    if(o.type==='joker')return rating(k,s)-(o.rental?22:0);
    if(o.type==='voucher')return {hands:88,hands2:87,size:83,size2:83,stock:67,
      sale:68,sale2:69,reroll:62,drops:54,seed:59,telescope:69}[k]||20;
    if(o.type==='planet'){
      if(k===focus(s))return 95;
      if(s.team.some(t=>t.k==='constellation'))return 72;
      if(k===s.receipt.best)return 76;
      return ['straight','flush','house','two','pair'].includes(k)?56:25;
    }
    if(o.type==='pack')return {buffoon:s.team.length<5?80:37,planet:72,
      standard:s.team.some(t=>t.k==='hologram')?80:12,tarot:51,spectral:40}[k];
    if(o.type==='standard')return 30;
    if(k==='hermit')return s.money-o.cost>o.cost?110:0;
    if(k==='temperance')return s.team.reduce((v,t)=>v+t.sell,0)>o.cost?108:0;
    if(k==='judgement')return s.team.length<5?70:0;
    return {priestess:80,magician:58,empress:55,justice:59,chariot:58,devil:54,
      hierophant:51,lovers:52,immolate:74,deja:62,talisman:54,trance:60,medium:50}[k]||0;
  }
  // Move additions before final multipliers; never move a preset card.
  function arrange(s){
    const rank=k=>k==='blueprint'?1:multipliers.has(k)?2:0;
    for(let i=1;i<s.team.length;i++){
      const a=s.team[i-1],b=s.team[i];
      if(a.auto&&b.auto&&rank(a.k)>rank(b.k))return ['left',i];
    }
  }
  function decide(s){
    const budget=s.money;
    const inPack=!!s.pack;
    if(!inPack&&s.inventory.length){
      const item=s.inventory[0];
      return [!item.reason&&priority(item,s)>0?'use':'cash',0];
    }
    const late=s.next.pos===2&&s.next.ante===s.last;
    const reserve=late||s.team.length<2?0:Math.min(25,5*(s.team.length-1));
    const choices=[];
    for(const [i,o] of (inPack?s.pack.choices:s.offers).entries()){
      if(!o||o.cost>budget&&o.cost>0)continue;
      let score=priority(o,s);
      if(!inPack&&o.cost&&budget-o.cost<reserve&&score<90)score-=23;
      if(o.reason){
        if(o.type!=='joker'||s.team.length<5||s.team.some(t=>t.k===o.key))continue;
        let worst=-1,minimum=Infinity;
        s.team.forEach((t,n)=>{
          const value=rating(t.k,s);
          if(t.auto&&value<minimum){minimum=value;worst=n}
        });
        if(worst>=0&&score>=minimum+14)choices.push({score,action:['sell',worst]});
      }else if(score>=(inPack||!o.cost?1:late?28:45)){
        choices.push({score,action:[inPack?'take':'buy',i]});
      }
    }
    if(choices.length)return choices.sort((a,b)=>b.score-a.score)[0].action;
    if(inPack)return ['skip'];
    if(s.canReroll&&(s.reroll===0||budget-s.reroll>=(late?4:Math.max(12,reserve+5))))return ['reroll'];
    return arrange(s)||['next'];
  }
  return {decide};
})();
if(typeof module!=='undefined')module.exports=AutoShop;
