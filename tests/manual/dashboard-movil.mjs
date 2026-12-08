// Regresión con React, Recharts y CSS compilado reales. Solo datos ficticios.
// --playwright <ruta playwright-core> --css-root <checkout con .next/static>
// --baseline reproduce con Charts.tsx de v0.1.40; --baseline-ref permite otra referencia.
// Nunca usa .env ni servicios remotos.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import http from 'node:http';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../../',import.meta.url));
const require=createRequire(import.meta.url);
const argumento=(nombre,defecto)=>process.argv.includes(nombre)?process.argv[process.argv.indexOf(nombre)+1]:defecto;
const baseline=process.argv.includes('--baseline');
const baselineRef=argumento('--baseline-ref','dc7cfdee4ca7ca107678df3ff92ebb3d9a8d9de9');
const output=path.resolve(argumento('--output',path.join(root,'output/dashboard-movil')));
const cssRoot=path.resolve(argumento('--css-root',root));
const {chromium,webkit}=require(argumento('--playwright','playwright-core'));
const scratch=fs.mkdtempSync(path.join(os.tmpdir(),'fedra-dashboard-movil-'));
const buscarCss=dir=>fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?buscarCss(path.join(dir,e.name)):e.name.endsWith('.css')?[path.join(dir,e.name)]:[]);
const css=buscarCss(path.join(cssRoot,'.next/static')).map(p=>fs.readFileSync(p,'utf8')).join('\n');
const nombreLargo='Producto ficticio con nombre extenso para verificar el detalle completo en pantallas pequeñas';
const nombreSinEspacios='PRODUCTOFICTICIO'.repeat(12);
const source=baseline?path.join(scratch,'Charts.tsx'):path.join(root,'src/app/(app)/dashboard/Charts.tsx');
if(baseline)fs.writeFileSync(source,execFileSync('git',['show',`${baselineRef}:src/app/(app)/dashboard/Charts.tsx`],{cwd:root,encoding:'utf8'}));
fs.writeFileSync(path.join(scratch,'entry.tsx'),`import React from 'react';import{createRoot}from'react-dom/client';import{TopProductosChart,MetodoChart}from'charts-prueba';
const productos=${JSON.stringify([nombreLargo,nombreSinEspacios,'Otro producto ficticio de nombre extenso','Producto ficticio cuatro','Producto ficticio cinco'])}.map((nombre,i)=>({nombre,cantidad:50-i*5}));
const metodos=[{name:'Transferencia',value:1234567.89},{name:'Tarjeta',value:456789.12},{name:'Efectivo',value:123456.78},{name:'Otro',value:1234.56}];
createRoot(document.getElementById('root')!).render(<main style={{padding:16,boxSizing:'border-box'}}><section style={{padding:20,background:'white',border:'1px solid #ccc',borderRadius:12,maxWidth:600,margin:'0 auto',boxSizing:'border-box'}}><h1>Gráfica con datos ficticios</h1>{location.search.includes('metodos')?<MetodoChart data={metodos}/>:<TopProductosChart data={productos}/>}</section></main>);`);
fs.writeFileSync(path.join(scratch,'ts-loader.cjs'),`const ts=require(${JSON.stringify(require.resolve('typescript'))});module.exports=function(src){return ts.transpileModule(src,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext,jsx:ts.JsxEmit.ReactJSX}}).outputText;};`);
const webpack=require('next/dist/compiled/webpack/webpack').webpack;
await new Promise((resolve,reject)=>webpack.webpack({mode:'development',context:root,entry:path.join(scratch,'entry.tsx'),output:{path:scratch,filename:'demo.js'},resolve:{extensions:['.tsx','.ts','.js'],alias:{'charts-prueba':source},modules:[path.join(root,'node_modules'),'node_modules']},module:{rules:[{test:/\.tsx?$/,exclude:/node_modules/,use:[path.join(scratch,'ts-loader.cjs')]}]},plugins:[new webpack.DefinePlugin({'process.env.NODE_ENV':JSON.stringify('development')})],devtool:false},(e,stats)=>e||stats.hasErrors()?reject(e??new Error(stats.toString({all:false,errors:true}))):resolve()));
const server=http.createServer((req,res)=>{res.setHeader('Cache-Control','no-store');if(req.url==='/demo.js'){res.setHeader('Content-Type','text/javascript');res.end(fs.readFileSync(path.join(scratch,'demo.js')));}else if(req.url==='/style.css'){res.setHeader('Content-Type','text/css');res.end(css);}else{res.setHeader('Content-Type','text/html');res.end('<!doctype html><html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/style.css"><body style="margin:0"><div id="root"></div><script src="/demo.js"></script></body></html>');}});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const url=`http://127.0.0.1:${server.address().port}`;
fs.mkdirSync(output,{recursive:true});const resultados=[];
try{
 for(const [motor,tipo]of[['chromium',chromium],['webkit',webkit]]){
  const browser=await tipo.launch({headless:true});
  try{
   const ctx=await browser.newContext({viewport:{width:320,height:800},isMobile:true,hasTouch:true});const page=await ctx.newPage();
   const errores=[];page.on('pageerror',e=>errores.push(e.message));
   for(const ancho of[320,360,390,430,1280]){
    await page.setViewportSize({width:ancho,height:800});
    for(const vista of['productos','metodos']){
     await page.goto(`${url}/?${vista}`);await page.locator('.recharts-surface').first().waitFor();await page.waitForTimeout(1800);
     if(vista==='productos'){
      await page.locator('.recharts-bar-rectangle').first().tap();await page.locator('.recharts-tooltip-wrapper').filter({visible:true}).waitFor();
      assert.equal(await page.locator('.recharts-tooltip-label').innerText(),nombreLargo);
     }
     const medidas=await page.evaluate(()=>({viewport:document.documentElement.clientWidth,documento:document.documentElement.scrollWidth}));
     const pasa=medidas.documento<=ancho+1;
     resultados.push({motor,ancho,vista,pasa,...medidas});
     await page.screenshot({path:path.join(output,`${baseline?'antes':'despues'}-${motor}-${vista}-${ancho}.png`),fullPage:true});
     console.log(`${motor} ${vista} ${ancho}px: documento ${medidas.documento}px -> ${pasa?'PASS':'FAIL'}`);
     if(vista==='productos'&&!baseline){
      await page.locator('.recharts-bar-rectangle').nth(1).tap();
      await page.waitForFunction(nombre=>document.querySelector('.recharts-tooltip-label')?.textContent===nombre,nombreSinEspacios);
      await page.waitForTimeout(250);
      const anchoSegundo=await page.evaluate(()=>({viewport:document.documentElement.clientWidth,documento:document.documentElement.scrollWidth,tooltip:[...document.querySelectorAll('.recharts-tooltip-wrapper, .recharts-default-tooltip, .recharts-tooltip-label')].map(e=>({clase:e.className,ancho:e.getBoundingClientRect().width,derecha:e.getBoundingClientRect().right,maxWidth:getComputedStyle(e).maxWidth,whiteSpace:getComputedStyle(e).whiteSpace,overflowWrap:getComputedStyle(e).overflowWrap,transform:getComputedStyle(e).transform}))}));
      if(anchoSegundo.documento>anchoSegundo.viewport+1){console.log(JSON.stringify(anchoSegundo));await page.screenshot({path:path.join(output,'debug-tooltip.png'),fullPage:true});}
      assert.ok(anchoSegundo.documento<=anchoSegundo.viewport+1);
     }
    }
   }
   assert.deepEqual(errores,[]);
  }finally{await browser.close();}
 }
 if(baseline)assert.ok(resultados.some(r=>!r.pasa),'La base debe reproducir el defecto');
 else assert.ok(resultados.every(r=>r.pasa),'Todas las vistas deben caber en el ancho disponible');
}finally{
 fs.writeFileSync(path.join(output,baseline?'antes.json':'despues.json'),JSON.stringify(resultados,null,2));
 await new Promise(resolve=>server.close(resolve));
}
