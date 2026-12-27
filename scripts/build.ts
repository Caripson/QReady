import sharp from 'sharp'
import service from '../site/service.json'
import {build} from 'esbuild'
import {readFileSync,writeFileSync,mkdirSync,cpSync,rmSync,existsSync,statSync} from 'node:fs'
import {dirname} from 'node:path'
import {illustration} from './illustration'
import {pages,base,host,brandMark,isInteractive,url} from '../site/shared'
import {meta,shell,portal} from '../site/layout'
import {discovery} from '../site/discovery'
import {escapeHTML as e} from '../core/export'
import {demo,secondDemo} from '../core/model'
import {cbom} from '../core/files'
import {gzipSync} from 'node:zlib'
if (Object.keys(service).sort().join(',') !== 'clientId,endpoint,region' ||
    service.region !== 'us-east-1' || typeof service.clientId !== 'string' || typeof service.endpoint !== 'string' ||
    !!service.endpoint !== !!service.clientId ||
    (service.endpoint && (!/^https:\/\/d[a-z0-9]{6,32}[.]cloudfront[.]net$/.test(service.endpoint) ||
      !/^[A-Za-z0-9]{20}$/.test(service.clientId)))) throw Error('Invalid public service settings')
const out='dist'+base
const dir=out+'assets'
rmSync('dist',{recursive:true,force:true})
mkdirSync(dir,{recursive:true})
const write=(file:string,text:string)=>{mkdirSync(dirname(file),{recursive:true});writeFileSync(file,text)}
for(const [file,target] of [['LICENSE','LICENSE'],['NOTICE','NOTICE'],['THIRD_PARTY.md','THIRD_PARTY']])cpSync(file,out+target+'.txt')
const cache='.generated/images'
mkdirSync(cache,{recursive:true})
for (const dark of [false,true]){
 const path=cache+(dark?'/quantum-night.webp':'/quantum-day.webp')
 const sources = ['scripts/illustration.ts']
 const targets = [path]
 if (!dark) {
  sources.push('site/shared.ts', 'node_modules/@fontsource/dm-sans/files/dm-sans-latin-700-normal.woff')
  targets.push(cache+'/share-sv.png', cache+'/share-en.png')
 }
 const changed = Math.max(...sources.map(file => statSync(file).mtimeMs))
 if (targets.some(file => !existsSync(file) || statSync(file).mtimeMs < changed)) await illustration(cache,dark)
 for(const width of [448,640]){
  const target=path.replace('.webp','-'+width+'.webp')
  if(!existsSync(target)||statSync(target).mtimeMs<statSync(path).mtimeMs)
    await sharp(path).resize(width).webp({quality:79,alphaQuality:75,effort:5}).toFile(target)
 }
}
cpSync(cache,dir,{recursive:true})
cpSync('node_modules/@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2',dir+'/dm-sans.woff2')
for(const file of ['pdf.min.mjs','pdf.worker.min.mjs','pdf.renderer.min.mjs'])cpSync('node_modules/pdfjs-dist/legacy/build/'+file,dir+'/'+file)
for(const w of [400,700])cpSync('node_modules/@fontsource/dm-sans/files/dm-sans-latin-'+w+'-normal.woff',dir+'/pdf-'+w+'.woff')
write(dir+'/qready.svg',brandMark)
await build({entryPoints:['site/assets/main.ts','site/assets/site.css'],bundle:true,external:['*.woff2'],format:'esm',splitting:true,chunkNames:'module-[hash]',outdir:dir,target:'es2022',minify:true,legalComments:'none'})
await build({entryPoints:['site/assets/worker.ts'],bundle:true,outdir:dir,format:'iife',target:'es2022',minify:true,legalComments:'none',loader:{'.pem':'text'}})
// Publish the inert, no-index OAuth return page independently of the AWS switch.
{
 await build({entryPoints:['site/assets/callback.ts'],bundle:true,outdir:dir,format:'iife',target:'es2022',minify:true})
 write(out+'auth/index.html',`<!doctype html><html lang="sv"><head><meta charset="utf-8"><meta name="robots" content="noindex"><meta name="referrer" content="no-referrer"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; base-uri 'none'; form-action 'none'"><title>GitHub · QReady</title><script src="${base}assets/callback.js" defer></script></head><body><main><h1>GitHub · QReady</h1><p>Du kan stänga det här fönstret.</p><p lang="en">You can close this window.</p></main></body></html>`)
}
const head=(title:string,description:string,links:string)=>`<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; font-src 'self'; worker-src 'self'; connect-src 'self' ${service.endpoint?new URL(service.endpoint).origin:''}; base-uri 'none'; form-action 'none'; object-src 'none'"><meta name="referrer" content="no-referrer"><meta name="color-scheme" content="light dark"><title>${e(title)}</title><meta name="description" content="${e(description)}">${links}<link rel="icon" type="image/svg+xml" href="${base}assets/qready.svg"><link rel="preload" href="${base}assets/dm-sans.woff2" as="font" type="font/woff2" crossorigin><link rel="stylesheet" href="${base}assets/site.css"><script type="module" src="${base}assets/main.js"></script>`
const alt=(sv:string,en:string,def:string)=>[['sv',sv],['en',en],['x-default',def]].map(([l,p])=>`<link rel="alternate" hreflang="${l}" href="${host}${p}">`).join('')
function discoverable(tags: ReturnType<typeof discovery>, alternatives:string){
 return `<link rel="canonical" href="${tags.canonical}">${alternatives}
  ${Object.entries(tags.og).map(([name,value])=>`<meta property="${name}" content="${e(value)}">`).join('')}
  <meta name="twitter:card" content="summary_large_image">
  <script type="application/ld+json">${tags.json}</script>`
}
const addresses=[host+base]
for(const id of pages)for(const lang of ['sv','en'] as const){
 const other=lang==='sv'?'en':'sv'
 const {seoTitle,desc,title}=meta(lang,id)
 if(!desc||!title)throw Error('Missing copy for '+id)
 const otherMeta=meta(other,id)
 const path=url(lang,id),canonical=host+path
 addresses.push(canonical)
 const links=discoverable(discovery(lang,id,seoTitle,desc),alt(url('sv',id),url('en',id),id==='home'?base:url('en',id)))
 const pair=isInteractive(id)?`<template id="translation" data-title="${e(otherMeta.seoTitle)}" data-description="${e(otherMeta.desc)}">${shell(other,id)}</template>`:''
 write('dist'+path+'index.html',`<!doctype html><html lang="${lang}"><head>${head(seoTitle,desc,links)}</head><body data-page="${id}">${shell(lang,id)}${pair}</body></html>`)
}
const portalTitle='QReady · Kvantberedskap / Quantum readiness'
const portalDescription='Testa TLS och förstå postkvantkryptografi på svenska. Check TLS and explore post-quantum cryptography in English.'
const portalLinks=discoverable(discovery('sv','portal',portalTitle,portalDescription),alt(url('sv','home'),url('en','home'),base))
write(out+'index.html',`<!doctype html><html lang="sv"><head>${head(portalTitle,portalDescription,portalLinks)}</head><body>${portal()}</body></html>`)
write(out+'404.html',`<!doctype html><html lang="sv"><head>${head('404 | QReady','Sidan saknas. Page not found.','<meta name="robots" content="noindex">')}</head><body>${portal(true)}</body></html>`)
write(out+'sitemap.xml','<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+addresses.map(x=>'<url><loc>'+x+'</loc></url>').join('')+'</urlset>')
write(out+'.nojekyll','')
for(const [filename,content] of Object.entries({'service-a.json':demo(),'follow-up.json':secondDemo(),'example.cbom.json':cbom(demo())})){
 write(out+'examples/'+filename,JSON.stringify(content,null,2)+'\n')
}
for(const file of ['rules/assessment.json','schemas/qready-1.0.json','fixtures/example.pem'])cpSync(file,out+'examples/'+file.split('/')[1])
console.log('Built',addresses.length,'URLs under',base,'· main JS',Math.round(gzipSync(readFileSync(dir+'/main.js')).length/1024),'KiB gzip')
