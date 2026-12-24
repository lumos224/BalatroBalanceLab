// Usage: node scripts/benchmark.cjs 1000 1 > results.json
// Paired starts. A run ends at the first loss or after all 24 blinds.
const {Worker,isMainThread,workerData,parentPort}=require('node:worker_threads');
const E=require('../economy');
const cases=Object.fromEntries(['none','warrior','silent','defect','watcher','fool','regent','necro',
  'electric','ice','dark','plasma','joker','abstract','card_sharp'].map(k=>[k,k==='none'?[]:[{k}]]));
if(process.argv[4]==='tuning'||workerData?.tuning){
  const variants={
    warrior1:['warrior',{limit:1}],warriorSell:['warrior',{}],
    silent30:['silent',{shiv:30}],silent2:['silent',{knives:2}],
    defect2:['defect',{slots:2}],defectSlow:['defect',{dark:.05}],
    watcher25:['watcher',{cost:25}],watcher0:['watcher',{cost:0}],
    foolHalf:['fool',{growMult:3,growChips:4}],foolSmall:['fool',{growMult:2,growChips:3}],
    regent3:['regent',{factor:3}],regent1:['regent',{need:1}],
    necro50:['necro',{soul:50}],darkSlow:['dark',{dark:.05}]
  };
  for(const k in cases)delete cases[k];
  for(const [id,[k,params]] of Object.entries(variants))cases[id]=[{k,params}];
}
function evaluate(seed,jokers,id){
  const game=E.start({seed,jokers});
  if(id==='warriorSell'&&!game.done){
    game.autoStep();
    if(!game.done)game.act('sell',0);
  }
  const s=game.finish(),h=s.history;
  const wins=h.filter(t=>t.won).length;
  const counters={};
  let total=0,hands=0,spent=0,income=0;
  for(const t of h){
    for(const [k,v] of Object.entries(t.events))counters[k]=(counters[k]||0)+v;
    hands+=t.used;total+=t.total;income+=t.income;
    spent+=t.transactions.reduce((n,x)=>n+Math.max(0,-x.change),0);
  }
  return {seed,wins,hands,total,income,spent,money:s.money,deck:s.deck,
    growth:s.team.find(x=>x.k==='fool')?.growth||0,...counters};
}
if(isMainThread){
  const n=Number(process.argv[2]||300),start=Number(process.argv[3]||1);
  if(!Number.isSafeInteger(n)||n<1||!Number.isSafeInteger(start))throw Error('Invalid sample');
  const jobs=Math.min(n,8,require('node:os').availableParallelism());
  const tasks=Array.from({length:jobs},(_,i)=>new Promise((resolve,reject)=>{
    const worker=new Worker(__filename,{workerData:{first:start,from:start+i,to:start+n,step:jobs,tuning:process.argv[4]==='tuning'}});
    worker.on('message',resolve);worker.on('error',reject);
    worker.on('exit',code=>{if(code)reject(Error('Worker exited '+code))});
  }));
  Promise.all(tasks).then(parts=>{
    const results={};
    for(const k in cases){
      const data=parts.flatMap(p=>p[k]).sort((a,b)=>a.seed-b.seed);
      if(data.length!==n)throw Error('Incomplete sample');
      results[k]=data;
    }
    console.log(JSON.stringify(results));
  });
}else{
  const {from,to,step}=workerData,results={};
  for(const [k,team] of Object.entries(cases)){
    results[k]=[];
    for(let seed=from;seed<to;seed+=step)results[k].push(evaluate(seed,team,k));
    if(from===workerData.first)console.error('Completed shard for '+k);
  }
  parentPort.postMessage(results);
}
