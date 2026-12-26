# TASK-439 · 26/12/2026 · e23a95a19aba846b

Next 16.3.3 com webpack lista as rotas estáticas sem mostrar First Load JS.
Somei os arquivos externos de script de cada HTML com gzip padrão do Node 24,
incluindo polyfills nomodule (39.627 B). Isso reproduz a referência fornecida.
A soma não inclui HTML, scripts inline ou downloads sob demanda.

| Métrica | Antes | Depois |
| --- | ---: | ---: |
| / em B gzip | 230.828 | 202.746 |
| / sem nomodule | 191.201 | 163.119 |
| /_not-found em B gzip | 185.822 | 185.895 |
| WOFF2 emitidos | 150.592 B | 150.592 B |
| React em Node, 200 ActivityRow | 44,94 ms | 6,78 ms |

Os dois maiores chunks compartilhados (React/Next) somam 128.902 B gzip.
Os dois específicos da página passam de 23.277 + 21.729 para 3.419 + 13.432 B.
O runtime webpack cresceu 73 B. ActivityModal e dependências como os diálogos
de envio e conclusão saíram da carga inicial. A primeira abertura exige download
e exibe um status. Chat e Estudos já carregavam sob demanda. Não há next/link.

O ensaio usou renderToStaticMarkup em produção, mediana de 15 renderizações
após uma de aquecimento, 200 atividades pendentes com prazos separados por
um minuto. Três Intl.DateTimeFormat compartilhados substituem até 600
formatações com opções recriadas por lista. Conferi 600 saídas iguais.
Não mede layout, pintura ou interação no navegador. Sem evidência para virtualizar.
Em 1.000 chamadas com 200 itens, weekly levou 52 ms e a lista de 20 cursos
28 ms. useMemo evita repetir esses cálculos com entradas estáveis. A meta
também considera a data local. Busca já usa useMemo, riscos ficam em estado
após resposta, toasts no socket e contador de 60 s no TopBar. Mantidos.

Fontsource usa unicode-range. Nunito Sans variável 200–1000 atende inclusive
450, 650 e 750. Fredoka 300–700 atende títulos em cursos, Markdown e diálogos
(base 500, classes 600/700/800 com limite da fonte em 700). Space Grotesk
não é importada. Para texto latino, o login deve usar Nunito (31.076 B),
com Fredoka adicional (29.732 B) onde aplicável. Outros subconjuntos somam
89.784 B. Não removi cobertura de caracteres nem arredondei pesos sem ganho
comprovado. Chromium e servidor local bloqueados pelo ambiente. Transferência
real, foco do modal e latência da primeira abertura não foram verificados.

Lint sem avisos, build webpack e verificações coach-mapping, daily-features
e activity-order passaram. Node avisou sobre MODULE_TYPELESS_PACKAGE_JSON.

## Reprodução após npm run build:webpack

```sh
node <<'JS'
const fs=require('fs'),z=require('zlib')
for(const name of ['index','_not-found','_global-error']){
const files=[...fs.readFileSync('.next/server/app/'+name+'.html','utf8').matchAll(/<script[^>]+src="\/_next\/([^"]+js)"/g)].map(m=>m[1])
console.log(name,files.reduce((s,f)=>s+z.gzipSync(fs.readFileSync('.next/'+f)).length,0),files.map(f=>z.gzipSync(fs.readFileSync('.next/'+f)).length))
}
JS
wc -c .next/static/media/*woff2
NODE_ENV=production NODE_PATH=$PWD/node_modules node <<'JS'
const ts=require('typescript'),fs=require('fs'),R=require('react'),{renderToStaticMarkup}=require('react-dom/server')
for(let ext of ['.tsx','.ts'])require.extensions[ext]=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8').replaceAll('@/lib/',process.cwd()+'/src/lib/'),{compilerOptions:{jsx:4,module:1,target:9}}).outputText,f)
const {ActivityRow}=require('./src/components/activities/ActivityRow.tsx')
let rows=Array.from({length:200},(_,i)=>R.createElement(ActivityRow,{key:i,item:{id:''+i,title:'Teste',status:'pending',due_date:new Date(1798300000000+i*60000).toISOString()}}))
let times=[]
for(let i=0;i<16;i++){let t=performance.now();renderToStaticMarkup(rows);times.push(performance.now()-t)}
console.log(times.slice(1).sort((a,b)=>a-b)[7])
JS
```
