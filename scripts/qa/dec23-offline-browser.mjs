import puppeteer from 'puppeteer-core';
import fs from 'node:fs/promises';
import {createServer} from 'node:http';
import path from 'node:path';
import assert from 'node:assert/strict';
const roots=['../dec23-baseline/dist','dist'];
const b=await puppeteer.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
const results=[];
for (const root of roots) {
 const server=createServer(async(req,res)=>{
  let p=new URL(req.url,'http://127.0.0.1').pathname;
  if(p==='/_ads/eligibility'){res.writeHead(200,{'content-type':'application/json'});res.end('{"mode":"consent"}');return;}
  if(p.endsWith('/'))p+='index.html';
  try{const data=await fs.readFile(path.join(root,p));res.writeHead(200,{'content-type':p.endsWith('.html')?'text/html':p.endsWith('.js')?'application/javascript':p.endsWith('.css')?'text/css':'application/octet-stream'});res.end(data)}catch{res.writeHead(404);res.end(await fs.readFile(path.join(root,'404.html')))}
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 const ctx=await b.createBrowserContext();const page=await ctx.newPage();await page.setViewport({width:390,height:844});await page.setRequestInterception(true);
 const external=[];
 page.on('request',req=>{
  if(req.url().startsWith(origin)){req.continue().catch(()=>{});return;}
  external.push(req.url());
  if(req.url().startsWith('https://www.googletagmanager.com/gtag/js'))req.respond({status:200,contentType:'application/javascript',body:'/* offline gtag fixture; queued application commands remain observable */'}).catch(()=>{});
  else req.abort().catch(()=>{});
 });
 try{
 await page.goto(origin+'/calculators/england-stamp-duty-calculator/?price=270000&utm_source=newsletter&income=secret-test#secret-frag',{waitUntil:'networkidle0'});
 await page.waitForFunction(()=>document.querySelector('#result-headline')?.textContent?.includes('£'));
 const state=()=>page.evaluate(()=>({events:(window.dataLayer??[]).map(x=>Array.from(x)).filter(x=>x[0]==='event'),commands:(window.dataLayer??[]).map(x=>Array.from(x)),reject:localStorage.getItem('clearcalc-analytics-consent'),width:document.documentElement.scrollWidth,viewport:innerWidth,headline:document.querySelector('#result-headline')?.textContent,ads:document.querySelectorAll('[data-adsterra-slot]').length,frames:document.querySelectorAll('[data-adsterra-slot] iframe').length}));
 const s=await state();
 assert.equal(s.events.length,1);assert.equal(s.events[0][1],'page_view');assert.match(JSON.stringify(s.events),/utm_source=newsletter/);assert.doesNotMatch(JSON.stringify(s.events),/secret-test|secret-frag|270000/);assert.equal(s.ads,2);assert.equal(s.frames,0);assert.ok(s.width<=s.viewport,JSON.stringify(s));assert.match(s.headline,/£3,500/);
 await page.click('#analytics-choices');await page.click('#analytics-reject');
 const r=await state();assert.equal(r.reject,'rejected');assert.equal(r.events.length,1);
 await page.reload({waitUntil:'networkidle0'});
 const v=await state();assert.equal(v.events.length,0);assert.equal(v.reject,'rejected');assert.equal(v.frames,0);
 results.push({root,headline:s.headline,viewport:s.viewport,width:s.width,initialEvents:s.events.length,withdrawnEvents:v.events.length,slots:s.ads,externalAttemptsIntercepted:external.length,actualVendorTraffic:0});
 } finally{await ctx.close();server.close()}
}
await b.close();console.log(JSON.stringify(results,null,2))
