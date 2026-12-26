import {readFileSync,writeFileSync,readdirSync} from 'node:fs'
const deps=['@fontsource-variable/dm-sans','lucide','ajv','ajv-formats','fast-deep-equal','fast-uri','json-schema-traverse','require-from-string','asn1js','pkijs','pvtsutils','pvutils','tslib','@noble/hashes','bytestreamjs']
let out='# Third-party notices\n\nThe original QReady symbol, illustration, page copy and translations are project materials.\n\nCycloneDX 1.6 JSON schemas (including JSF and SPDX identifiers) from https://github.com/CycloneDX/specification/tree/1.6/schema under Apache-2.0. See LICENSE.\n\nGo standard library and runtime (local binaries only) carry the Go BSD licence in packaged notices.\n\n'
for(const dep of deps){
 const dir='node_modules/'+dep+'/'
 const info=JSON.parse(readFileSync(dir+'package.json'))
 const license=readdirSync(dir).find(f=>/^licen[cs]e(\.md|\.txt|\.bsd)?$/i.test(f))
 if(!license)throw Error(dep)
 out+='## '+dep+' '+info.version+' · '+info.license+'\n\n'+readFileSync(dir+license,'utf8').trim()+'\n\n'
}
writeFileSync('THIRD_PARTY.md',out.trimEnd()+'\n')
