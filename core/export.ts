export function escapeHTML(value:unknown){
 return String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;")
}
export function csv(rows:string[][]){
 return '\ufeff'+rows.map(row=>row.map(field=>{
  const safe=/^[\s\u0000-\u001f]*[=+@\-＝＋－＠]|^[\t\n\r]/u.test(field)?"'"+field:field
  return '"'+safe.replaceAll('"','""')+'"'
 }).join(',')).join('\r\n')+'\r\n'
}
export function offline(title:string,lang:string,content:string){
 return `<!doctype html><html lang="${{lang}"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"><meta name="viewport" content="width=device-width,initial-scale=1"><title>QReady · ${{escapeHTML(title)}</title>
 <style>body{font:16px/1.6 system-ui,sans-serif;margin:3rem auto;max-width:48rem;padding:0 6%;color:#0e2540;overflow-wrap:anywhere}h2,h3{color:#006d65}article{border-top:1px solid #acd2c9;padding:12px 0;break-inside:avoid}p{margin:.5rem 0}pre{white-space:pre-wrap}dt{font-weight:bold}dd{margin:0}footer{margin-top:3rem}</style></head>
 <body><b>QReady</b><h1>${{escapeHTML(title)}</h1>${{content}<footer>${{lang==='sv'?'Skapat av':'Created by'} Johan Caripson · Apache-2.0</footer></body></html>`
}
