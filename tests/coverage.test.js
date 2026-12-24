const test=require('node:test');
const assert=require('node:assert/strict');
const L=require('../engine');
const basic={...L.initial,first:1,last:1,pack:"auto",support:0,hands:1,discards:0,strategy:'high'};
const play=(keys,opts={})=>L.run({...basic,...opts,jokers:keys.map(k=>({k,v:1}))},'none',{},224,true);
const first=(...keys)=>play(keys).blinds[0].log[0];
const hand=(r,same=false)=>r.map((r,i)=>({r,s:same?0:i%4}));
test('all 12 ranks and the royal display alias',()=>{
  const cases={high:[14,3,5,7,10],pair:[8,8,10,9,7],two:[7,7,4,4,9],three:[5,5,5,9,4],straight:[14,2,3,4,5],flush:[14,2,4,5,6],house:[4,4,4,5,5],four:[7,7,7,7,4],sf:[9,10,11,12,13],five:[4,4,4,4,4],fh:[5,5,5,2,2],ff:[7,7,7,7,7]};
  assert.deepEqual(Object.keys(cases),Object.keys(L.types));
  for(const [k,r] of Object.entries(cases)){
    const h=hand(r,['flush','sf','fh','ff'].includes(k));
    assert.equal(L.classify(h).kind,k);
    assert.equal(L.plan(h,k).kind,k);
    assert.deepEqual(L.handBase(k,2),[L.base[k][0]+L.base[k][2],L.base[k][1]+L.base[k][3]]);
  }
  assert.equal(L.classify(hand([10,11,12,13,14],true)).royal,true);
  assert.equal(L.classify(hand([9,10,11,12,13],true)).royal,false);
  assert.deepEqual(L.handBase('ff',3),[260,22]);
  for(const k of ['five','fh','ff','royal'])assert.ok(play([],{strategy:k,discards:3}).counts[k]);
});
test('all 150 original cards, 11 Mod cards and custom cards are individually runnable',()=>{
  assert.equal(Object.values(L.catalog).filter(c=>c.source==='base').length,150);
  assert.equal(Object.values(L.catalog).filter(c=>c.source==='mod').length,11);
  for(const [k,c] of Object.entries(L.catalog)){
    assert.ok(c.name&&c.note,k);
    for(const strategy of ['pair','straight','high']){
      const a=play([k],{...L.initial,strategy,quantity:16,enhance:'glass'});
      assert.ok(a.blinds.every(b=>Number.isFinite(b.total)&&b.total>=0),k);
      assert.ok(Number.isFinite(a.income)&&Number.isFinite(a.items),k);
    }
  }
});
test('all stakes, ante zero, endless and overflow with dynamic range',()=>{
  assert.equal(L.stakes.length,8);
  assert.equal(L.goalAt(0),100);assert.equal(L.goalAt(8),50000);
  assert.equal(L.goalAt(8,2),100000);assert.equal(L.goalAt(8,7),200000);
  assert.equal(L.goalAt(9),110000);assert.equal(L.goalAt(39),Infinity);
  for(let stake=0;stake<8;stake++){
    const config={...basic,first:0,last:39,stake};
    const a=L.summarize(L.simulate(config,'none',{},3));
    assert.equal(a.curve.length,40);
    assert.equal(a.perBlind.length,120);assert.equal(a.curve.at(-1),0);
    assert.ok(a.rate>=0&&a.rate<=1);
  }
  const a=play([],{first:8,last:8});
  assert.deepEqual(a.blinds.map(b=>b.goal),[50000,75000,100000]);
});
test('copy order, hand levels, held cards and enhancement activation',()=>{
  const base=first();
  assert.equal(first('joker').mult,5);
  assert.equal(first('blueprint','joker').mult,9);
  assert.equal(first('joker','brainstorm').mult,9);
  assert.equal(first('blueprint','brainstorm').mult,1);
  assert.equal(first('joker','cavendish').mult,15);
  assert.equal(first('cavendish','joker').mult,7);
  assert.equal(first('hanging_chad').chips,5+(base.chips-5)*3);
  assert.equal(play(['drivers_license'],{quantity:16,enhance:'gold'}).blinds[0].log[0].mult,3);
  assert.equal(play([],{level:3,levels:{high:4}}).blinds[0].log[0].mult,4);
  assert.equal(first('electric','ice').points,(base.chips+20)*11);
});
test('conditional card effects, economy and resources',()=>{
  assert.equal(L.classify(hand([2,4,5,7,8]),{shortcut:1}).kind,'straight');
  assert.equal(L.classify(hand([3,4,5,6]),{four_fingers:1}).kind,'straight');
  assert.equal(L.classify(hand([3,3,5,8,9]),{splash:1}).scored.length,5);
  assert.equal(play(['cartomancer']).items,3);
  assert.equal(play(['credit_card']).credit,20);
  assert.equal(play(['golden'],{level:100}).income,12);
  assert.equal(play(['astronomer'],{level:100}).saved,9);
  assert.equal(play(['dna']).deck,55);
  assert.equal(play(['plasma'],{first:8,last:8}).blinds[0].used,2);
});
