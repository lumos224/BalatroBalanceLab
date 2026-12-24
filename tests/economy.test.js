const test=require('node:test');
const assert=require('node:assert/strict');
const E=require('../economy');
const team=(...keys)=>keys.map(k=>({k}));
const start=(extra={})=>E.start({strategy:'high',level:500,money:50,...extra});
const offers=(g,type,key)=>g.state.offers.findIndex(o=>o&&o.type===type&&(!key||o.key===key));
function buy(g,type,key){
  const index=offers(g,type,key);
  assert.notEqual(index,-1,type+' '+key);
  return g.act('buy',index);
}
function findShop(type,key,extra={}){
  for(let seed=0;seed<500;seed++){
    const g=start({seed,...extra});
    if(offers(g,type,key)>=0)return g;
  }
  assert.fail('Missing offer '+key);
}
function reconcile(s){
  let running=s.history[0].opening;
  for(const h of s.history){
    assert.equal(h.opening,running);
    assert.equal(h.reward+h.unused+h.effects+h.interest-h.rent,h.income);
    running+=h.income;
    assert.equal(running,h.balance);
    for(const tx of h.transactions){
      running+=tx.change;
      assert.equal(tx.balance,running);
    }
  }
  assert.equal(s.money,running);
}

test('one action per blind, no hand data, independent receipt and current balance',()=>{
  const g=E.start();
  const s=g.state;
  assert.equal(s.receipt.opening,4);
  assert.equal(s.receipt.goal,300);
  assert.ok(s.receipt.best);
  assert.equal(s.receipt.bestPoints,s.receipt.total);
  assert.equal(s.money,10);
  assert.equal(s.receipt.unused,3);
  assert.equal(s.interest,2);
  assert.equal(s.offers.length,5);
  assert.equal(s.offers[2].key,'buffoon');
  for(const key of ['hand','log','actions','cards'])assert.ok(!(key in s.receipt));
  const slot=s.offers.findIndex(o=>o.type==='joker');
  const trade=g.act('buy',slot);
  assert.equal(trade.receipt.balance,10);
  assert.equal(trade.money,10-s.offers[slot].cost);
  assert.equal(trade.interest,1);
  assert.throws(()=>g.act('buy',slot));
  assert.deepEqual(g.state,trade);
  const next=g.act('next');
  assert.equal(next.receipt.opening,trade.money);
  assert.equal(next.receipt.interest,1);
  assert.equal(next.history.length,2);
  reconcile(next);
});
test('a failed blind stops the run without a shop or win rewards',()=>{
  const g=E.start({strategy:'high',hands:1});
  assert.ok(g.done);
  assert.equal(g.state.receipt.won,false);
  assert.equal(g.state.receipt.income,0);
  assert.deepEqual(g.state.offers,[]);
  for(const act of ['next','buy','sell','reroll'])assert.throws(()=>g.act(act,0));
  reconcile(g.state);
});
test('red stake, cashout Joker, interest threshold, Moon and no interest on payouts',()=>{
  const g=start({money:24,stake:1,jokers:team('golden','to_the_moon')});
  const t=g.state.receipt;
  assert.equal(t.interest,8);
  assert.equal(t.reward,0);
  assert.equal(t.unused,3);
  assert.equal(t.effects,4);
  assert.equal(t.balance,39);
  assert.equal(g.state.interest,10);
  assert.equal(g.state.nextInterest,null);
  assert.equal(g.act('next').receipt.reward,4);
  assert.equal(g.act('next').receipt.reward,5);
  reconcile(g.state);
});
test('no overdraft unless Credit Card is held, no spending beyond credit limit',()=>{
  for(const credit of [false,true]){
    const g=start({stake:1,hands:1,money:0,jokers:credit?team('credit_card'):[]});
    assert.equal(g.state.money,0);
    if(credit){
      for(const cost of [5,6,7])assert.equal(g.act('reroll').reroll,cost+1);
      assert.equal(g.state.money,-18);
      assert.equal(g.state.interest,0);
    }
    const old=g.state;
    assert.throws(()=>g.act('reroll'),/资金不足/);
    assert.deepEqual(g.state,old);
    assert.throws(()=>buy(g,'voucher'),/资金不足/);
    assert.deepEqual(g.state,old);
    reconcile(g.state);
  }
});
test('rerolls affect only the card row, with free refresh, Flash and per-shop reset',()=>{
  const g=start({jokers:team('chaos','flash')});
  const before=g.state;
  assert.equal(before.reroll,0);
  let s=g.act('reroll');
  assert.equal(s.money,before.money);
  assert.equal(s.reroll,5);
  assert.deepEqual(s.offers.slice(2),before.offers.slice(2));
  assert.notDeepEqual(s.offers.slice(0,2),before.offers.slice(0,2));
  s=g.act('reroll');
  assert.equal(s.money,before.money-5);
  assert.equal(s.reroll,6);
  assert.equal(s.team[1].v,2);
  assert.equal(g.act('next').reroll,0);
  assert.equal(g.state.offers.at(-1).key,before.offers.at(-1).key);
  reconcile(g.state);
});
test('orders, sales, Egg appreciation, Campfire growth and five slot limit',()=>{
  const g=start({jokers:team('egg','campfire','joker','joker','joker')});
  assert.equal(g.state.team[0].sell,5);
  const b=g.state;
  assert.throws(()=>buy(g,'joker'),/槽位已满/);
  assert.deepEqual(b,g.state);
  g.act('right',0);
  assert.equal(g.state.team[1].k,'egg');
  assert.throws(()=>g.act('left',0));
  let s=g.act('sell',1);
  assert.equal(s.money,b.money+5);
  assert.equal(s.team[0].gain,.25);
  const index=offers(g,'joker'),o=s.offers[index];
  s=g.act('buy',index);
  assert.equal(s.team.length,5);
  assert.equal(s.team.at(-1).k,o.key);
  assert.equal(s.team.at(-1).sell,Math.max(1,Math.floor(o.cost/2)));
  reconcile(s);
});
test('new popcorn starts its own five-round clock',()=>{
  const g=findShop('joker','popcorn');
  buy(g,'joker','popcorn');
  for(let i=1;i<=4;i++)assert.equal(g.act('next').team[0].k,'popcorn');
  assert.equal(g.act('next').team.length,0);
});
test('opening a pack charges once, takes one Joker and blocks unrelated actions',()=>{
  const g=start({jokers:team('red_card')});
  const first=g.state;
  const s=buy(g,'pack','buffoon');
  assert.equal(s.money,first.money-4);
  assert.equal(s.pack.choices.length,2);
  for(const action of ['reroll','next','buy','strategy'])assert.throws(()=>g.act(action,0));
  assert.deepEqual(g.state,s);
  const t=g.act('take',1);
  assert.equal(t.pack,null);
  assert.equal(t.team[1].k,s.pack.choices[1].key);
  assert.equal(t.money,s.money);
  assert.throws(()=>g.act('take',1));
  buy(g,'pack');
  assert.equal(g.act('skip').team[0].v,1);
  reconcile(g.state);
});
test('voucher effects persist, upgrade pools respect prerequisites and boss renews the slot',()=>{
  for(const key of ['hands','stock','reroll','seed','sale']){
    const g=findShop('voucher',key);
    const before=g.state;
    let s=buy(g,'voucher',key);
    assert.equal(s.money,before.money-10);
    assert.equal(offers(g,'voucher'),-1);
    if(key==='stock')assert.equal(s.offers.filter(o=>o&&o.type!=='pack').length,3);
    if(key==='reroll')assert.equal(s.reroll,3);
    if(key==='seed')assert.equal(s.interest,10);
    if(key==='sale')assert.equal(s.offers[2].cost,3);
    s=g.act('next');
    if(key==='hands')assert.equal(s.receipt.unused,4);
    if(key==='seed')assert.equal(s.receipt.interest,10);
    assert.equal(offers(g,'voucher'),-1);
    g.act('next');
    assert.ok(offers(g,'voucher')>=0);
    assert.notEqual(g.state.offers.at(-1).key,key);
    reconcile(g.state);
  }
});
test('Astronomer, planet levels, Constellation and Satellite',()=>{
  const g=findShop('planet',null,{jokers:team('astronomer','constellation','satellite')});
  const s=g.state,idx=offers(g,'planet'),o=s.offers[idx];
  assert.equal(o.cost,0);
  const t=g.act('buy',idx);
  assert.equal(t.money,s.money);
  assert.equal(t.levels[o.key],s.levels[o.key]+1);
  assert.equal(t.team[1].v,1);
  assert.equal(t.team[2].v,1);
  assert.equal(g.act('next').receipt.effects,1);
  const other=findShop('pack','planet',{jokers:team('astronomer')});
  assert.equal(other.state.offers[offers(other,'pack','planet')].cost,0);
});
test('economic Tarot resolves after purchase and cannot exceed its cap',()=>{
  let g=findShop('tarot','hermit');
  const original=g.state.money;
  assert.equal(buy(g,'tarot','hermit').money,original-3+20);
  reconcile(g.state);
  g=findShop('tarot','temperance',{jokers:team('egg','joker')});
  const s=g.state;
  assert.equal(buy(g,'tarot','temperance').money,s.money-3+6);
  reconcile(g.state);
});
test('generated resources occupy slots and can be used, saved, copied and sold',()=>{
  const g=start({quantity:52,seal:'blue',jokers:team('perkeo','campfire')});
  assert.deepEqual(g.state.inventory.map(o=>o.key),['high','high']);
  const s=g.act('use',0);
  assert.equal(s.levels.high,501);
  assert.equal(s.inventory.length,1);
  const n=g.act('next');
  assert.equal(n.inventory.length,3);
  assert.equal(n.inventory.filter(o=>o.negative).length,1);
  const t=g.act('cash',0);
  assert.equal(t.money,n.money+n.inventory[0].sale);
  assert.equal(t.team[1].gain,.25);
  reconcile(t);
});
test('gold stake rental is charged before interest',()=>{
  let tested=false;
  for(let seed=1;seed<100&&!tested;seed++){
    const g=start({stake:7,money:9,seed});
    const i=g.state.offers.findIndex(o=>o.type==='joker'&&o.note.includes('租用'));
    if(i===-1)continue;
    const s=g.act('buy',i);
    assert.equal(s.team[0].sell,1);
    assert.equal(s.rent,3);
    const t=g.act('next');
    assert.equal(t.receipt.rent,3);
    assert.equal(t.receipt.interest,s.interest);
    reconcile(t);
    tested=true;
  }
  assert.ok(tested);
});
test('same seed and transactions yield identical snapshots, mutations cannot change the run',()=>{
  const a=E.start(),b=E.start();
  a.state.money=999;
  a.state.offers.splice(0);
  assert.deepEqual(a.state,b.state);
  for(const [act,i] of [['buy',2],['take',0],['strategy','flush'],['next'],['reroll']]){
    assert.deepEqual(a.act(act,i),b.act(act,i));
  }
  reconcile(a.state);
});
test('full seeded run balances from start to finish across different purchases',()=>{
  for(let seed=0;seed<30;seed++){
    const g=start({seed,last:4,money:150,stake:seed%8});
    while(!g.done){
      let s=g.state;
      const voucher=offers(g,'voucher');
      if(voucher!==-1&&!s.offers[voucher].reason)s=g.act('buy',voucher);
      if(s.canReroll)s=g.act('reroll');
      for(let i=0;i<s.offers.length;i++){
        if(!s.offers[i]||s.offers[i].reason)continue;
        s=g.act('buy',i);
        while(s.pack){
          const pick=s.pack.choices.findIndex(o=>o&&!o.reason);
          s=pick<0?g.act('skip'):g.act('take',pick);
        }
      }
      if(s.team.length>=5)g.act('sell',0);
      const next=g.act('next');
      reconcile(next);
      assert.ok(next.team.length<=5);
      assert.ok(next.history.length<=12);
    }
    assert.ok(g.state.receipt.won);
    assert.equal(g.state.history.length,12);
    assert.throws(()=>g.act('next'));
  }
});
