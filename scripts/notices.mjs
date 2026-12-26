import {readFileSync,writeFileSync,readdirSync} from 'node:fs'
const deps=['pdfjs-dist','@fontsource/dm-sans','pdf-lib','pdf-lib/node_modules/tslib','@pdf-lib/fontkit','@pdf-lib/standard-fonts','@pdf-lib/upng','pako','@fontsource-variable/dm-sans','lucide','ajv','ajv-formats','fast-deep-equal','fast-uri','json-schema-traverse','require-from-string','asn1js','pkijs','pvtsutils','pvutils','tslib','@noble/hashes','bytestreamjs']
let out='# Third-party notices\n\nThe original QReady symbol, illustration, page copy and translations are project materials.\n\nCycloneDX 1.6 JSON schemas (including JSF and SPDX identifiers) from https://github.com/CycloneDX/specification/tree/1.6/schema under Apache-2.0. See LICENSE.\n\nThe Go runtime, standard library and [golang.org/x/crypto/ocsp v0.62.0](https://pkg.go.dev/golang.org/x/crypto@v0.62.0/ocsp) carry the Go BSD licence in docs/GO-LICENSE.txt and the packaged notices.\n\n'
out+='## Primer Octicons · mark-github-24 · MIT\n\nhttps://github.com/primer/octicons/blob/29e4a4b83fd280f6bb05ac903e5ea36aa80001b7/icons/mark-github-24.svg\nThe GitHub mark identifies the optional sign-in provider. GitHub is a trademark of GitHub, Inc.\n\n'+readFileSync('site/licenses/octicons.txt','utf8').trim()+'\n\n'
for(const dep of deps){
 const dir='node_modules/'+dep+'/'
 const info=JSON.parse(readFileSync(dir+'package.json'))
 const license=readdirSync(dir).find(f=>/^licen[cs]e(\.md|\.txt|\.bsd)?$/i.test(f))
 if(dep==='@pdf-lib/fontkit'){
 out+='## @pdf-lib/fontkit '+info.version+' · MIT\n\nAndrew Dillon and contributors. Based on Fontkit by Devon Govett and contributors.\nhttps://github.com/Hopding/fontkit#license\n\n'+readFileSync('node_modules/pdf-lib/LICENSE.md','utf8').split('\n').slice(4).join('\n').trim()+'\n\n'
 continue
 }
 if(!license)throw Error(dep)
 out+='## '+info.name+' '+info.version+' · '+info.license+'\n\n'+readFileSync(dir+license,'utf8').trim()+'\n\n'
}
writeFileSync('THIRD_PARTY.md',out.replace(/[ \t\r]+$/gm,'').trimEnd()+'\n')
