const fs=require('fs'),z=require('zlib')
for(const name of ['index','_not-found','_global-error']){
const files=[...fs.readFileSync('.next/server/app/'+name+'.html','utf8').matchAll(/<script[^>]+src="\/_next\/([^"]+js)"/g)].map(m=>m[1])
console.log(name,files.reduce((s,f)=>s+z.gzipSync(fs.readFileSync('.next/'+f)).length,0),files.map(f=>z.gzipSync(fs.readFileSync('.next/'+f)).length))
}
