const test=require('node:test');
const assert=require('node:assert/strict');
const L=require('../engine');
const J=require('../jokers');
const team=(...keys)=>keys.map(k=>({k}));
const start=(extra={})=>L.session({last:1,...extra});
const card=(r,s=0,en)=>({r,s,en});
const score=(keys,full,held=[],deck=[...full,...held])=>{
  const j=J.create({jokers:team(...keys)},()=>.9);
  J.resolve(j);
  j.seen={};
  const play=L.classify(full,j.f);
  J.before(j,play,0);
  return J.score(j,play,L.handBase(play.kind),{held,deck,left:3,remaining:3});
};

test('defaults do not construct a deck or give free scaling',()=>{
  assert.equal(L.initial.support,0);
  for(const strategy of Object.keys(L.strategies)){
    assert.equal(L.deckMode({...L.initial,strategy}),'normal');
  }
  const g=start();
  assert.equal(g.state.hand.length,8);
  assert.equal(g.state.pile,44);
  assert.equal(g.state.goal,300);
  assert.equal(g.state.preview([0]).result.points,5+(g.state.hand[0].r===14?11:Math.min(10,g.state.hand[0].r)));
});
test('invalid actions cannot spend hands, discard twice or duplicate a card',()=>{
  const g=start({discards:1});
  const old=g.state;
  for(const indices of [[],[1,1],[0,1,2,3,4,5],[-1],[8],[.5]]){
    assert.throws(()=>g.act('play',indices));
  }
  assert.throws(()=>g.act('next'));
  assert.equal(g.state,old);
  const v=g.act('discard',[0,2,5]);
  assert.equal(v.hands,4);
  assert.equal(v.drops,0);
  assert.equal(v.pile,41);
  assert.deepEqual(v.hand.slice(0,5),old.hand.filter((_,i)=>![0,2,5].includes(i)));
  assert.throws(()=>g.act('discard',[1]));
  assert.equal(g.state,v);
});
test('repeated previews preserve RNG, DNA deck, lucky triggers and growth',()=>{
  const cfg={first:8,last:8,jokers:team('dna','misprint','green_joker','hiker','space'),enhance:'lucky',quantity:52};
  const a=start(cfg),b=start(cfg);
  for(let i=0;i<3;i++){
    const pick=[i],x=a.state.preview(pick);
    a.state.preview([1,2,3]);
    assert.deepEqual(a.state.preview(pick),x);
    const total=a.state.total;
    a.act('play',pick);
    b.act('play',pick);
    assert.equal(a.state.total,total+x.result.points);
    assert.deepEqual(a.state.hand,b.state.hand);
    assert.equal(a.state.money,b.state.money);
    assert.equal(a.state.total,b.state.total);
  }
});
test('reordering changes scoring immediately without consuming a hand',()=>{
  const g=start({jokers:team('joker','cavendish')});
  assert.equal(g.state.preview([0]).result.mult,15);
  g.act('move',[1,0]);
  assert.equal(g.state.preview([0]).result.mult,7);
  assert.equal(g.state.hands,4);
  assert.throws(()=>g.act('move',[0,2]));
});
test('cashout, red stake, interest cap and ending on loss',()=>{
  for(const [stake,money,total] of [[0,4,10],[1,4,7],[1,5,9],[0,30,41]]){
    const g=start({level:100,stake,money});
    g.act('play',[0]);
    assert.equal(g.state.summary.money,total);
    assert.throws(()=>g.act('play',[0]));
    g.act('next');
    assert.equal(g.state.money,total);
    assert.equal(g.state.goal,450);
    g.act('play',[0]);g.act('next');g.act('play',[0]);
    assert.equal(g.state.complete,true);
    assert.ok(g.done);
  }
  const loss=start({hands:1});
  loss.act('play',[0]);
  assert.ok(loss.done);
  assert.equal(loss.state.complete,false);
  assert.equal(loss.state.summary.payout,0);
  assert.throws(()=>loss.act('next'));
});
test('boss eligibility, hand size, discard constraints, points and disable',()=>{
  const bossView=(boss,ante=2,jokers=[])=>{
    const g=start({first:ante,last:ante,level:1000,boss,jokers});
    for(let i=0;i<2;i++){g.act('play',[0]);g.act('next')}
    return g.state;
  };
  assert.equal(bossView('water').drops,0);
  assert.equal(bossView('water',1).drops,3);
  assert.equal(bossView('manacle',1).hand.length,7);
  assert.equal(bossView('needle').hands,1);
  assert.equal(bossView('needle').goal,800);
  assert.equal(bossView('wall').goal,3200);
  assert.equal(bossView('wall',2,team('chicot')).goal,1600);
  assert.equal(bossView('wall',8).boss,'none');
  assert.equal(bossView('vessel',8).goal,300000);
  const p=L.classify([card(3)]);
  assert.equal(L.scoreHand('none',{}, {},p,0,0,'flint',0).points,6);
});
test('erosion adds Mult and lowest held rank skips stones',()=>{
  assert.deepEqual(score(['erosion'],[card(5)],[],L.deck().slice(0,50)),[10,9]);
  assert.deepEqual(score(['raised_fist'],[card(5)],[{r:0,s:-1,stone:true},card(14),card(3)]),[10,7]);
});
test('wild suit, flush, held blackboard and a distinct card for each suit',()=>{
  const cards=[card(3),card(5),card(7),card(10),card(14,1,'wild')];
  assert.equal(L.classify(cards).kind,'flush');
  assert.deepEqual(score(['blackboard'],[card(2)],[cards[4]]),[7,3]);
  const four=[card(3),card(3,1),card(3,2),card(3,0,'wild')];
  assert.deepEqual(score(['flower_pot'],four),[72,21]);
  assert.deepEqual(score(['seeing_double'],[cards[4]]),[16,1]);
});
test('red seals repeat enhancements, editions and held steel',()=>{
  assert.deepEqual(score([], [{...card(2,1,'bonus'),edition:'foil',seal:'red'}]),[169,1]);
  assert.deepEqual(score([], [{...card(2,1,'mult'),edition:'poly'}]),[7,7.5]);
  assert.deepEqual(score([], [{...card(2,1,'glass'),edition:'holo'}]),[7,12]);
  assert.deepEqual(score(['mime'],[card(2)],[{...card(9,1,'steel'),seal:'red'}]),[7,1.5**3]);
  const purple=start({quantity:52,seal:'purple'});
  assert.equal(purple.act('discard',[0,1]).items,2);
  const gold=start({quantity:52,seal:'gold',jokers:team('hanging_chad')});
  assert.equal(gold.act('play',[0]).money,13);
  const blue=start({quantity:52,seal:'blue',level:100});
  assert.equal(blue.act('play',[0]).summary.items,7);
});
test('draw chances use sampling without replacement and cannot peek at order',()=>{
  const pile=[card(2),card(4,1),card(7,1),card(9,3,'wild')];
  const odds=L.drawOdds(pile,2);
  assert.deepEqual(odds,L.drawOdds(pile.reverse(),2));
  assert.ok(Math.abs(odds.suits[0]-5/6)<1e-12);
  assert.equal(odds.suits[1],1);
  assert.equal(odds.suits[2],.5);
  assert.deepEqual(L.drawOdds([],5),{draws:0,suits:[0,0,0,0]});
});
test('manual replay of the same strategy matches batch scoring and money',()=>{
  const cfg={...L.initial,level:5,first:1,last:2,cashout:true,strategy:'high',jokers:team('bull','misprint','green_joker')};
  const g=L.session(cfg);
  for(const blind of L.run(cfg,'none',{},cfg.seed,true).blinds){
    while(!g.state.summary){
      const h=g.state.hand;
      const play=L.plan(h,'high');
      g.act('play',play.full.map(c=>h.indexOf(c)));
    }
    assert.deepEqual(g.state.summary,blind);
    if(g.done)break;
    g.act('next');
  }
});

test('held gold pays before interest, Golden Joker pays after interest',()=>{
  const cash=extra=>start({level:100,...extra}).act('play',[0]).summary;
  assert.equal(cash({jokers:team('golden')}).money,14);
  assert.equal(cash({jokers:team('to_the_moon'),money:25}).money,41);
  assert.equal(cash({enhance:'gold',quantity:52}).money,36);
});
test('all selectable Jokers can preview and settle the same seeded hands',()=>{
  for(const k in L.catalog)for(const seed of [1,224,99]){
    const g=start({seed,first:8,last:8,jokers:team(k,'blueprint','misprint'),
      enhance:'lucky',quantity:52,seal:'red'});
    while(!g.done&&!g.state.summary){
      const v=g.state,pick=v.hand.map((_,i)=>i).slice(0,3);
      const forecast=v.preview(pick).result.points;
      const next=g.act('play',pick);
      assert.equal((next.summary||next).total,v.total+forecast,k);
    }
  }
});
