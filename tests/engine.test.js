const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../engine');
const cfg = {...L.initial,trials:40};
const card = (r,s=0,soul=false)=>({r,s,soul});
const play=(cs,kind='high',full=cs)=>({scored:cs,kind,full});
const score=(id,s,p,boss='none',turn=0)=>L.scoreHand(id,L.defaults(id),s,p,0,0,boss,turn);
const sim=(id,p=L.defaults(id),config=cfg)=>L.summarize(L.simulate(config,id,p));

test('52 cards, K deck and ace-low/high straights',()=>{
  assert.equal(new Set(L.deck().map(c=>c.r+'-'+c.s)).size,52);
  assert.equal(L.deck(true).filter(c=>c.r===13).length,16);
  for(const ranks of [[14,2,3,4,5],[10,11,12,13,14]]){
    assert.equal(L.plan(ranks.map(r=>card(r)),'straight').kind,'sf');
    assert.equal(L.plan(ranks.map((r,i)=>card(r,i%4)),'straight').kind,'straight');
  }
  assert.equal(L.plan([14,13,2,3,4].map(r=>card(r)),'straight').kind,'high');
  assert.equal(L.plan([2,3,6,8,10].map(r=>card(r)),'flush').kind,'flush');
});
test('Watcher alternates across hands, clamps chips, and applies Wrath to current Mult',()=>{
  const s={},h=play([card(2)]);
  assert.equal(score('watcher',s,h).points,42);
  assert.equal(score('watcher',s,h).points,0);
  assert.equal(score('watcher',s,h).effect,'平静');
  const seq=[10,11,12,13,14].map(r=>card(r));
  assert.equal(score('watcher',s,play(seq,'straight')).points,310);
});
test('Fool needs three different ranks and suits on the same cards, upgrades once, and persists',()=>{
  assert.equal(L.trio([card(2,0),card(2,1),card(3,2),card(4,2)]),false);
  const s={growth:0};
  score('fool',s,play([2,3,4,5,6].map((r,i)=>card(r,i%4)),'straight'));
  assert.equal(s.growth,1);
  assert.equal(score('fool',s,play([card(2)])).points,(5+2+8)*7);
});
test('Regent earns and spends stars once per hand',()=>{
  const s={stars:0},king=card(13);
  assert.equal(score('regent',s,play([king])).mult,1);
  assert.equal(score('regent',s,play([king])).mult,2.25);
  assert.equal(s.stars,0);
  score('regent',s,play([king,king,king,king]));
  assert.equal(s.stars,1);
});
test('Orbs resolve in slot order, Dark depends on won blinds',()=>{
  const hand=play([card(3)]);
  assert.equal(score('defect',{wins:5,orbs:[0,1,2]},hand).points,462);
  assert.equal(score('defect',{wins:5,orbs:[2,0,1]},hand).points,322);
  const zero=sim('defect',{...L.defaults('defect'),slots:0});
  // The Defect still occupies a slot and has resale value when it creates no orbs.
  assert.equal(zero.value/zero.n,3);
  assert.deepEqual({...zero,value:0},sim('none',{}));
});
test('unscored kickers convert without changing deck size or giving instant Chips',()=>{
  const p=L.defaults('necro'),run=L.run({...cfg,strategy:'pair'},'necro',p,11,true);
  assert.equal(run.deck,52);
  assert.ok(run.blinds.some(b=>b.log.some(t=>t.names.includes('✦'))));
  assert.equal(score('necro',{},play([card(7,0,true)])).chips,37);
  const first=L.run({...cfg,strategy:'pair'},'none',{},11,true).blinds[0];
  assert.equal(first.total,run.blinds[0].total);
});
test('Shivs give 20 Mult, have no rank Chips, and leave the deck after scoring',()=>{
  assert.equal(score('silent',{},play([card(7),card(0)])).points,252);
  const run=L.run(cfg,'silent',L.defaults('silent'),12,true);
  const log=run.blinds.flatMap(b=>b.log);
  assert.ok(log.some(h=>h.names.includes('刀')));
  assert.equal(run.deck,52+log.filter(h=>h.kind==='straight'||h.kind==='sf').length-
    log.reduce((n,h)=>n+h.names.split('刀').length-1,0));
});
test('Ironclad removes scoring cards only and selling ends removal',()=>{
  const run=L.run({...cfg,strategy:'pair',hands:1},'warrior',{limit:5,duration:1},13,true);
  const t=run.blinds[0].log[0];
  assert.equal(t.kind,'pair');assert.equal(run.deck,50);
  assert.equal(sim('warrior',{limit:0,duration:24}).rate,sim('none',{}).rate);
});
test('Boss effects, timing, eligibility and order',()=>{
  const p=play([card(5)],'high',[card(5),card(4),card(3)]);
  assert.equal(score('custom',{},p,'kaka',0).points,10);
  assert.equal(score('custom',{},p,'kaka',1).points,8);
  assert.equal(score('custom',{},p,'neow',0).points,20);
  assert.equal(score('custom',{},p,'neow',1).points,5);
  assert.equal(score('custom',{},p,'heart',0).mult,0.82);
  assert.equal(L.activeBoss('vakuu',6),'none');
  assert.equal(L.activeBoss('vakuu',9),'vakuu');
  assert.equal(L.activeBoss('heart',21),'none');
  assert.equal(L.run({...cfg,boss:'heart'},'none',{},1).blinds[23].goal,125000);
  assert.deepEqual(sim('watcher').rates,sim('watcher',L.defaults('watcher'),{...cfg,boss:'vakuu'}).rates);
});
test('same seed, chunked or whole, produces identical stats and zero paired difference',()=>{
  const p=L.defaults('watcher');
  const chunks=L.summarize(L.merge(L.simulate(cfg,'watcher',p,13),L.simulate(cfg,'watcher',p,27,13)));
  const all=sim('watcher');
  assert.deepEqual(chunks,all);
  assert.deepEqual(L.paired(chunks,all),{diff:0,margin:0});
  assert.notDeepEqual(all.rates,sim('watcher',p,{...cfg,seed:123}).rates);
  assert.ok(sim('watcher',{...p,calm:0,wrath:1,cost:150}).rate<all.rate);
});
test('all heroes, strategies and bosses produce bounded rates and finite stats',()=>{
  for(const id in L.heroes)for(const strategy in L.strategies)for(const boss in L.bosses){
    const a=sim(id,L.defaults(id),{...cfg,strategy,boss,trials:5});
    assert.ok(a.curve.every(v=>v>=0&&v<=1));
    assert.ok(a.rate>=a.clear && a.rate<=1 && a.left>=0 && Number.isFinite(a.mean));
    assert.equal(a.perBlind.length,24);
  }
});
