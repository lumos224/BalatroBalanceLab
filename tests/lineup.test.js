const test=require('node:test');
const assert=require('node:assert/strict');
const L=require('../engine');
const cfg={...L.initial,first:8,last:8,hands:4,pack:"auto",support:0,strategy:'ff'};
const run=(team,extra={})=>L.run({...cfg,...extra,jokers:team.map(x=>typeof x==='string'?{k:x}:x)},'none',{},224,true);
const log=team=>run(team).blinds[0].log;
test('empty hand, five original cards and original slot limits',()=>{
  const base=log([])[0];
  assert.equal(base.points,210*16);
  assert.equal(log(Array(5).fill('joker'))[0].points,210*36);
  assert.throws(()=>run(Array(6).fill('joker')),/五张/);
  assert.equal(run([]).value,0);
});
test('Mod and original cards share one ordered list',()=>{
  assert.equal(log(['joker','regent'])[0].mult,45);
  assert.equal(log(['regent','joker'])[0].mult,40);
  assert.equal(log(['regent','joker','watcher'])[1].mult,100);
  assert.equal(log(['watcher','regent','joker'])[1].mult,94);
  assert.equal(log(['watcher','abstract'])[0].mult,22);
  assert.equal(log(['watcher','stencil'])[0].mult,64);
  assert.equal(log(['blueprint','regent'])[0].mult,16*2.25**2);
});
test('each slot tracks its own parameters and stance, even when repeated',()=>{
  const a={k:'watcher',params:{calm:10,wrath:2,cost:5}};
  const b={k:'watcher',params:{calm:20,wrath:3,cost:15}};
  const team=[a,b],before=JSON.stringify(team);
  const hands=log(team);
  assert.equal(hands[0].chips,240);
  assert.equal(hands[1].chips,190);
  assert.equal(hands[1].mult,96);
  assert.equal(hands[2].chips,240);
  assert.equal(JSON.stringify(team),before);
  assert.deepEqual(log(team),hands);
});
test('orbs fill only free slots, retaining an independent random stream',()=>{
  const full=['defect','joker','ice','plasma','electric'];
  assert.equal(log(full)[0].points,230*30);
  assert.equal(log(full).length,5);
  assert.equal(log(['defect','defect','joker'])[0].effect.split(' ').length,2);
  assert.deepEqual(run(['defect','joker']),run(['defect','joker']));
  assert.equal(log([{k:'electric',params:{electric:13}}])[0].mult,29);
});
test('deck changes survive combined scoring and repeated seeds',()=>{
  const team=['silent','necro','watcher','joker','fool'];
  const r=run(team,{strategy:'straight',first:1,last:8});
  const trace=r.blinds.flatMap(b=>b.log);
  assert.ok(trace.some(h=>h.effect.includes('生成 1 刀')));
  assert.ok(trace.some(h=>h.effect.includes('消耗')));
  assert.ok(trace.some(h=>h.names.includes('✦')));
  assert.ok(trace.some(h=>h.effect.includes('成长 1 次')));
  assert.deepEqual(run(team,{strategy:'straight',first:1,last:8}),r);
});
