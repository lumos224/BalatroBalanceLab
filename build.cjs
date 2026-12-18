// Bundle an offline HTML file without a runtime, package manager or network access.
const fs = require('node:fs');
const path = require('node:path');
const read = name => fs.readFileSync(path.join(__dirname,name),'utf8');
const css=read('style.css').replace(/url\((assets\/[\w-]+\.png)\)/g,(_,file)=>
  'url(data:image/png;base64,'+fs.readFileSync(path.join(__dirname,file)).toString('base64')+')');
const result=read('index.html').replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+css+'</style>')
  .replace(/<script src="(\w+\.js)"><\/script>/g,(_,filename)=>'<script>'+read(filename)+'</script>');
if(/(?:src|href)="[^"]+\.(css|js|png)"/.test(result))throw Error('Unexpected external file');
const out=path.join(__dirname,'dist');
fs.mkdirSync(out,{recursive:true});
fs.writeFileSync(path.join(out,'BalatroBalanceLab.html'),result);
console.log('dist/BalatroBalanceLab.html',Buffer.byteLength(result),'bytes');
