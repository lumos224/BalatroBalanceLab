const test=require('node:test');
const assert=require('node:assert/strict');
const E=require('../economy');
const L=require('../engine');
const J=require('../jokers');

test('whole run handles all shops until the selected final blind, and balances every receipt',()=>{
  const g=E.start({level:500,first:2,last:5,seed:224});
  const final=g.finish();
  assert.equal(g.done,true);
  assert.equal(final.history.length,12);
  assert.ok(final.receipt.won);
  assert.equal(final.receipt.ante,5);
  assert.equal(final.receipt.pos,2);
  assert.equal(final.offers.length,0);
  let money=4,orders=0;
  for(const t of final.history){
    assert.equal(t.opening,money);
    money+=t.income;
    assert.equal(money,t.balance);
    for(const tx of t.transactions){
      assert.ok(tx.automatic);
      money+=tx.change;
      assert.equal(tx.balance,money);
      orders++;
    }
  }
  assert.ok(orders>0);
  assert.equal(money,final.money);
  assert.deepEqual(g.finish(),final);
});
test('automatic play terminates on defeat with no shop or skipped failures',()=>{
  const g=E.start({strategy:'high',hands:1});
  const t=g.finish();
  assert.equal(t.receipt.won,false);
  assert.equal(t.history.length,1);
  assert.deepEqual(t.history[0].transactions,[]);
  assert.equal(t.money,4);
});
test('step-by-step and whole-run decisions agree; snapshots cannot mutate future choices',()=>{
  const g=E.start({seed:128,level:4,jokers:[{k:'silent'}]});
  const expected=g.finish();
  const other=E.start({seed:128,level:4,jokers:[{k:'silent'}]});
  let steps=1;
  while(!other.done){
    const s=other.autoStep();
    assert.equal(s.history.length,++steps);
    assert.equal(s.pack,null);
    s.team.length=0;
  }
  assert.deepEqual(other.state,expected);
});
test('takeover retains manual purchases, completes open packs and respects changed strategy',()=>{
  const g=E.start({seed:224,last:1,level:100});
  const initial=g.state;
  const j=initial.offers.findIndex(o=>o.type==='joker');
  const k=initial.offers[j].key;
  g.act('buy',j);
  g.act('strategy','pair');
  g.act('buy',2);
  const s=g.finish();
  assert.equal(s.history.length,3);
  assert.equal(s.history[1].strategy,'pair');
  assert.equal(s.team[0].k,k);
  const tx=s.history[0].transactions;
  assert.equal(tx[0].automatic,false);
  assert.equal(tx[1].automatic,false);
  assert.equal(tx[2].automatic,true);
  assert.ok(tx[2].label.startsWith('选取'));
});
test('preset Mod cards are not traded away by the automatic shop',()=>{
  for(const [k,card] of Object.entries(L.catalog)){
    if(card.source!=='mod')continue;
    const s=E.start({level:30,jokers:[{k}]}).finish();
    assert.equal(s.team[0].k,k);
    assert.ok(s.history.length<=24);
    assert.equal(s.history.filter(t=>!t.won).length,Number(!s.receipt.won));
  }
});
test('wild and shared suits can complete a trio, debuffed cards do not count',()=>{
  const set=[{r:3,s:0},{r:4,s:0},{r:6,s:1}];
  assert.equal(L.trio(set),false);
  assert.equal(L.trio(set,{smeared:1}),true);
  set[0].en='wild';
  assert.equal(L.trio(set),true);
  set[0].debuff=true;
  assert.equal(L.trio(set),false);
});
test('a new enhancement replaces the old one, preserving seals and editions',()=>{
  const c={r:12,s:1,en:'steel',seal:'red',edition:'poly'};
  J.enhance(c,'soul',25);
  assert.equal(c.en,undefined);
  assert.equal(c.soulValue,25);
  J.enhance(c,'glass');
  assert.deepEqual(c,{r:12,s:1,en:'glass',seal:'red',edition:'poly'});
});
test('a new knife counts towards Hologram on the hand that spawned it',()=>{
  const cfg={...L.initial,jokers:[{k:'silent'},{k:'hologram'}],first:1,last:1,pack:'royal',strategy:'royal'};
  const first=L.run(cfg,'none',{},1,true).blinds[0].log[0];
  assert.equal(first.kind,'sf');
  assert.equal(first.deck,53);
  assert.equal(first.mult,10);
});
