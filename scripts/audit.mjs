import assert from 'node:assert/strict'
import {readdirSync,readFileSync,existsSync,lstatSync} from 'node:fs'
import {parse} from 'parse5'
const root='dist/QReady/',host='https://caripson.github.io',base='/QReady/'
const files=readdirSync(root,{recursive:true}).filter(p=>!lstatSync(root+p).isDirectory())
const titles=new Set(),descs=new Set(),pages=new Map(),edges=[]
const tree=function*(node){
 if(node.tagName)yield node
 for(const n of node.childNodes||[])yield*tree(n)
}
const attr=(x,k)=>x?.attrs.find(a=>a.name===k)?.value
const read=path=>readFileSync(root+path,'utf8')
for(const f of files){
 assert.match(f,/^(?:[a-z0-9-]+\/)*[a-zA-Z0-9_.-]+$/)
 assert.ok(!lstatSync(root+f).isSymbolicLink())
 assert.ok(!/\.map$|\.env|\.git|\/report\.json|\.key$|\.pem$/.test(f)||f==='examples/example.pem')
 if(/\.(?:html|css|js|json|txt|xml)$/.test(f))assert.doesNotMatch(read(f),/linear\.app|PRIVATE-MARKER|BEGIN [\w ]*PRIVATE KEY|\/Users\/|localhost:\d+/)
 if(!f.endsWith('.html'))continue
 const html=read(f),errors=[]
 const nodes=[...tree(parse(html,{onParseError:e=>errors.push(e.code)}))]
 assert.deepEqual(errors,[],f)
 const all=n=>nodes.filter(x=>x.tagName===n)
 const ids=nodes.map(n=>attr(n,'id')).filter(Boolean)
 assert.equal(new Set(ids).size,ids.length,'duplicate ID '+f)
 const lang=attr(all('html')[0],'lang')
 if(f.includes('/')&&f!=='auth/index.html')assert.equal(lang,f.split('/')[0])
 assert.equal(all('main').length,1)
 assert.equal(all('h1').length,1,f)
 for(const x of nodes){
 const alternatives=attr(x,'srcset')
 if(!alternatives)continue
 for(const part of alternatives.split(',')){
 const [src,size]=part.trim().split(/\s+/)
 assert.ok(src.startsWith(base)&&files.includes(src.slice(base.length))&&/^\d+w$/.test(size),src)
 }
 }
 for(const x of nodes)for(const k of ['href','src']){
 const v=attr(x,k)
 if(!v)continue
 const u=new URL(v,host+base+f)
 if(u.origin==='http://127.0.0.1:4173'&&k==='href')continue; assert.equal(u.protocol,'https:')
 if(u.origin===host){
 assert.ok(u.pathname.startsWith(base),u.href)
 const key=u.pathname.slice(base.length)+(u.pathname.endsWith('/')?'index.html':'')
 assert.ok(files.includes(key),'Missing '+v+' in '+f)
 if(u.hash)edges.push([key,u.hash.slice(1)])
 }
 }
 if(f==='404.html'||f==='auth/index.html')continue
 const title=all('title')[0].childNodes[0].value
 const desc=attr(all('meta').find(m=>attr(m,'name')==='description'),'content')
 assert.ok(title&&desc&&!titles.has(title)&&!descs.has(desc),'Duplicate metadata '+f)
 titles.add(title);descs.add(desc)
 const canonical=attr(all('link').find(l=>attr(l,'rel')==='canonical'),'href')
 assert.equal(canonical,host+base+f.replace(/index.html$/,''))
 const alts=Object.fromEntries(all('link').filter(l=>attr(l,'rel')==='alternate').map(l=>[attr(l,'hreflang'),attr(l,'href')]))
 assert.ok(alts.sv&&alts.en&&alts['x-default'])
 if(f!=='index.html'){
 const data=JSON.parse(all('script').find(s=>attr(s,'type')==='application/ld+json').childNodes[0].value)
 assert.equal(data.url,canonical);assert.equal(data.inLanguage,lang)
 assert.ok(files.includes(attr(all('meta').find(m=>attr(m,'property')==='og:image'),'content').slice((host+base).length)))
 }
 pages.set(canonical,{alts,ids})
}
for(const [url,{alts}] of pages)for(const locale of ['sv','en']){
 const mate=pages.get(alts[locale])
 assert.ok(mate,url)
 if(url!==host+base)assert.deepEqual(mate.alts,alts)
}
for(const [key,fragment] of edges)assert.ok(read(key).includes('id="'+fragment+'"'),key+' #'+fragment)
const sitemap=Array.from(read('sitemap.xml').matchAll(/<loc>(.*?)<\/loc>/g),m=>m[1])
assert.deepEqual([...pages.keys()].sort(),sitemap.sort())
console.log('QR-07 QR-11 QR-31',pages.size,'unique URLs, reciprocal languages, metadata, assets, internal links, fragments and sitemap passed.')
