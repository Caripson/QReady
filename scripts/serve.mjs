import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {extname,resolve,sep} from 'node:path'
const root=resolve('dist','QReady')
const types={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.json':'application/json','.woff':'font/woff','.woff2':'font/woff2','.xml':'application/xml','.pem':'application/x-pem-file','.txt':'text/plain; charset=utf-8'}
const port=Number(process.env.PORT??4173)
createServer(async(req,res)=>{
 res.setHeader('X-Content-Type-Options','nosniff')
 res.setHeader('Cache-Control','no-store')
 try{
 if(!['GET','HEAD'].includes(req.method))throw Error()
 const url=decodeURIComponent(new URL(req.url,'http://localhost').pathname)
 if(url==='/QReady'){res.writeHead(308,{Location:'/QReady/'});res.end();return}
 if(url!=='/'&&!url.startsWith('/QReady/'))throw Error()
 const path=url==='/'?'sv/':url.slice('/QReady/'.length)
 const file=resolve(root,path+(!path||path.endsWith('/')?'index.html':''))
 if(!file.startsWith(root+sep)||!Object.hasOwn(types,extname(file)))throw Error()
 const data=await readFile(file)
 res.writeHead(200,{'Content-Type':types[extname(file)]});res.end(data)
 }catch{res.writeHead(404,{'Content-Type':types['.html']});res.end(await readFile(root+'/404.html').catch(()=>'Run npm run build'))}
}).listen(port,'127.0.0.1',()=>console.log('QReady → http://127.0.0.1:'+port+'/QReady/sv/'))
